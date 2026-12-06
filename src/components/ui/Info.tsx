import { cn } from '@/lib/utils'

/** Par rótulo/valor para cartões de resumo. */
export function Info({ label, valor, destaque }: { label: string; valor: string; destaque?: boolean }) {
  return (
    <div>
      <p className="text-[10px] font-medium uppercase tracking-[1.2px] text-text-dim">{label}</p>
      <p className={cn('mt-1', destaque ? 'text-[22px] font-light tracking-[-0.5px]' : 'text-[15px] font-normal')}>{valor}</p>
    </div>
  )
}
