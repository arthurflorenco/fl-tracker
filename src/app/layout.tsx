import type { Metadata, Viewport } from 'next'
import './globals.css'
import { fonteTitulo, fonteSans } from './fonts'
import { cn } from '@/lib/utils'
import { ThemeProvider } from '@/lib/theme'
import { MODO_DEMO } from '@/lib/demo'
import { getSessao } from '@/lib/session'
import { FaixaDemo } from '@/components/guia/FaixaDemo'
import { Fundo } from '@/components/layout/Fundo'
import { Guia } from '@/components/guia/Guia'
import { IdiomaProvider } from '@/i18n/client'
import { AvisoProvider } from '@/components/ui/Aviso'
import { getI18n } from '@/i18n/server'
import { LOCALE } from '@/i18n/config'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return {
    title: { default: 'FL Tracker', template: '%s · FL Tracker' },
    description: t.meta.descricao,
    applicationName: 'FL Tracker',
    appleWebApp: { capable: true, title: 'FL Tracker', statusBarStyle: 'black-translucent' },
    robots: { index: false, follow: false },
  }
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#EFEDEA' },
    { media: '(prefers-color-scheme: dark)', color: '#14110F' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

// Anti-flash: aplica o tema antes de o React hidratar. Por defeito segue o dispositivo
// (prefers-color-scheme); escolha manual em `fl-tema` (ver lib/theme.tsx). A chave antiga
// `fl-theme` (antes o claro era fixo) é apagada, para todos passarem a seguir o dispositivo.
const themeScript = `(function(){var d=document.documentElement;try{localStorage.removeItem('fl-theme');var s=localStorage.getItem('fl-tema');var e=s==='escuro'||(s!=='claro'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);d.setAttribute('data-theme',e?'dark':'light');}catch(x){d.setAttribute('data-theme','light');}})()`

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const sessao = MODO_DEMO ? await getSessao() : null
  const { idioma } = await getI18n()
  return (
    <html
      lang={LOCALE[idioma]}
      data-theme="light"
      className={cn('font-sans', fonteSans.variable, fonteTitulo.variable)}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <IdiomaProvider idioma={idioma}>
          <ThemeProvider>
            <AvisoProvider>
              <Fundo />
              {MODO_DEMO && <FaixaDemo />}
              {children}
              {MODO_DEMO && <Guia perfilId={sessao?.id ?? null} />}
            </AvisoProvider>
          </ThemeProvider>
        </IdiomaProvider>
      </body>
    </html>
  )
}
