'use client'
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm'
import { useI18n } from '@/i18n/client'
import { sincronizarPlanilhasAgora } from '@/modules/planilhas/actions'

/** Estado do envio para a planilha da empresa + botão para enviar já. */
export function SincronizarPlanilha({ pendentes }: { pendentes: number }) {
  const { t } = useI18n()
  return (
    <ActionForm action={sincronizarPlanilhasAgora} resetOnSuccess={false} className="flex items-center gap-3">
      <span className="text-[12px] text-text-mid">{pendentes ? t.planilhas.pendentes(pendentes) : t.planilhas.emDia}</span>
      <SubmitButton size="sm" variant="secondary">
        {t.planilhas.sincronizar}
      </SubmitButton>
    </ActionForm>
  )
}
