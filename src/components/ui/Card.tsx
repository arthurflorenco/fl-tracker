import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

/**
 * Cartão: superfície branca (dark2) muito arredondada, com sombra suave.
 * `destaque`: o cartão principal de um painel, em laranja com texto branco.
 */
export function Card({ className, destaque, ...props }: HTMLAttributes<HTMLDivElement> & { destaque?: boolean }) {
  return (
    <div
      className={cn(
        'rounded-[var(--radius-card)] p-5 md:p-6',
        destaque
          ? 'bg-accent/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] backdrop-blur-xl text-on-accent [--white:#fff] [--text-mid:rgba(255,255,255,0.8)] [--text-dim:rgba(255,255,255,0.7)] [--line:rgba(255,255,255,0.2)]'
          : 'card-premium bg-dark2',
        className,
      )}
      {...props}
    />
  )
}
