'use client'
/**
 * "Usei horas": gaveta para marcar horas do banco gozadas em folga (ou pagas, só a administração).
 * As horas escolhem-se em quartos de hora com −/+ (como no registo).
 */
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Minus, Plus } from 'lucide-react'
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm'
import { Field, Input, Select, Textarea } from '@/components/ui/Field'
import { useI18n } from '@/i18n/client'
import { registarHorasUsadas } from '@/modules/horas/actions'

export function UseiHoras({ perfilId, hoje, admin, rotulo }: { perfilId: string; hoje: string; admin: boolean; rotulo: string }) {
  const { t, f } = useI18n()
  const th = t.horas
  const [aberta, setAberta] = useState(false)
  const [minutos, setMinutos] = useState(60)
  const passo = (d: number) => setMinutos((m) => Math.min(24 * 60, Math.max(15, m + d)))

  return (
    <>
      <button
        type="button"
        onClick={() => setAberta(true)}
        className="rounded-full bg-ink px-5 py-3 text-[14px] font-medium text-on-ink hover:opacity-90"
      >
        {rotulo}
      </button>
      {aberta &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-end justify-center bg-dark/60 backdrop-blur-sm sm:items-center"
            onClick={() => setAberta(false)}
          >
            <div
              role="dialog"
              aria-label={th.marcarUsadas}
              onClick={(e) => e.stopPropagation()}
              className="vidro w-full max-w-[460px] rounded-t-[28px] p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-suave sm:rounded-[28px]"
            >
              <h2 className="mb-5 text-[20px] font-medium">{th.marcarUsadas}</h2>
              <ActionForm action={registarHorasUsadas} onSuccess={() => setAberta(false)} className="flex flex-col gap-4">
                <input type="hidden" name="perfilId" value={perfilId} />
                <input type="hidden" name="minutos" value={minutos} />
                <Field label={th.dia} name="dia">
                  <Input id="dia" type="date" name="dia" defaultValue={hoje} required />
                </Field>
                <div>
                  <p className="mb-2 text-[11px] font-medium uppercase tracking-[1.2px] text-text-dim">{th.quantas}</p>
                  <div className="flex items-center justify-between rounded-[var(--radius-ctl)] bg-dark2 px-3 py-2">
                    <button
                      type="button"
                      aria-label="−15 min"
                      onClick={() => passo(-15)}
                      className="grid size-11 place-items-center rounded-full bg-dark3"
                    >
                      <Minus size={18} />
                    </button>
                    <span className="numero-pixel text-[34px] tabular-nums">{f.duracao(minutos)}</span>
                    <button
                      type="button"
                      aria-label="+15 min"
                      onClick={() => passo(15)}
                      className="grid size-11 place-items-center rounded-full bg-dark3"
                    >
                      <Plus size={18} />
                    </button>
                  </div>
                </div>
                {admin ? (
                  <Field label={th.tipo} name="tipo">
                    <Select id="tipo" name="tipo" defaultValue="folga">
                      <option value="folga">{th.tipoFolga}</option>
                      <option value="pagas">{th.tipoPagas}</option>
                    </Select>
                  </Field>
                ) : (
                  <input type="hidden" name="tipo" value="folga" />
                )}
                <Field label={th.nota} name="nota">
                  <Textarea id="nota" name="nota" rows={2} maxLength={300} />
                </Field>
                <div className="flex flex-col items-center gap-3">
                  <SubmitButton size="lg" className="w-full rounded-full normal-case tracking-normal">
                    {th.guardar}
                  </SubmitButton>
                  <button type="button" onClick={() => setAberta(false)} className="text-[12px] text-text-mid hover:text-accent">
                    {th.cancelar}
                  </button>
                </div>
              </ActionForm>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
