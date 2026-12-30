import Link from 'next/link'
import { redirect } from 'next/navigation'
import Logo from '@/components/ui/Logo'
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm'
import { Field, Input } from '@/components/ui/Field'
import { IdiomaSwitch } from '@/components/ui/IdiomaSwitch'
import { getI18n } from '@/i18n/server'
import { autenticadoresAtivos, clienteDoPendente, lerPendente, usaAutenticador } from '@/lib/supabase/mfa'
import { ativarAutenticador } from '../actions'

export const metadata = { title: 'FL Tracker', robots: { index: false } }
export const dynamic = 'force-dynamic'

/**
 * Ativar o autenticador (obrigatório): mostra o QR do Supabase e pede o 1.º código.
 * Cada visita cria um fator novo e apaga os que ficaram por ativar.
 */
export default async function AtivarAutenticadorPage() {
  const p = usaAutenticador() ? await lerPendente() : null
  if (!p) redirect('/entrar')
  const sb = await clienteDoPendente(p)
  if (!sb) redirect('/entrar')
  if ((await autenticadoresAtivos(sb)).length) redirect('/entrar/codigo')

  const { data: fatores } = await sb.auth.mfa.listFactors()
  for (const f of fatores?.all ?? []) if (f.status === 'unverified') await sb.auth.mfa.unenroll({ factorId: f.id })
  const { data, error } = await sb.auth.mfa.enroll({
    factorType: 'totp',
    issuer: 'FL Tracker',
    friendlyName: `FL Tracker ${new Date().toISOString().slice(0, 16)}`,
  })
  if (error || !data) redirect('/entrar')

  const { t } = await getI18n()
  const a = t.autenticador
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center px-5 py-12">
      <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
        <Logo crop="full" className="h-9 w-auto shrink-0" title="FL Tracker" />
        <IdiomaSwitch />
      </div>
      <h1 className="text-[32px] font-medium leading-[1.05] tracking-[-1px]">{a.ativarTitulo}</h1>
      <p className="mt-4 text-[14px] text-text-mid">{a.ativarTexto}</p>
      <ol className="mt-6 flex list-decimal flex-col gap-2 pl-5 text-[14px]">
        {a.passos.map((passo) => (
          <li key={passo}>{passo}</li>
        ))}
      </ol>
      {/* QR do Supabase (SVG em data URL): fundo branco para as câmaras o lerem também no tema escuro. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={data.totp.qr_code} alt="QR" className="mt-6 h-56 w-56 self-center rounded-2xl bg-[#fff] p-3" />
      <p className="mt-4 text-[13px] text-text-mid">{a.semCamara}</p>
      <code className="mt-2 select-all break-all bg-dark2 px-3 py-2 text-[14px] tracking-[1px]">{data.totp.secret}</code>
      <ActionForm aviso={false} action={ativarAutenticador} resetOnSuccess={false} className="mt-6 flex flex-col gap-4">
        <input type="hidden" name="factorId" value={data.id} />
        <Field label={t.autenticador.codigo} name="codigo">
          <Input
            name="codigo"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,7}"
            maxLength={7}
            required
            className="text-[22px] tracking-[6px]"
          />
        </Field>
        <SubmitButton>{a.confirmar}</SubmitButton>
      </ActionForm>
      <Link href="/entrar" className="toque mt-6 text-[13px] text-accent">
        ← {a.voltar}
      </Link>
    </main>
  )
}
