import 'server-only'
import { db } from '@/lib/mock/store'

export const etapasModelo = (empresaId: string) =>
  db()
    .etapasModelo.filter((e) => e.empresaId === empresaId)
    .sort((a, b) => a.ordem - b.ordem)
export const atividadesDe = (etapaModeloId: string) => db().atividades.filter((a) => a.etapaModeloId === etapaModeloId && a.ativa)
export const etapasDaObra = (obraId: string) =>
  db()
    .obraEtapas.filter((e) => e.obraId === obraId)
    .sort((a, b) => a.ordem - b.ordem)
export const atividadePorId = (id: string | null) => (id ? (db().atividades.find((a) => a.id === id) ?? null) : null)
export const obraEtapaPorId = (id: string | null) => (id ? (db().obraEtapas.find((e) => e.id === id) ?? null) : null)

/** Atividades agrupadas por etapa da obra — para o seletor do modo registo. */
export function atividadesPorObraEtapa(obraId: string) {
  return Object.fromEntries(etapasDaObra(obraId).map((oe) => [oe.id, atividadesDe(oe.etapaModeloId)]))
}

/** Para cada obra: etapaModeloId → id da etapa nessa obra (onde cai cada tarefa do rastreador). */
export function obraEtapasDasObras(obraIds: string[]) {
  const ids = new Set(obraIds)
  const out: Record<string, Record<string, string>> = {}
  for (const e of db().obraEtapas) if (ids.has(e.obraId)) (out[e.obraId] ??= {})[e.etapaModeloId] = e.id
  return out
}
