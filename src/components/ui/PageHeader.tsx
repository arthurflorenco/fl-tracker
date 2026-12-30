import type { ReactNode } from 'react'

/** Cabeçalho de página: sobretítulo pequeno + título grande em frase normal. */
export function PageHeader({
  eyebrow,
  titulo,
  descricao,
  acoes,
}: {
  eyebrow?: ReactNode
  titulo: ReactNode
  descricao?: ReactNode
  acoes?: ReactNode
}) {
  return (
    <header className="mb-6 flex flex-col gap-5 md:mb-8 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="text-[14px] font-medium text-text-mid">{eyebrow}</p>}
        <h1 className="mt-1.5 text-[34px] leading-[1.05] md:text-[48px]">{titulo}</h1>
        {descricao && <div className="mt-2 max-w-[60ch] text-[15px] text-text-mid md:text-[16px]">{descricao}</div>}
      </div>
      {acoes && <div className="flex flex-wrap gap-3">{acoes}</div>}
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
