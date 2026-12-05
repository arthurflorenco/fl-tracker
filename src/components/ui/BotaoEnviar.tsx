'use client'
import { useFormStatus } from 'react-dom'
import { useI18n } from '@/i18n/client'

/**
 * Botão de envio para formulários simples (<form action={…}>, sem ActionForm): fica bloqueado
 * enquanto o pedido corre, para um duplo toque não enviar duas vezes (ex.: gastar um convite).
 */
export function BotaoEnviar({ children, className }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus()
  const { t } = useI18n()
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={className}>
      {pending ? t.comum.aGuardar : children}
    </button>
  )
}
