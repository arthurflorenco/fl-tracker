import Link from 'next/link'
import { getI18n, tituloDaPagina } from '@/i18n/server'
import { notFound } from 'next/navigation'
import { QrCode, Timer } from 'lucide-react'
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm'
import { BotaoGaveta } from '@/components/ui/BotaoGaveta'
import { Badge } from '@/components/ui/Badge'
import { buttonClass } from '@/components/ui/Button'
import { Exportar } from '@/components/ui/Exportar'
import { Card } from '@/components/ui/Card'
import { Info } from '@/components/ui/Info'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field, Input, Select } from '@/components/ui/Field'
import { PageHeader, SectionTitle } from '@/components/ui/PageHeader'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { Tabs } from '@/components/ui/Tabs'
import { SelectEstado } from '@/components/obras/SelectEstado'
import { tomEtapa } from '@/components/obras/estadoTom'
import { Anotar } from '@/components/anotar/Anotar'
import { Galeria, type FotoGaleria } from '@/components/anotar/Galeria'
import { chaveDia } from '@/lib/format'
import { exigirArea } from '@/lib/session'
import { temModulo, type Modulo, destinoRegistoObra, usaQrObras } from '@/lib/modulos'
import { eAdmin, podeArquivar, podeEditarRegisto, podeGerirObra, podeVerFinanceiro } from '@/lib/permissions'
import { ResumoObra } from '@/components/financeiro/ResumoObra'
import { obraParaPerfil, responsaveisDaObra } from '@/modules/obras/queries'
import { adicionarResponsavel, alterarDadosObra, alterarEstadoObra, removerResponsavel } from '@/modules/obras/actions'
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

const TABS = ['resumo', 'notas', 'etapas', 'elementos', 'tempos', 'historico'] as const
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
  const tabLigado = (x: Tab) => (x !== 'elementos' || mod('elementos')) && (x !== 'notas' || anota)
  // As fotografias já tiveram separador próprio: os links antigos abrem "Notas e fotos".
  const nomeTab = (sp.tab === 'fotografias' ? 'notas' : sp.tab) as Tab
  const pedido = TABS.includes(nomeTab) && tabLigado(nomeTab) ? nomeTab : null
  // O separador financeiro só existe para a administração (e é o primeiro para ela).
  const tab: Tab = pedido && (pedido !== 'resumo' || financeiro) ? pedido : financeiro ? 'resumo' : anota ? 'notas' : 'tempos'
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

  return (
    <>
      <PageHeader
        eyebrow={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {t.comum.obraCodigo(obra.codigo)}
            {obra.atrasada ? (
              <Badge tom="perigo">{t.obras.atrasada}</Badge>
            ) : (
              <Badge tom="apagado">{t.rotulos.estadoObra[obra.estado]}</Badge>
            )}
          </span>
        }
        titulo={obra.titulo}
        descricao={
          <>
            {obra.cliente?.nome}
            {obra.morada ? ` · ${obra.morada}` : ''} · {to.equipas(obra.equipas.map((e) => e.nome).join(', ') || '—')}
          </>
        }
        acoes={
          <>
            <Link
              href={destinoRegistoObra(eu, obra.id)}
              data-guia="obra-registar"
              className={buttonClass({ className: 'max-md:grow max-sm:px-3 max-[374px]:gap-1.5 max-[374px]:text-[14px]' })}
            >
              <Timer size={16} strokeWidth={1.5} /> {t.nav.registar}
            </Link>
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
            {gestor && usaQrObras(eu) && (
              <Link
                href={`${base}/qr`}
                aria-label={to.qr}
                className={buttonClass({ variant: 'secondary', className: 'max-sm:size-12 max-sm:shrink-0 max-sm:p-0' })}
              >
                <QrCode size={18} strokeWidth={1.75} /> <span className="hidden sm:inline">{to.qr}</span>
              </Link>
            )}
          </>
        }
      />

      <Card className="mb-5 flex flex-col gap-4 md:mb-6 md:gap-5">
        <div>
          <div className="mb-2 flex justify-between text-[15px]">
            <span className="font-medium">{obra.etapaAtual?.nome ?? to.todasConcluidas}</span>
            <span className="text-text-mid tabular-nums">{obra.progresso}%</span>
          </div>
          <ProgressBar valor={obra.progresso} />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Info label={to.inicio} valor={f.data(obra.dataInicio)} destaque />
          <Info label={to.fimPrevisto} valor={f.data(obra.dataPrevistaFim)} destaque />
          <Info label={to.tempoRegistado} valor={f.duracao(registos.reduce((s, r) => s + (r.duracaoMin ?? 0), 0))} destaque />
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-4">
          <span className="text-[14px] text-text-mid">{to.responsaveis}</span>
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
        </div>
        {gestor && (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line pt-4 text-[14px]">
            <div className="min-w-0 text-text-mid">
              {t.valores.contacto}:{' '}
              {obra.cliente?.telefone && (
                <a href={`tel:${obra.cliente.telefone.replace(/[^+\d]/g, '')}`} className="toque font-medium text-white hover:text-accent">
                  {obra.cliente.telefone}
                </a>
              )}
              {obra.cliente?.telefone && obra.cliente.email && ' · '}
              {obra.cliente?.email && (
                <a
                  href={`mailto:${obra.cliente.email}`}
                  className="toque font-medium text-white [overflow-wrap:anywhere] hover:text-accent"
                >
                  {obra.cliente.email}
                </a>
              )}
              {!obra.cliente?.telefone && !obra.cliente?.email && '—'}
            </div>
            <BotaoGaveta
              rotulo={t.valores.editar}
              titulo={t.valores.dadosObra}
              className="toque text-[14px] font-medium text-text-mid hover:text-accent"
            >
              <ActionForm action={alterarDadosObra} resetOnSuccess={false} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <input type="hidden" name="obraId" value={obra.id} />
                <Field label={t.obras.nome} name="titulo" className="sm:col-span-2">
                  <Input name="titulo" required defaultValue={obra.titulo} />
                </Field>
                <Field label={t.obras.morada} name="morada">
                  <Input name="morada" defaultValue={obra.morada ?? ''} />
                </Field>
                <Field label={t.valores.prazo} name="dataPrevistaFim">
                  <Input name="dataPrevistaFim" type="date" defaultValue={obra.dataPrevistaFim ? chaveDia(obra.dataPrevistaFim) : ''} />
                </Field>
                <Field label={t.obras.cliente} name="cliente" className="sm:col-span-2">
                  <Input name="cliente" required defaultValue={obra.cliente?.nome ?? ''} />
                </Field>
                <Field label={t.valores.telefone} name="telefone">
                  <Input name="telefone" type="tel" defaultValue={obra.cliente?.telefone ?? ''} />
                </Field>
                <Field label={t.utilizadores.email} name="email">
                  <Input name="email" type="email" defaultValue={obra.cliente?.email ?? ''} />
                </Field>
                <p className="text-[13px] text-text-mid sm:col-span-2">{t.valores.contactoTexto}</p>
                <SubmitButton className="sm:col-span-2">{t.comum.guardar}</SubmitButton>
              </ActionForm>
            </BotaoGaveta>
          </div>
        )}
        {gestor && candidatos.length > 0 && (
          <details className="-mt-2">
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

      <Tabs
        base={base}
        atual={tab}
        tabs={[
          ...(financeiro ? [{ id: 'resumo', label: to.tabs.resumo }] : []),
          ...(anota ? [{ id: 'notas', label: to.tabs.notas, contador: anotacoes.length }] : []),
          { id: 'etapas', label: to.tabs.etapas },
          ...(mod('elementos') ? [{ id: 'elementos', label: to.tabs.elementos, contador: elementos.length }] : []),
          { id: 'tempos', label: to.tabs.tempos, contador: registos.length },
          { id: 'historico', label: to.tabs.historico },
        ]}
      />

      {tab === 'resumo' && financeiro && <ResumoObra empresaId={eu.empresaId} obraId={obra.id} etapas={etapas} />}

      {tab === 'etapas' && (
        <Card className="overflow-hidden divide-y divide-line p-0 md:p-0">
          {(() => {
            const minutos = minutosPorEtapa(obra.id)
            return etapas.map((e) => (
              <div key={e.id} className="flex items-center justify-between gap-3 p-4 md:px-6">
                <div className="flex min-w-0 flex-1 items-center gap-3 md:gap-4">
                  <span className="w-6 shrink-0 text-[13px] font-bold text-text-dim tabular-nums">{String(e.ordem).padStart(2, '0')}</span>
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
      )}

      {tab === 'elementos' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.6fr_1fr]">
          <div>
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
