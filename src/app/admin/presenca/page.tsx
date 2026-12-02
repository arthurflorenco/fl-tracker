import Link from 'next/link'
import { getI18n, tituloDaPagina } from '@/i18n/server'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { PresencaDia } from '@/components/registo/PresencaDia'
import { chaveDia } from '@/lib/format'
import { exigirModulo } from '@/lib/modulos'
import { eAdmin } from '@/lib/permissions'
import { diasPermitidos } from '@/lib/quartos'
import { exigirArea } from '@/lib/session'
import { cn } from '@/lib/utils'
import { presencaDoDia, presencasDoDia, presencasDoPerfilDesde } from '@/modules/presencas/queries'
import { HORARIO_HABITUAL } from '@/modules/presencas/schema'
import { minutosPorPessoaDia } from '@/modules/tempos/queries'
import { listarPerfis } from '@/modules/utilizadores/queries'

export const generateMetadata = tituloDaPagina('presenca')

const periodo = (a: string | null, b: string | null) => (a && b ? `${a}–${b}` : '—')

export default async function PresencaPage(props: PageProps<'/admin/presenca'>) {
  const eu = await exigirArea('presenca')
  exigirModulo(eu, 'presencas')
  const { t, f } = await getI18n()
  const tp = t.presenca
  const dias = diasPermitidos(new Date())
  const sp = await props.searchParams
  const dia = typeof sp.dia === 'string' && dias.includes(sp.dia) ? sp.dia : dias[0]
  const rotuloDia = (valor: string) =>
    valor === dias[0] ? t.registo.hoje : valor === dias[1] ? t.registo.ontem : f.diaSemana(`${valor}T12:00:00Z`)

  // Os meus últimos 14 dias: presença vs. horas lançadas.
  const desde = chaveDia(new Date(Date.parse(`${dias[0]}T12:00:00Z`) - 13 * 86_400_000))
  const minhas = presencasDoPerfilDesde(eu.id, desde)
  const meusMinutos = minutosPorPessoaDia(eu.empresaId, desde, dias[0], eu.id)
  const atual = presencaDoDia(eu.id, dia)

  // Administração: a equipa no dia escolhido (quem falta primeiro).
  const admin = eAdmin(eu)
  const equipa = admin
    ? (() => {
        const presencas = new Map(presencasDoDia(eu.empresaId, dia).map((p) => [p.perfilId, p]))
        const lancado = minutosPorPessoaDia(eu.empresaId, dia, dia)
        return listarPerfis(eu.empresaId)
          .filter((p) => p.ativo)
          .map((p) => ({ perfil: p, presenca: presencas.get(p.id) ?? null, lancado: lancado.get(`${p.id}|${dia}`) ?? 0 }))
          .sort((a, b) => Number(!!a.presenca) - Number(!!b.presenca) || a.perfil.nome.localeCompare(b.perfil.nome, 'pt'))
      })()
    : []
  const emFalta = equipa.filter((x) => !x.presenca).length

  return (
    <>
      <PageHeader eyebrow={t.nav.presenca} titulo={tp.titulo} descricao={tp.descricao} />

      <nav className="mb-4 flex flex-wrap gap-2" aria-label={t.registo.dia}>
        {dias.map((d) => (
          <Link
            key={d}
            href={`/admin/presenca?dia=${d}`}
            className={cn(
              'px-3 py-1.5 text-[12px] font-semibold uppercase tracking-[1px] shadow-[inset_0_0_0_1px_var(--line)]',
              d === dia ? 'bg-accent text-[#fff] shadow-none' : 'text-text-mid hover:text-accent',
            )}
          >
            {rotuloDia(d)}
          </Link>
        ))}
      </nav>

      <div className="flex flex-col gap-8">
        <PresencaDia
          key={`${dia}-${atual?.alteradoEm ?? 'nova'}`}
          dia={dia}
          atual={atual}
          habitual={HORARIO_HABITUAL}
          titulo={tp.doDia(rotuloDia(dia))}
        />

        {admin && (
          <section>
            <h2 className="mb-3 text-[12px] font-semibold uppercase tracking-[1.5px] text-text-mid">
              {tp.equipaNoDia(rotuloDia(dia))}
              {emFalta > 0 && <span className="ml-3 text-danger">{tp.emFalta(emFalta)}</span>}
            </h2>
            <Card className="overflow-x-auto p-0 md:p-0">
              <table className="w-full min-w-[560px] text-[14px]">
                <thead>
                  <tr className="text-left text-[10px] font-semibold uppercase tracking-[1.5px] text-text-dim">
                    <th className="px-4 py-3 font-semibold">{tp.pessoa}</th>
                    <th className="px-4 py-3 font-semibold">{tp.manha}</th>
                    <th className="px-4 py-3 font-semibold">{tp.tarde}</th>
                    <th className="px-4 py-3 text-right font-semibold">{tp.presente}</th>
                    <th className="px-4 py-3 text-right font-semibold">{tp.lancado}</th>
                    <th className="px-4 py-3 text-right font-semibold">{tp.porLancar}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {equipa.map(({ perfil, presenca, lancado }) => {
                    const falta = presenca ? Math.max(0, presenca.minutos - lancado) : 0
                    return (
                      <tr key={perfil.id}>
                        <td className="px-4 py-2.5">{perfil.nome}</td>
                        {presenca ? (
                          <>
                            <td className="px-4 py-2.5 tabular-nums">{periodo(presenca.entradaManha, presenca.saidaManha)}</td>
                            <td className="px-4 py-2.5 tabular-nums">{periodo(presenca.entradaTarde, presenca.saidaTarde)}</td>
                            <td className="px-4 py-2.5 text-right font-bold tabular-nums">{f.duracao(presenca.minutos)}</td>
                          </>
                        ) : (
                          <td colSpan={3} className="px-4 py-2.5 text-danger">
                            {tp.semPresenca}
                          </td>
                        )}
                        <td className="px-4 py-2.5 text-right tabular-nums">{lancado ? f.duracao(lancado) : '—'}</td>
                        <td className={cn('px-4 py-2.5 text-right tabular-nums', falta > 0 && 'text-danger')}>
                          {presenca ? f.duracao(falta) : '—'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </Card>
          </section>
        )}

        <section>
          <h2 className="mb-3 text-[12px] font-semibold uppercase tracking-[1.5px] text-text-mid">{tp.ultimos14}</h2>
          <Card className="divide-y divide-line p-0 md:p-0">
            {minhas.length === 0 && <p className="p-5 text-[14px] text-text-dim">{tp.semRegistos}</p>}
            {minhas.map((p) => {
              const lancado = meusMinutos.get(`${eu.id}|${p.dia}`) ?? 0
              const falta = Math.max(0, p.minutos - lancado)
              return (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4 md:px-5">
                  <span>
                    <span className="block text-[14px]">{f.diaSemana(`${p.dia}T12:00:00Z`)}</span>
                    <span className="block text-[12px] tabular-nums text-text-mid">
                      {periodo(p.entradaManha, p.saidaManha)} · {periodo(p.entradaTarde, p.saidaTarde)}
                    </span>
                  </span>
                  <span className="text-right text-[13px] tabular-nums">
                    <span className="block font-bold">{f.duracao(p.minutos)}</span>
                    <span className={cn('block text-[12px]', falta > 0 ? 'text-danger' : 'text-text-mid')}>
                      {falta > 0 ? tp.faltaLancar(f.duracao(falta)) : tp.tudoLancado}
                    </span>
                  </span>
                </div>
              )
            })}
          </Card>
        </section>
      </div>
    </>
  )
}
