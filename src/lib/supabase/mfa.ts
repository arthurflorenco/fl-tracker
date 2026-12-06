/**
 * Autenticador (código de 6 dígitos, TOTP) com a MFA nativa do Supabase Auth.
 *
 * Fluxo: palavra-passe certa → "passo pendente" (cookie httpOnly CIFRADO, 10 min, com os tokens
 * da sessão do Supabase) → /entrar/codigo (já tem autenticador) ou /entrar/autenticador
 * (ativar: QR + 1.º código) → código certo → cookie de sessão da app (lib/session.ts).
 * Os segredos do autenticador ficam no Supabase; a app nunca os guarda.
 *
 * DESLIGADO por defeito (o cliente prefere entrar só com email + palavra-passe).
 * Liga-se com FL_AUTENTICADOR=1.
 */
import 'server-only'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { segredoSessao } from '@/lib/assinatura'
import { cifrar, decifrar } from '@/lib/cifra'

export const usaAutenticador = () => process.env.FL_AUTENTICADOR === '1'

const COOKIE = 'fl-2fa'
const USO = 'fl-2fa'
const VALIDADE_MS = 10 * 60_000

export interface Pendente {
  perfilId: string
  at: string // access token (válido 1 h; não roda, ao contrário do refresh token)
  rt: string
  destino: string
  exp: number
}
export interface SessaoSupabase {
  access_token: string
  refresh_token: string
}

export async function lerPendente(): Promise<Pendente | null> {
  const p = decifrar<Pendente>((await cookies()).get(COOKIE)?.value, segredoSessao(), USO)
  return p && p.exp > Date.now() ? p : null
}

export async function limparPendente() {
  ;(await cookies()).delete(COOKIE)
}

/** Cliente do Supabase com a sessão (ainda só com palavra-passe) do passo pendente. */
export async function clienteDoPendente(p: Pendente): Promise<SupabaseClient | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !chave) return null
  const sb = createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } })
  const { error } = await sb.auth.setSession({ access_token: p.at, refresh_token: p.rt })
  return error ? null : sb
}

/** Fatores TOTP já ativados (verificados) desta conta. */
export async function autenticadoresAtivos(sb: SupabaseClient) {
  const { data } = await sb.auth.mfa.listFactors()
  return (data?.all ?? []).filter((f) => f.factor_type === 'totp' && f.status === 'verified')
}

/** Palavra-passe certa: guarda o passo pendente e segue para o código (ou para ativar o autenticador). */
export async function seguirParaAutenticador(sessao: SessaoSupabase, perfilId: string, destino: string): Promise<never> {
  const p: Pendente = { perfilId, at: sessao.access_token, rt: sessao.refresh_token, destino, exp: Date.now() + VALIDADE_MS }
  ;(await cookies()).set(COOKIE, cifrar(p, segredoSessao(), USO), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: VALIDADE_MS / 1000,
  })
  const sb = await clienteDoPendente(p)
  const ativos = sb ? await autenticadoresAtivos(sb) : []
  redirect(ativos.length ? '/entrar/codigo' : '/entrar/autenticador')
}

/** Verifica o código de 6 dígitos num fator. */
export async function verificarCodigo(sb: SupabaseClient, factorId: string, codigo: string) {
  const code = codigo.replace(/\D/g, '')
  if (code.length !== 6) return false
  const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code })
  return !error
}
