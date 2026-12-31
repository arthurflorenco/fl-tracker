'use client'
import { useErrosForm } from '@/components/ui/ActionForm'
import { Input } from '@/components/ui/Field'
import { useI18n } from '@/i18n/client'

/** Um valor em € numa linha de lista: sem etiqueta visível (o nome da linha já diz o que é). */
export function CampoEuro({ campo, rotulo, valor }: { campo: string; rotulo: string; valor: number | null }) {
  const erro = useErrosForm()[campo]?.[0]
  const { msg } = useI18n()
  return (
    <div className="w-[132px] shrink-0 sm:w-[150px]">
      <div className="relative">
        <Input
          name={campo}
          aria-label={rotulo}
          aria-invalid={!!erro || undefined}
          inputMode="decimal"
          autoComplete="off"
          defaultValue={valor ?? ''}
          className="pr-9 text-right tabular-nums"
        />
        <span aria-hidden className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-text-mid">
          €
        </span>
      </div>
      {erro && <p className="mt-1 text-right text-[12px] text-danger">{msg(erro)}</p>}
    </div>
  )
}
