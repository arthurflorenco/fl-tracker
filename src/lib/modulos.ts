/**
 * Ligar/desligar partes da app por empresa (ex.: uma empresa começa só com o rastreador
 * de tempo e liga projetos/QR/financeiro mais tarde). Regra pura + guarda de página.
 * Um módulo desligado não aparece no menu e as suas páginas respondem 404.
 */
import 'server-only'
import { notFound } from 'next/navigation'
import type { Empresa, Modulo } from '@/modules/empresas/schema'
import { empresaPorId } from '@/modules/empresas/queries'
import type { Perfil } from '@/modules/utilizadores/schema'
import { moduloLigado } from './modulos-regra'

export { moduloLigado }

/** O módulo está ligado para a empresa desta pessoa? */
export const temModulo = (perfil: Pick<Perfil, 'empresaId'>, modulo: Modulo) => moduloLigado(empresaPorId(perfil.empresaId), modulo)

/** Para páginas: 404 se o módulo estiver desligado. */
export function exigirModulo(perfil: Pick<Perfil, 'empresaId'>, modulo: Modulo) {
  if (!temModulo(perfil, modulo)) notFound()
}

/**
 * QR Code das obras: com o módulo "qr" (modo tablet por obra) ou em empresas só com o rastreador
 * (sem "painel"), onde o QR escolhe a obra do dia no ecrã de registar.
 */
export const usaQrObras = (perfil: Pick<Perfil, 'empresaId'>) => temModulo(perfil, 'qr') || !temModulo(perfil, 'painel')

/** Destino de uma obra lida por QR: modo tablet da obra (módulo "qr") ou o rastreador com a obra escolhida. */
export const destinoRegistoObra = (perfil: Pick<Perfil, 'empresaId'>, obraId: string) =>
  temModulo(perfil, 'qr') ? `/admin/obras/${obraId}/registar` : `/admin/registar?obra=${obraId}`

export type { Empresa, Modulo }
