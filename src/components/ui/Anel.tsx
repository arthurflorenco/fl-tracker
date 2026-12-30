import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

const R = 44
const VOLTA = 2 * Math.PI * R

/** Anel de progresso: um só número, para se perceber de relance. O tamanho vem de `className`. */
export function Anel({
  valor,
  label,
  grosso = 7,
  className,
  children,
}: {
  valor: number
  label: string
  grosso?: number
  className?: string
  children?: ReactNode
}) {
  const v = Math.max(0, Math.min(100, valor))
  return (
    <div
      role="progressbar"
      aria-valuenow={v}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn('relative grid shrink-0 place-items-center', className)}
    >
      <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 size-full -rotate-90">
        <circle cx="50" cy="50" r={R} fill="none" stroke="var(--line)" strokeWidth={grosso} />
        {v > 0 && (
          <circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={grosso}
            strokeLinecap="round"
            strokeDasharray={`${(VOLTA * v) / 100} ${VOLTA}`}
          />
        )}
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  )
}
