'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db, novoId, novoToken } from '@/lib/mock/store'
import { exigirSessao } from '@/lib/session'
import { eAdmin, mesmaEmpresa, podeGerirObra, podeVerObra } from '@/lib/permissions'
import { chaveDia } from '@/lib/format'
import { normalizar } from '@/lib/importar/limpeza'
import { falhaValidacao, lerForm, naoEncontrado, semPermissao, type Resultado } from '@/lib/acao'
import { diferencas, registarHistorico } from '@/modules/auditoria/registar'
import { acessoObra } from '@/modules/equipas/queries'
import { dadosObraSchema, estadoObraSchema, novaObraSchema, responsavelSchema } from './schema'
import { proximoCodigoObra } from './queries'

/* Responsáveis pela obra: só o escritório (administração e orçamentação) os define.
   RLS equivalente: supabase/migrations/0006_obra_responsaveis.sql. */

export async function adicionarResponsavel(_: Resultado | null, formData: FormData): Promise<Resultado> {
  const eu = await exigirSessao()
  if (!podeGerirObra(eu)) return semPermissao()
  const v = responsavelSchema.safeParse(lerForm(formData))
  if (!v.success) return falhaValidacao(v.error)
  if (!podeVerObra(eu, acessoObra(v.data.obraId))) return naoEncontrado('Obra')
  const d = db()
  const perfil = d.perfis.find((p) => p.id === v.data.perfilId && p.ativo)
  // A pessoa tem de ser da mesma empresa (um id de outra empresa é tratado como inexistente).
  if (!perfil || !mesmaEmpresa(eu, perfil)) return { ok: false, erro: 'Pessoa inválida.', campos: { perfilId: ['Pessoa inválida.'] } }
  if (d.obraResponsaveis.some((r) => r.obraId === v.data.obraId && r.perfilId === perfil.id && !r.removidoEm))
    return { ok: false, erro: 'Esta pessoa já é responsável por esta obra.', campos: { perfilId: ['Já é responsável.'] } }

  const r = {
    id: novoId(),
    empresaId: eu.empresaId,
    obraId: v.data.obraId,
    perfilId: perfil.id,
    criadoEm: new Date().toISOString(),
    removidoEm: null,
  }
  d.obraResponsaveis.push(r)
  registarHistorico({
    entidade: 'obra_responsaveis',
    entidadeId: r.id,
    obraId: r.obraId,
    acao: 'criar',
    resumo: `Adicionou ${perfil.nome} como responsável`,
    depois: { perfilId: perfil.id },
    autorId: eu.id,
  })
  revalidatePath('/admin', 'layout')
  return { ok: true, mensagem: 'Responsável adicionado.' }
}

/** Remove um responsável (marca `removidoEm`; nada é apagado). */
export async function removerResponsavel(responsavelId: string) {
  const eu = await exigirSessao()
  if (!podeGerirObra(eu)) return
  const r = db().obraResponsaveis.find((x) => x.id === responsavelId)
  if (!r || r.removidoEm || !mesmaEmpresa(eu, r) || !podeVerObra(eu, acessoObra(r.obraId))) return
  r.removidoEm = new Date().toISOString()
  const nome = db().perfis.find((p) => p.id === r.perfilId)?.nome ?? '—'
  registarHistorico({
    entidade: 'obra_responsaveis',
    entidadeId: r.id,
    obraId: r.obraId,
    acao: 'arquivar',
    resumo: `Removeu ${nome} dos responsáveis`,
    antes: { removidoEm: null },
    depois: { removidoEm: r.removidoEm },
    autorId: eu.id,
  })
  revalidatePath('/admin', 'layout')
}

/**
 * Nova obra criada pela administração, sem passar por orçamento (empresas só com o rastreador).
 * Cria o cliente (ou reutiliza um com o mesmo nome), um projeto mínimo já aprovado, liga a obra a
 * todas as equipas ativas (para os funcionários a verem) e copia as etapas ativas do modelo.
 */
export async function criarObra(_: Resultado | null, formData: FormData): Promise<Resultado> {
  const eu = await exigirSessao()
  if (!eAdmin(eu)) return semPermissao()
  const v = novaObraSchema.safeParse(lerForm(formData))
  if (!v.success) return falhaValidacao(v.error)
  const d = db()
  const codigo = v.data.codigo ?? proximoCodigoObra(eu.empresaId)
  if (d.obras.some((o) => o.empresaId === eu.empresaId && normalizar(o.codigo) === normalizar(codigo)))
    return { ok: false, erro: 'Já existe uma obra com esse código.', campos: { codigo: ['Já existe uma obra com esse código.'] } }

  const agora = new Date().toISOString()
  const nomeCliente = v.data.cliente ?? v.data.titulo
  let cliente = d.clientes.find((c) => c.empresaId === eu.empresaId && normalizar(c.nome) === normalizar(nomeCliente))
  if (!cliente) {
    cliente = { id: novoId(), empresaId: eu.empresaId, nome: nomeCliente, email: null, telefone: null, nif: null }
    d.clientes.push(cliente)
  }
  const obraId = novoId()
  const projetoId = novoId()
  d.projetos.push({
    id: projetoId,
    empresaId: eu.empresaId,
    referencia: codigo,
    titulo: v.data.titulo,
    clienteId: cliente.id,
    morada: v.data.morada,
    estado: 'aprovado',
    valorProposta: v.data.valor,
    responsavelId: eu.id,
    obraId,
    criadoEm: agora,
    atualizadoEm: agora,
  })
  const obra = {
    id: obraId,
    empresaId: eu.empresaId,
    codigo,
    projetoId,
    clienteId: cliente.id,
    titulo: v.data.titulo,
    morada: v.data.morada,
    estado: 'ativa' as const,
    qrToken: novoToken(),
    dataInicio: agora,
    dataPrevistaFim: v.data.dataPrevistaFim,
    valorContratado: v.data.valor,
    criadoEm: agora,
  }
  d.obras.push(obra)
  for (const e of d.equipas.filter((x) => x.empresaId === eu.empresaId && x.ativa))
    d.obraEquipas.push({ empresaId: eu.empresaId, obraId, equipaId: e.id })
  for (const e of d.etapasModelo.filter((x) => x.empresaId === eu.empresaId && x.ativa).sort((a, b) => a.ordem - b.ordem))
    d.obraEtapas.push({
      id: novoId(),
      empresaId: eu.empresaId,
      obraId,
      etapaModeloId: e.id,
      nome: e.nome,
      ordem: e.ordem,
      estado: 'em_curso',
      visivelCliente: e.visivelCliente,
      dataPrevista: null,
      iniciadaEm: agora,
      concluidaEm: null,
      horasPrevistas: null,
    })
  registarHistorico({
    entidade: 'obras',
    entidadeId: obraId,
    obraId,
    acao: 'criar',
    resumo: `Criou a obra ${codigo} — ${v.data.titulo}`,
    depois: obra,
    autorId: eu.id,
  })
  revalidatePath('/admin', 'layout')
  redirect(`/admin/obras/${obraId}`)
}

/** Corrigir os dados da obra e o contacto do cliente. O contacto é do cliente: muda em todas as obras dele. */
export async function alterarDadosObra(_: Resultado | null, formData: FormData): Promise<Resultado> {
  const eu = await exigirSessao()
  if (!podeGerirObra(eu)) return semPermissao()
  const v = dadosObraSchema.safeParse(lerForm(formData))
  if (!v.success) return falhaValidacao(v.error)
  const d = db()
  const obra = d.obras.find((o) => o.id === v.data.obraId)
  if (!obra || !mesmaEmpresa(eu, obra) || !podeVerObra(eu, acessoObra(obra.id))) return naoEncontrado('Obra')
  const antigo = d.clientes.find((c) => c.id === obra.clienteId)
  const mesmoNome = (c: { empresaId: string; nome: string }) =>
    c.empresaId === eu.empresaId && normalizar(c.nome) === normalizar(v.data.cliente)
  let cliente = antigo && mesmoNome(antigo) ? antigo : d.clientes.find(mesmoNome)
  if (!cliente) {
    cliente = { id: novoId(), empresaId: eu.empresaId, nome: v.data.cliente, email: null, telefone: null, nif: null }
    d.clientes.push(cliente)
  }
  const retrato = (c: typeof antigo) => ({
    titulo: obra.titulo,
    morada: obra.morada,
    dataPrevistaFim: obra.dataPrevistaFim,
    cliente: c?.nome ?? null,
    telefone: c?.telefone ?? null,
    email: c?.email ?? null,
  })
  const antes = retrato(antigo)
  // Trocou para um cliente que já existe: os contactos vazios não apagam os que ele já tem.
  const outro = cliente !== antigo
  cliente.nome = v.data.cliente
  cliente.telefone = v.data.telefone ?? (outro ? cliente.telefone : null)
  cliente.email = v.data.email ?? (outro ? cliente.email : null)
  Object.assign(obra, { titulo: v.data.titulo, morada: v.data.morada, clienteId: cliente.id })
  // O dia é o mesmo: mantém a hora que lá estava (não é uma alteração).
  if (v.data.dataPrevistaFim?.slice(0, 10) !== (obra.dataPrevistaFim ? chaveDia(obra.dataPrevistaFim) : undefined))
    obra.dataPrevistaFim = v.data.dataPrevistaFim
  const projeto = d.projetos.find((p) => p.id === obra.projetoId)
  if (projeto) projeto.clienteId = cliente.id
  const mudou = diferencas(antes, retrato(cliente))
  if (!Object.keys(mudou.depois).length) return { ok: true, mensagem: 'Sem alterações.' }
  registarHistorico({
    entidade: 'obras',
    entidadeId: obra.id,
    obraId: obra.id,
    acao: 'alterar',
    resumo: 'Dados da obra atualizados',
    ...mudou,
    autorId: eu.id,
  })
  revalidatePath('/admin', 'layout')
  return { ok: true, mensagem: 'Dados guardados.' }
}

/** Concluir, suspender, reabrir ou arquivar uma obra (administração). Obras concluídas saem do rastreador. */
export async function alterarEstadoObra(_: Resultado | null, formData: FormData): Promise<Resultado> {
  const eu = await exigirSessao()
  if (!eAdmin(eu)) return semPermissao()
  const v = estadoObraSchema.safeParse(lerForm(formData))
  if (!v.success) return falhaValidacao(v.error)
  const obra = db().obras.find((o) => o.id === v.data.obraId)
  if (!obra || !mesmaEmpresa(eu, obra)) return naoEncontrado('Obra')
  if (obra.estado === v.data.estado) return { ok: true }
  const antes = { estado: obra.estado }
  obra.estado = v.data.estado
  registarHistorico({
    entidade: 'obras',
    entidadeId: obra.id,
    obraId: obra.id,
    acao: 'alterar',
    resumo: `Estado da obra: ${antes.estado} → ${obra.estado}`,
    antes,
    depois: { estado: obra.estado },
    autorId: eu.id,
  })
  revalidatePath('/admin', 'layout')
  return { ok: true, mensagem: 'Estado atualizado.' }
}
