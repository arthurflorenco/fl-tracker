import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight, ChevronRight, CircleCheck, ScanLine, Timer, TriangleAlert } from 'lucide-react'
import { getI18n, tituloDaPagina } from '@/i18n/server'
import { CapaObra, sombraCapa } from '@/components/obras/CapaObra'
import { Anel } from '@/components/ui/Anel'
import { Badge } from '@/components/ui/Badge'
import { Barras } from '@/components/ui/Barras'
import { buttonClass } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { temModulo } from '@/lib/modulos'
import { eAdmin, podeVerFinanceiro } from '@/lib/permissions'
import { exigirSessao } from '@/lib/session'
import { cn } from '@/lib/utils'
import { resumoEmpresa } from '@/modules/financeiro/queries'
import { capasDasObras } from '@/modules/fotografias/queries'
import { alertasAbertos } from '@/modules/notas/queries'
import { obrasVisiveis } from '@/modules/obras/queries'
import { minutosHoje, registosEmCurso } from '@/modules/tempos/queries'

export const generateMetadata = tituloDaPagina('painel')

type Motivo = { obraId: string; href: string; titulo: string; texto: string; grave: boolean }
const MAX_AVISOS = 5

/** Painel: um número principal, quatro indicadores, o que precisa de atenção e as obras. O resto está na Análise. */
export default async function Painel() {
  const eu = await exigirSessao()
  // Sem o módulo "painel" (ex.: só rastreador): administração → dashboard de horas; restantes → registar.
  if (!temModulo(eu, 'painel'))
    redirect(eAdmin(eu) && temModulo(eu, 'dashboard') ? '/admin/dashboard' : eAdmin(eu) ? '/admin/obras' : '/admin/registar')
  const { t, f } = await getI18n()
  const tp = t.painel
  const tf = t.financeiro
  const financeiro = podeVerFinanceiro(eu) && temModulo(eu, 'financeiro')
  const obras = obrasVisiveis(eu).filter((o) => o.estado === 'ativa')
  const ids = obras.map((o) => o.id)
  const capas = temModulo(eu, 'fotografias') ? capasDasObras() : {}
  const emCurso = registosEmCurso(ids)
  const atrasadas = obras.filter((o) => o.atrasada)
  const media = obras.length ? Math.round(obras.reduce((s, o) => s + o.progresso, 0) / obras.length) : 0
  // Em destaque: a obra com a entrega mais próxima (as que já passaram a data vêm primeiro).
  const foco = [...obras].sort((a, b) => (a.dataPrevistaFim ?? '9').localeCompare(b.dataPrevistaFim ?? '9'))[0]
  const kpis = financeiro ? resumoEmpresa(eu.empresaId, '90d').kpis : null
  const problemas = temModulo(eu, 'notas') ? alertasAbertos(ids) : []
  const agora = new Date()

  const motivos: Motivo[] = [
    ...(kpis ? [...new Set([...kpis.emPrejuizo, ...kpis.emRisco])] : [])
      .filter((o) => o.obra.estado === 'ativa')
      .map((o) => {
        const etapa = o.porEtapa.find((e) => e.risco || (e.excedida && e.estado !== 'concluida'))
        return {
          obraId: o.obra.id,
          href: `/admin/obras/${o.obra.id}?tab=resumo`,
          titulo: o.obra.titulo,
          texto: etapa
            ? tf.etapaDePrevistas(etapa.nome, f.horas(Math.round(etapa.minutos / 6) / 10), f.horas(etapa.horasPrevistas))
            : tf.margemProjetadaDe(f.euro(o.margemProjetada)),
          grave: true,
        }
      }),
    ...atrasadas.map((o) => ({
      obraId: o.id,
      href: `/admin/obras/${o.id}`,
      titulo: o.titulo,
      texto:
        o.dataPrevistaFim && new Date(o.dataPrevistaFim) < agora
          ? tp.entregaEra(f.data(o.dataPrevistaFim))
          : tp.etapaEra(o.etapaAtual?.nome ?? '—'),
      grave: true,
    })),
    ...problemas.map((n) => ({
      obraId: n.obraId,
      href: `/admin/obras/${n.obraId}?tab=notas`,
      titulo: n.obra.titulo,
      texto: `${t.rotulos.tipoNota[n.tipo]}: ${n.texto}`,
      grave: n.tipo === 'atraso' || n.tipo === 'nao_conformidade',
    })),
  ]

  // Uma linha por obra, com os motivos juntos: a mesma obra não enche a lista.
  const porObra = new Map<string, Motivo[]>()
  for (const m of motivos) porObra.set(m.obraId, [...(porObra.get(m.obraId) ?? []), m])
  const avisos = [...porObra].map(([id, l]) => ({
    id,
    href: l[0].href,
    titulo: l[0].titulo,
    textos: l.slice(0, 2).map((m) => m.texto),
    grave: l.some((m) => m.grave),
  }))

  const nomes = [...new Set(emCurso.map((r) => r.perfil?.nome.split(' ')[0]).filter(Boolean))]
  const indicadores = [
    { label: tp.atrasadas, valor: String(atrasadas.length), href: '/admin/obras', alerta: atrasadas.length > 0 },
    {
      label: tp.aTrabalharAgora,
      valor: String(emCurso.length),
      detalhe: nomes.length ? nomes.slice(0, 2).join(', ') + (nomes.length > 2 ? ` +${nomes.length - 2}` : '') : tp.ninguem,
      href: emCurso.length === 1 ? `/admin/obras/${emCurso[0].obraId}?tab=tempos` : '/admin/obras',
    },
    { label: tp.horasHoje, valor: f.duracao(minutosHoje(ids)), href: '/admin/registar' },
    kpis
      ? {
          label: tf.margemProjetada,
          valor: f.pct(kpis.margemProjetadaAtivasPct),
          href: '/admin/analise?tab=empresa',
          alerta: kpis.margemProjetadaAtivas < 0,
        }
      : { label: tp.problemasEmAberto, valor: String(problemas.length), href: '/admin/obras', alerta: problemas.length > 0 },
  ]

  return (
    <>
      <PageHeader
        eyebrow={<>{tp.ola(eu.nome.split(' ')[0])}</>}
        titulo={t.titulos.painel}
        acoes={
          <div className="grid w-full grid-cols-[auto_1fr] gap-2 sm:flex sm:w-auto">
            <Link href="/admin/ler-qr" className={buttonClass({ variant: 'secondary', className: 'whitespace-nowrap px-4' })}>
              <ScanLine size={16} strokeWidth={1.5} /> {tp.lerQr}
            </Link>
            <Link href="/admin/registar" className={buttonClass({ className: 'whitespace-nowrap px-4' })}>
              <Timer size={16} strokeWidth={1.75} /> {tp.registarTrabalho}
            </Link>
          </div>
        }
      />

      {!foco ? (
        <EmptyState titulo={tp.semObras} texto={tp.semObrasTexto} />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-[1fr_1.15fr_1fr]">
          <Card className="flex items-center gap-5 md:flex-col md:justify-center md:gap-6 md:py-9 xl:order-2">
            <Anel valor={media} label={tp.concluidoEmMedia} className="size-[132px] md:size-[260px]">
              <span className="numero block text-[34px] leading-none md:text-[68px]">{media}%</span>
              <span className="mt-2 hidden max-w-[16ch] text-[15px] leading-snug text-text-mid md:block">{tp.concluidoEmMedia}</span>
            </Anel>
            <div className="min-w-0 md:text-center">
              <p className="text-[17px] font-medium leading-snug md:hidden">{tp.concluidoEmMedia}</p>
              <p className="mt-1 text-[15px] text-text-mid md:mt-0">{tp.emCursoAtrasadas(obras.length, atrasadas.length)}</p>
            </div>
          </Card>

          <div data-guia="painel-numeros" className="grid grid-cols-2 gap-3 md:gap-4 xl:order-3">
            {indicadores.map((k) => (
              <Link
                key={k.label}
                href={k.href}
                className="group block rounded-[var(--radius-card)] focus-visible:outline-2 focus-visible:outline-accent"
              >
                <Card className="flex h-full min-h-[112px] flex-col justify-between gap-3 max-md:p-4">
                  <p className="text-[14px] leading-tight text-text-mid group-hover:text-accent">{k.label}</p>
                  <div>
                    <p className={cn('numero whitespace-nowrap text-[25px] leading-none 2xl:text-[32px]', k.alerta && 'text-danger')}>
                      {k.valor}
                    </p>
                    {k.detalhe && <p className="mt-1.5 truncate text-[13px] text-text-mid">{k.detalhe}</p>}
                  </div>
                </Card>
              </Link>
            ))}
          </div>

          <Link
            href={`/admin/obras/${foco.id}`}
            className="group relative isolate block min-h-[260px] overflow-hidden rounded-[var(--radius-card)] text-[var(--cream)] shadow-suave focus-visible:outline-2 focus-visible:outline-accent md:col-span-2 xl:order-1 xl:col-span-1"
          >
            <CapaObra obraId={foco.id} foto={capas[foco.id]} className="absolute inset-0 -z-20" />
            <span aria-hidden className={cn(sombraCapa, '-z-10')} />
            <span className="absolute left-4 top-4 rounded-full bg-noite px-3 py-1.5 text-[13px] font-medium">
              {foco.dataPrevistaFim && new Date(foco.dataPrevistaFim) < agora ? t.obras.atrasada : tp.proximaEntrega}
            </span>
            <span className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-4">
              <span className="min-w-0">
                <span className="titulo block text-[24px] leading-tight">{foco.titulo}</span>
                <span className="mt-1 block text-[14px] opacity-85">{f.data(foco.dataPrevistaFim)}</span>
              </span>
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-on-accent" aria-hidden>
                <ArrowRight size={20} strokeWidth={2} />
              </span>
            </span>
          </Link>

          <Card className="flex flex-col gap-3 xl:order-4">
            <h2 className="flex items-center justify-between gap-3 text-[20px]">
              {tp.precisaDeAtencao}
              {avisos.length > 0 && <Badge tom="perigo">{avisos.length}</Badge>}
            </h2>
            {avisos.length === 0 && (
              <p className="flex items-center gap-2 py-2 text-[15px] text-text-mid">
                <CircleCheck size={18} strokeWidth={1.75} className="text-ok" /> {tp.tudoEmOrdem}
              </p>
            )}
            <ul className="-mb-2 divide-y divide-line">
              {avisos.slice(0, MAX_AVISOS).map((a) => (
                <li key={a.id}>
                  <Link href={a.href} className="group flex items-center gap-3 py-3">
                    <TriangleAlert size={18} strokeWidth={1.75} className={cn('shrink-0', a.grave ? 'text-danger' : 'text-accent')} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium group-hover:text-accent">{a.titulo}</span>
                      {a.textos.map((x) => (
                        <span key={x} className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-text-mid">
                          {x}
                        </span>
                      ))}
                    </span>
                    <ChevronRight size={18} strokeWidth={1.75} className="shrink-0 text-text-dim" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          <Card data-guia="painel-obras" className="flex flex-col gap-3 xl:order-5 xl:col-span-2">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[20px]">{tp.obrasEmCurso}</h2>
              <Link href="/admin/obras" className="toque text-[14px] font-medium text-accent">
                {tp.verTodas}
              </Link>
            </div>
            <Barras
              linhas={obras.slice(0, 6).map((o) => ({
                id: o.id,
                href: `/admin/obras/${o.id}`,
                nome: o.titulo,
                valor: `${o.progresso}%`,
                pct: o.progresso,
                detalhe: o.etapaAtual?.nome ?? t.obra.todasConcluidas,
                aviso: o.atrasada ? t.obras.atrasada : undefined,
              }))}
            />
            {financeiro && (
              <Link href="/admin/analise?tab=empresa" className={buttonClass({ variant: 'secondary', className: 'mt-auto' })}>
                {tp.verNumeros}
              </Link>
            )}
          </Card>
        </div>
      )}
    </>
  )
}
