import 'server-only'
import { db } from '@/lib/mock/store'

export function fotografiasDaObra(obraId: string) {
  const d = db()
  return d.fotografias
    .filter((f) => f.obraId === obraId && !f.arquivadoEm)
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
    .map((f) => ({
      ...f,
      autor: d.perfis.find((p) => p.id === f.autorId) ?? null,
      elemento: d.elementos.find((e) => e.id === f.elementoId) ?? null,
    }))
}

/** Sem verificação de acesso: quem chama confirma `podeVerObra`. */
export const fotografiaPorId = (id: string) => db().fotografias.find((f) => f.id === id && !f.arquivadoEm) ?? null

/** A fotografia mais recente de cada obra (capa dos cartões), numa só passagem. */
export function capasDasObras(): Record<string, string> {
  const capas: Record<string, { id: string; criadoEm: string }> = {}
  for (const f of db().fotografias) if (!f.arquivadoEm && (!capas[f.obraId] || f.criadoEm > capas[f.obraId].criadoEm)) capas[f.obraId] = f
  return Object.fromEntries(Object.entries(capas).map(([obraId, f]) => [obraId, f.id]))
}
