/**
 * Relógio do rastreador: 48 marcas à volta (cada uma vale um quarto de hora; a volta inteira são 12 h).
 * As marcas do tempo já contado ficam na cor de destaque. O texto vai ao centro (children).
 */
import type { ReactNode } from 'react'
import { QUARTO_MIN } from '@/lib/quartos'
import { cn } from '@/lib/utils'

const MARCAS = 48

export function Relogio({ minutos, children, className }: { minutos: number; children: ReactNode; className?: string }) {
  const cheias = Math.min(MARCAS, Math.round(minutos / QUARTO_MIN))
  return (
    <div className={cn('relative mx-auto aspect-square w-full max-w-[260px]', className)}>
      <svg viewBox="0 0 200 200" className="absolute inset-0 size-full" aria-hidden="true">
        {Array.from({ length: MARCAS }, (_, i) => {
          const hora = i % 4 === 0
          return (
            <line
              key={i}
              x1="100"
              y1={hora ? 4 : 8}
              x2="100"
              y2="22"
              transform={`rotate(${(i * 360) / MARCAS} 100 100)`}
              strokeWidth={hora ? 2.2 : 1.6}
              strokeLinecap="round"
              style={i < cheias ? { stroke: 'var(--accent)' } : { stroke: 'var(--text-dim)', opacity: 0.35 }}
            />
          )
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center">{children}</div>
    </div>
  )
}
