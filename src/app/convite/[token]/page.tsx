import Link from 'next/link'
import { getI18n } from '@/i18n/server'
import Logo from '@/components/ui/Logo'
import { sincronizarDb } from '@/lib/mock/store'
import { aceitarConvite } from '@/modules/utilizadores/actions'
import { perfilDoConvite } from '@/modules/utilizadores/queries'

export const metadata = { title: 'Convite', robots: { index: false } }

/** Link de convite (uso único, 7 dias). Abrir não gasta o convite — só carregar em "Entrar". */
export default async function ConvitePage(props: PageProps<'/convite/[token]'>) {
  await sincronizarDb()
  const { token } = await props.params
  const { t } = await getI18n()
  const pessoa = perfilDoConvite(token)

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center px-5 py-12">
      <Logo crop="full" className="mb-10 h-16 w-auto" title="FL Tracker" />
      {pessoa ? (
        <form action={aceitarConvite} className="flex flex-col gap-6">
          <input type="hidden" name="token" value={token} />
          <h1 className="text-[32px] font-bold uppercase leading-[0.95] tracking-[-1px]">{t.convite.ola(pessoa.nome)}</h1>
          <p className="text-[14px] text-text-mid">{t.convite.texto}</p>
          <button
            type="submit"
            className="bg-accent px-6 py-4 text-[13px] font-semibold uppercase tracking-[1.5px] text-[#fff] hover:opacity-90"
          >
            {t.convite.entrar}
          </button>
        </form>
      ) : (
        <div className="flex flex-col gap-4">
          <h1 className="text-[28px] font-bold uppercase leading-[0.95] tracking-[-1px]">{t.convite.invalido}</h1>
          <p className="text-[14px] text-text-mid">{t.convite.invalidoTexto}</p>
          <Link href="/entrar" className="text-[13px] text-accent">
            {t.convite.irEntrar} →
          </Link>
        </div>
      )}
    </main>
  )
}
