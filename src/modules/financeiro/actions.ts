'use server'
import { revalidatePath } from 'next/cache'
import { db, novoId } from '@/lib/mock/store'
import { exigirSessao } from '@/lib/session'
import { podeVerFinanceiro, mesmaEmpresa } from '@/lib/permissions'
import { falhaValidacao, lerForm, naoEncontrado, semPermissao, type Resultado } from '@/lib/acao'
import { chaveDia, fmtData, fmtEuro } from '@/lib/format'
import { registarHistorico } from '@/modules/auditoria/registar'
import type { Perfil } from '@/modules/utilizadores/schema'
import { custoDoSalario } from './calculos'
import { custoAtual, parametrosSalario } from './queries'
import {
  TIPO_CUSTO_LABEL,
  alterarValorContratadoSchema,
  definirCustoHoraSchema,
  definirSalarioSchema,
  lancarCustoSchema,
  lancarMovimentoSchema,
  lerHorasPrevistas,
  lerValores,
  parametrosSalarioSchema,
  type ParametrosSalario,
} from './schema'

/* Dados financeiros: só a administração (podeVerFinanceiro), como no RLS (e_admin()). */

export async function definirCustoHora(_: Resultado | null, formData: FormData): Promise<Resultado> {
  const eu = await exigirSessao()
  if (!podeVerFinanceiro(eu)) return semPermissao()
  const v = definirCustoHoraSchema.safeParse(lerForm(formData))
  if (!v.success) return falhaValidacao(v.error)
  const d = db()
  const perfil = d.perfis.find((p) => p.id === v.data.perfilId && p.empresaId === eu.empresaId)
  if (!perfil) return naoEncontrado('Utilizador')

  // Um valor por dia: se já existe para essa data, substitui (fica no histórico).
  const existente = d.custosHora.find((c) => c.perfilId === perfil.id && c.desde === v.data.desde)
  const antes = existente ? { valor: existente.valor, desde: existente.desde } : null
  if (existente) Object.assign(existente, { valor: v.data.valor, salario: null })
  else d.custosHora.push({ id: novoId(), empresaId: eu.empresaId, ...v.data, criadoEm: new Date().toISOString(), autorId: eu.id })
  registarHistorico({
    entidade: 'custos_hora',
    entidadeId: existente?.id ?? perfil.id,
    acao: existente ? 'alterar' : 'criar',
    resumo: `Custo/hora de ${perfil.nome}: ${fmtEuro(v.data.valor, { cent: true })} a partir de ${fmtData(v.data.desde)}`,
    antes,
    depois: { valor: v.data.valor, desde: v.data.desde },
    autorId: eu.id,
  })
  revalidatePath('/admin', 'layout')
  return { ok: true, mensagem: 'Custo/hora guardado.' }
}

/**
 * Grava o salário mensal e o custo/hora que dele resulta.
 * - Primeira vez: vale desde o primeiro registo da pessoa, para as horas já lançadas ficarem logo com custo.
 * - Corrigido no mesmo dia em que foi escrito: altera a mesma linha (é um engano, não um aumento).
 * - Depois: linha nova a partir de hoje; as obras antigas mantêm o valor antigo.
 */
function gravarSalario(eu: Perfil, perfil: Perfil, mensal: number, regras: ParametrosSalario) {
  const d = db()
  const agora = new Date().toISOString()
  const hoje = chaveDia(agora)
  const salario = { ...regras, mensal }
  const valor = custoDoSalario(salario).porHora
  const atual = custoAtual(perfil.id)
  const primeiro = d.registosTempo.reduce((m, r) => (r.perfilId === perfil.id && !r.arquivadoEm && r.inicio < m ? r.inicio : m), agora)
  const desde = atual ? hoje : chaveDia(primeiro)
  const mesma = atual && chaveDia(atual.criadoEm) === hoje ? atual : d.custosHora.find((c) => c.perfilId === perfil.id && c.desde === desde)
  const antes = atual ? { valor: atual.valor, mensal: atual.salario?.mensal ?? null } : null
  if (mesma) Object.assign(mesma, { valor, salario })
  else
    d.custosHora.push({
      id: novoId(),
      empresaId: eu.empresaId,
      perfilId: perfil.id,
      valor,
      salario,
      desde,
      criadoEm: agora,
      autorId: eu.id,
    })
  registarHistorico({
    entidade: 'custos_hora',
    entidadeId: mesma?.id ?? perfil.id,
    acao: antes ? 'alterar' : 'criar',
    resumo: `Salário de ${perfil.nome}: ${fmtEuro(mensal)} por mês (${fmtEuro(valor, { cent: true })}/h) a partir de ${fmtData(mesma?.desde ?? desde)}`,
    antes,
    depois: { valor, mensal },
    autorId: eu.id,
  })
}

export async function definirSalario(_: Resultado | null, formData: FormData): Promise<Resultado> {
  const eu = await exigirSessao()
  if (!podeVerFinanceiro(eu)) return semPermissao()
  const v = definirSalarioSchema.safeParse(lerForm(formData))
  if (!v.success) return falhaValidacao(v.error)
  const perfil = db().perfis.find((p) => p.id === v.data.perfilId && p.empresaId === eu.empresaId)
  if (!perfil) return naoEncontrado('Utilizador')
  if (custoAtual(perfil.id)?.salario?.mensal === v.data.mensal) return { ok: true, mensagem: 'Sem alterações.' }
  gravarSalario(eu, perfil, v.data.mensal, parametrosSalario(eu.empresaId))
  revalidatePath('/admin', 'layout')
  return { ok: true, mensagem: 'Salário guardado.' }
}

/** A lista "Valores": todos os salários e valores de obras num só botão. Só grava o que mudou; vazio não mexe. */
export async function guardarValores(_: Resultado | null, formData: FormData): Promise<Resultado> {
  const eu = await exigirSessao()
  if (!podeVerFinanceiro(eu)) return semPermissao()
  const { salarios, obras, erros } = lerValores(lerForm(formData))
  if (Object.keys(erros).length) return { ok: false, erro: 'Há valores que não são números. Corrija os campos marcados.', campos: erros }
  const d = db()
  const perfis = Object.entries(salarios).map(([id, mensal]) => ({ perfil: d.perfis.find((p) => p.id === id), mensal }))
  const alvos = Object.entries(obras).map(([id, valor]) => ({ obra: d.obras.find((o) => o.id === id), valor }))
  // Um id de outra empresa trata-se como inexistente, e nada se grava.
  if (perfis.some((x) => !mesmaEmpresa(eu, x.perfil)) || alvos.some((x) => !mesmaEmpresa(eu, x.obra))) return naoEncontrado()
  const regras = parametrosSalario(eu.empresaId)
  let n = 0
  for (const { perfil, mensal } of perfis) {
    if (custoAtual(perfil!.id)?.salario?.mensal === mensal) continue
    gravarSalario(eu, perfil!, mensal, regras)
    n++
  }
  for (const { obra, valor } of alvos) {
    if (obra!.valorContratado === valor) continue
    const antes = obra!.valorContratado
    obra!.valorContratado = valor
    registarHistorico({
      entidade: 'obras',
      entidadeId: obra!.id,
      obraId: obra!.id,
      acao: 'alterar',
      resumo: `Valor contratado: ${fmtEuro(antes)} → ${fmtEuro(valor)}`,
      antes: { valorContratado: antes },
      depois: { valorContratado: valor },
      autorId: eu.id,
    })
    n++
  }
  if (!n) return { ok: true, mensagem: 'Sem alterações.' }
  revalidatePath('/admin', 'layout')
  return { ok: true, mensagem: 'Valores guardados.' }
}

/** Regras de salário da empresa (uma vez). Quem tem salário definido fica logo com o custo/hora novo. */
export async function guardarRegrasSalario(_: Resultado | null, formData: FormData): Promise<Resultado> {
  const eu = await exigirSessao()
  if (!podeVerFinanceiro(eu)) return semPermissao()
  const v = parametrosSalarioSchema.safeParse(lerForm(formData))
  if (!v.success) return falhaValidacao(v.error)
  const d = db()
  const empresa = d.empresas.find((e) => e.id === eu.empresaId)
  if (!empresa) return naoEncontrado('Empresa')
  const antes = parametrosSalario(eu.empresaId)
  const chaves = Object.keys(v.data) as (keyof ParametrosSalario)[]
  if (chaves.every((k) => antes[k] === v.data[k])) return { ok: true, mensagem: 'Sem alterações.' }
  empresa.custos = v.data
  registarHistorico({
    entidade: 'custos_hora',
    entidadeId: empresa.id,
    acao: 'alterar',
    resumo: 'Regras de salário da empresa atualizadas',
    antes,
    depois: v.data,
    autorId: eu.id,
  })
  for (const p of d.perfis.filter((x) => x.empresaId === eu.empresaId && x.ativo)) {
    const salario = custoAtual(p.id)?.salario
    if (salario) gravarSalario(eu, p, salario.mensal, v.data)
  }
  revalidatePath('/admin', 'layout')
  return { ok: true, mensagem: 'Regras guardadas.' }
}

/** Trabalho a mais (soma ao valor da obra) ou pagamento recebido do cliente. */
export async function lancarMovimento(_: Resultado | null, formData: FormData): Promise<Resultado> {
  const eu = await exigirSessao()
  if (!podeVerFinanceiro(eu)) return semPermissao()
  const v = lancarMovimentoSchema.safeParse(lerForm(formData))
  if (!v.success) return falhaValidacao(v.error)
  const d = db()
  const obra = d.obras.find((o) => o.id === v.data.obraId && o.empresaId === eu.empresaId)
  if (!obra) return naoEncontrado('Obra')
  const m = { id: novoId(), empresaId: eu.empresaId, ...v.data, autorId: eu.id, criadoEm: new Date().toISOString(), arquivadoEm: null }
  d.obraMovimentos.push(m)
  registarHistorico({
    entidade: 'obra_movimentos',
    entidadeId: m.id,
    obraId: obra.id,
    acao: 'criar',
    resumo: `${m.tipo === 'extra' ? 'Trabalho a mais' : 'Pagamento recebido'}: ${fmtEuro(m.valor, { cent: true })}${m.descricao ? ` — ${m.descricao}` : ''}`,
    depois: m,
    autorId: eu.id,
  })
  revalidatePath('/admin', 'layout')
  return { ok: true, mensagem: m.tipo === 'extra' ? 'Trabalho a mais guardado.' : 'Pagamento guardado.' }
}

export async function arquivarMovimento(movimentoId: string) {
  const eu = await exigirSessao()
  if (!podeVerFinanceiro(eu)) return
  const m = db().obraMovimentos.find((x) => x.id === movimentoId)
  if (!m || m.arquivadoEm || !mesmaEmpresa(eu, m)) return
  m.arquivadoEm = new Date().toISOString()
  registarHistorico({
    entidade: 'obra_movimentos',
    entidadeId: m.id,
    obraId: m.obraId,
    acao: 'arquivar',
    resumo: `${m.tipo === 'extra' ? 'Trabalho a mais' : 'Pagamento'} arquivado: ${fmtEuro(m.valor, { cent: true })}`,
    antes: { arquivadoEm: null },
    depois: { arquivadoEm: m.arquivadoEm },
    autorId: eu.id,
  })
  revalidatePath('/admin', 'layout')
}

export async function lancarCustoDireto(_: Resultado | null, formData: FormData): Promise<Resultado> {
  const eu = await exigirSessao()
  if (!podeVerFinanceiro(eu)) return semPermissao()
  const v = lancarCustoSchema.safeParse(lerForm(formData))
  if (!v.success) return falhaValidacao(v.error)
  const d = db()
  const obra = d.obras.find((o) => o.id === v.data.obraId && o.empresaId === eu.empresaId)
  if (!obra) return naoEncontrado('Obra')
  const custo = { id: novoId(), empresaId: eu.empresaId, ...v.data, autorId: eu.id, criadoEm: new Date().toISOString(), arquivadoEm: null }
  d.custosDiretos.push(custo)
  registarHistorico({
    entidade: 'custos_diretos',
    entidadeId: custo.id,
    obraId: obra.id,
    acao: 'criar',
    resumo: `Custo lançado: ${TIPO_CUSTO_LABEL[custo.tipo]} — ${custo.descricao} (${fmtEuro(custo.valor, { cent: true })})`.replace(
      ' —  (',
      ' (',
    ),
    depois: custo,
    autorId: eu.id,
  })
  revalidatePath(`/admin/obras/${obra.id}`)
  return { ok: true, mensagem: 'Custo lançado.' }
}

/** Arquivar em vez de apagar: o custo deixa de contar mas fica no histórico. */
export async function arquivarCustoDireto(custoId: string) {
  const eu = await exigirSessao()
  if (!podeVerFinanceiro(eu)) return
  const c = db().custosDiretos.find((x) => x.id === custoId)
  if (!c || c.arquivadoEm || !mesmaEmpresa(eu, c)) return
  c.arquivadoEm = new Date().toISOString()
  registarHistorico({
    entidade: 'custos_diretos',
    entidadeId: c.id,
    obraId: c.obraId,
    acao: 'arquivar',
    resumo: `Custo arquivado: ${c.descricao} (${fmtEuro(c.valor, { cent: true })})`,
    antes: { arquivadoEm: null },
    depois: { arquivadoEm: c.arquivadoEm },
    autorId: eu.id,
  })
  revalidatePath(`/admin/obras/${c.obraId}`)
}

export async function alterarValorContratado(_: Resultado | null, formData: FormData): Promise<Resultado> {
  const eu = await exigirSessao()
  if (!podeVerFinanceiro(eu)) return semPermissao()
  const v = alterarValorContratadoSchema.safeParse(lerForm(formData))
  if (!v.success) return falhaValidacao(v.error)
  const obra = db().obras.find((o) => o.id === v.data.obraId && o.empresaId === eu.empresaId)
  if (!obra) return naoEncontrado('Obra')
  if (obra.valorContratado === v.data.valor) return { ok: true }
  const antes = obra.valorContratado
  obra.valorContratado = v.data.valor
  registarHistorico({
    entidade: 'obras',
    entidadeId: obra.id,
    obraId: obra.id,
    acao: 'alterar',
    resumo: `Valor contratado: ${fmtEuro(antes)} → ${fmtEuro(v.data.valor)}`,
    antes: { valorContratado: antes },
    depois: { valorContratado: v.data.valor },
    motivo: v.data.motivo || null,
    autorId: eu.id,
  })
  revalidatePath(`/admin/obras/${obra.id}`)
  return { ok: true, mensagem: 'Valor atualizado.' }
}

/** Horas previstas de todas as etapas da obra de uma vez (campos h_<obraEtapaId>). */
export async function definirHorasPrevistas(_: Resultado | null, formData: FormData): Promise<Resultado> {
  const eu = await exigirSessao()
  if (!podeVerFinanceiro(eu)) return semPermissao()
  const form = lerForm(formData)
  const obraId = String(form.obraId ?? '')
  const r = lerHorasPrevistas(form)
  if ('erro' in r) return { ok: false, erro: r.erro, campos: { [r.campo]: [r.erro] } }
  const etapas = db().obraEtapas.filter((e) => e.obraId === obraId && e.empresaId === eu.empresaId)
  if (!etapas.length) return naoEncontrado('Obra')
  const antes: Record<string, number | null> = {}
  const depois: Record<string, number | null> = {}
  for (const e of etapas) {
    if (!(e.id in r.horas) || r.horas[e.id] === e.horasPrevistas) continue
    antes[e.nome] = e.horasPrevistas
    depois[e.nome] = r.horas[e.id]
    e.horasPrevistas = r.horas[e.id]
  }
  if (!Object.keys(depois).length) return { ok: true, mensagem: 'Sem alterações.' }
  registarHistorico({
    entidade: 'obra_etapas',
    entidadeId: obraId,
    obraId,
    acao: 'alterar',
    resumo: `Horas previstas atualizadas (${Object.keys(depois).join(', ')})`,
    antes,
    depois,
    autorId: eu.id,
  })
  revalidatePath(`/admin/obras/${obraId}`)
  return { ok: true, mensagem: 'Horas previstas guardadas.' }
}
