'use client'
import { useActionState } from 'react'
import type { Resultado } from '@/lib/acao'
import { Select } from '@/components/ui/Select'
import { useI18n } from '@/i18n/client'

/** Select que grava ao mudar (estado de etapa/elemento). */
export function SelectEstado({
  action,
  campoId,
  id,
  valor,
  opcoes,
  disabled,
  label,
}: {
  action: (s: Resultado | null, f: FormData) => Promise<Resultado>
  campoId: string
  id: string
  valor: string
  opcoes: Record<string, string>
  disabled?: boolean
  label: string
}) {
  const [estado, formAction, pendente] = useActionState(action, null)
  const { msg } = useI18n()
  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <input type="hidden" name={campoId} value={id} />
      <Select
        id={`${campoId}-${id}`}
        forma="pilula"
        name="estado"
        defaultValue={valor}
        disabled={disabled || pendente}
        aria-label={label}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
      >
        {Object.entries(opcoes).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </Select>
      {estado && !estado.ok && <span className="text-[12px] text-danger">{msg(estado.erro)}</span>}
    </form>
  )
}
