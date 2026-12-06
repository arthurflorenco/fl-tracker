import Link from 'next/link'
import { Download } from 'lucide-react'
import { getI18n, tituloDaPagina } from '@/i18n/server'
import { CORES, GraficoArea, GraficoBarras } from '@/components/graficos/Graficos'
import { buttonClass } from '@/components/ui/Button'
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

  return (
    <>
      <PageHeader
        eyebrow={t.nav.dashboard}
        titulo={td.titulo}
        descricao={td.periodoDe(f.data(`${fl.de}T12:00:00Z`), f.data(`${fl.ate}T12:00:00Z`))}
        acoes={
          <>
            {comPlanilhas && <SincronizarPlanilha pendentes={porEnviar} />}
            <a href={exportar} className={buttonClass({ variant: 'secondary' })}>
              <Download size={16} strokeWidth={1.5} /> {td.exportar}
            </a>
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
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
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

          <div className="grid gap-6 xl:grid-cols-2">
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
              <table className="w-full min-w-[560px] text-[14px]">
                <thead>
                  <tr className="text-left text-[10px] font-semibold uppercase tracking-[1.5px] text-text-dim">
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
                      <td className="py-2.5 pr-4">
                        <Link href={com({ pessoa: p.perfilId })} className="hover:text-accent">
                          {nome(p.perfilId)}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-4 text-right font-bold tabular-nums">{f.duracao(p.lancado)}</td>
                      {d.comPresenca && d.temPresencas && (
                        <>
                          <td className="py-2.5 pr-4 text-right tabular-nums">{p.presente ? f.duracao(p.presente) : '—'}</td>
                          <td className={cn('py-2.5 pr-4 text-right tabular-nums', p.porLancar > 60 && 'text-danger')}>
                            {p.presente ? f.duracao(p.porLancar) : '—'}
                          </td>
                          <td className={cn('py-2.5 text-right tabular-nums', p.diasSemHoras > 0 && 'text-danger')}>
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
              <table className="w-full min-w-[560px] text-[14px]">
                <thead>
                  <tr className="text-left text-[10px] font-semibold uppercase tracking-[1.5px] text-text-dim">
                    <th className="py-2 pr-4 font-semibold">{td.obra}</th>
                    <th className="py-2 pr-4 text-right font-semibold">{td.lancadas}</th>
                    <th className="py-2 pr-4 text-right font-semibold">{td.pessoas}</th>
                    <th className="py-2 text-right font-semibold">{td.ultimoDia}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {d.porObra.slice(0, 50).map((o) => (
                    <tr key={o.obraId}>
                      <td className="max-w-[340px] py-2.5 pr-4">
                        <Link href={com({ obra: o.obraId })} className="block truncate hover:text-accent">
                          <span className="mr-2 text-[12px] font-semibold text-accent">{obra(o.obraId)?.codigo}</span>
                          {obra(o.obraId)?.titulo}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-4 text-right font-bold tabular-nums">{f.duracao(o.minutos)}</td>
                      <td className="py-2.5 pr-4 text-right tabular-nums">{o.pessoas}</td>
                      <td className="py-2.5 text-right tabular-nums text-text-mid">{f.data(`${o.ultimoDia}T12:00:00Z`)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {d.porObra.length > 50 && <p className="mt-3 text-[12px] text-text-dim">{td.mostrar50}</p>}
            </div>
          </Cartao>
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
    'w-full bg-dark3 px-3 py-2.5 text-[14px] shadow-[inset_0_0_0_1px_var(--line)] outline-none focus:shadow-[inset_0_0_0_1px_var(--accent)]'
  return (
    <Card className="mb-6 flex flex-col gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label={td.periodo}>
        {PERIODOS_DASHBOARD.map((p) => (
          <Link
            key={p}
            href={com({ p })}
            className={cn(
              'px-3 py-1.5 text-[12px] font-semibold uppercase tracking-[1px] shadow-[inset_0_0_0_1px_var(--line)]',
              fl.periodo === p ? 'bg-accent text-[#fff] shadow-none' : 'text-text-mid hover:text-accent',
            )}
          >
            {td.periodos[p]}
          </Link>
        ))}
      </div>
      <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto] lg:items-end">
        <label className="text-[11px] font-semibold uppercase tracking-[1.5px] text-text-mid">
          {td.de}
          <input type="date" name="de" defaultValue={fl.de} className={cn(sel, 'mt-1.5')} />
        </label>
        <label className="text-[11px] font-semibold uppercase tracking-[1.5px] text-text-mid">
          {td.ate}
          <input type="date" name="ate" defaultValue={fl.ate} className={cn(sel, 'mt-1.5')} />
        </label>
        <label className="text-[11px] font-semibold uppercase tracking-[1.5px] text-text-mid">
          {td.pessoa}
          <select name="pessoa" defaultValue={fl.perfilId ?? ''} className={cn(sel, 'mt-1.5')}>
            <option value="">{td.todas}</option>
            {d.opcoes.pessoas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[11px] font-semibold uppercase tracking-[1.5px] text-text-mid">
          {td.obra}
          <select name="obra" defaultValue={fl.obraId ?? ''} className={cn(sel, 'mt-1.5')}>
            <option value="">{td.todas}</option>
            {d.opcoes.obras.map((o) => (
              <option key={o.id} value={o.id}>
                {o.titulo} ({o.codigo})
              </option>
            ))}
          </select>
        </label>
        <label className="text-[11px] font-semibold uppercase tracking-[1.5px] text-text-mid">
          {td.tarefa}
          <select name="tarefa" defaultValue={fl.tarefa ?? ''} className={cn(sel, 'mt-1.5')}>
            <option value="">{td.todas}</option>
            {d.opcoes.tarefas.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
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
    <Card className="flex flex-col gap-1">
      <p className="text-[10px] font-semibold uppercase tracking-[1.5px] text-text-dim">{label}</p>
      <p className={cn('text-[24px] font-bold tabular-nums leading-tight', destaque && 'text-accent', aviso && 'text-danger')}>{valor}</p>
    </Card>
  )
}

function Cartao({ titulo, subtitulo, children }: { titulo: string; subtitulo?: string; children: React.ReactNode }) {
  return (
    <Card>
      <h2 className="text-[12px] font-semibold uppercase tracking-[1.5px] text-text-mid">{titulo}</h2>
      {subtitulo && <p className="mt-1 text-[12px] text-text-dim">{subtitulo}</p>}
      <div className="mt-4">{children}</div>
    </Card>
  )
}

function Chip({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-2 bg-dark3 px-3 py-1.5 shadow-[inset_0_0_0_1px_var(--accent)] hover:text-accent">
      {children} <span aria-hidden>×</span>
    </Link>
  )
}

function ListaLinks({ itens }: { itens: { href: string; label: string; valor: string }[] }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-2">
      {itens.map((i) => (
        <li key={i.label}>
          <Link href={i.href} className="flex gap-2 px-2.5 py-1 text-[12px] shadow-[inset_0_0_0_1px_var(--line)] hover:text-accent">
            {i.label} <span className="text-text-dim">{i.valor}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
