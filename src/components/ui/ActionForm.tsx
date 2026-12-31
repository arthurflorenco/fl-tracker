'use client'
import { createContext, startTransition, useActionState, useContext, useEffect, useRef, type ReactNode } from 'react'
import type { Resultado } from '@/lib/acao'
import { cn } from '@/lib/utils'
import { Button } from './Button'
import { useI18n } from '@/i18n/client'
import { useAviso } from './Aviso'
import { useFecharGaveta } from './BotaoGaveta'

type Acao = (estado: Resultado | null, formData: FormData) => Promise<Resultado>

const PendenteContext = createContext(false)
const ErrosContext = createContext<Record<string, string[] | undefined>>({})
/** Erros de validação do formulário atual, por nome de campo (lido por <Field>). */
export const useErrosForm = () => useContext(ErrosContext)

/**
 * Formulário ligado a uma server action (`modules/*\/actions.ts`).
 * Pode ser usado em server components: os erros por campo chegam aos <Field> por contexto.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = true,
  onSuccess,
  aviso = true,
}: {
  action: Acao
  children: ReactNode
  className?: string
  resetOnSuccess?: boolean
  onSuccess?: (r: Extract<Resultado, { ok: true }>) => void
  /** Mostra o aviso em baixo ("Enviado" / "Não foi possível enviar" + motivo). Desligar em formulários que mudam de página. */
  aviso?: boolean
}) {
  const avisos = useAviso()
  const fecharGaveta = useFecharGaveta()
  const { t, msg } = useI18n()
  const [estado, formAction, pendente] = useActionState(async (anterior: Resultado | null, formData: FormData) => {
    let r: Resultado
    try {
      r = await action(anterior, formData)
    } catch (e) {
      // Um redirect() da ação não é um erro: deixa passar.
      if (e && typeof e === 'object' && 'digest' in e && String((e as { digest: unknown }).digest).startsWith('NEXT_REDIRECT')) throw e
      // Sem rede ou servidor em baixo: avisa em vez de não acontecer nada.
      r = { ok: false, erro: t.aviso.semLigacao }
    }
    // Ação que mudou de página (redirect): não há resultado a mostrar.
    if (!r || typeof r !== 'object') return anterior
    if (aviso) {
      if (r.ok) avisos.ok(r.mensagem ? msg(r.mensagem) : undefined)
      else avisos.erro(msg(r.erro))
    }
    if (r.ok) {
      onSuccess?.(r)
      fecharGaveta?.()
    }
    return r
  }, null)
  const ref = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (estado?.ok && resetOnSuccess) ref.current?.reset()
  }, [estado, resetOnSuccess])

  const erros = estado && !estado.ok ? (estado.campos ?? {}) : {}
  return (
    <ErrosContext.Provider value={erros}>
      <PendenteContext.Provider value={pendente}>
        {/* onSubmit em vez de action={}: o React 19 limpa o formulário depois de qualquer
          action, o que apagaria o que a pessoa escreveu quando há erro de validação.
          Aqui só se limpa em caso de sucesso (resetOnSuccess). */}
        <form
          ref={ref}
          className={className}
          onSubmit={(e) => {
            e.preventDefault()
            const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter)
            startTransition(() => formAction(fd))
          }}
        >
          {children}
          {!aviso && <Mensagem estado={estado} />}
        </form>
      </PendenteContext.Provider>
    </ErrosContext.Provider>
  )
}

function Mensagem({ estado }: { estado: Resultado | null }) {
  const { msg } = useI18n()
  if (!estado) return null
  if (estado.ok && !estado.mensagem) return null
  return (
    <p role="status" className={cn('mt-3 text-[13px] font-normal', estado.ok ? 'text-ok' : 'text-danger')}>
      {msg((estado.ok ? estado.mensagem : estado.erro) ?? '')}
    </p>
  )
}

export function SubmitButton({ children, pendente, ...props }: React.ComponentProps<typeof Button> & { pendente?: string }) {
  const pending = useContext(PendenteContext)
  const { t } = useI18n()
  return (
    <Button type="submit" disabled={pending || props.disabled} aria-busy={pending || undefined} {...props}>
      {pending ? (
        <>
          <span aria-hidden className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" />
          {pendente ?? t.comum.aGuardar}
        </>
      ) : (
        children
      )}
    </Button>
  )
}
