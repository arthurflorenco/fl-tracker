/**
 * Idiomas da interface. A escolha de cada pessoa fica num cookie (1 ano); sem escolha, segue o
 * idioma do browser (Accept-Language) se for um destes, senão o padrão.
 * Padrão: inglês (demo do portfólio); o site de produção usa NEXT_PUBLIC_IDIOMA_PADRAO=pt.
 * Alemão = alemão padrão suíço (de-CH: «ss» em vez de «ß», 1'234.5).
 */
export const IDIOMAS = ['en', 'pt', 'de'] as const
export type Idioma = (typeof IDIOMAS)[number]
const padrao = process.env.NEXT_PUBLIC_IDIOMA_PADRAO
export const IDIOMA_PADRAO: Idioma = padrao === 'pt' || padrao === 'de' ? padrao : 'en'
export const COOKIE_IDIOMA = 'fl-idioma'

export const eIdioma = (v: unknown): v is Idioma => (IDIOMAS as readonly unknown[]).includes(v)

/** Locale do Intl para datas e números: inglês europeu (dd/mm/aaaa, €), português de Portugal e alemão da Suíça. */
export const LOCALE: Record<Idioma, string> = { en: 'en-GB', pt: 'pt-PT', de: 'de-CH' }

/** Primeiro idioma suportado de um cabeçalho Accept-Language (ex.: "de-CH,de;q=0.9,en;q=0.8" → 'de'). */
export function idiomaDoBrowser(cabecalho: string | null | undefined): Idioma | null {
  if (!cabecalho) return null
  const pedidos = cabecalho
    .split(',')
    .map((parte) => {
      const [tag, ...params] = parte.trim().split(';')
      const q = params.find((p) => p.trim().startsWith('q='))
      return { base: tag.trim().slice(0, 2).toLowerCase(), q: q ? Number(q.trim().slice(2)) : 1 }
    })
    .filter((p) => p.base && p.q > 0)
    .sort((a, b) => b.q - a.q)
  return pedidos.map((p) => p.base).find(eIdioma) ?? null
}
