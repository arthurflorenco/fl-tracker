'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import {
  CalendarCheck,
  CalendarRange,
  ChartColumn,
  ClipboardList,
  Gauge,
  FolderKanban,
  History,
  LayoutGrid,
  LogOut,
  Menu,
  Settings2,
  Timer,
  Users,
  UsersRound,
  X,
  Hourglass,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { sair } from '@/app/entrar/actions'
import { Avatar } from '@/components/ui/Avatar'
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
  utilizadores: Users,
  equipas: UsersRound,
  definicoes: Settings2,
  historico: History,
} as const

export interface Item {
  href: string
  label: string
  icone: keyof typeof ICONES
  principal?: boolean
  contador?: number
}

const ativo = (pathname: string, href: string) => (href === '/admin' ? pathname === '/admin' : pathname.startsWith(href))

/** Lateral em desktop/tablet horizontal. */
export function SideNav({ itens, rotulo, recolhida }: { itens: Item[]; rotulo: string; recolhida?: boolean }) {
  const pathname = usePathname()
  return (
    <nav className="flex flex-col gap-1" aria-label={rotulo}>
      {itens.map((i) => {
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
              'group flex items-center gap-3 rounded-2xl py-2.5 text-[14px] font-normal transition-colors',
              recolhida ? 'justify-center px-0' : 'px-3.5',
              on ? 'bg-dark2 text-white shadow-suave' : 'text-text-mid hover:bg-dark2/60 hover:text-white',
            )}
          >
            <Icone size={18} strokeWidth={1.5} />
            {!recolhida && <span className="flex-1">{i.label}</span>}
            {!recolhida && !!i.contador && <span className="rounded-full bg-ink px-1.5 text-[10px] text-on-ink">{i.contador}</span>}
          </Link>
        )
      })}
    </nav>
  )
}

/**
 * Telemóvel e tablet: no topo só a pílula da pessoa e o hambúrguer. O hambúrguer abre um menu de vidro
 * com todas as páginas e, em baixo, o idioma, o tema e sair.
 */
export function MenuMovel({
  itens,
  rotulo,
  nome,
  papel,
  imagem,
  textos,
}: {
  itens: Item[]
  rotulo: string
  nome: string
  papel: string
  imagem?: string | null
  textos: { abrir: string; fechar: string; sair: string }
}) {
  const pathname = usePathname()
  const [aberto, setAberto] = useState(false)
  // Fecha com Esc (e ao tocar num link); enquanto aberto, a página por trás não rola.
  useEffect(() => {
    if (!aberto) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false)
    window.addEventListener('keydown', esc)
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', esc)
      document.body.style.overflow = antes
    }
  }, [aberto])
  const primeiro = nome.split(' ')[0]

  return (
    <>
      <div className="flex items-center gap-2">
        <span className="vidro flex items-center gap-2.5 rounded-full py-1 pl-1 pr-4">
          <Avatar nome={nome} imagem={imagem} tamanho={42} />
          <span className="max-w-[9rem] truncate text-[16px] font-medium">{primeiro}</span>
        </span>
        <button
          type="button"
          onClick={() => setAberto(true)}
          aria-expanded={aberto}
          aria-label={textos.abrir}
          className="vidro grid size-[52px] place-items-center rounded-full"
        >
          <Menu size={26} strokeWidth={2} />
        </button>
      </div>

      {aberto && (
        <div className="fixed inset-0 z-[70] bg-black/25 lg:hidden" onClick={() => setAberto(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={rotulo}
            onClick={(e) => e.stopPropagation()}
            className="vidro absolute inset-2 flex flex-col rounded-[var(--radius-card)] p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]"
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-3">
                <Avatar nome={nome} imagem={imagem} tamanho={52} />
                <span className="min-w-0">
                  <span className="block truncate text-[18px] font-medium">{nome}</span>
                  <span className="block text-[14px] text-text-dim">{papel}</span>
                </span>
              </span>
              <button
                type="button"
                onClick={() => setAberto(false)}
                aria-label={textos.fechar}
                className="grid size-[52px] shrink-0 place-items-center rounded-full bg-ink text-on-ink"
              >
                <X size={26} strokeWidth={2} />
              </button>
            </div>
            <nav aria-label={rotulo} className="flex flex-1 flex-col gap-1 overflow-y-auto">
              {itens.map((i) => {
                const Icone = ICONES[i.icone]
                const on = ativo(pathname, i.href)
                return (
                  <Link
                    key={i.href}
                    href={i.href}
                    data-guia={`nav-${i.icone}`}
                    aria-current={on ? 'page' : undefined}
                    onClick={() => setAberto(false)}
                    className={cn(
                      'flex items-center gap-4 rounded-2xl px-4 py-4 text-[20px] tracking-[-0.3px] transition-colors',
                      on ? 'bg-ink text-on-ink' : 'hover:bg-dark3',
                    )}
                  >
                    <Icone size={26} strokeWidth={1.75} />
                    <span className="flex-1">{i.label}</span>
                    {!!i.contador && <span className="rounded-full bg-accent px-2.5 text-[13px] text-on-accent">{i.contador}</span>}
                  </Link>
                )
              })}
            </nav>
            <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4">
              <div className="flex items-center justify-between gap-2">
                <ThemeSwitch grande />
                <IdiomaSwitch grande />
              </div>
              <form action={sair}>
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-dark3 px-5 py-3.5 text-[16px] font-medium"
                >
                  <LogOut size={20} strokeWidth={1.5} /> {textos.sair}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
