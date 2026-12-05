'use server'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { db, sincronizarDb } from '@/lib/mock/store'
import { usaSupabase } from '@/lib/mock/supabase-loja'
import { verificarPalavraPasse } from '@/lib/supabase/auth'
import { limiteLogin } from '@/lib/tentativas'
import {
  autenticadoresAtivos,
  clienteDoPendente,
  lerPendente,
  limparPendente,
  seguirParaAutenticador,
  usaAutenticador,
  verificarCodigo,
} from '@/lib/supabase/mfa'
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
  const limite = limiteLogin()
  if (limite.bloqueado(email)) return { ok: false, erro: 'Demasiadas tentativas. Espere 15 minutos e tente de novo.' }
  const conta = await verificarPalavraPasse(email, palavraPasse)
  if (!conta) {
    limite.falhou(email)
    return errado
  }
  await sincronizarDb()
  const perfil = db().perfis.find((p) => p.authId === conta.authId && p.ativo)
  if (!perfil || !podeVerArea(perfil.papel, 'painel')) return errado
  limite.acertou(email)
  // Com o autenticador ligado (FL_AUTENTICADOR=1), a palavra-passe não chega: segue para o código.
  if (usaAutenticador()) return seguirParaAutenticador(conta.sessao, perfil.id, destinoSeguro(formData.get('destino')))
  await iniciarSessao(perfil.id)
  redirect(destinoSeguro(formData.get('destino')))
}

/** 2.º passo: o código de 6 dígitos (ou o 1.º código ao ativar o autenticador). */
async function concluirComCodigo(formData: FormData, ativar: boolean): Promise<Resultado> {
  const p = usaAutenticador() ? await lerPendente() : null
  if (!p) redirect('/entrar')
  const sb = await clienteDoPendente(p)
  if (!sb) redirect('/entrar')
  const codigo = String(formData.get('codigo') ?? '')
  const factorId = ativar ? String(formData.get('factorId') ?? '') : (await autenticadoresAtivos(sb))[0]?.id
  if (!factorId || !(await verificarCodigo(sb, factorId, codigo)))
    return { ok: false, erro: 'Código errado. Use o código que está agora na app do autenticador.' }
  await sincronizarDb()
  const perfil = db().perfis.find((x) => x.id === p.perfilId && x.ativo)
  if (!perfil) redirect('/entrar')
  await limparPendente()
  await iniciarSessao(perfil.id)
  redirect(p.destino)
}

export async function entrarComCodigo(_: Resultado | null, formData: FormData) {
  return concluirComCodigo(formData, false)
}

export async function ativarAutenticador(_: Resultado | null, formData: FormData) {
  return concluirComCodigo(formData, true)
}
