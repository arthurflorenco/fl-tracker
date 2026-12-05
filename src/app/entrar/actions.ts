'use server'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { db, sincronizarDb } from '@/lib/mock/store'
import { usaSupabase } from '@/lib/mock/supabase-loja'
import { verificarPalavraPasse } from '@/lib/supabase/auth'
import type { Resultado } from '@/lib/acao'
import { COOKIE_SESSAO, iniciarSessao } from '@/lib/session'
import { destinoSeguro } from '@/lib/assinatura'
import { podeVerArea } from '@/lib/permissions'

/** DEMONSTRAÇÃO: entra como o perfil escolhido. Substituir por Supabase Auth (email + palavra-passe / link mágico). */
export async function entrar(formData: FormData) {
  if (usaSupabase()) redirect('/entrar') // em produção não se escolhe pessoa
  const id = String(formData.get('perfilId') ?? '')
  const perfil = db().perfis.find((p) => p.id === id && p.ativo)
  if (!perfil || !podeVerArea(perfil.papel, 'painel')) redirect('/entrar')
  await iniciarSessao(perfil.id)
  redirect(destinoSeguro(formData.get('destino')))
}

export async function sair() {
  ;(await cookies()).delete(COOKIE_SESSAO)
  redirect('/entrar')
}

/**
 * Produção: email + palavra-passe. O Supabase Auth confirma a palavra-passe; a sessão é o cookie
 * assinado da app, ligado ao perfil (authId). A mensagem de erro é sempre a mesma (não revela
 * se o email existe).
 */
export async function entrarComEmail(_: Resultado | null, formData: FormData): Promise<Resultado> {
  const email = String(formData.get('email') ?? '').trim()
  const palavraPasse = String(formData.get('palavraPasse') ?? '')
  const errado: Resultado = { ok: false, erro: 'Email ou palavra-passe errados.' }
  if (!usaSupabase() || !email || !palavraPasse) return errado
  const authId = await verificarPalavraPasse(email, palavraPasse)
  if (!authId) return errado
  await sincronizarDb()
  const perfil = db().perfis.find((p) => p.authId === authId && p.ativo)
  if (!perfil || !podeVerArea(perfil.papel, 'painel')) return errado
  await iniciarSessao(perfil.id)
  redirect(destinoSeguro(formData.get('destino')))
}
