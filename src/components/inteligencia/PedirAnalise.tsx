'use client'
import { startTransition, useActionState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/Button'
import { useI18n } from '@/i18n/client'
import type { Resultado } from '@/lib/acao'
import { pedirAnalise } from '@/modules/inteligencia/actions'

/** Botão do resumo escrito. Com `sozinha`, pede o da semana ao abrir a página, sem a pessoa carregar em nada. */
export function PedirAnalise({ sozinha, primeira }: { sozinha: boolean; primeira: boolean }) {
  const { t, msg } = useI18n()
  const ti = t.inteligencia
  const [estado, pedir, aEscrever] = useActionState(async (): Promise<Resultado> => {
    try {
      return await pedirAnalise()
    } catch {
      return { ok: false, erro: t.aviso.semLigacao }
    }
  }, null)
  const pedida = useRef(false)
  useEffect(() => {
    if (!sozinha || pedida.current) return
    pedida.current = true
    startTransition(pedir)
  }, [sozinha, pedir])

  return (
    <div className="flex flex-col items-start gap-3" aria-live="polite">
      {aEscrever ? (
        <p className="flex items-center gap-3 text-[15px]">
          <span
            aria-hidden
            className="size-4 shrink-0 animate-spin rounded-full border-2 border-accent border-t-transparent motion-reduce:animate-none"
          />
          <span>
            {ti.aEscrever} <span className="text-text-mid">{ti.demora}</span>
          </span>
        </p>
      ) : (
        <Button variant={primeira ? 'primary' : 'secondary'} size="sm" onClick={() => startTransition(pedir)}>
          {primeira ? ti.pedir : ti.pedirOutro}
        </Button>
      )}
      {!aEscrever && estado && !estado.ok && (
        <p role="status" className="text-[14px] text-danger">
          {msg(estado.erro)}
        </p>
      )}
    </div>
  )
}
