/**
 * Palavras-passe guardadas no Supabase Auth (produção, FL_ARMAZENAMENTO=supabase).
 *
 * O Supabase só confirma "este email + esta palavra-passe são válidos" e devolve o id da conta
 * (auth.users). A sessão continua a ser o cookie assinado da app (lib/session.ts), ligado ao
 * perfil pelo campo `authId`. Assim não há tokens para renovar e desativar a pessoa corta o acesso.
 */
import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const sem = { auth: { persistSession: false, autoRefreshToken: false } }
let admin: SupabaseClient | undefined

function clienteAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !chave) throw new Error('Supabase não configurado (.env.local).')
  return (admin ??= createClient(url, chave, sem))
}

function clientePublico() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !chave) throw new Error('Supabase não configurado (.env.local).')
  return createClient(url, chave, sem)
}

export const PALAVRA_PASSE_MIN = 8

/** Email + palavra-passe certos → conta (auth.users) e sessão do Supabase para o passo do autenticador. Errados → null. */
export async function verificarPalavraPasse(email: string, palavraPasse: string) {
  const { data, error } = await clientePublico().auth.signInWithPassword({ email: email.trim().toLowerCase(), password: palavraPasse })
  if (error || !data.user || !data.session) return null
  return { authId: data.user.id, sessao: { access_token: data.session.access_token, refresh_token: data.session.refresh_token } }
}

/** Remove os autenticadores da conta (telemóvel perdido): no próximo login a pessoa ativa um novo. */
export async function reporAutenticadores(authId: string) {
  const sb = clienteAdmin()
  const { data, error } = await sb.auth.admin.mfa.listFactors({ userId: authId })
  if (error) throw new Error(error.message)
  for (const f of data.factors) {
    const r = await sb.auth.admin.mfa.deleteFactor({ id: f.id, userId: authId })
    if (r.error) throw new Error(r.error.message)
  }
  return data.factors.length
}

async function contaPorEmail(email: string) {
  const sb = clienteAdmin()
  for (let page = 1; page < 50; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 })
    if (error) throw new Error(error.message)
    const u = data.users.find((x) => x.email?.toLowerCase() === email)
    if (u) return u.id
    if (data.users.length < 200) return null
  }
  return null
}

/**
 * Cria a conta (ou troca a palavra-passe, se já existir) e devolve o id. Usado ao aceitar um
 * convite: o mesmo link serve para o primeiro acesso e para "esqueci-me da palavra-passe".
 */
export async function definirPalavraPasse(authId: string | null | undefined, email: string, palavraPasse: string) {
  const sb = clienteAdmin()
  const mail = email.trim().toLowerCase()
  const atualizar = async (id: string) => {
    const { error } = await sb.auth.admin.updateUserById(id, { email: mail, password: palavraPasse, email_confirm: true })
    if (error) throw new Error(error.message)
    return id
  }
  if (authId) return atualizar(authId)
  const { data, error } = await sb.auth.admin.createUser({ email: mail, password: palavraPasse, email_confirm: true })
  if (!error && data.user) return data.user.id
  const existente = await contaPorEmail(mail)
  if (existente) return atualizar(existente)
  throw new Error(error?.message ?? 'Não foi possível criar a conta.')
}

/** Mantém o email da conta igual ao do perfil (quando a administração o corrige). */
export async function alterarEmailDaConta(authId: string, email: string) {
  const { error } = await clienteAdmin().auth.admin.updateUserById(authId, { email: email.trim().toLowerCase(), email_confirm: true })
  if (error) throw new Error(error.message)
}
