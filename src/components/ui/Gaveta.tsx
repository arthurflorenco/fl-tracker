'use client'
import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Janela de vidro por cima da página: sobe de baixo no telemóvel, ao centro no computador.
 * É um <dialog> nativo: Esc fecha, o foco fica lá dentro e volta ao botão que a abriu.
 */
export function Gaveta({
  titulo,
  fechar,
  onFechar,
  tocarForaFecha = false,
  children,
  className,
}: {
  titulo: string
  /** Nome acessível do botão de fechar. */
  fechar: string
  onFechar: () => void
  /** Só em menus: num formulário, um toque fora perdia o que a pessoa escreveu. */
  tocarForaFecha?: boolean
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = antes
      d.close()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={titulo}
      onCancel={(e) => {
        // O seletor de ficheiros também dispara `cancel`, que sobe até aqui: esse não fecha a janela.
        if (e.target !== e.currentTarget) return
        e.preventDefault()
        onFechar()
      }}
      onMouseDown={(e) => tocarForaFecha && e.target === e.currentTarget && onFechar()}
      className={cn(
        'gaveta vidro-forte m-0 mx-auto mt-auto w-[calc(100%-1.5rem)] max-w-[560px] rounded-[var(--radius-card)] p-0 text-white',
        'mb-[calc(0.75rem+env(safe-area-inset-bottom))] max-h-[calc(100dvh-1.5rem)] overflow-y-auto lg:mb-auto',
        className,
      )}
    >
      <div className="flex flex-col gap-5 p-5 md:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[24px]">{titulo}</h2>
          <button
            type="button"
            onClick={onFechar}
            aria-label={fechar}
            className="-mr-1 grid size-11 shrink-0 place-items-center rounded-full hover:bg-dark3"
          >
            <X size={22} strokeWidth={1.75} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
