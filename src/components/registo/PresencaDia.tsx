'use client'
/**
 * Presença do dia (entrada/saída da manhã e da tarde), preenchida uma vez por dia.
 * Vem com o horário habitual; depois de gravada mostra só o resumo (com "Alterar").
 */
import { useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm'
import { Card } from '@/components/ui/Card'
import { Field, Input } from '@/components/ui/Field'
import { useI18n } from '@/i18n/client'
import { registarPresenca } from '@/modules/presencas/actions'

export interface HorasPresenca {
  entradaManha: string | null
  saidaManha: string | null
  entradaTarde: string | null
  saidaTarde: string | null
  minutos?: number
}

export function PresencaDia({
  dia,
  atual,
  habitual,
  titulo,
}: {
  dia: string
  atual: HorasPresenca | null
  habitual: HorasPresenca
  titulo?: string
}) {
  const { t, f } = useI18n()
  const [aEditar, setAEditar] = useState(!atual)
  const valores = atual ?? habitual
  const periodo = (a: string | null, b: string | null) => (a && b ? `${a}–${b}` : '—')

  if (!aEditar && atual)
    return (
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[1.5px] text-text-dim">{titulo ?? t.rastreador.presencaHoje}</p>
          <p className="text-[15px] tabular-nums">
            {periodo(atual.entradaManha, atual.saidaManha)} · {periodo(atual.entradaTarde, atual.saidaTarde)}
            <span className="ml-3 font-bold">{f.duracao(atual.minutos ?? 0)}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAEditar(true)}
          className="text-[12px] font-semibold uppercase tracking-[1.5px] text-text-mid hover:text-accent"
        >
          {t.rastreador.alterar}
        </button>
      </Card>
    )

  return (
    <Card>
      <ActionForm action={registarPresenca} resetOnSuccess={false} onSuccess={() => setAEditar(false)} className="flex flex-col gap-4">
        <input type="hidden" name="dia" value={dia} />
        <p className="text-[11px] font-semibold uppercase tracking-[1.5px] text-text-dim">{titulo ?? t.rastreador.presencaHoje}</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              ['entradaManha', t.rastreador.entradaManha],
              ['saidaManha', t.rastreador.saidaManha],
              ['entradaTarde', t.rastreador.entradaTarde],
              ['saidaTarde', t.rastreador.saidaTarde],
            ] as const
          ).map(([nome, label]) => (
            <Field key={nome} label={label} name={nome}>
              <Input type="time" name={nome} step={300} defaultValue={valores[nome] ?? ''} className="py-3.5 text-[17px] tabular-nums" />
            </Field>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <SubmitButton>{t.rastreador.guardarPresenca}</SubmitButton>
          {atual && (
            <button type="button" onClick={() => setAEditar(false)} className="text-[12px] text-text-mid hover:text-accent">
              {t.rastreador.cancelar}
            </button>
          )}
        </div>
      </ActionForm>
    </Card>
  )
}
