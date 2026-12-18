'use server'
import { revalidatePath } from 'next/cache'
import { db, novoId } from '@/lib/mock/store'
import { exigirSessao } from '@/lib/session'
import { eAdmin, mesmaEmpresa } from '@/lib/permissions'
import { falhaValidacao, lerForm, naoEncontrado, semPermissao, type Resultado } from '@/lib/acao'
import { registarHistorico } from '@/modules/auditoria/registar'
import { movimentoSchema, podeAlterarMovimento, registarHorasUsadasSchema, type MovimentoHoras } from './schema'

/* Banco de horas: o funcionário marca horas que gozou em folga (só as suas); a administração marca
   folga ou pagas para qualquer pessoa da empresa e pode anular/repor. Nunca se apaga nada. */


export async function registarHorasUsadas(_: Resultado | null, formData: FormData): Promise<Resultado> {
  const eu = await exigirSessao()
  const v = registarHorasUsadasSchema.safeParse(lerForm(formData))
  if (!v.success) return falhaValidacao(v.error)
  const pessoa = db().perfis.find((p) => p.id === v.data.perfilId)
  if (!pessoa || !mesmaEmpresa(eu, pessoa)) return naoEncontrado()
  if (!eAdmin(eu) && (pessoa.id !== eu.id || v.data.tipo !== 'folga')) return semPermissao()

  const m: MovimentoHoras = {
    id: novoId(),
    empresaId: eu.empresaId,
    perfilId: pessoa.id,
    dia: v.data.dia,
    minutos: v.data.minutos,
    tipo: v.data.tipo,
    nota: v.data.nota,
    criadoPor: eu.id,
    criadoEm: new Date().toISOString(),
    anuladoEm: null,
    anuladoPor: null,
  }
  db().movimentosHoras.push(m)
  registarHistorico({
    entidade: 'movimentos_horas',
    entidadeId: m.id,
    acao: 'criar',
    resumo: `Marcou ${m.minutos / 60} h usadas (${m.tipo}) de ${pessoa.nome} em ${m.dia}`,
    depois: m,
    autorId: eu.id,
  })
  revalidatePath('/admin/horas')
  return { ok: true, mensagem: 'Horas usadas registadas.' }
}

async function mudarAnulacao(formData: FormData, anular: boolean): Promise<Resultado> {
  const eu = await exigirSessao()
  const v = movimentoSchema.safeParse(lerForm(formData))
  if (!v.success) return falhaValidacao(v.error)
  const m = db().movimentosHoras.find((x) => x.id === v.data.movimentoId)
  if (!m || !mesmaEmpresa(eu, m)) return naoEncontrado()
  if (!podeAlterarMovimento(eu, m))
    return eAdmin(eu) ? semPermissao() : { ok: false, erro: 'Já passaram 24 horas: só a administração pode alterar.' }
  if (!!m.anuladoEm === anular) return { ok: true }
  const antes = { anuladoEm: m.anuladoEm, anuladoPor: m.anuladoPor }
  m.anuladoEm = anular ? new Date().toISOString() : null
  m.anuladoPor = anular ? eu.id : null
  registarHistorico({
    entidade: 'movimentos_horas',
    entidadeId: m.id,
    acao: anular ? 'arquivar' : 'alterar',
    resumo: `${anular ? 'Anulou' : 'Repôs'} ${m.minutos / 60} h usadas (${m.tipo}) de ${m.dia}`,
    antes,
    depois: { anuladoEm: m.anuladoEm, anuladoPor: m.anuladoPor },
    autorId: eu.id,
  })
  revalidatePath('/admin/horas')
  return { ok: true, mensagem: anular ? 'Marcação anulada.' : 'Marcação reposta.' }
}

export async function anularHorasUsadas(_: Resultado | null, formData: FormData) {
  return mudarAnulacao(formData, true)
}

export async function reporHorasUsadas(_: Resultado | null, formData: FormData) {
  return mudarAnulacao(formData, false)
}
