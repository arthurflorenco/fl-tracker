'use client'
/**
 * Presença do dia: só entrada e saída, em quartos de hora (sem saída/entrada de almoço).
 * Grava-se no período da manhã (entradaManha/saidaManha); a tarde fica vazia.
 * Presenças antigas com dois períodos mostram-se juntas: a primeira entrada e a última saída.
 */
import { useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm'
import { agoraParaBaixo, HoraQuartos } from '@/components/ui/HoraQuartos'
import { ajustarHora } from '@/lib/quartos'
import { useI18n } from '@/i18n/client'
import { registarPresenca } from '@/modules/presencas/actions'
import { minutosPresentes, periodoUnico } from '@/modules/presencas/schema'

export interface HorasPresenca {
  entradaManha: string | null
  saidaManha: string | null
  entradaTarde: string | null
  saidaTarde: string | null
  minutos?: number
}

/** "08:07" → "08:00" (a presença trabalha em quartos). */
const quarto = (h: string) => `${h.slice(0, 3)}${String(Math.floor(Number(h.slice(3, 5)) / 15) * 15).padStart(2, '0')}`
const QUINZE_MIN = (h: string) => {
  const m = Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5)) + 15
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

export function PresencaDia({
  dia,
  hoje,
  atual,
  habitual,
  titulo,
  folga,
}: {
  dia: string
  /** Sábado/domingo sem registo: aparece como "Folga" (trabalhar ao fim de semana é opcional). */
  folga?: boolean
  /** É o dia de hoje? (a saída sugerida é "agora", até à habitual) */
  hoje: boolean
  atual: HorasPresenca | null
  habitual: { entrada: string; saida: string }
  titulo?: string
}) {
  const { t, f } = useI18n()
  const [aEditar, setAEditar] = useState(!atual && !folga)
  const unico = atual ? periodoUnico(atual) : null
  // Hoje, sem registo, abre com a hora atual; pode escolher-se qualquer hora.
  const [entrada, setEntrada] = useState(() => quarto(unico?.entrada ?? (hoje ? agoraParaBaixo() : habitual.entrada)))
  const [saida, setSaida] = useState(() => {
    if (unico?.saida) return quarto(unico.saida)
    return habitual.saida > entrada ? habitual.saida : ajustarHora(entrada, 15, '00:00', '23:45')
  })
  const rotulo = <p className="text-[11px] font-medium uppercase tracking-[1.2px] text-text-dim">{titulo ?? t.rastreador.presencaHoje}</p>

  if (!aEditar && !atual && folga)
    return (
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-card)] bg-dark2 px-5 py-4 shadow-suave">
        <div>
          {rotulo}
          <p className="text-[17px]">{t.presenca.folga}</p>
        </div>
        <button
          type="button"
          onClick={() => setAEditar(true)}
          className="rounded-full bg-ink px-4 py-2.5 text-[13px] font-medium text-on-ink hover:opacity-90"
        >
          {t.presenca.trabalheiNesteDia}
        </button>
      </div>
    )

  if (!aEditar && atual && unico)
    return (
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-card)] bg-dark2 px-5 py-4 shadow-suave">
        <div>
          {rotulo}
          <p className="text-[17px] tabular-nums">
            {unico.entrada ?? '—'}–{unico.saida ?? '—'}
            <span className="ml-3 font-bold">{f.duracao(minutosPresentes(atual))}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAEditar(true)}
          className="text-[12px] font-medium uppercase tracking-[1.2px] text-text-mid hover:text-accent"
        >
          {t.rastreador.alterar}
        </button>
      </div>
    )

  return (
    <div className="rounded-[var(--radius-card)] bg-dark2 p-5 shadow-suave">
      <ActionForm action={registarPresenca} resetOnSuccess={false} onSuccess={() => setAEditar(false)} className="flex flex-col gap-5">
        <input type="hidden" name="dia" value={dia} />
        <input type="hidden" name="entradaTarde" value="" />
        <input type="hidden" name="saidaTarde" value="" />
        {rotulo}
        <div className="flex flex-col divide-y divide-line [&>div]:py-3">
          <HoraQuartos
            name="entradaManha"
            label={t.presenca.entrada}
            value={entrada}
            onChange={(h) => {
              setEntrada(h)
              if (saida <= h) setSaida(QUINZE_MIN(h))
            }}
            max="23:30"
          />
          <HoraQuartos name="saidaManha" label={t.presenca.saida} value={saida} onChange={setSaida} min={QUINZE_MIN(entrada)} max="23:45" />
        </div>
        <div className="flex flex-col items-center gap-3">
          <SubmitButton size="lg" className="rounded-full text-[16px] normal-case tracking-normal">
            {t.rastreador.guardarPresenca}
          </SubmitButton>
          {(atual || folga) && (
            <button type="button" onClick={() => setAEditar(false)} className="text-[12px] text-text-mid hover:text-accent">
              {t.rastreador.cancelar}
            </button>
          )}
        </div>
      </ActionForm>
    </div>
  )
}
