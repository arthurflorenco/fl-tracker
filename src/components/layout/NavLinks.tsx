'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import {
  CalendarCheck,
  CalendarRange,
  ChartColumn,
  ClipboardList,
  Ellipsis,
  Gauge,
  FolderKanban,
  History,
  LayoutGrid,
  Lightbulb,
  LogOut,
  NotebookPen,
  Settings2,
  Timer,
  Users,
  UsersRound,
  Hourglass,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { sair } from '@/app/entrar/actions'
import { BotaoAnotar } from '@/components/anotar/BotaoAnotar'
import { Avatar } from '@/components/ui/Avatar'
import { Gaveta } from '@/components/ui/Gaveta'
import { IdiomaSwitch } from '@/components/ui/IdiomaSwitch'
import ThemeSwitch from '@/components/ui/ThemeSwitch'

const ICONES = {
  painel: LayoutGrid,
  obras: ClipboardList,
  registar: Timer,
  projetos: FolderKanban,
  analise: ChartColumn,
  dashboard: Gauge,
  presenca: CalendarCheck,
  horas: Hourglass,
  semana: CalendarRange,
  inteligencia: Lightbulb,
  utilizadores: Users,
  equipas: UsersRound,
  definicoes: Settings2,
  historico: History,
} as const

export interface Item {
  href: string
  label: string
  /** Nome curto para a barra de baixo do telemóvel (só as páginas que lá podem estar). */
  curto?: string
  icone: keyof typeof ICONES
}
export interface GrupoNav {
  id: string
  label: string
  itens: Item[]
}
/** O que se pode anotar nesta empresa (módulos `notas` e `fotografias`). */
export interface PodeAnotar {
  comNotas: boolean
  comFotos: boolean
}

const ativo = (pathname: string, href: string) => (href === '/admin' ? pathname === '/admin' : pathname.startsWith(href))

/** Lateral em desktop/tablet horizontal: páginas por grupos, a atual numa pílula em tinta. */
export function SideNav({ grupos, rotulo, recolhida }: { grupos: GrupoNav[]; rotulo: string; recolhida?: boolean }) {
  const pathname = usePathname()
  return (
    <nav className="-mx-1 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-1" aria-label={rotulo}>
      {grupos.map((g, n) => (
        <div key={g.id} role="group" aria-label={g.label} className="flex flex-col gap-0.5">
          {recolhida ? (
            n > 0 && <span className="mx-3 mb-2 border-t border-line" />
          ) : (
            <span className="px-4 pb-0.5 text-[13px] font-medium text-text-dim">{g.label}</span>
          )}
          {g.itens.map((i) => {
            const Icone = ICONES[i.icone]
            const on = ativo(pathname, i.href)
            return (
              <Link
                key={i.href}
                href={i.href}
                data-guia={`nav-${i.icone}`}
                aria-current={on ? 'page' : undefined}
                aria-label={recolhida ? i.label : undefined}
                title={recolhida ? i.label : undefined}
                className={cn(
                  'flex h-9 shrink-0 items-center gap-3 rounded-full text-[15px] transition-colors',
                  recolhida ? 'justify-center px-0' : 'px-4',
                  on ? 'bg-ink text-on-ink' : 'text-white hover:bg-dark3',
                )}
              >
                <Icone size={18} strokeWidth={1.75} className="shrink-0" />
                {!recolhida && <span className="min-w-0 flex-1 truncate">{i.label}</span>}
              </Link>
            )
          })}
        </div>
      ))}
    </nav>
  )
}

const TECLA = 'flex h-14 w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-[24px] px-0.5 text-[12px] font-medium'

/**
 * Telemóvel e tablet: barra de vidro em baixo. "Registar horas" é a ação principal: ao centro, maior, saído da barra e o
 * único em laranja. À volta ficam as páginas do dia a dia, "Anotar" (se a empresa o tiver) e "Mais", que abre todas as páginas, o tema, o idioma e sair.
 */
export function BarraInferior({
  grupos,
  anotar,
  rotulo,
  nome,
  papel,
  imagem,
  textos,
}: {
  grupos: GrupoNav[]
  anotar: PodeAnotar | null
  rotulo: string
  nome: string
  papel: string
  imagem?: string | null
  textos: { mais: string; maisTitulo: string; fechar: string; sair: string }
}) {
  const pathname = usePathname()
  const [aberto, setAberto] = useState(false)
  const comCurto = grupos.flatMap((g) => g.itens).filter((i) => i.curto)
  const registar = comCurto.find((i) => i.icone === 'registar')
  // Dois de cada lado do centro; "Anotar" e "Mais" ocupam os últimos lugares.
  const naBarra = comCurto.filter((i) => i !== registar).slice(0, anotar ? 2 : 3)
  const teclas = naBarra.map((i) => {
    const Icone = ICONES[i.icone]
    const on = ativo(pathname, i.href)
    return (
      <Link key={i.href} href={i.href} aria-current={on ? 'page' : undefined} className={cn(TECLA, on && 'bg-ink text-on-ink')}>
        <Icone size={21} strokeWidth={1.75} />
        <span className="max-w-full truncate">{i.curto}</span>
      </Link>
    )
  })
  const aRegistar = !!registar && ativo(pathname, registar.href)
  const noMais = !aRegistar && !naBarra.some((i) => ativo(pathname, i.href))

  return (
    <nav
      aria-label={rotulo}
      className="vidro-barra no-print fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 mx-auto grid max-w-[560px] auto-cols-[minmax(0,1fr)] grid-flow-col items-center gap-0.5 rounded-[30px] p-1.5 lg:hidden"
    >
      {teclas.slice(0, 2)}
      {registar && (
        <Link
          href={registar.href}
          aria-label={registar.label}
          aria-current={aRegistar ? 'page' : undefined}
          className="group relative flex h-14 min-w-0 flex-col items-center justify-end pb-[5px] text-[12px] font-semibold"
        >
          <span className="absolute bottom-[25px] grid size-16 place-items-center rounded-full bg-accent text-on-accent shadow-suave ring-4 ring-dark transition-transform group-active:scale-95">
            <Timer size={30} strokeWidth={2} />
          </span>
          <span className={cn('max-w-full truncate', aRegistar && 'text-accent')}>{registar.curto}</span>
        </Link>
      )}
      {teclas.slice(2)}
      {anotar && <BotaoAnotar {...anotar} icone={<NotebookPen size={21} strokeWidth={1.75} />} className={TECLA} />}
      <button type="button" onClick={() => setAberto(true)} aria-haspopup="dialog" className={cn(TECLA, noMais && 'bg-ink text-on-ink')}>
        <Ellipsis size={21} strokeWidth={1.75} />
        <span className="max-w-full truncate">{textos.mais}</span>
      </button>

      {aberto && (
        <Gaveta titulo={textos.maisTitulo} fechar={textos.fechar} onFechar={() => setAberto(false)} tocarForaFecha>
          {grupos.map((g) => (
            <div key={g.id} role="group" aria-label={g.label}>
              <p className="mb-2 text-[14px] font-medium text-text-dim">{g.label}</p>
              <ul className="grid grid-cols-2 gap-2">
                {g.itens.map((i) => {
                  const Icone = ICONES[i.icone]
                  const on = ativo(pathname, i.href)
                  return (
                    <li key={i.href}>
                      <Link
                        href={i.href}
                        onClick={() => setAberto(false)}
                        aria-current={on ? 'page' : undefined}
                        className={cn(
                          'flex min-h-14 items-center gap-2.5 rounded-[22px] px-3.5 py-2 text-[15px] font-medium leading-tight',
                          on ? 'bg-ink text-on-ink' : 'bg-dark3 shadow-[inset_0_0_0_1px_var(--line)]',
                        )}
                      >
                        <Icone size={20} strokeWidth={1.75} className="shrink-0" />
                        <span className="min-w-0 [overflow-wrap:anywhere]">{i.label}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
          <div className="flex flex-col gap-3 border-t border-line pt-4">
            <div className="flex items-center gap-3">
              <Avatar nome={nome} imagem={imagem} tamanho={44} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-medium">{nome}</span>
                <span className="block text-[14px] text-text-dim">{papel}</span>
              </span>
              <form action={sair}>
                <button
                  type="submit"
                  className="flex min-h-11 items-center gap-2 rounded-full px-4 text-[15px] font-medium shadow-[inset_0_0_0_1px_var(--linha-campo)]"
                >
                  <LogOut size={18} strokeWidth={1.75} /> {textos.sair}
                </button>
              </form>
            </div>
            <div className="flex items-center justify-between gap-2">
              <ThemeSwitch grande />
              <IdiomaSwitch grande />
            </div>
          </div>
        </Gaveta>
      )}
    </nav>
  )
}
