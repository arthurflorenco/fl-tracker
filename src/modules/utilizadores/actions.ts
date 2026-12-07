'use server'
import { revalidatePath } from 'next/cache'
import { db, novoId, sincronizarDb } from '@/lib/mock/store'
import { redirect } from 'next/navigation'
import { exigirSessao, iniciarSessao } from '@/lib/session'
import { eAdmin, mesmaEmpresa } from '@/lib/permissions'
import { falhaValidacao, lerForm, semPermissao, type Resultado } from '@/lib/acao'
import { registarHistorico } from '@/modules/auditoria/registar'
import { usaSupabase } from '@/lib/mock/supabase-loja'
import {
  alterarEmailDaConta,
  definirPalavraPasse,
  PALAVRA_PASSE_MIN,
  reporAutenticadores,
  verificarPalavraPasse,
} from '@/lib/supabase/auth'
import { seguirParaAutenticador, usaAutenticador } from '@/lib/supabase/mfa'
import { enviarEmail } from '@/lib/email'
import { IDIOMA_PADRAO } from '@/i18n/config'
import { urlBase } from '@/modules/qr/qr'
import { emailConvite } from './email-convite'
import { perfilDoConvite } from './queries'
import { alterarPessoaSchema, CONVITE_DIAS, convidarSchema, novoUtilizadorSchema, semEmail } from './schema'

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
  // Quem já tem conta entra com o email: a conta (Supabase Auth) muda primeiro.
  if (usaSupabase() && p.authId && p.email.toLowerCase() !== v.data.email.toLowerCase()) {
    try {
      await alterarEmailDaConta(p.authId, v.data.email)
    } catch {
      return { ok: false, erro: 'Não foi possível mudar o email da conta. Tente de novo.' }
    }
  }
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
 * Convida a pessoa: grava o email, gera um link de uso único (/convite/<token>, 7 dias) e envia-o
 * por email (lib/email.ts). O link fica também visível para copiar (ex.: WhatsApp) — e é o caminho
 * quando o email não sai (sem configuração ou erro do serviço).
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
  const empresa = db().empresas.find((e) => e.id === eu.empresaId)?.nome ?? ''
  const conteudo = emailConvite({
    idioma: IDIOMA_PADRAO,
    nome: p.nome,
    quem: eu.nome,
    empresa,
    link: `${await urlBase()}/convite/${p.conviteToken}`,
    dias: CONVITE_DIAS,
  })
  const envio = await enviarEmail({ para: p.email, ...conteudo, responderPara: semEmail(eu.email) ? null : eu.email })
  if (!envio.enviado) console.error('[convite] email não enviado:', envio.erro)
  registarHistorico({
    entidade: 'perfis',
    entidadeId: p.id,
    acao: 'alterar',
    resumo: `Convidou ${p.nome} (${p.email})${envio.enviado ? ' — email enviado' : ' — email não enviado'}`,
    depois: { email: p.email, conviteExpiraEm: p.conviteExpiraEm, emailEnviado: envio.enviado },
    autorId: eu.id,
  })
  revalidatePath('/admin/utilizadores')
  return envio.enviado
    ? { ok: true, mensagem: 'Convite enviado por email.' }
    : { ok: true, mensagem: 'Convite criado, mas o email não foi enviado. Copie o link e envie-o à pessoa.' }
}

/**
 * A pessoa abre o link e entra: o convite fica gasto (uso único) e a sessão começa.
 * Em produção escolhe também a palavra-passe (o mesmo link serve para a repor).
 */
export async function aceitarConvite(formData: FormData) {
  const token = String(formData.get('token') ?? '')
  const voltar = (erro: string) => redirect(`/convite/${encodeURIComponent(token)}?erro=${erro}`)
  await sincronizarDb()
  const valido = perfilDoConvite(token)
  if (!valido) redirect(`/convite/${encodeURIComponent(token)}`)
  const p = db().perfis.find((x) => x.id === valido.id)!
  if (usaSupabase()) {
    // Pessoas importadas sem email (…@local.invalid): escrevem-no aqui, uma vez.
    if (semEmail(p.email)) {
      const email = String(formData.get('email') ?? '')
        .trim()
        .toLowerCase()
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || semEmail(email) || emailRepetido(p.id, email)) voltar('email')
      p.email = email
    }
    const senha = String(formData.get('palavraPasse') ?? '')
    if (senha.length < PALAVRA_PASSE_MIN) voltar('curta')
    if (senha !== String(formData.get('repetir') ?? '')) voltar('diferentes')
    let authId: string | null = null
    try {
      authId = await definirPalavraPasse(p.authId, p.email, senha)
    } catch (e) {
      console.error('[convite] conta não criada:', e)
    }
    if (!authId) voltar('falhou')
    p.authId = authId
  }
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
  if (usaSupabase() && usaAutenticador()) {
    // Conta criada: entra com a palavra-passe e segue para ativar o autenticador.
    const conta = await verificarPalavraPasse(p.email, String(formData.get('palavraPasse') ?? ''))
    if (!conta) redirect('/entrar')
    await seguirParaAutenticador(conta.sessao, p.id, '/admin')
  }
  await iniciarSessao(p.id)
  redirect('/admin')
}

/** Telemóvel perdido ou trocado: apaga o autenticador da pessoa; no próximo login ativa um novo. Só a administração. */
export async function reporAutenticador(_: Resultado | null, formData: FormData): Promise<Resultado> {
  const eu = await exigirSessao()
  if (!eAdmin(eu)) return semPermissao()
  const p = db().perfis.find((x) => x.id === String(formData.get('perfilId') ?? ''))
  if (!p || !mesmaEmpresa(eu, p)) return semPermissao()
  if (!usaSupabase() || !usaAutenticador() || !p.authId) return { ok: false, erro: 'Esta pessoa ainda não tem conta.' }
  try {
    await reporAutenticadores(p.authId)
  } catch {
    return { ok: false, erro: 'Não foi possível repor o autenticador. Tente de novo.' }
  }
  registarHistorico({
    entidade: 'perfis',
    entidadeId: p.id,
    acao: 'alterar',
    resumo: `Repôs o autenticador de ${p.nome}`,
    autorId: eu.id,
  })
  return { ok: true, mensagem: 'Autenticador reposto. No próximo login, a pessoa ativa um novo.' }
}
