import Link from 'next/link'
import { redirect } from 'next/navigation'
import Logo from '@/components/ui/Logo'
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm'
import { Field, Input } from '@/components/ui/Field'
import { IdiomaSwitch } from '@/components/ui/IdiomaSwitch'
import { getI18n } from '@/i18n/server'
import { lerPendente, usaAutenticador } from '@/lib/supabase/mfa'
import { entrarComCodigo } from '../actions'

export const metadata = { title: 'FL Tracker', robots: { index: false } }

/** 2.º passo da entrada: o código de 6 dígitos da app do autenticador. */
export default async function CodigoPage() {
  if (!usaAutenticador() || !(await lerPendente())) redirect('/entrar')
  const { t } = await getI18n()
  const a = t.autenticador
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center px-5 py-12">
      <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
        <Logo crop="full" className="h-9 w-auto shrink-0" title="FL Tracker" />
        <IdiomaSwitch />
      </div>
      <h1 className="text-[32px] font-medium leading-[1.05] tracking-[-1px]">{a.codigoTitulo}</h1>
      <p className="mt-4 text-[14px] text-text-mid">{a.codigoTexto}</p>
      <ActionForm aviso={false} action={entrarComCodigo} resetOnSuccess={false} className="mt-8 flex flex-col gap-4">
        <Field label={a.codigo} name="codigo">
          <Input
            name="codigo"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,7}"
            maxLength={7}
            required
            autoFocus
            className="text-[22px] tracking-[6px]"
          />
        </Field>
        <SubmitButton>{a.confirmar}</SubmitButton>
      </ActionForm>
      <p className="mt-6 text-[13px] text-text-dim">{a.perdido}</p>
      <Link href="/entrar" className="toque mt-2 text-[13px] text-accent">
        ← {a.voltar}
      </Link>
    </main>
  )
}
