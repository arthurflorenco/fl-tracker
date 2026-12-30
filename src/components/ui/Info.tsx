import { cn } from '@/lib/utils'

/** Par rótulo/valor para cartões de resumo. */
export function Info({ label, valor, destaque }: { label: string; valor: string; destaque?: boolean }) {
  return (
    <div>
      <p className="text-[13px] font-medium text-text-dim">{label}</p>
      <p className={cn('mt-1', destaque ? 'titulo text-[17px] sm:text-[24px]' : 'text-[15px] font-normal')}>{valor}</p>
    </div>
  )
}
