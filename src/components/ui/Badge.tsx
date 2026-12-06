import { cn } from '@/lib/utils'

export type Tom = 'neutro' | 'destaque' | 'ok' | 'perigo' | 'apagado'

const tons: Record<Tom, string> = {
  neutro: 'bg-dark3 text-white',
  destaque: 'bg-accent/12 text-accent',
  ok: 'bg-ok/12 text-ok',
  perigo: 'bg-danger/12 text-danger',
  apagado: 'bg-dark3 text-text-dim',
}

export function Badge({ tom = 'neutro', children, className }: { tom?: Tom; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[1.2px] whitespace-nowrap',
        tons[tom],
        className,
      )}
    >
      {children}
    </span>
  )
}
