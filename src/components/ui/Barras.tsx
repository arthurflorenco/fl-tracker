import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export type LinhaBarra = { id: string; href?: string; nome: string; detalhe?: string; valor: string; pct: number; aviso?: string }

/** Lista de barras simples: nome, valor e uma barra. Cada linha abre o que mostra. */
export function Barras({ linhas }: { linhas: LinhaBarra[] }) {
  return (
    <ul className="-my-1 flex flex-col">
      {linhas.map((l) => {
        const corpo = (
          <>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate text-[15px] font-medium group-hover:text-accent">{l.nome}</span>
                <span className="shrink-0 text-[15px] font-semibold tabular-nums">{l.valor}</span>
              </span>
              <span className="mt-2 block h-2.5 overflow-hidden rounded-full bg-[var(--line)]">
                <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(0, Math.min(100, l.pct))}%` }} />
              </span>
              {(l.detalhe || l.aviso) && (
                <span className="mt-1.5 flex justify-between gap-3 text-[13px] text-text-mid">
                  <span className="truncate">{l.detalhe}</span>
                  {l.aviso && <span className="shrink-0 font-medium text-danger">{l.aviso}</span>}
                </span>
              )}
            </span>
            {l.href && <ChevronRight size={18} strokeWidth={1.75} className="shrink-0 text-text-dim group-hover:text-accent" />}
          </>
        )
        const classe = 'group flex items-center gap-3 py-3'
        return (
          <li key={l.id}>
            {l.href ? (
              <Link href={l.href} className={cn(classe, 'rounded-lg focus-visible:outline-2 focus-visible:outline-accent')}>
                {corpo}
              </Link>
            ) : (
              <div className={classe}>{corpo}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
