'use server'
import { revalidatePath } from 'next/cache'
import { db, novoId, sincronizarDb } from '@/lib/mock/store'
import { redirect } from 'next/navigation'
import { exigirSessao, iniciarSessao } from '@/lib/session'
import { eAdmin, mesmaEmpresa } from '@/lib/permissions'
import { falhaValidacao, lerForm, semPermissao, type Resultado } from '@/lib/acao'
import { registarHistorico } from '@/modules/auditoria/registar'
import { perfilDoConvite } from './queries'
import { alterarPessoaSchema, CONVITE_DIAS, convidarSchema, novoUtilizadorSchema } from './schema'

/** Cada pessoa tem conta própria. Nunca contas partilhadas. Com Supabase: convite por email. */
export async function criarUtilizador(_: Resultado | null, formData: FormData): Promise<Resultado> {
  const eu = await exigirSessao()
  if (!eAdmin(eu)) return semPermissao()
  const v = novoUtilizadorSchema.safeParse(lerForm(formData))
  if (!v.success) return falhaValidacao(v.error)
  const d = db()
  if (d.perfis.some((p) => p.email.toLowerCase() === v.data.email.toLowerCase()))
    return { ok: false, erro: 'Já existe um utilizador com este email.', campos: { email: ['Email repetido.'] } }
  if (
    v.data.equipaId &&
    !mesmaEmpresa(
      eu,
      d.equipas.find((e) => e.id === v.data.equipaId),
    )
  )
    return { ok: false, erro: 'Equipa inválida.', campos: { equipaId: ['Equipa inválida.'] } }
  const perfil = { id: novoId(), empresaId: eu.empresaId, ...v.data, ativo: true, criadoEm: new Date().toISOString() }
  d.perfis.push(perfil)
  registarHistorico({
    entidade: 'perfis',
    entidadeId: perfil.id,
    acao: 'criar',
    resumo: `Criou o utilizador ${perfil.nome}`,
    depois: perfil,
    autorId: eu.id,
  })
  revalidatePath('/admin/utilizadores')
  return { ok: true, mensagem: 'Utilizador adicionado.' }
}

/** Desativar em vez de apagar: o histórico continua a apontar para a pessoa. */
export async function alternarUtilizadorAtivo(perfilId: string) {
  const eu = await exigirSessao()
  if (!eAdmin(eu) || perfilId === eu.id) return
  const p = db().perfis.find((x) => x.id === perfilId)
  if (!p || !mesmaEmpresa(eu, p)) return
  p.ativo = !p.ativo
  registarHistorico({
    entidade: 'perfis',
    entidadeId: p.id,
    acao: 'alterar',
    resumo: `${p.ativo ? 'Reativou' : 'Desativou'} ${p.nome}`,
    antes: { ativo: !p.ativo },
    depois: { ativo: p.ativo },
    autorId: eu.id,
  })
  revalidatePath('/admin/utilizadores')
}

const emailRepetido = (perfilId: string, email: string) =>
  db().perfis.some((p) => p.id !== perfilId && p.email.toLowerCase() === email.toLowerCase())

/** Corrigir nome, email e papel (ex.: pessoas importadas sem email). Só a administração. */
export async function alterarPessoa(_: Resultado | null, formData: FormData): Promise<Resultado> {
  const eu = await exigirSessao()
  if (!eAdmin(eu)) return semPermissao()
  const v = alterarPessoaSchema.safeParse(lerForm(formData))
  if (!v.success) return falhaValidacao(v.error)
  const p = db().perfis.find((x) => x.id === v.data.perfilId)
  if (!p || !mesmaEmpresa(eu, p)) return semPermissao()
  if (emailRepetido(p.id, v.data.email))
    return { ok: false, erro: 'Já existe um utilizador com este email.', campos: { email: ['Email repetido.'] } }
  // Ninguém se tira a si próprio da administração (a empresa ficava sem ninguém para gerir).
  if (p.id === eu.id && v.data.papel !== 'admin') return { ok: false, erro: 'Não pode tirar-se a si próprio da administração.' }
  const antes = { nome: p.nome, email: p.email, papel: p.papel }
  Object.assign(p, { nome: v.data.nome, email: v.data.email, papel: v.data.papel })
  registarHistorico({
    entidade: 'perfis',
    entidadeId: p.id,
    acao: 'alterar',
    resumo: `Alterou ${p.nome}`,
    antes,
    depois: { nome: p.nome, email: p.email, papel: p.papel },
    autorId: eu.id,
  })
  revalidatePath('/admin/utilizadores')
  return { ok: true, mensagem: 'Pessoa atualizada.' }
}

/**
 * Convida a pessoa: grava o email e gera um link de uso único (/convite/<token>, 7 dias), que a
 * administração envia por WhatsApp ou email. Com Supabase: `auth.admin.inviteUserByEmail`.
 */
export async function convidarPessoa(_: Resultado | null, formData: FormData): Promise<Resultado> {
  const eu = await exigirSessao()
  if (!eAdmin(eu)) return semPermissao()
  const v = convidarSchema.safeParse(lerForm(formData))
  if (!v.success) return falhaValidacao(v.error)
  const p = db().perfis.find((x) => x.id === v.data.perfilId)
  if (!p || !mesmaEmpresa(eu, p) || !p.ativo) return semPermissao()
  if (emailRepetido(p.id, v.data.email))
    return { ok: false, erro: 'Já existe um utilizador com este email.', campos: { email: ['Email repetido.'] } }
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  p.email = v.data.email
  p.conviteToken = Buffer.from(bytes).toString('base64url')
  p.conviteExpiraEm = new Date(Date.now() + CONVITE_DIAS * 86_400_000).toISOString()
  p.conviteAceiteEm = null
  registarHistorico({
    entidade: 'perfis',
    entidadeId: p.id,
    acao: 'alterar',
    resumo: `Convidou ${p.nome} (${p.email})`,
    depois: { email: p.email, conviteExpiraEm: p.conviteExpiraEm },
    autorId: eu.id,
  })
  revalidatePath('/admin/utilizadores')
  return { ok: true, mensagem: 'Convite criado. Copie o link e envie-o à pessoa.' }
}

/** A pessoa abre o link e entra: o convite fica gasto (uso único) e a sessão começa. */
export async function aceitarConvite(formData: FormData) {
  const token = String(formData.get('token') ?? '')
  await sincronizarDb()
  const valido = perfilDoConvite(token)
  if (!valido) redirect(`/convite/${encodeURIComponent(token)}`)
  const p = db().perfis.find((x) => x.id === valido.id)!
  p.conviteToken = null
  p.conviteAceiteEm = new Date().toISOString()
  registarHistorico({
    entidade: 'perfis',
    entidadeId: p.id,
    acao: 'alterar',
    resumo: `${p.nome} aceitou o convite`,
    depois: { conviteAceiteEm: p.conviteAceiteEm },
    autorId: p.id,
  })
  await iniciarSessao(p.id)
  redirect('/admin')
}
