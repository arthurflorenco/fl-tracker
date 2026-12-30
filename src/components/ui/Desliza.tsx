'use client'
import { useEffect, useRef, type HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

/**
 * Fila de pílulas que desliza para o lado no telemóvel, de uma margem à outra do ecrã.
 * A opção ativa (`aria-current` ou `aria-pressed`) fica sempre à vista.
 */
export function Desliza({ className, children, ...p }: HTMLAttributes<HTMLElement>) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const fila = ref.current
    const ativa = fila?.querySelector<HTMLElement>('[aria-current="page"], [aria-pressed="true"]')
    if (!fila || !ativa) return
    const r = ativa.getBoundingClientRect()
    const f = fila.getBoundingClientRect()
    if (r.left < f.left + 16 || r.right > f.right - 48) fila.scrollLeft += r.left - f.left - (f.width - r.width) / 2
  })
  return (
    <nav ref={ref} className={cn('desliza -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0', className)} {...p}>
      {children}
    </nav>
  )
}
