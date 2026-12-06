/**
 * Idiomas da interface. A escolha de cada pessoa fica num cookie (1 ano).
 * Padrão: inglês (demo do portfólio); o site de produção usa NEXT_PUBLIC_IDIOMA_PADRAO=pt.
 */
export const IDIOMAS = ['en', 'pt'] as const
export type Idioma = (typeof IDIOMAS)[number]
export const IDIOMA_PADRAO: Idioma = process.env.NEXT_PUBLIC_IDIOMA_PADRAO === 'pt' ? 'pt' : 'en'
export const COOKIE_IDIOMA = 'fl-idioma'

export const eIdioma = (v: unknown): v is Idioma => (IDIOMAS as readonly unknown[]).includes(v)

/** Locale do Intl para datas e números: inglês europeu (dd/mm/aaaa, €) e português de Portugal. */
export const LOCALE: Record<Idioma, string> = { en: 'en-GB', pt: 'pt-PT' }
