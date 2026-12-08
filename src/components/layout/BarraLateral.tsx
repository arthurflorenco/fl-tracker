'use client'
/**
 * Barra lateral do computador. Pode recolher (só ícones) — a escolha fica no cookie `fl-lateral`,
 * que o servidor lê para a página já abrir no estado certo (sem salto).
 */
import Link from 'next/link'
import { useState } from 'react'
import { LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { sair } from '@/app/entrar/actions'
import Logo from '@/components/ui/Logo'
import { Avatar } from '@/components/ui/Avatar'
import ThemeSwitch from '@/components/ui/ThemeSwitch'
import { IdiomaSwitch } from '@/components/ui/IdiomaSwitch'
import { cn } from '@/lib/utils'
import { SideNav, type Item } from './NavLinks'

export const COOKIE_LATERAL = 'fl-lateral'

export function BarraLateral({
  itens,
  rotulo,
  empresa,
  nome,
  papel,
  imagem,
  recolhidaInicial,
  textos,
}: {
  itens: Item[]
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
        'no-print sticky top-0 hidden h-dvh p-3 transition-[width] duration-300 lg:block',
        recolhida ? 'w-[92px]' : 'w-[272px]',
      )}
    >
      <div className="vidro flex h-full flex-col gap-7 rounded-[var(--radius-card)] px-3 py-5">
        <div className={cn('flex items-center gap-2', recolhida ? 'flex-col' : 'justify-between')}>
          <Link href="/admin" className="flex min-w-0 items-center gap-3 px-2" aria-label={textos.marca}>
            <Logo crop="icon" className="h-8 w-auto shrink-0" />
            {!recolhida && (
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold tracking-[-0.3px]">FL Tracker</span>
                {empresa && <span className="block truncate text-[11px] text-text-dim">{empresa}</span>}
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={alternar}
            aria-label={recolhida ? textos.expandir : textos.recolher}
            title={recolhida ? textos.expandir : textos.recolher}
            className="grid size-9 shrink-0 place-items-center rounded-full text-text-mid transition-colors hover:bg-dark2 hover:text-white"
          >
            {recolhida ? <PanelLeftOpen size={18} strokeWidth={1.5} /> : <PanelLeftClose size={18} strokeWidth={1.5} />}
          </button>
        </div>

        <SideNav itens={itens} rotulo={rotulo} recolhida={recolhida} />

        <div className="mt-auto flex flex-col gap-3">
          {recolhida ? (
            <div className="flex flex-col items-center gap-2">
              <Avatar nome={nome} imagem={imagem} />
              <form action={sair}>
                <button type="submit" className="p-2 text-text-mid hover:text-accent" aria-label={textos.sair} title={textos.sair}>
                  <LogOut size={16} strokeWidth={1.5} />
                </button>
              </form>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 rounded-2xl bg-dark2 py-2 pl-2 pr-1 shadow-suave">
                <Avatar nome={nome} imagem={imagem} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium">{nome}</p>
                  <p className="text-[11px] text-text-dim">{papel}</p>
                </div>
                <form action={sair}>
                  <button type="submit" className="p-2 text-text-mid hover:text-accent" aria-label={textos.sair}>
                    <LogOut size={16} strokeWidth={1.5} />
                  </button>
                </form>
              </div>
              <div className="flex items-center justify-between gap-3">
                <ThemeSwitch />
                <IdiomaSwitch />
              </div>
            </>
          )}
        </div>
      </div>
    </aside>
  )
}
