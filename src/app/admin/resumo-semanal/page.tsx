import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getI18n, tituloDaPagina } from '@/i18n/server'
import { buttonClass } from '@/components/ui/Button'
import { Exportar } from '@/components/ui/Exportar'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { exigirModulo } from '@/lib/modulos'
import { exigirArea } from '@/lib/session'
import { cn } from '@/lib/utils'
import { ePossivelFolga } from '@/lib/quartos'
import { dadosSemana } from '@/modules/tempos/dashboard'
import { outraSemana } from '@/modules/tempos/semana'

export const generateMetadata = tituloDaPagina('semana')

export default async function ResumoSemanalPage(props: PageProps<'/admin/resumo-semanal'>) {
  const eu = await exigirArea('semana')
  exigirModulo(eu, 'dashboard')
  const { t, f } = await getI18n()
  const ts = t.semana
  const sp = await props.searchParams
  const s = dadosSemana(eu.empresaId, typeof sp.semana === 'string' ? sp.semana : null)
  const nome = (id: string) => s.nomePessoa.get(id) ?? '—'
  const dia = (d: string) => f.diaSemana(`${d}T12:00:00Z`)
  const dur = (m: number) => (m ? f.duracao(m) : '—')
  const linhas = [...s.linhas].sort((a, b) => nome(a.perfilId).localeCompare(nome(b.perfilId), 'pt'))
  const temPresencas = linhas.some((l) => l.presente > 0)

  return (
    <>
      <PageHeader
        eyebrow={t.nav.semana}
        titulo={ts.titulo}
        descricao={ts.de(f.data(`${s.dias[0]}T12:00:00Z`), f.data(`${s.dias[6]}T12:00:00Z`))}
        acoes={<Exportar href={`/admin/resumo-semanal/exportar?semana=${s.segunda}`} label={ts.exportar} />}
      />

      <nav className="mb-6 flex flex-wrap items-center gap-2">
        <Link
          href={`/admin/resumo-semanal?semana=${outraSemana(s.segunda, -1)}`}
          className={buttonClass({ variant: 'secondary', size: 'sm' })}
        >
          <ChevronLeft size={16} strokeWidth={1.5} /> {ts.anterior}
        </Link>
        {s.segunda !== s.atual && (
          <Link href={`/admin/resumo-semanal?semana=${s.atual}`} className={buttonClass({ variant: 'secondary', size: 'sm' })}>
            {ts.estaSemana}
          </Link>
        )}
        <Link
          href={`/admin/resumo-semanal?semana=${outraSemana(s.segunda, 1)}`}
          className={buttonClass({ variant: 'secondary', size: 'sm' })}
        >
          {ts.seguinte} <ChevronRight size={16} strokeWidth={1.5} />
        </Link>
      </nav>

      {linhas.length === 0 ? (
        <EmptyState titulo={ts.vazia} />
      ) : (
        <div className="flex flex-col gap-6">
          <Card className="overflow-hidden overflow-x-auto p-0 md:p-0">
            <table className="tabela w-full sm:min-w-[820px] text-[13px]">
              <thead>
                <tr className="text-left text-[13px] font-medium text-text-dim">
                  <th className="px-4 py-3 font-semibold">{ts.pessoa}</th>
                  {s.dias.map((d) => (
                    <th key={d} className="px-2 py-3 text-right font-semibold">
                      {dia(d)}
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right font-semibold">{ts.total}</th>
                  {temPresencas && <th className="px-4 py-3 text-right font-semibold">{ts.porLancar}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {linhas.map((l) => (
                  <tr key={l.perfilId}>
                    <td data-titulo className="px-4 py-2.5">
                      {nome(l.perfilId)}
                    </td>
                    {l.celulas.map((c, i) => {
                      const falta = c.presente != null && c.presente > c.lancado
                      return (
                        <td
                          key={i}
                          data-l={dia(s.dias[i])}
                          data-vazio={!c.lancado && c.presente == null ? '' : undefined}
                          className="px-2 py-2.5 text-right tabular-nums"
                        >
                          {!c.lancado && c.presente == null && ePossivelFolga(s.dias[i]) ? (
                            <span className="block text-[12px] text-text-dim">{ts.folga}</span>
                          ) : (
                            <span className={cn('block', c.lancado ? 'font-bold' : 'text-text-dim')}>{dur(c.lancado)}</span>
                          )}
                          {c.presente != null && (
                            <span className={cn('block text-[12px]', falta ? 'text-danger' : 'text-text-dim')}>
                              {ts.presente(f.duracao(c.presente))}
                            </span>
                          )}
                        </td>
                      )
                    })}
                    <td data-acao className="px-4 py-2.5 text-right font-bold tabular-nums">
                      {dur(l.lancado)}
                    </td>
                    {temPresencas && (
                      <td
                        data-l={ts.porLancar}
                        data-vazio={l.porLancar > 0 ? undefined : ''}
                        className={cn('px-4 py-2.5 text-right tabular-nums', l.porLancar > 0 && 'text-danger')}
                      >
                        {dur(l.porLancar)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-line text-[12px] font-semibold">
                  <td data-titulo className="px-4 py-3 text-text-mid">
                    {ts.total}
                  </td>
                  {s.totaisDia.map((c, i) => (
                    <td
                      key={i}
                      data-l={dia(s.dias[i])}
                      data-vazio={c.lancado ? undefined : ''}
                      className="px-2 py-3 text-right tabular-nums"
                    >
                      {dur(c.lancado)}
                    </td>
                  ))}
                  <td data-acao className="px-4 py-3 text-right tabular-nums text-accent">
                    {dur(s.total.lancado)}
                  </td>
                  {temPresencas && <td data-vazio="" />}
                </tr>
              </tfoot>
            </table>
          </Card>

          <section>
            <h2 className="mb-3 text-[13px] font-medium text-text-mid">{ts.obrasDaSemana(s.porObra.length)}</h2>
            <Card className="overflow-hidden divide-y divide-line p-0 md:p-0">
              {s.porObra.map((o) => (
                <Link
                  key={o.obraId}
                  href={`/admin/dashboard?obra=${o.obraId}&de=${s.dias[0]}&ate=${s.dias[6]}`}
                  className="flex items-center justify-between gap-4 p-4 hover:bg-dark3 md:px-5"
                >
                  <span className="min-w-0 truncate text-[14px]">
                    <span className="mr-2 text-[12px] font-semibold text-accent">{s.obra.get(o.obraId)?.codigo}</span>
                    {s.obra.get(o.obraId)?.titulo}
                  </span>
                  <span className="shrink-0 text-right text-[13px] tabular-nums">
                    <span className="font-bold">{f.duracao(o.minutos)}</span>
                    <span className="ml-3 text-text-mid">{ts.pessoas(o.pessoas)}</span>
                  </span>
                </Link>
              ))}
            </Card>
          </section>
        </div>
      )}
    </>
  )
}
