'use client'
/**
 * Barra lateral do computador. Pode recolher (só ícones) — a escolha fica no cookie `fl-lateral`,
 * que o servidor lê para a página já abrir no estado certo (sem salto).
 */
import Link from 'next/link'
import { useState } from 'react'
import { ChevronLeft, LogOut } from 'lucide-react'
import { sair } from '@/app/entrar/actions'
import Logo from '@/components/ui/Logo'
import { Avatar } from '@/components/ui/Avatar'
import ThemeSwitch from '@/components/ui/ThemeSwitch'
import { IdiomaSwitch } from '@/components/ui/IdiomaSwitch'
import { MODO_DEMO } from '@/lib/demo'
import { cn } from '@/lib/utils'
import { BotaoAnotar } from '@/components/anotar/BotaoAnotar'
import { SideNav, type GrupoNav, type PodeAnotar } from './NavLinks'

export const COOKIE_LATERAL = 'fl-lateral'

export function BarraLateral({
  grupos,
  anotar,
  rotulo,
  empresa,
  nome,
  papel,
  imagem,
  recolhidaInicial,
  textos,
}: {
  grupos: GrupoNav[]
  anotar: PodeAnotar | null
  rotulo: string
  empresa: string | null
  nome: string
  papel: string
  imagem?: string | null
  recolhidaInicial: boolean
  textos: { marca: string; recolher: string; expandir: string; sair: string }
}) {
  const [recolhida, setRecolhida] = useState(recolhidaInicial)
  const alternar = () => {
    const nova = !recolhida
    setRecolhida(nova)
    document.cookie = `${COOKIE_LATERAL}=${nova ? 'recolhida' : 'aberta'}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`
  }

  return (
    <aside
      className={cn(
        'no-print sticky top-0 z-20 hidden p-3 transition-[width] duration-300 lg:block',
        // Na demonstração há a faixa por cima: a barra cabe sempre inteira no ecrã.
        MODO_DEMO ? 'h-[calc(100dvh-2.25rem)]' : 'h-dvh',
        recolhida ? 'w-[96px]' : 'w-[268px]',
      )}
    >
      <div className="vidro relative flex h-full flex-col gap-4 rounded-[var(--radius-card)] px-3 py-4">
        <button
          type="button"
          onClick={alternar}
          aria-label={recolhida ? textos.expandir : textos.recolher}
          title={recolhida ? textos.expandir : textos.recolher}
          className="absolute -right-3.5 top-[22px] grid size-8 place-items-center rounded-full bg-ink text-on-ink transition-transform hover:scale-110"
        >
          <ChevronLeft size={16} strokeWidth={2} className={cn('transition-transform duration-300', recolhida && 'rotate-180')} />
        </button>
        <Link href="/admin" className={cn('flex min-w-0 items-center gap-3 px-2', recolhida && 'justify-center')} aria-label={textos.marca}>
          <Logo crop="icon" className="h-9 w-auto shrink-0" />
          {!recolhida && (
            <span className="min-w-0">
              <Logo crop="nome" className="h-[13px] w-auto" />
              {empresa && <span className="mt-1 block truncate text-[13px] text-text-dim">{empresa}</span>}
            </span>
          )}
        </Link>

        {anotar && (
          <BotaoAnotar
            {...anotar}
            soIcone={recolhida}
            className={cn(
              'flex shrink-0 items-center justify-center gap-2 rounded-full bg-accent text-[15px] font-semibold text-on-accent transition-colors hover:bg-accent-dk',
              recolhida ? 'mx-auto size-12' : 'h-11 w-full',
            )}
          />
        )}

        <SideNav grupos={grupos} rotulo={rotulo} recolhida={recolhida} />

        <div className="flex shrink-0 flex-col gap-3 border-t border-line pt-3">
          <div className={cn('flex items-center gap-2.5', recolhida && 'flex-col')}>
            <Avatar nome={nome} imagem={imagem} />
            {!recolhida && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium">{nome}</p>
                <p className="text-[13px] text-text-dim">{papel}</p>
              </div>
            )}
            <form action={sair}>
              <button
                type="submit"
                className="grid size-9 place-items-center rounded-full text-text-mid hover:bg-dark3 hover:text-accent"
                aria-label={textos.sair}
                title={textos.sair}
              >
                <LogOut size={17} strokeWidth={1.75} />
              </button>
            </form>
          </div>
          {!recolhida && (
            <div className="flex items-center justify-between gap-2">
              <ThemeSwitch />
              <IdiomaSwitch />
            </div>
          )}
        </div>
      </div>
    </aside>
  )
}
