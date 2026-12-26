'use client'
/**
 * Gráficos sobre o shadcn/ui chart (Recharts). Recebem dados simples do servidor
 * e um `formato` em texto (as funções não passam de server para client components).
 * Cores: só os tokens de design — ver CORES e docs/design.md.
 *
 * Telemóvel (≤ 640 px): nada se pode sobrepor. As barras verticais com nomes passam a horizontais
 * (um nome por linha), o eixo dos nomes tem a largura do nome mais comprido (com limite) e os nomes
 * longos são cortados com "…" — o nome completo aparece no tooltip. Eixos e margens mais estreitos.
 */
import { useSyncExternalStore } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Pie, PieChart, ReferenceLine, XAxis, YAxis } from 'recharts'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/shadcn/chart'
import { useI18n } from '@/i18n/client'
import type { Formatadores } from '@/i18n/formatar'
import type { Dicionario } from '@/i18n'
import { cn } from '@/lib/utils'

/** Ordem das séries: destaque, creme (escuro no tema claro), cinza, destaque escuro, verde. */
export const CORES = ['var(--accent)', 'var(--serie-2)', 'var(--text-mid)', 'var(--accent-dk)', 'var(--ok)'] as const
export const COR_PERIGO = 'var(--danger)'

export type Formato = 'euro' | 'horas' | 'pct' | 'numero'
export type FormatoX = 'texto' | 'dia' | 'semana'

export interface Serie {
  chave: string
  label: string
  cor?: string
}

const fmtValor = (fm: Formatadores, f: Formato) => (v: number) =>
  f === 'euro' ? fm.euro(v) : f === 'horas' ? fm.horas(v) : f === 'pct' ? fm.pct(v) : fm.numero(v)

const fmtEixo = (fm: Formatadores, f: Formato) => (v: number) =>
  f === 'euro' ? fm.euro(v, { compacto: true }) : f === 'horas' ? `${fm.numero(v)} h` : f === 'pct' ? `${fm.numero(v)}%` : fm.numero(v)

const fmtX = (f: FormatoX) => (v: string) => {
  if (f === 'texto') return v
  const [, m, d] = v.split('-')
  return `${d}/${m}`
}

const fmtXTooltip = (t: Dicionario, f: FormatoX) => (v: unknown) =>
  f === 'semana' ? t.graficos.semanaDe(fmtX('dia')(String(v))) : f === 'dia' ? fmtX('dia')(String(v)) : String(v)

function config(series: Serie[]): ChartConfig {
  return Object.fromEntries(series.map((s, i) => [s.chave, { label: s.label, color: s.cor ?? CORES[i % CORES.length] }]))
}

const eixo = { tickLine: false, axisLine: false, tickMargin: 8 } as const

/* ─── Ecrã estreito (telemóvel) ─────────────────────────────────────────── */

const MEDIA_ESTREITO = '(max-width: 640px)'
const subscreverEstreito = (cb: () => void) => {
  const mq = window.matchMedia?.(MEDIA_ESTREITO)
  mq?.addEventListener('change', cb)
  return () => mq?.removeEventListener('change', cb)
}
/** true num ecrã de telemóvel. No servidor assume computador (o gráfico só desenha no browser). */
export function useEstreito() {
  return useSyncExternalStore(
    subscreverEstreito,
    () => !!window.matchMedia?.(MEDIA_ESTREITO).matches,
    () => false,
  )
}

/** Largura média de um carácter a 11 px (fonte da app), para estimar o espaço dos nomes. */
const PX_POR_LETRA = 6.6

/** Largura do eixo dos nomes: a do nome mais comprido, entre 64 px e o máximo do ecrã. */
function larguraNomes(nomes: string[], estreito: boolean) {
  const maior = Math.max(0, ...nomes.map((n) => n.length))
  return Math.round(Math.min(estreito ? 112 : 180, Math.max(64, maior * PX_POR_LETRA + 10)))
}

/** Corta um nome para caber em `largura` px, com "…" no fim. */
const cortar = (largura: number) => (v: unknown) => {
  const s = String(v ?? '')
  const max = Math.max(4, Math.floor((largura - 12) / PX_POR_LETRA))
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s
}

/**
 * Nome no eixo numa só linha (o Recharts parte o texto em várias linhas quando não cabe, e as
 * linhas encostam às dos vizinhos). O nome completo fica no <title> (aparece ao passar o rato).
 */
function TickNome({
  x,
  y,
  payload,
  largura,
  ancora,
}: {
  x?: number | string
  y?: number | string
  payload?: { value?: unknown }
  largura: number
  ancora: 'end' | 'middle'
}) {
  const nome = String(payload?.value ?? '')
  return (
    <text x={x} y={y} dy={ancora === 'end' ? 4 : 12} textAnchor={ancora} fontSize={11} className="fill-muted-foreground">
      <title>{nome}</title>
      {cortar(largura)(nome)}
    </text>
  )
}

/* ─── Área (horas por semana, custo acumulado) ─────────────────────────── */

export function GraficoArea({
  dados,
  x,
  series,
  formato = 'numero',
  formatoX = 'texto',
  empilhado = false,
  referencia,
  altura = 260,
  className,
}: {
  dados: Record<string, string | number | null>[]
  x: string
  series: Serie[]
  formato?: Formato
  formatoX?: FormatoX
  empilhado?: boolean
  /** Linha horizontal (ex.: valor contratado). */
  referencia?: { valor: number; label: string }
  altura?: number
  className?: string
}) {
  const { t, f: fm } = useI18n()
  const estreito = useEstreito()
  return (
    <ChartContainer
      config={config(series)}
      className={cn('aspect-auto w-full', className)}
      style={{ height: estreito ? Math.min(altura, 220) : altura }}
    >
      <AreaChart data={dados} margin={{ left: 0, right: estreito ? 8 : 12, top: 8 }} accessibilityLayer>
        <CartesianGrid vertical={false} strokeDasharray="3 4" />
        <XAxis dataKey={x} {...eixo} minTickGap={estreito ? 40 : 24} tick={{ fontSize: 11 }} tickFormatter={fmtX(formatoX)} />
        <YAxis
          {...eixo}
          width={formato === 'euro' ? (estreito ? 60 : 76) : estreito ? 44 : 56}
          tick={{ fontSize: 11 }}
          tickFormatter={fmtEixo(fm, formato)}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              indicator="line"
              valueFormatter={fmtValor(fm, formato)}
              labelFormatter={(_, p) => fmtXTooltip(t, formatoX)(p?.[0]?.payload?.[x])}
            />
          }
        />
        {series.length > 1 && <ChartLegend content={<ChartLegendContent className="flex-wrap gap-x-4 gap-y-1" />} />}
        {referencia && (
          <ReferenceLine
            y={referencia.valor}
            ifOverflow="extendDomain"
            stroke="var(--danger)"
            strokeDasharray="4 4"
            label={{ value: referencia.label, position: 'insideTopLeft', fill: 'var(--text-mid)', fontSize: 11 }}
          />
        )}
        {series.map((s) => (
          <Area
            key={s.chave}
            dataKey={s.chave}
            type="monotone"
            stackId={empilhado ? 'a' : undefined}
            stroke={`var(--color-${s.chave})`}
            fill={`var(--color-${s.chave})`}
            fillOpacity={0.14}
            strokeWidth={2}
          />
        ))}
      </AreaChart>
    </ChartContainer>
  )
}

/* ─── Barras (comparações, previsto vs. real, margens) ─────────────────── */

export function GraficoBarras({
  dados,
  x,
  series,
  formato = 'numero',
  horizontal = false,
  empilhado = false,
  sinal = false,
  legenda = series.length > 1,
  altura,
  className,
}: {
  dados: Record<string, string | number | null>[]
  x: string
  series: Serie[]
  formato?: Formato
  horizontal?: boolean
  empilhado?: boolean
  /** Uma série com valores negativos: os negativos ficam a vermelho. */
  sinal?: boolean
  legenda?: boolean
  altura?: number
  className?: string
}) {
  const { f: fm } = useI18n()
  const estreito = useEstreito()
  // No telemóvel, barras verticais com mais de 2 nomes passam a horizontais: um nome por linha, sem sobreposições.
  const virado = !horizontal && estreito && dados.length > 2
  const deitado = horizontal || virado
  // Com `sinal`, a série divide-se em duas (positiva/negativa) para pintar os negativos a vermelho.
  const s0 = series[0]
  const efetivas: Serie[] = sinal
    ? [
        { chave: `${s0.chave}__pos`, label: s0.label, cor: s0.cor ?? CORES[0] },
        { chave: `${s0.chave}__neg`, label: s0.label, cor: COR_PERIGO },
      ]
    : series
  const linhas = sinal
    ? dados.map((d) => {
        const v = Number(d[s0.chave] ?? 0)
        return { ...d, [`${s0.chave}__pos`]: v >= 0 ? v : null, [`${s0.chave}__neg`]: v < 0 ? v : null }
      })
    : dados
  const alturaAuto = Math.max(160, dados.length * (series.length > 1 && !empilhado ? 44 : 32) + (legenda ? 64 : 40))
  const h = virado ? alturaAuto : (altura ?? (horizontal ? alturaAuto : 260))
  const nomes = dados.map((d) => String(d[x] ?? ''))
  const largura = larguraNomes(nomes, estreito)
  // Nas verticais (computador), o espaço por nome é a largura do gráfico a dividir pelas barras.
  const larguraVertical = Math.max(48, Math.floor(1050 / Math.max(1, dados.length)))

  return (
    <ChartContainer config={config(efetivas)} className={cn('aspect-auto w-full', className)} style={{ height: h }}>
      <BarChart
        data={linhas}
        layout={deitado ? 'vertical' : 'horizontal'}
        margin={{ left: 0, right: estreito ? 8 : 12, top: 8 }}
        accessibilityLayer
      >
        <CartesianGrid vertical={deitado} horizontal={!deitado} strokeDasharray="3 4" />
        {deitado ? (
          <>
            <XAxis type="number" {...eixo} tick={{ fontSize: 11 }} minTickGap={16} tickFormatter={fmtEixo(fm, formato)} />
            <YAxis
              type="category"
              dataKey={x}
              {...eixo}
              width={largura}
              interval={0}
              tick={(p: object) => <TickNome {...p} largura={largura} ancora="end" />}
            />
          </>
        ) : (
          <>
            <XAxis dataKey={x} {...eixo} interval={0} tick={(p: object) => <TickNome {...p} largura={larguraVertical} ancora="middle" />} />
            <YAxis {...eixo} width={formato === 'euro' ? 76 : 56} tick={{ fontSize: 11 }} tickFormatter={fmtEixo(fm, formato)} />
          </>
        )}
        <ChartTooltip cursor={{ fill: 'var(--dark3)' }} content={<ChartTooltipContent valueFormatter={fmtValor(fm, formato)} />} />
        {legenda && !sinal && <ChartLegend content={<ChartLegendContent className="flex-wrap gap-x-4 gap-y-1" />} />}
        {sinal && <ReferenceLine {...(deitado ? { x: 0 } : { y: 0 })} stroke="var(--line)" />}
        {efetivas.map((s) => (
          <Bar
            key={s.chave}
            dataKey={s.chave}
            fill={`var(--color-${s.chave})`}
            stackId={empilhado || sinal ? 'a' : undefined}
            maxBarSize={deitado ? 18 : 36}
            // Cantos arredondados (só quando não empilhado: nas pilhas ficariam "dentes" entre séries).
            radius={empilhado || sinal ? 0 : deitado ? [0, 6, 6, 0] : [6, 6, 0, 0]}
          />
        ))}
      </BarChart>
    </ChartContainer>
  )
}

/* ─── Donut (custos por tipo) ──────────────────────────────────────────── */

export function GraficoDonut({
  dados,
  formato = 'euro',
  altura = 240,
}: {
  dados: { chave: string; label: string; valor: number }[]
  formato?: Formato
  altura?: number
}) {
  const { f: fm } = useI18n()
  const series = dados.map((d) => ({ chave: d.chave, label: d.label }))
  const linhas = dados.map((d) => ({ ...d, fill: `var(--color-${d.chave})` }))
  return (
    <ChartContainer config={config(series)} className="aspect-auto w-full" style={{ height: altura }}>
      <PieChart>
        <ChartTooltip content={<ChartTooltipContent hideLabel nameKey="chave" valueFormatter={fmtValor(fm, formato)} />} />
        <Pie data={linhas} dataKey="valor" nameKey="chave" innerRadius="62%" outerRadius="88%" strokeWidth={2} stroke="var(--dark2)" />
        <ChartLegend content={<ChartLegendContent nameKey="chave" className="flex-wrap gap-x-4 gap-y-1" />} />
      </PieChart>
    </ChartContainer>
  )
}
