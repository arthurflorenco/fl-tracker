'use client'
/**
 * Ecrã de carregamento (usado pelos loading.tsx): o F/ a pulsar, uma frase que vai mudando e uma barra
 * laranja que avança depressa e depois devagar (é só indicativa; o tempo real não se conhece).
 * Só aparece depois de 150 ms, para não piscar quando a página chega logo.
 */
import { useEffect, useState } from 'react'
import Logo from '@/components/ui/Logo'
import { useI18n } from '@/i18n/client'

export function Carregamento() {
  const { t } = useI18n()
  const frases = t.carregamento.frases
  const [i, setI] = useState(0)

  useEffect(() => {
    const id = window.setInterval(() => setI((n) => Math.min(n + 1, frases.length - 1)), 1600)
    return () => window.clearInterval(id)
  }, [frases.length])

  return (
    <div
      role="status"
      aria-label={t.carregamento.titulo}
      className="carregamento-aparece fixed inset-0 z-[55] grid place-items-center bg-dark/70 px-8 backdrop-blur-sm"
    >
      <div className="flex w-full max-w-[280px] flex-col items-center gap-6">
        <Logo crop="icon" className="carregamento-logo h-14 w-auto" />
        <p key={i} className="carregamento-frase min-h-[1.5em] text-center text-[15px] text-text-mid">
          {frases[i]}
        </p>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
          <div className="carregamento-barra h-full rounded-full bg-accent" />
        </div>
      </div>
    </div>
  )
}
