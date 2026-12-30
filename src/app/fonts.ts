// As letras do website, servidas pela própria app (sem pedidos à internet na construção):
// Geist (pacote `geist`) no texto; Oxanium (SIL Open Font License) nos títulos e nos números grandes.
import localFont from 'next/font/local'
export { GeistSans as fonteSans } from 'geist/font/sans'
export const fonteTitulo = localFont({ src: './oxanium.woff2', weight: '200 800', variable: '--font-oxanium', display: 'swap' })
