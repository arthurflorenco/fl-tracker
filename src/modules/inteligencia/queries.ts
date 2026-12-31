import 'server-only'
import type { Idioma } from '@/i18n/config'
import { db } from '@/lib/mock/store'
import { comNomes, conteudoSchema, DESTINOS, HREF_DESTINO, type Destino } from './schema'

export const analisesDe = (empresaId: string) => db().analises.filter((a) => a.empresaId === empresaId)

/** A análise a mostrar: a mais recente no idioma da pessoa; se não houver, a mais recente de todas. Já com os nomes das obras. */
export function ultimaAnalise(empresaId: string, idioma: Idioma) {
  const feitas = analisesDe(empresaId)
    .filter((a) => a.estado === 'feita')
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
  const a = feitas.find((x) => x.idioma === idioma) ?? feitas[0]
  const c = conteudoSchema.safeParse(a?.conteudo).data
  if (!a || !c) return null
  const obras = a.obras.map((id) => db().obras.find((o) => o.id === id && o.empresaId === empresaId) ?? null)
  const nomes = obras.map((o) => o?.titulo ?? null)
  return {
    idioma: a.idioma,
    criadoEm: a.criadoEm,
    resumo: comNomes(c.resumo, nomes),
    dicas: c.dicas.map((x) => {
      const n = /^O(\d+)$/.exec(x.destino)
      const obra = n ? obras[Number(n[1]) - 1] : null
      const pagina: Destino = DESTINOS.find((p) => p === x.destino) ?? 'obras'
      return {
        titulo: comNomes(x.titulo, nomes),
        porque: comNomes(x.porque, nomes),
        acao: comNomes(x.acao, nomes),
        pagina: obra ? null : pagina,
        href: obra ? `/admin/obras/${obra.id}` : HREF_DESTINO[pagina],
      }
    }),
  }
}
export type AnaliseParaVer = NonNullable<ReturnType<typeof ultimaAnalise>>
