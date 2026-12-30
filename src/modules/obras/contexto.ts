import 'server-only'
import { db } from '@/lib/mock/store'

/** A etapa e o elemento escolhidos numa nota ou fotografia são mesmo desta obra (os ids vêm do formulário). */
export function contextoDaObra(v: { obraId: string; obraEtapaId?: string | null; elementoId?: string | null }) {
  const d = db()
  return (
    (!v.obraEtapaId || d.obraEtapas.some((e) => e.id === v.obraEtapaId && e.obraId === v.obraId)) &&
    (!v.elementoId || d.elementos.some((e) => e.id === v.elementoId && e.obraId === v.obraId))
  )
}
