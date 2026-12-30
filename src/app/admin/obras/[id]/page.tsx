import Link from 'next/link'
import { getI18n, tituloDaPagina } from '@/i18n/server'
import { notFound } from 'next/navigation'
import { Timer } from 'lucide-react'
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm'
import { Badge } from '@/components/ui/Badge'
import { buttonClass } from '@/components/ui/Button'
import { Exportar } from '@/components/ui/Exportar'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field, Input, Select } from '@/components/ui/Field'
import { SectionTitle } from '@/components/ui/PageHeader'
import { Tabs } from '@/components/ui/Tabs'
import { CapaObra } from '@/components/obras/CapaObra'
import { VisaoObra } from '@/components/obras/VisaoObra'
import { resumoFinanceiroObra } from '@/modules/financeiro/queries'
import { SelectEstado } from '@/components/obras/SelectEstado'
import { tomEtapa } from '@/components/obras/estadoTom'
import { Anotar } from '@/components/anotar/Anotar'
import { Galeria, type FotoGaleria } from '@/components/anotar/Galeria'
import { exigirArea } from '@/lib/session'
import { temModulo, type Modulo, destinoRegistoObra, usaQrObras } from '@/lib/modulos'
import { eAdmin, podeArquivar, podeEditarRegisto, podeGerirObra, podeVerFinanceiro } from '@/lib/permissions'
import { ResumoObra } from '@/components/financeiro/ResumoObra'
import { obraParaPerfil, responsaveisDaObra } from '@/modules/obras/queries'
import { adicionarResponsavel, alterarEstadoObra, removerResponsavel } from '@/modules/obras/actions'
import { etapasDaObra } from '@/modules/etapas/queries'
import { alterarEstadoEtapa } from '@/modules/etapas/actions'
import { elementosDaObra } from '@/modules/elementos/queries'
import { TIPOS_ELEMENTO } from '@/modules/elementos/schema'
import { alterarEstadoElemento, alternarQrElemento, criarElemento } from '@/modules/elementos/actions'
import { minutosPorEtapa, registosDaObra } from '@/modules/tempos/queries'
import { notasDaObra } from '@/modules/notas/queries'
import { TIPOS_NOTA_ALERTA } from '@/modules/notas/schema'
import { marcarNotaResolvida } from '@/modules/notas/actions'
import { fotografiasDaObra } from '@/modules/fotografias/queries'
import { historicoDaObra } from '@/modules/auditoria/queries'
import { listarPerfis, nomeDe } from '@/modules/utilizadores/queries'

export const generateMetadata = tituloDaPagina('obra')

const TABS = ['geral', 'notas', 'trabalho', 'tempos', 'resumo', 'historico'] as const
/** Nomes antigos em links já guardados, QR Codes de elementos incluídos. */
const ANTIGOS: Record<string, string> = { fotografias: 'notas', etapas: 'trabalho', elementos: 'trabalho' }
type Tab = (typeof TABS)[number]

export default async function ObraPage(props: PageProps<'/admin/obras/[id]'>) {
  const eu = await exigirArea('obras')
  const { t, f } = await getI18n()
  const to = t.obra
  const { id } = await props.params
  const sp = await props.searchParams
  const obra = obraParaPerfil(id, eu)
  if (!obra) notFound()

  const mod = (m: Modulo) => temModulo(eu, m)
  const financeiro = podeVerFinanceiro(eu) && mod('financeiro')
  // Separadores de módulos desligados para esta empresa não existem.
  const comNotas = mod('notas')
  const comFotos = mod('fotografias')
  const anota = comNotas || comFotos
  const nomeTab = (ANTIGOS[String(sp.tab)] ?? sp.tab) as Tab
  const tabLigado = (x: Tab) => TABS.includes(x) && (x !== 'notas' || anota) && (x !== 'resumo' || financeiro)
  const tab: Tab = tabLigado(nomeTab) ? nomeTab : 'geral'
  const etapas = etapasDaObra(obra.id)
  const elementos = elementosDaObra(obra.id)
  const registos = registosDaObra(obra.id)
  const notas = notasDaObra(obra.id)
  const fotos = fotografiasDaObra(obra.id)
  const paraGaleria = (l: typeof fotos): FotoGaleria[] =>
    l.map((x) => ({
      id: x.id,
      legenda: x.legenda,
      detalhe: [x.autor?.nome, f.dataHora(x.criadoEm), x.elemento?.referencia].filter(Boolean).join(' · '),
      alt: to.fotoDe(obra.codigo),
    }))
  const notasVisiveis = comNotas ? notas : []
  const fotosVisiveis = comFotos ? fotos : []
  // Fotografias enviadas sem texto: as da mesma pessoa no mesmo minuto ficam juntas.
  const soltas = new Map<string, typeof fotos>()
  for (const x of fotosVisiveis)
    if (!notasVisiveis.some((n) => n.id === x.notaId)) {
      const k = `${x.autorId}|${x.criadoEm.slice(0, 16)}`
      soltas.set(k, [...(soltas.get(k) ?? []), x])
    }
  const anotacoes = [
    ...notasVisiveis.map((nota) => ({ em: nota.criadoEm, nota, fotos: fotosVisiveis.filter((x) => x.notaId === nota.id) })),
    ...[...soltas.values()].map((l) => ({ em: l[0].criadoEm, nota: null, fotos: l })),
  ].sort((a, b) => b.em.localeCompare(a.em))
  const gestor = podeGerirObra(eu)
  const responsaveis = responsaveisDaObra(obra.id)
  const candidatos = gestor ? listarPerfis(eu.empresaId).filter((p) => p.ativo && !responsaveis.some((r) => r.perfilId === p.id)) : []
  const base = `/admin/obras/${obra.id}`
  const capa = fotosVisiveis[0]?.id
  const comQr = gestor && usaQrObras(eu)
  const problemas = notasVisiveis.filter((n) => TIPOS_NOTA_ALERTA.includes(n.tipo) && !n.resolvida)

  return (
    <>
      <Tabs
        base={base}
        atual={tab}
        tabs={[
          { id: 'geral', label: to.tabs.geral },
          ...(anota ? [{ id: 'notas', label: to.tabs.notas, contador: anotacoes.length }] : []),
          ...(etapas.length || mod('elementos') ? [{ id: 'trabalho', label: to.tabs.trabalho }] : []),
          { id: 'tempos', label: to.tabs.tempos },
          ...(financeiro ? [{ id: 'resumo', label: to.tabs.resumo }] : []),
          { id: 'historico', label: to.tabs.historico },
        ]}
      />

      {tab === 'geral' && (
        <VisaoObra
          obra={obra}
          capa={capa}
          nFotos={fotosVisiveis.length}
          etapas={etapas}
          elementos={
            mod('elementos')
              ? { prontos: elementos.filter((e) => e.estado === 'montado' || e.estado === 'verificado').length, total: elementos.length }
              : null
          }
          minutos={registos.reduce((s, r) => s + (r.duracaoMin ?? 0), 0)}
          minutosEtapas={minutosPorEtapa(obra.id)}
          problemas={problemas.map((n) => ({ id: n.id, titulo: t.rotulos.tipoNota[n.tipo], texto: n.texto }))}
          financeiro={financeiro ? resumoFinanceiroObra(eu.empresaId, obra.id) : null}
          destinoRegisto={destinoRegistoObra(eu, obra.id)}
          comNotas={comNotas}
          comFotos={comFotos}
          comQr={comQr}
          gerir={
            <Card className="flex grow flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[17px]">{gestor ? to.gerir : to.responsaveisEquipas}</h2>
                {eAdmin(eu) && (
                  <SelectEstado
                    action={alterarEstadoObra}
                    campoId="obraId"
                    id={obra.id}
                    valor={obra.estado}
                    opcoes={t.rotulos.estadoObra}
                    label={to.estadoDaObra}
                  />
                )}
              </div>
              <p className="text-[14px] text-text-mid">{to.equipas(obra.equipas.map((e) => e.nome).join(', ') || '—')}</p>
              <ul className="flex flex-wrap gap-2">
                {responsaveis.length === 0 && <li className="text-[14px] text-text-mid">{to.semResponsaveis}</li>}
                {responsaveis.map((r) => (
                  <li
                    key={r.id}
                    className="flex items-center gap-2 rounded-full bg-dark3 px-3 py-1.5 text-[14px] shadow-[inset_0_0_0_1px_var(--line)]"
                  >
                    {r.perfil.nome}
                    {gestor && (
                      <form action={removerResponsavel.bind(null, r.id)}>
                        <button
                          type="submit"
                          aria-label={t.comum.removerNome(r.perfil.nome)}
                          className="-my-1.5 -mr-2 grid size-8 place-items-center max-md:-my-3 max-md:-mr-3 max-md:size-11 text-[18px] text-text-mid hover:text-accent"
                        >
                          ×
                        </button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
              {gestor && candidatos.length > 0 && (
                <details>
                  <summary className="toque cursor-pointer text-[14px] font-medium text-text-mid hover:text-accent">
                    {to.adicionarResponsavel}
                  </summary>
                  <div className="mt-3">
                    <ActionForm action={adicionarResponsavel} className="flex flex-wrap items-end gap-3">
                      <input type="hidden" name="obraId" value={obra.id} />
                      <Field label={to.adicionarResponsavel} name="perfilId">
                        <Select name="perfilId" defaultValue="" required>
                          <option value="" disabled>
                            {t.comum.escolherPessoa}
                          </option>
                          {candidatos.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.nome}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <SubmitButton variant="secondary">{t.comum.adicionar}</SubmitButton>
                    </ActionForm>
                  </div>
                </details>
              )}
            </Card>
          }
        />
      )}

      {tab !== 'geral' && (
        <div className="mb-5 flex items-center gap-3 md:mb-6 md:gap-4">
          <Link href={base} aria-hidden tabIndex={-1} className="size-14 shrink-0 overflow-hidden rounded-2xl shadow-suave md:size-16">
            <CapaObra obraId={obra.id} foto={capa} mini />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[22px] leading-tight md:text-[30px]">{obra.titulo}</h1>
            <p className="truncate text-[14px] text-text-mid">
              {t.comum.obraCodigo(obra.codigo)}
              {obra.etapaAtual ? ` · ${obra.etapaAtual.nome}` : ''}
            </p>
          </div>
          <Link
            href={destinoRegistoObra(eu, obra.id)}
            aria-label={t.nav.registar}
            className={buttonClass({ className: 'max-sm:size-12 max-sm:shrink-0 max-sm:p-0' })}
          >
            <Timer size={18} strokeWidth={1.75} /> <span className="hidden sm:inline">{t.nav.registar}</span>
          </Link>
        </div>
      )}

      {tab === 'resumo' && financeiro && <ResumoObra empresaId={eu.empresaId} obraId={obra.id} etapas={etapas} />}

      {tab === 'trabalho' && etapas.length > 0 && (
        <section>
          <SectionTitle>{to.tabs.etapas}</SectionTitle>
          <Card className="overflow-hidden divide-y divide-line p-0 md:p-0">
            {(() => {
              const minutos = minutosPorEtapa(obra.id)
              return etapas.map((e) => (
                <div key={e.id} className="flex items-center justify-between gap-3 p-4 md:px-6">
                  <div className="flex min-w-0 flex-1 items-center gap-3 md:gap-4">
                    <span className="w-6 shrink-0 text-[13px] font-bold text-text-dim tabular-nums">
                      {String(e.ordem).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[15px] font-normal">{e.nome}</p>
                      <p className="text-[12px] text-text-dim">
                        {to.previsto(f.data(e.dataPrevista))}
                        {minutos[e.id] ? to.registados(f.duracao(minutos[e.id])) : ''}
                      </p>
                    </div>
                  </div>
                  {gestor || eu.papel === 'fabricacao' || eu.papel === 'montagem' ? (
                    <SelectEstado
                      key={e.estado}
                      action={alterarEstadoEtapa}
                      campoId="obraEtapaId"
                      id={e.id}
                      valor={e.estado}
                      opcoes={t.rotulos.estadoEtapa}
                      disabled={e.estado === 'concluida' && !eAdmin(eu)}
                      label={to.estadoDe(e.nome)}
                    />
                  ) : (
                    <Badge tom={tomEtapa[e.estado]}>{t.rotulos.estadoEtapa[e.estado]}</Badge>
                  )}
                </div>
              ))
            })()}
          </Card>
        </section>
      )}

      {tab === 'trabalho' && mod('elementos') && (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[1.6fr_1fr]">
          <div>
            <SectionTitle>{to.tabs.elementos}</SectionTitle>
            {elementos.length === 0 ? (
              <EmptyState titulo={to.semElementos} texto={to.semElementosTexto} />
            ) : (
              <Card className="overflow-hidden divide-y divide-line p-0 md:p-0">
                {elementos.map((el) => (
                  <div key={el.id} className="flex flex-wrap items-center justify-between gap-3 p-4 md:px-6">
                    <div className="flex min-w-0 items-center gap-4">
                      <span className="w-10 text-[14px] font-bold text-accent">{el.referencia}</span>
                      <div className="min-w-0">
                        <p className="text-[14px] font-normal">{el.descricao}</p>
                        <p className="text-[12px] text-text-dim">
                          {t.rotulos.tipoElemento[el.tipo]}
                          {el.divisao ? ` · ${el.divisao}` : ''}
                          {el.qrAtivo ? to.qrAtivo : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {gestor && (
                        <form action={alternarQrElemento.bind(null, el.id)}>
                          <button type="submit" className="toque text-[13px] font-medium text-text-mid hover:text-accent">
                            {el.qrAtivo ? to.desativarQr : to.ativarQr}
                          </button>
                        </form>
                      )}
                      <SelectEstado
                        key={el.estado}
                        action={alterarEstadoElemento}
                        campoId="elementoId"
                        id={el.id}
                        valor={el.estado}
                        opcoes={t.rotulos.estadoElemento}
                        label={to.estadoDe(el.referencia)}
                      />
                    </div>
                  </div>
                ))}
              </Card>
            )}
          </div>
          {gestor && (
            <section>
              <SectionTitle>{to.novoElemento}</SectionTitle>
              <Card>
                <ActionForm action={criarElemento} className="flex flex-col gap-4">
                  <input type="hidden" name="obraId" value={obra.id} />
                  <div className="grid grid-cols-[100px_1fr] gap-3">
                    <Field label={to.ref} name="referencia">
                      <Input name="referencia" placeholder="J05" required />
                    </Field>
                    <Field label={to.tipo} name="tipo">
                      <Select name="tipo" defaultValue="janela">
                        {TIPOS_ELEMENTO.map((tipo) => (
                          <option key={tipo} value={tipo}>
                            {t.rotulos.tipoElemento[tipo]}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </div>
                  <Field label={to.descricao} name="descricao">
                    <Input name="descricao" placeholder={to.descricaoExemplo} required />
                  </Field>
                  <Field label={to.divisao} name="divisao">
                    <Input name="divisao" placeholder={to.divisaoExemplo} />
                  </Field>
                  <SubmitButton>{t.comum.adicionar}</SubmitButton>
                </ActionForm>
              </Card>
            </section>
          )}
        </div>
      )}

      {tab === 'tempos' && (
        <div className="flex flex-col gap-4">
          {eAdmin(eu) && registos.length > 0 && (
            <div className="flex justify-end">
              <Exportar href={`/admin/obras/${obra.id}/exportar`} label={t.obras.exportarCsv} />
            </div>
          )}
          <Card className="overflow-hidden overflow-x-auto p-0 md:p-0">
            {registos.length === 0 ? (
              <p className="p-5 text-[14px] text-text-dim">{to.semTempo}</p>
            ) : (
              <table className="tabela w-full sm:min-w-[640px] text-left text-[13px]">
                <thead className="text-[13px] font-medium text-text-dim">
                  <tr className="border-b border-line">
                    <th className="px-5 py-3 font-semibold">{to.colPessoa}</th>
                    <th className="px-3 py-3 font-semibold">{to.colEtapa}</th>
                    <th className="px-3 py-3 font-semibold">{to.colElemento}</th>
                    <th className="px-3 py-3 font-semibold">{to.colData}</th>
                    <th className="px-3 py-3 text-right font-semibold">{to.colDuracao}</th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line font-normal">
                  {registos.map((r) => (
                    <tr key={r.id}>
                      <td data-titulo className="px-5 py-3 font-normal">
                        {r.perfil?.nome}
                      </td>
                      <td data-larga className="px-3 py-3">
                        {r.etapa?.nome}
                        {r.atividade ? <span className="text-text-mid"> · {r.atividade.nome}</span> : null}
                      </td>
                      <td data-l={to.colElemento} className="px-3 py-3 text-text-mid">
                        {r.elemento?.referencia ?? '—'}
                      </td>
                      <td data-l={to.colData} className="px-3 py-3 text-text-mid">
                        {f.data(r.inicio)} {f.hora(r.inicio)}–{r.fim ? f.hora(r.fim) : ''}
                      </td>
                      <td data-l={to.colDuracao} className="px-3 py-3 text-right font-bold">
                        {r.fim ? f.duracao(r.duracaoMin) : <span className="text-accent">{t.comum.emCurso}</span>}
                      </td>
                      <td data-acao className="px-5 py-3 text-right">
                        {r.fim && (r.perfilId === eu.id || eAdmin(eu)) && (
                          <Link href={`/admin/tempos/${r.id}`} className="toque text-[13px] font-medium text-text-mid hover:text-accent">
                            {podeEditarRegisto(eu, r) ? to.corrigir : t.comum.ver}
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      )}

      {tab === 'notas' && (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_1.5fr]">
          <Card className="lg:sticky lg:top-6">
            <h2 className="mb-4 text-[22px]">{t.anotar.titulo}</h2>
            <Anotar
              obraId={obra.id}
              obraEtapaId={obra.etapaAtual?.id}
              etapas={etapas.map((e) => ({ id: e.id, nome: e.nome }))}
              elementos={mod('elementos') ? elementos.map((e) => ({ id: e.id, referencia: e.referencia, descricao: e.descricao })) : []}
              comNotas={comNotas}
              comFotos={comFotos}
            />
          </Card>
          <div className="flex min-w-0 flex-col gap-4">
            {fotosVisiveis.length > 0 && (
              <Card>
                <h2 className="mb-4 text-[20px]">{t.galeria.todas(fotosVisiveis.length)}</h2>
                <Galeria fotos={paraGaleria(fotosVisiveis)} podeArquivar={podeArquivar(eu)} />
              </Card>
            )}
            {anotacoes.length === 0 && <EmptyState titulo={t.galeria.semNada} texto={t.galeria.semNadaTexto} />}
            {anotacoes.map(({ nota: n, fotos: daNota }) => {
              const autor = n?.autor ?? daNota[0]?.autor
              const alerta = !!n && TIPOS_NOTA_ALERTA.includes(n.tipo)
              return (
                <Card key={n?.id ?? daNota[0].id} className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[14px] text-text-mid">
                      <span className="font-medium text-white">{autor?.nome}</span> · {f.dataHora(n?.criadoEm ?? daNota[0].criadoEm)}
                    </span>
                    {n && (
                      <Badge tom={alerta && !n.resolvida ? 'perigo' : n.tipo === 'conclusao_etapa' ? 'ok' : 'neutro'}>
                        {t.rotulos.tipoNota[n.tipo]}
                        {n.resolvida ? to.resolvida : ''}
                      </Badge>
                    )}
                  </div>
                  {n && <p className="whitespace-pre-line text-[17px] leading-snug [overflow-wrap:anywhere]">{n.texto}</p>}
                  {daNota.length > 0 && <Galeria fotos={paraGaleria(daNota)} podeArquivar={podeArquivar(eu)} />}
                  {n && (
                    <div className="flex flex-wrap items-center justify-between gap-3 text-[14px] text-text-mid">
                      <span>
                        {[n.etapa?.nome, n.elemento ? to.elementoRef(n.elemento.referencia) : null].filter(Boolean).join(' · ') ||
                          to.obraCompleta}
                      </span>
                      {alerta && (
                        <form action={marcarNotaResolvida.bind(null, n.id)}>
                          <button type="submit" className="min-h-9 font-medium text-accent">
                            {n.resolvida ? to.reabrir : to.marcarResolvida}
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
        </div>
      )}

      {tab === 'historico' && (
        <Card data-guia="obra-historico" className="divide-y divide-line p-0 md:p-0">
          {(() => {
            const h = historicoDaObra(obra.id, { financeiro })
            if (h.length === 0) return <p className="p-5 text-[14px] text-text-dim">{to.semHistorico}</p>
            return h.map((e) => (
              <div key={e.id} className="flex flex-col gap-1 p-4 md:px-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[14px] font-normal">{e.resumo}</span>
                  <span className="text-[12px] text-text-dim">{f.dataHora(e.criadoEm)}</span>
                </div>
                <span className="text-[12px] text-text-mid">
                  {nomeDe(e.autorId)}
                  {e.origem !== 'manual' ? to.via(e.origem) : ''}
                  {e.motivo ? to.motivo(e.motivo) : ''}
                </span>
              </div>
            ))
          })()}
        </Card>
      )}
    </>
  )
}
