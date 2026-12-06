import Image from 'next/image'
import type { ReactNode } from 'react'
import Logo from '@/components/ui/Logo'
import { cn } from '@/lib/utils'

/**
 * Moldura das páginas de entrada (login, convite, código). No computador: um grande cartão de vidro
 * com o formulário à esquerda e uma fotografia à direita. No telemóvel: só o formulário.
 * A foto (public/login.webp) é do Unsplash — fonte e autor em docs/design.md.
 */
export function EcraEntrada({ topo, children, largo }: { topo?: ReactNode; children: ReactNode; largo?: boolean }) {
  return (
    <main className="flex min-h-dvh w-full items-center justify-center px-4 py-8 lg:p-8">
      <div className="w-full max-w-[560px] lg:grid lg:h-[min(820px,calc(100dvh-4rem))] lg:max-w-[1280px] lg:grid-cols-2 lg:overflow-hidden lg:rounded-[36px] lg:shadow-[var(--sombra)] lg:backdrop-blur-xl">
        <section
          className={cn('flex flex-col justify-center lg:overflow-y-auto lg:bg-dark2 lg:px-14 lg:py-12', largo && 'lg:justify-start')}
        >
          <div className="mb-10 flex items-center justify-between">
            <Logo crop="full" className="h-12 w-auto" title="FL Tracker" />
            {topo}
          </div>
          {children}
        </section>
        <div className="relative hidden lg:block">
          <Image src="/login.webp" alt="" fill priority sizes="(min-width: 1024px) 50vw, 0px" className="object-cover" />
          {/* Véu quente: a foto casa com o fundo e o laranja da app. */}
          <div className="absolute inset-0 bg-[linear-gradient(160deg,rgba(244,81,30,0.18),transparent_45%,rgba(20,10,5,0.35))]" />
          <div className="vidro absolute bottom-6 left-6 right-6 flex items-center gap-3 rounded-2xl px-5 py-4">
            <Logo crop="icon" mono className="h-6 w-auto text-white" />
            <p className="text-[14px] font-normal text-white">Florenço&apos;s Studio</p>
          </div>
        </div>
      </div>
    </main>
  )
}
