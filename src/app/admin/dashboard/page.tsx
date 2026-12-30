import { ChevronDown, SlidersHorizontal } from 'lucide-react'
import Link from 'next/link'
import { getI18n, tituloDaPagina } from '@/i18n/server'
import { CORES, GraficoArea, GraficoBarras } from '@/components/graficos/Graficos'
import { buttonClass } from '@/components/ui/Button'
import { Select } from '@/components/ui/Select'
import { Exportar } from '@/components/ui/Exportar'
import { Desliza } from '@/components/ui/Desliza'
import { Anel } from '@/components/ui/Anel'
import { Barras } from '@/components/ui/Barras'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { exigirModulo } from '@/lib/modulos'
import { exigirArea } from '@/lib/session'
import { db } from '@/lib/mock/store'
import { SincronizarPlanilha } from '@/components/planilhas/SincronizarPlanilha'
import { pendentes } from '@/modules/planilhas/enviar'
import { cn } from '@/lib/utils'
import { dadosDashboard, lerFiltros, PERIODOS_DASHBOARD, type FiltrosDashboard } from '@/modules/tempos/dashboard'

export const generateMetadata = tituloDaPagina('dashboard')

const h1 = (min: number) => Math.round((min / 60) * 10) / 10

export default async function DashboardPage(props: PageProps<'/admin/dashboard'>) {
  const eu = await exigirArea('dashboard')
  exigirModulo(eu, 'dashboard')
  const { t, f } = await getI18n()
  const td = t.dashboard
  const fl = lerFiltros(eu.empresaId, await props.searchParams)
  const d = dadosDashboard(eu.empresaId, fl)
  const nome = (id: string) => d.nomePessoa.get(id) ?? '—'
  const obra = (id: string) => d.obra.get(id)

  /** URL do dashboard com um filtro trocado (os outros ficam). */
  const com = (mudar: Partial<Record<'p' | 'pessoa' | 'obra' | 'tarefa' | 'de' | 'ate', string | null>>) => {
    const atual: Record<string, string | null> = {
      p: fl.periodo,
      pessoa: fl.perfilId,
      obra: fl.obraId,
      tarefa: fl.tarefa,
      de: null,
      ate: null,
    }
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...atual, ...mudar })) if (v) q.set(k, v)
    return `/admin/dashboard?${q}`
  }
  const filtrado = fl.perfilId || fl.obraId || fl.tarefa
  const exportar = `/admin/dashboard/exportar?${new URLSearchParams(
    Object.entries({ de: fl.de, ate: fl.ate, pessoa: fl.perfilId, obra: fl.obraId, tarefa: fl.tarefa }).filter(([, v]) => v) as [
      string,
      string,
    ][],
  )}`

  // Planilhas Google ligadas (só no servidor; o segredo nunca sai daqui).
  const comPlanilhas = !!db().empresas.find((e) => e.id === eu.empresaId)?.planilhas
  const pend = comPlanilhas ? pendentes(eu.empresaId) : null
  const porEnviar = pend ? pend.horas.length + pend.presencas.length : 0

  // O número principal: das horas de presença, quantas já estão lançadas em obras.
  const pctLancado =
    d.comPresenca && d.temPresencas && d.totais.presente > 0
      ? Math.round(((d.totais.presente - d.totais.porLancar) / d.totais.presente) * 100)
      : null
  const maiorPessoa = Math.max(1, ...d.porPessoa.map((p) => p.lancado))
  const maiorObra = Math.max(1, ...d.porObra.map((o) => o.minutos))

  return (
    <>
      <PageHeader
        eyebrow={t.nav.dashboard}
        titulo={td.titulo}
        descricao={td.periodoDe(f.data(`${fl.de}T12:00:00Z`), f.data(`${fl.ate}T12:00:00Z`))}
        acoes={
          <>
            {comPlanilhas && <SincronizarPlanilha pendentes={porEnviar} />}
            <Exportar href={exportar} label={td.exportar} />
          </>
        }
      />

      <Filtros fl={fl} d={d} td={td} com={com} />

      {filtrado && (
        <div className="mb-6 flex flex-wrap items-center gap-2 text-[13px]">
          {fl.perfilId && <Chip href={com({ pessoa: null })}>{nome(fl.perfilId)}</Chip>}
          {fl.obraId && <Chip href={com({ obra: null })}>{obra(fl.obraId)?.titulo ?? fl.obraId}</Chip>}
          {fl.tarefa && <Chip href={com({ tarefa: null })}>{fl.tarefa}</Chip>}
          <Link href={com({ pessoa: null, obra: null, tarefa: null })} className="ml-2 text-text-mid hover:text-accent">
            {td.limparFiltros}
          </Link>
        </div>
      )}

      {d.totais.lancado === 0 && d.totais.presente === 0 ? (
        <EmptyState titulo={td.semDados} texto={td.semDadosTexto} />
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
            <Card className="flex items-center gap-5 md:max-xl:col-span-2 xl:flex-col xl:justify-center xl:gap-6">
              {pctLancado != null && (
                <Anel valor={pctLancado} label={td.lancadoDoPresente} className="size-[132px] xl:size-[210px]">
                  <span className="numero block text-[34px] leading-none xl:text-[56px]">{pctLancado}%</span>
                </Anel>
              )}
              <div className="min-w-0 xl:text-center">
                {pctLancado != null ? (
                  <p className="text-[17px] font-medium leading-snug">{td.lancadoDoPresente}</p>
                ) : (
                  <p className="text-[15px] text-text-mid">{td.lancadas}</p>
                )}
                <p
                  className={cn('mt-1 tabular-nums', pctLancado != null ? 'text-[15px] text-text-mid' : 'numero text-[52px] leading-none')}
                >
                  {f.horas(h1(d.totais.lancado))}
                </p>
                {pctLancado != null && d.totais.porLancar > 0 && (
                  <p className="mt-1 text-[15px] font-medium text-danger">
                    {td.porLancar}: {f.horas(h1(d.totais.porLancar))}
                  </p>
                )}
              </div>
            </Card>
            <Cartao titulo={td.porPessoa}>
              <Barras
                linhas={d.porPessoa
                  .filter((p) => p.lancado > 0)
                  .slice(0, 5)
                  .map((p) => ({
                    id: p.perfilId,
                    href: com({ pessoa: p.perfilId }),
                    nome: nome(p.perfilId),
                    valor: f.horas(h1(p.lancado)),
                    pct: (p.lancado / maiorPessoa) * 100,
                  }))}
              />
            </Cartao>
            <Cartao titulo={td.topObras}>
              <Barras
                linhas={d.porObra.slice(0, 5).map((o) => ({
                  id: o.obraId,
                  href: com({ obra: o.obraId }),
                  nome: obra(o.obraId)?.titulo ?? o.obraId,
                  valor: f.horas(h1(o.minutos)),
                  pct: (o.minutos / maiorObra) * 100,
                }))}
              />
            </Cartao>
          </div>

          <details className="group">
            <summary
              className={buttonClass({ variant: 'secondary', className: 'w-full list-none md:w-auto [&::-webkit-details-marker]:hidden' })}
            >
              {td.maisDetalhe}
              <ChevronDown size={18} strokeWidth={1.75} className="transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-4 flex flex-col gap-6">
              <div className="grid grid-cols-2 gap-3 max-md:[&>*:last-child:nth-child(odd)]:col-span-2 md:grid-cols-3 xl:grid-cols-6">
                <Numero label={td.lancadas} valor={f.horas(h1(d.totais.lancado))} destaque />
                {d.comPresenca && d.temPresencas && (
                  <>
                    <Numero label={td.presentes} valor={f.horas(h1(d.totais.presente))} />
                    <Numero
                      label={td.porLancar}
                      valor={f.horas(h1(d.totais.porLancar))}
                      aviso={d.totais.presente > 0 && d.totais.porLancar / d.totais.presente > 0.1}
                    />
                  </>
                )}
                <Numero label={td.pessoas} valor={String(d.totais.pessoas)} />
                <Numero label={td.obras} valor={String(d.totais.obras)} />
                {d.totais.km > 0 && <Numero label={td.km} valor={`${f.numero(Math.round(d.totais.km))} km`} />}
              </div>

              <Cartao titulo={td.porSemana}>
                <GraficoArea
                  dados={d.porSemana.map(([semana, m]) => ({ semana, h: h1(m) }))}
                  x="semana"
                  formatoX="semana"
                  formato="horas"
                  series={[{ chave: 'h', label: td.lancadas }]}
                />
              </Cartao>

              <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <Cartao titulo={td.porTarefa} subtitulo={td.cliqueParaFiltrar}>
                  <GraficoBarras
                    dados={d.porTarefa.map(([tarefa, m]) => ({ tarefa, h: h1(m) }))}
                    x="tarefa"
                    horizontal
                    formato="horas"
                    altura={Math.max(220, d.porTarefa.length * 30)}
                    series={[{ chave: 'h', label: td.lancadas }]}
                  />
                  <ListaLinks itens={d.porTarefa.map(([tarefa, m]) => ({ href: com({ tarefa }), label: tarefa, valor: f.duracao(m) }))} />
                </Cartao>
                <Cartao titulo={td.topObras} subtitulo={td.cliqueParaFiltrar}>
                  <GraficoBarras
                    dados={d.porObra.slice(0, 10).map((o) => ({ obra: obra(o.obraId)?.titulo ?? o.obraId, h: h1(o.minutos) }))}
                    x="obra"
                    horizontal
                    formato="horas"
                    altura={320}
                    series={[{ chave: 'h', label: td.lancadas, cor: CORES[1] }]}
                  />
                </Cartao>
              </div>

              <Cartao titulo={td.porPessoa} subtitulo={d.comPresenca && d.temPresencas ? td.porPessoaSub : undefined}>
                {d.comPresenca && d.temPresencas && d.porPessoa.some((p) => p.presente > 0) && (
                  <GraficoBarras
                    dados={d.porPessoa
                      .filter((p) => p.presente > 0)
                      .map((p) => ({ pessoa: nome(p.perfilId), presente: h1(p.presente), lancado: h1(p.lancadoComPresenca) }))}
                    x="pessoa"
                    formato="horas"
                    altura={260}
                    series={[
                      { chave: 'presente', label: td.presentes, cor: CORES[2] },
                      { chave: 'lancado', label: td.lancadasNosDias },
                    ]}
                  />
                )}
                <div className="mt-4 overflow-x-auto">
                  <table className="tabela w-full sm:min-w-[560px] text-[14px]">
                    <thead>
                      <tr className="text-left text-[13px] font-medium text-text-dim">
                        <th className="py-2 pr-4 font-semibold">{td.pessoa}</th>
                        <th className="py-2 pr-4 text-right font-semibold">{td.lancadas}</th>
                        {d.comPresenca && d.temPresencas && (
                          <>
                            <th className="py-2 pr-4 text-right font-semibold">{td.presentes}</th>
                            <th className="py-2 pr-4 text-right font-semibold">{td.porLancar}</th>
                            <th className="py-2 text-right font-semibold">{td.diasSemHoras}</th>
                          </>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {d.porPessoa.map((p) => (
                        <tr key={p.perfilId}>
                          <td data-titulo className="py-2.5 pr-4">
                            <Link href={com({ pessoa: p.perfilId })} className="hover:text-accent">
                              {nome(p.perfilId)}
                            </Link>
                          </td>
                          <td data-l={td.lancadas} className="py-2.5 pr-4 text-right font-bold tabular-nums">
                            {f.duracao(p.lancado)}
                          </td>
                          {d.comPresenca && d.temPresencas && (
                            <>
                              <td data-l={td.presentes} className="py-2.5 pr-4 text-right tabular-nums">
                                {p.presente ? f.duracao(p.presente) : '—'}
                              </td>
                              <td
                                data-l={td.porLancar}
                                className={cn('py-2.5 pr-4 text-right tabular-nums', p.porLancar > 60 && 'text-danger')}
                              >
                                {p.presente ? f.duracao(p.porLancar) : '—'}
                              </td>
                              <td
                                data-l={td.diasSemHoras}
                                className={cn('py-2.5 text-right tabular-nums', p.diasSemHoras > 0 && 'text-danger')}
                              >
                                {p.presente ? p.diasSemHoras : '—'}
                              </td>
                            </>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Cartao>

              <Cartao titulo={td.obrasTabela(d.porObra.length)}>
                <div className="overflow-x-auto">
                  <table className="tabela w-full sm:min-w-[560px] text-[14px]">
                    <thead>
                      <tr className="text-left text-[13px] font-medium text-text-dim">
                        <th className="py-2 pr-4 font-semibold">{td.obra}</th>
                        <th className="py-2 pr-4 text-right font-semibold">{td.lancadas}</th>
                        <th className="py-2 pr-4 text-right font-semibold">{td.pessoas}</th>
                        <th className="py-2 text-right font-semibold">{td.ultimoDia}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {d.porObra.slice(0, 50).map((o) => (
                        <tr key={o.obraId}>
                          <td data-titulo className="max-w-[340px] py-2.5 pr-4">
                            <Link href={com({ obra: o.obraId })} className="block truncate hover:text-accent">
                              <span className="mr-2 text-[12px] font-semibold text-accent">{obra(o.obraId)?.codigo}</span>
                              {obra(o.obraId)?.titulo}
                            </Link>
                          </td>
                          <td data-l={td.lancadas} className="py-2.5 pr-4 text-right font-bold tabular-nums">
                            {f.duracao(o.minutos)}
                          </td>
                          <td data-l={td.pessoas} className="py-2.5 pr-4 text-right tabular-nums">
                            {o.pessoas}
                          </td>
                          <td data-l={td.ultimoDia} className="py-2.5 text-right tabular-nums text-text-mid">
                            {f.data(`${o.ultimoDia}T12:00:00Z`)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {d.porObra.length > 50 && <p className="mt-3 text-[12px] text-text-dim">{td.mostrar50}</p>}
                </div>
              </Cartao>
            </div>
          </details>
        </div>
      )}
    </>
  )
}

type Dados = ReturnType<typeof dadosDashboard>
type TD = Awaited<ReturnType<typeof getI18n>>['t']['dashboard']

/** Filtros num formulário GET: funcionam sem JavaScript e o URL pode ser partilhado. */
function Filtros({ fl, d, td, com }: { fl: FiltrosDashboard; d: Dados; td: TD; com: (m: Record<string, string | null>) => string }) {
  const sel =
    'w-full rounded-[var(--radius-ctl)] bg-dark3 px-3 py-2.5 text-[16px] font-normal normal-case tracking-normal text-white outline-none md:text-[14px] shadow-[inset_0_0_0_1px_var(--linha-campo)] focus:shadow-[inset_0_0_0_2px_var(--accent)]'
  return (
    <Card className="mb-5 flex flex-col gap-3 max-md:p-4 md:mb-6 md:gap-4">
      <Desliza className="max-md:pb-0" aria-label={td.periodo}>
        {PERIODOS_DASHBOARD.map((p) => (
          <Link
            key={p}
            href={com({ p })}
            aria-current={fl.periodo === p ? 'page' : undefined}
            className={cn(
              'shrink-0 rounded-full px-4 py-3 text-[14px] font-medium md:px-3.5 md:py-1.5 md:text-[13px]',
              fl.periodo === p ? 'bg-ink text-on-ink' : 'text-text-mid shadow-[inset_0_0_0_1px_var(--line)] hover:text-accent',
            )}
          >
            {td.periodos[p]}
          </Link>
        ))}
      </Desliza>
      {/* No telemóvel os filtros abrem com um toque, para os números aparecerem logo. Sem JavaScript também funciona. */}
      <input type="checkbox" id="abrir-filtros" className="peer sr-only md:hidden" />
      <label
        htmlFor="abrir-filtros"
        className="flex min-h-11 cursor-pointer items-center justify-between rounded-[var(--radius-ctl)] px-1 text-[15px] font-medium peer-focus-visible:outline-2 peer-focus-visible:outline-accent md:hidden peer-checked:[&>svg]:rotate-180"
      >
        <span className="flex items-center gap-2.5">
          <SlidersHorizontal size={18} strokeWidth={1.75} /> {td.filtros}
        </span>
        <ChevronDown size={18} strokeWidth={1.75} className="transition-transform" />
      </label>
      <form
        method="get"
        className="hidden grid-cols-2 gap-3 peer-checked:grid md:grid max-md:[&>button]:col-span-2 max-md:[&>label:nth-of-type(n+3)]:col-span-2 sm:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto] lg:items-end"
      >
        <label className="text-[13px] font-medium text-text-mid">
          {td.de}
          <input type="date" name="de" defaultValue={fl.de} className={cn(sel, 'mt-1.5')} />
        </label>
        <label className="text-[13px] font-medium text-text-mid">
          {td.ate}
          <input type="date" name="ate" defaultValue={fl.ate} className={cn(sel, 'mt-1.5')} />
        </label>
        <label className="text-[13px] font-medium text-text-mid">
          {td.pessoa}
          <span className="mt-1.5 block">
            <Select name="pessoa" defaultValue={fl.perfilId ?? ''} className={sel}>
              <option value="">{td.todas}</option>
              {d.opcoes.pessoas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </Select>
          </span>
        </label>
        <label className="text-[13px] font-medium text-text-mid">
          {td.obra}
          <span className="mt-1.5 block">
            <Select name="obra" defaultValue={fl.obraId ?? ''} className={sel}>
              <option value="">{td.todas}</option>
              {d.opcoes.obras.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.titulo} ({o.codigo})
                </option>
              ))}
            </Select>
          </span>
        </label>
        <label className="text-[13px] font-medium text-text-mid">
          {td.tarefa}
          <span className="mt-1.5 block">
            <Select name="tarefa" defaultValue={fl.tarefa ?? ''} className={sel}>
              <option value="">{td.todas}</option>
              {d.opcoes.tarefas.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </Select>
          </span>
        </label>
        <button type="submit" className={buttonClass()}>
          {td.aplicar}
        </button>
      </form>
    </Card>
  )
}

function Numero({ label, valor, destaque, aviso }: { label: string; valor: string; destaque?: boolean; aviso?: boolean }) {
  return (
    <Card destaque={destaque} className="flex flex-col gap-2">
      <p className="text-[13px] font-medium text-text-dim">{label}</p>
      <p className={cn('numero text-[30px] leading-none md:text-[34px]', aviso && 'text-danger')}>{valor}</p>
    </Card>
  )
}

function Cartao({ titulo, subtitulo, children }: { titulo: string; subtitulo?: string; children: React.ReactNode }) {
  return (
    <Card>
      <h2 className="text-[20px]">{titulo}</h2>
      {subtitulo && <p className="mt-1 text-[14px] text-text-mid">{subtitulo}</p>}
      <div className="mt-4">{children}</div>
    </Card>
  )
}

function Chip({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-2 rounded-full bg-ink px-3.5 py-1.5 text-on-ink hover:opacity-90">
      {children} <span aria-hidden>×</span>
    </Link>
  )
}

function ListaLinks({ itens }: { itens: { href: string; label: string; valor: string }[] }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-2">
      {itens.map((i) => (
        <li key={i.label}>
          <Link
            href={i.href}
            className="flex gap-2 rounded-full bg-dark3 px-3 py-1 text-[12px] max-md:px-4 max-md:py-3 max-md:text-[13px] hover:text-accent"
          >
            {i.label} <span className="text-text-dim">{i.valor}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
