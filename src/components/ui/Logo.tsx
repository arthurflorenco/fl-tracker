/**
 * Logótipo (provisório): o símbolo F/ da Florenço's Studio — um F de barras e uma barra inclinada.
 * Desenhado numa grelha de 113×100 a partir de florencostudio/public/images/icon.png.
 * Cores: a barra de cima do F em laranja (o destaque da app); o resto em tinta (escuro no claro, branco no escuro).
 * O ícone da app (src/app/icon.svg e apple-icon.png) é gerado por scripts/gerar-icone.py com as mesmas formas.
 */

/** Barra de cima do F (destaque laranja da app). */
const VERDE_PATHS = ['M0 0H62.4V22.4H0Z']
/** Resto do F e a barra inclinada (tinta). */
const BASE_PATHS = ['M0 45.9H58.8V67H22.4V100H0Z', 'M91 0H113L93.5 100H71Z']

const ICON_VIEWBOX = '0 0 113 100'
const FULL_VIEWBOX = '0 0 420 100'

const THEME_FILLS = {
  dark: { base: '#FFFFFF', verde: '#FF6A3D' }, // data-theme="dark"
  light: { base: '#151515', verde: '#F4511E' }, // data-theme="light"
} as const

function Marca({ base, verde, crop }: { base: string; verde: string; crop: 'icon' | 'full' }) {
  return (
    <>
      {VERDE_PATHS.map((d, i) => (
        <path key={`v${i}`} fill={verde} d={d} />
      ))}
      {BASE_PATHS.map((d, i) => (
        <path key={i} fill={base} d={d} />
      ))}
      {crop === 'full' && (
        <>
          <text x="140" y="56" fill={base} style={{ font: '600 42px var(--font-sans), system-ui, sans-serif', letterSpacing: '-1px' }}>
            FL Tracker
          </text>
          <text x="142" y="90" fill={base} opacity={0.55} style={{ font: '400 19px var(--font-sans), system-ui, sans-serif' }}>
            by Florenço&apos;s Studio
          </text>
        </>
      )}
    </>
  )
}

export interface LogoProps {
  /** Só o símbolo, ou o símbolo com o nome "FL Tracker". */
  crop?: 'icon' | 'full'
  /** 'auto' (padrão) segue o [data-theme] do <html>; 'dark'/'light' fixam a variante (ex.: etiqueta impressa). */
  theme?: 'auto' | 'dark' | 'light'
  /** Tudo numa só cor (`currentColor`) — para marcas de água. */
  mono?: boolean
  className?: string
  style?: React.CSSProperties
  /** Nome acessível. Sem título, o logótipo é decorativo (aria-hidden). */
  title?: string
}

export default function Logo({ crop = 'full', theme = 'auto', mono = false, className, style, title }: LogoProps) {
  return (
    <svg
      viewBox={crop === 'full' ? FULL_VIEWBOX : ICON_VIEWBOX}
      className={className}
      style={style}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {mono ? (
        <Marca base="currentColor" verde="currentColor" crop={crop} />
      ) : theme === 'auto' ? (
        <>
          <g className="logo-theme-dark">
            <Marca {...THEME_FILLS.dark} crop={crop} />
          </g>
          <g className="logo-theme-light">
            <Marca {...THEME_FILLS.light} crop={crop} />
          </g>
        </>
      ) : (
        <Marca {...THEME_FILLS[theme]} crop={crop} />
      )}
    </svg>
  )
}
