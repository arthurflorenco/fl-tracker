import { cn } from '@/lib/utils'

export type Tom = 'neutro' | 'destaque' | 'ok' | 'perigo' | 'apagado'

const tons: Record<Tom, string> = {
  neutro: 'bg-dark3 text-white',
  destaque: 'bg-accent/15 text-accent',
  ok: 'bg-ok/12 text-ok',
  perigo: 'bg-danger/12 text-danger',
  apagado: 'bg-dark3 text-text-mid',
}

export function Badge({ tom = 'neutro', children, className }: { tom?: Tom; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-medium whitespace-nowrap in-[.tabela]:max-sm:whitespace-normal',
        tons[tom],
        className,
      )}
    >
      {children}
    </span>
  )
}
