import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

/**
 * Cartão de vidro, muito arredondado. Num painel, os dois números principais têm fundo cheio:
 * `destaque` (laranja, com o alvo) e `noite` (tinta, com o canto laranja), como no website.
 */
export function Card({
  className,
  destaque,
  noite,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement> & { destaque?: boolean; noite?: boolean }) {
  return (
    <div
      className={cn(
        'rounded-[var(--radius-card)] p-5 md:p-6',
        (destaque || noite) && 'relative isolate overflow-hidden',
        destaque &&
          'bg-accent text-on-accent [--line:rgba(20,17,15,0.2)] [--text-dim:rgba(20,17,15,0.84)] [--text-mid:rgba(20,17,15,0.84)] [--white:#14110F] [--danger:#14110F]',
        noite &&
          'bg-noite text-[#F5F2EE] [--line:rgba(255,255,255,0.2)] [--text-dim:rgba(255,255,255,0.72)] [--text-mid:rgba(255,255,255,0.8)] [--white:#F5F2EE] [--danger:#FF9A91]',
        !destaque && !noite && 'card-premium bg-dark2',
        className,
      )}
      {...props}
    >
      {destaque && (
        <span
          aria-hidden
          className="absolute -bottom-16 -right-16 -z-10 size-52 rounded-full bg-[repeating-radial-gradient(circle,rgba(255,255,255,0.2)_0_12.4%,transparent_12.5%_24.9%)]"
        />
      )}
      {noite && <span aria-hidden className="absolute -right-12 -top-12 -z-10 size-28 rounded-full bg-accent" />}
      {children}
    </div>
  )
}
