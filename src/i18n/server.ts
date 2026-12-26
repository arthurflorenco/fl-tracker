import 'server-only'
import { cache } from 'react'
import { cookies, headers } from 'next/headers'
import { COOKIE_IDIOMA, IDIOMA_PADRAO, eIdioma, idiomaDoBrowser, type Idioma } from './config'
import { formatadores } from './formatar'
import { traduzirMensagem } from './mensagens'
import type { Metadata } from 'next'
import { DICIONARIOS, type Dicionario } from './index'

/**
 * Idioma do pedido: a escolha da pessoa (cookie `fl-idioma`); senão o do browser quando é português ou
 * alemão; senão o padrão do site. Um browser em inglês fica no padrão (muitos telemóveis estão em inglês
 * e no site da BLM todos devem continuar a ver português).
 */
export const getIdioma = cache(async (): Promise<Idioma> => {
  const v = (await cookies()).get(COOKIE_IDIOMA)?.value
  if (eIdioma(v)) return v
  const browser = idiomaDoBrowser((await headers()).get('accept-language'))
  return browser && browser !== 'en' ? browser : IDIOMA_PADRAO
})

/** Textos (`t`), formatadores (`f`) e tradutor de mensagens (`msg`) do idioma do pedido. */
export async function getI18n() {
  const idioma = await getIdioma()
  return { idioma, t: DICIONARIOS[idioma], f: formatadores(idioma), msg: (texto: string) => traduzirMensagem(texto, idioma) }
}

/** `export const generateMetadata = tituloDaPagina('obras')` — título do separador do browser no idioma certo. */
export const tituloDaPagina = (chave: keyof Dicionario['titulos']) => async (): Promise<Metadata> => ({
  title: (await getI18n()).t.titulos[chave],
})
