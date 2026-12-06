import Link from 'next/link'
import { redirect } from 'next/navigation'
import { BotaoEnviar } from '@/components/ui/BotaoEnviar'
import { getSessao } from '@/lib/session'
import { getI18n } from '@/i18n/server'
import Logo from '@/components/ui/Logo'
import { IdiomaSwitch } from '@/components/ui/IdiomaSwitch'
import { sincronizarDb } from '@/lib/mock/store'
import { usaSupabase } from '@/lib/mock/supabase-loja'
import { PALAVRA_PASSE_MIN } from '@/lib/supabase/auth'
import { aceitarConvite } from '@/modules/utilizadores/actions'
import { perfilDoConvite } from '@/modules/utilizadores/queries'
import { semEmail } from '@/modules/utilizadores/schema'

export const metadata = { title: 'Convite', robots: { index: false } }

/** Link de convite (uso único, 7 dias). Abrir não gasta o convite — só carregar em "Entrar". */
export default async function ConvitePage(props: PageProps<'/convite/[token]'>) {
  await sincronizarDb()
  const { token } = await props.params
  const { erro } = await props.searchParams
  const { t } = await getI18n()
  const pessoa = perfilDoConvite(token)
  // Convite já gasto por esta mesma pessoa (ex.: duplo toque no botão): já tem sessão → painel.
  if (!pessoa && (await getSessao())) redirect('/admin')
  const real = usaSupabase()
  const campo =
    'w-full rounded-[var(--radius-ctl)] bg-dark3 px-4 py-3 text-[15px] font-normal normal-case tracking-normal text-white focus:outline-none focus:shadow-[inset_0_0_0_2px_var(--accent)]'

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center px-5 py-12">
      <div className="mb-10 flex items-center justify-between">
        <Logo crop="full" className="h-16 w-auto" title="FL Tracker" />
        <IdiomaSwitch />
      </div>
      {pessoa ? (
        <form action={aceitarConvite} className="card-premium flex flex-col gap-6 rounded-[var(--radius-card)] bg-dark2 p-6">
          <input type="hidden" name="token" value={token} />
          <h1 className="text-[32px] font-medium leading-[1.05] tracking-[-1px]">{t.convite.ola(pessoa.nome)}</h1>
          <p className="text-[14px] text-text-mid">{real ? t.convite.textoReal : t.convite.texto}</p>
          {real && (
            <div className="flex flex-col gap-4">
              <label className="flex flex-col gap-2 text-[11px] font-medium uppercase tracking-[1.2px] text-text-dim">
                {t.convite.email}
                {semEmail(pessoa.email) ? (
                  <input className={campo} type="email" name="email" required autoComplete="username" />
                ) : (
                  <input className={campo} value={pessoa.email} readOnly autoComplete="username" name="email" />
                )}
              </label>
              <label className="flex flex-col gap-2 text-[11px] font-medium uppercase tracking-[1.2px] text-text-dim">
                {t.convite.palavraPasse}
                <input
                  className={campo}
                  type="password"
                  name="palavraPasse"
                  minLength={PALAVRA_PASSE_MIN}
                  required
                  autoComplete="new-password"
                />
              </label>
              <label className="flex flex-col gap-2 text-[11px] font-medium uppercase tracking-[1.2px] text-text-dim">
                {t.convite.repetir}
                <input
                  className={campo}
                  type="password"
                  name="repetir"
                  minLength={PALAVRA_PASSE_MIN}
                  required
                  autoComplete="new-password"
                />
              </label>
              {typeof erro === 'string' && t.convite.erros[erro] && <p className="text-[13px] text-danger">{t.convite.erros[erro]}</p>}
            </div>
          )}
          <BotaoEnviar className="rounded-full bg-accent px-6 py-4 text-[15px] font-medium text-on-accent hover:bg-accent-dk disabled:opacity-60">
            {t.convite.entrar}
          </BotaoEnviar>
        </form>
      ) : (
        <div className="card-premium flex flex-col gap-4 rounded-[var(--radius-card)] bg-dark2 p-6">
          <h1 className="text-[28px] font-medium leading-[1.05] tracking-[-1px]">{t.convite.invalido}</h1>
          <p className="text-[14px] text-text-mid">{t.convite.invalidoTexto}</p>
          <Link href="/entrar" className="text-[13px] text-accent">
            {t.convite.irEntrar} →
          </Link>
        </div>
      )}
    </main>
  )
}
