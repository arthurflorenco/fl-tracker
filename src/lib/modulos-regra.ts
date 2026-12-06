import type { Empresa, Modulo } from '@/modules/empresas/schema'

/** Regra pura (testável, também usada no cliente): empresa sem registo = nada ligado. */
export const moduloLigado = (empresa: Pick<Empresa, 'modulos'> | null | undefined, modulo: Modulo) =>
  !!empresa && empresa.modulos.includes(modulo)
