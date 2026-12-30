import Link from 'next/link'
import { Camera, CircleCheck, QrCode, Timer, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { getI18n } from '@/i18n/server'
import { BadgeFinanceiro } from '@/components/financeiro/Kpi'
import { Anel } from '@/components/ui/Anel'
import { Badge } from '@/components/ui/Badge'
import { Barras } from '@/components/ui/Barras'
import { buttonClass } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CapaObra, sombraCapa } from './CapaObra'
import { cn } from '@/lib/utils'
import type { ObraEtapa } from '@/modules/etapas/schema'
import type { ResumoFinanceiroObra } from '@/modules/financeiro/queries'
import type { ObraResumo } from '@/modules/obras/queries'

/** Um valor com uma barra por baixo: quanto já foi, do total. */
function ValorComBarra({
  titulo,
  valor,
  pct,
  legenda,
  extra,
}: {
  titulo: string
  valor: string
  pct?: number | null
  legenda?: string
  extra?: ReactNode
}) {
  const excedeu = pct != null && pct > 100
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[17px]">{titulo}</h2>
        {extra}
      </div>
      <p className={cn('numero text-[32px] leading-none', excedeu && 'text-danger')}>{valor}</p>
      {pct != null && (
        <div className="h-3 overflow-hidden rounded-full bg-[var(--line)]">
          <div
            className={cn('h-full rounded-full', excedeu ? 'bg-danger' : 'bg-accent')}
            style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
          />
        </div>
      )}
      {legenda && <p className="text-[14px] text-text-mid">{legenda}</p>}
    </Card>
  )
}

/**
 * Visão geral da obra: a fotografia ao centro, o estado e os alertas de um lado, os valores do outro.
 * `financeiro` só vem preenchido para a administração; sem ele não aparece nenhum valor em euros.
 */
export async function VisaoObra({
  obra,
  capa,
  nFotos,
  etapas,
  elementos,
  minutos,
  minutosEtapas,
  problemas,
  financeiro,
  destinoRegisto,
  comNotas,
  comFotos,
  comQr,
  gerir,
}: {
  obra: ObraResumo
  capa?: string
  nFotos: number
  etapas: ObraEtapa[]
  /** Nulo sem o módulo de elementos. */
  elementos: { prontos: number; total: number } | null
  minutos: number
  minutosEtapas: Record<string, number>
  problemas: { id: string; titulo: string; texto: string }[]
  financeiro: ResumoFinanceiroObra | null
  destinoRegisto: string
  /** Sem notas não há problemas a contar: o cartão de alertas só aparece se a obra estiver atrasada. */
  comNotas: boolean
  comFotos: boolean
  comQr: boolean
  /** Pessoas da obra e, para quem gere, o estado e os responsáveis. */
  gerir: ReactNode
}) {
  const { t, f } = await getI18n()
  const to = t.obra
  const base = `/admin/obras/${obra.id}`
  const agora = new Date()
  const nEtapa = obra.etapaAtual ? etapas.findIndex((e) => e.id === obra.etapaAtual!.id) + 1 : etapas.length

  const alertas = [
    ...(obra.atrasada
      ? [
          {
            id: 'atraso',
            href: `${base}?tab=trabalho`,
            titulo: t.obras.atrasada,
            texto:
              obra.dataPrevistaFim && new Date(obra.dataPrevistaFim) < agora
                ? to.entregaPassou(f.data(obra.dataPrevistaFim))
                : to.etapaPassou(
                    etapas.find((e) => e.estado !== 'concluida' && e.dataPrevista && new Date(e.dataPrevista) < agora)?.nome ?? '—',
                  ),
          },
        ]
      : []),
    ...problemas.map((p) => ({ ...p, href: `${base}?tab=notas` })),
  ]

  const casas = [
    { label: to.inicio, valor: f.data(obra.dataInicio) },
    { label: to.fimPrevisto, valor: f.data(obra.dataPrevistaFim) },
    { label: to.tempoRegistado, valor: f.duracao(minutos), noite: true },
    ...(elementos ? [{ label: to.elementosProntos, valor: `${elementos.prontos} / ${elementos.total}` }] : []),
  ]
  const maior = Math.max(1, ...Object.values(minutosEtapas))
  const horas = Math.round(minutos / 6) / 10

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-[minmax(270px,1fr)_minmax(0,1.7fr)_minmax(270px,1fr)] xl:items-stretch">
      <section
        aria-label={obra.titulo}
        className="relative isolate flex min-h-[390px] flex-col justify-between overflow-hidden rounded-[var(--radius-card)] p-4 text-[var(--cream)] shadow-suave md:col-span-2 md:min-h-[460px] md:p-6 xl:order-2 xl:col-span-1 xl:min-h-[600px]"
      >
        <CapaObra obraId={obra.id} foto={capa} className="absolute inset-0 -z-20" />
        <span aria-hidden className={cn(sombraCapa, '-z-10')} />
        <div className="flex items-start justify-between gap-3">
          <span className="flex flex-wrap gap-2">
            <span className="whitespace-nowrap rounded-full bg-noite px-3 py-1.5 text-[13px] font-medium">
              {t.comum.obraCodigo(obra.codigo)}
            </span>
            {obra.estado !== 'ativa' && (
              <span className="whitespace-nowrap rounded-full bg-noite px-3 py-1.5 text-[13px] font-medium">
                {t.rotulos.estadoObra[obra.estado]}
              </span>
            )}
          </span>
          {comFotos && (
            <Link
              href={`${base}?tab=notas`}
              className="flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full bg-noite px-4 text-[14px] font-medium hover:text-[var(--accent)]"
            >
              <Camera size={18} strokeWidth={1.75} /> {nFotos ? to.verFotos(nFotos) : to.porFotos}
            </Link>
          )}
        </div>
        <div>
          <h1 className="text-[32px] leading-[1.05] md:text-[44px]">{obra.titulo}</h1>
          <p className="mt-2 text-[15px] opacity-85">{[obra.cliente?.nome, obra.morada].filter(Boolean).join(' · ')}</p>
          <div className="mt-4 flex gap-2">
            <Link
              href={destinoRegisto}
              data-guia="obra-registar"
              className={buttonClass({ className: 'min-h-[52px] max-sm:grow md:px-7' })}
            >
              <Timer size={18} strokeWidth={1.75} /> {t.nav.registar}
            </Link>
            {comQr && (
              <Link
                href={`${base}/qr`}
                aria-label={to.qr}
                title={to.qr}
                className="grid size-[52px] shrink-0 place-items-center rounded-full bg-noite hover:text-[var(--accent)]"
              >
                <QrCode size={20} strokeWidth={1.75} />
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="flex min-w-0 flex-col gap-3 md:gap-4 xl:order-1">
        <Card className="flex flex-col gap-5">
          {etapas.length > 0 && (
            <div className="flex items-center gap-4">
              <Anel valor={obra.progresso} label={t.obras.progressoDe(obra.codigo)} grosso={9} className="size-[92px]">
                <span className="numero text-[22px]">{obra.progresso}%</span>
              </Anel>
              <div className="min-w-0">
                <p className="titulo text-[21px] leading-tight">{obra.etapaAtual?.nome ?? to.todasConcluidas}</p>
                <Link href={`${base}?tab=trabalho`} className="toque mt-1 block text-[14px] text-text-mid hover:text-accent">
                  {to.etapaDe(nEtapa, etapas.length)}
                </Link>
              </div>
            </div>
          )}
          <dl className="grid grid-cols-2 gap-2">
            {casas.map((c) => (
              <div
                key={c.label}
                className={cn(
                  'flex min-h-[84px] flex-col justify-between gap-2 rounded-[var(--radius-ctl)] p-3',
                  c.noite ? 'bg-ink text-on-ink' : 'bg-dark3',
                )}
              >
                <dt className={cn('text-[13px] leading-tight', c.noite ? 'opacity-75' : 'text-text-mid')}>{c.label}</dt>
                <dd className="numero whitespace-nowrap text-[18px] leading-none">{c.valor}</dd>
              </div>
            ))}
          </dl>
        </Card>

        {(comNotas || alertas.length > 0) && (
          <Card className="flex grow flex-col gap-3">
            <h2 className="flex items-center justify-between gap-3 text-[17px]">
              {to.alertas}
              {alertas.length > 0 && <Badge tom="perigo">{alertas.length}</Badge>}
            </h2>
            {alertas.length === 0 ? (
              <p className="flex items-center gap-2 text-[15px] text-text-mid">
                <CircleCheck size={18} strokeWidth={1.75} className="shrink-0 text-ok" /> {to.semAlertas}
              </p>
            ) : (
              <ul className="-my-1 flex flex-col">
                {alertas.slice(0, 3).map((a) => (
                  <li key={a.id}>
                    <Link href={a.href} className="group flex gap-3 py-2">
                      <TriangleAlert size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-danger" />
                      <span className="min-w-0">
                        <span className="block text-[15px] font-medium group-hover:text-accent">{a.titulo}</span>
                        <span className="line-clamp-2 text-[14px] leading-snug text-text-mid">{a.texto}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-3 md:gap-4 xl:order-3">
        {financeiro ? (
          <>
            <ValorComBarra
              titulo={to.custo}
              valor={f.euro(financeiro.custoTotal)}
              pct={financeiro.valorContratado ? (financeiro.custoTotal / financeiro.valorContratado) * 100 : null}
              legenda={
                financeiro.valorContratado
                  ? to.doValor(
                      f.pct(Math.round((financeiro.custoTotal / financeiro.valorContratado) * 100)),
                      f.euro(financeiro.valorContratado),
                    )
                  : undefined
              }
              extra={<BadgeFinanceiro estado={financeiro.estado} />}
            />
            <ValorComBarra
              titulo={t.resumo.horas}
              valor={f.horas(horas)}
              pct={financeiro.horasPrevistas ? (horas / financeiro.horasPrevistas) * 100 : null}
              legenda={financeiro.horasPrevistas ? to.horasDe(f.horas(financeiro.horasPrevistas)) : t.resumo.semPrevistas}
            />
            <ValorComBarra
              titulo={obra.estado === 'ativa' ? t.resumo.margemProjetada : t.resumo.margemFinal}
              valor={f.euro(obra.estado === 'ativa' ? financeiro.margemProjetada : financeiro.margem)}
            />
            <Link href={`${base}?tab=resumo`} className={buttonClass({ variant: 'secondary' })}>
              {to.verCustos}
            </Link>
          </>
        ) : (
          <Card className="flex flex-col gap-3">
            <h2 className="text-[17px]">{to.ondeFoiOTempo}</h2>
            {Object.keys(minutosEtapas).length === 0 ? (
              <p className="text-[15px] text-text-mid">{to.semTempo}</p>
            ) : (
              <Barras
                linhas={etapas
                  .filter((e) => minutosEtapas[e.id])
                  .sort((a, b) => minutosEtapas[b.id] - minutosEtapas[a.id])
                  .slice(0, 4)
                  .map((e) => ({
                    id: e.id,
                    nome: e.nome,
                    valor: f.duracao(minutosEtapas[e.id]),
                    pct: (minutosEtapas[e.id] / maior) * 100,
                  }))}
              />
            )}
          </Card>
        )}
        {gerir}
      </div>
    </div>
  )
}
