import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Cabeçalho de página: sobretítulo pequeno + título grande em frase normal.
 * No telemóvel fica baixo: a `ajuda` e os sobretítulos só de texto (repetem o menu) não aparecem, e as ações ficam ao
 * lado do título quando cabem.
 */
export function PageHeader({
  eyebrow,
  titulo,
  descricao,
  ajuda,
  acoes,
}: {
  eyebrow?: ReactNode
  titulo: ReactNode
  descricao?: ReactNode
  /** Explica a página; só no computador. */
  ajuda?: ReactNode
  acoes?: ReactNode
}) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-x-3 gap-y-4 md:mb-8 md:flex-nowrap md:gap-5">
      <div className="min-w-0 max-md:grow">
        {eyebrow && (
          <p className={cn('mb-1.5 text-[14px] font-medium text-text-mid', typeof eyebrow === 'string' && 'max-md:hidden')}>{eyebrow}</p>
        )}
        <h1 className="text-[32px] leading-[1.05] md:text-[48px]">{titulo}</h1>
        {descricao && <div className="mt-2 max-w-[60ch] text-[15px] text-text-mid md:text-[16px]">{descricao}</div>}
        {ajuda && <div className="mt-2 hidden max-w-[60ch] text-[16px] text-text-mid md:block">{ajuda}</div>}
      </div>
      {acoes && <div className="flex items-center justify-end gap-2 max-md:grow md:flex-wrap md:gap-3">{acoes}</div>}
    </header>
  )
}

export function SectionTitle({ children, acoes }: { children: ReactNode; acoes?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-4">
      <h2 className="text-[20px]">{children}</h2>
      {acoes}
    </div>
  )
}
