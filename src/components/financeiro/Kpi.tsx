import type { ReactNode } from 'react'
import Link from 'next/link'
import type { LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { cn } from '@/lib/utils'
import type { EstadoFinanceiro } from '@/modules/financeiro/calculos'
import { getI18n } from '@/i18n/server'

/** Indicador grande do painel (número em destaque). */
export function Kpi({
  label,
  valor,
  detalhe,
  tom,
  destaque,
  noite,
  Icone,
  className,
}: {
  label: string
  valor: string
  detalhe?: ReactNode
  tom?: 'perigo' | 'ok'
  /** Cartão laranja: o número principal do painel. */
  destaque?: boolean
  /** Cartão escuro: o segundo número principal. */
  noite?: boolean
  Icone?: LucideIcon
  className?: string
}) {
  return (
    <Card destaque={destaque} noite={noite} className={cn('flex flex-col justify-between gap-4 max-md:p-4 md:gap-6', className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[15px] leading-tight text-text-mid">{label}</p>
        {Icone && !noite && !destaque && (
          <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--forma-3)] text-white">
            <Icone size={17} strokeWidth={1.75} />
          </span>
        )}
      </div>
      <div>
        <p
          className={cn(
            'numero whitespace-nowrap leading-none',
            destaque || noite ? 'text-[36px] md:text-[52px]' : 'text-[25px] md:text-[38px]',
            tom === 'perigo' && 'text-danger',
            tom === 'ok' && 'text-ok',
          )}
        >
          {valor}
        </p>
        {detalhe && <p className="mt-2 text-[13px] md:mt-2.5 text-text-mid">{detalhe}</p>}
      </div>
    </Card>
  )
}

/** Cartão de gráfico: título, subtítulo e o gráfico. */
export function CartaoGrafico({
  titulo,
  subtitulo,
  children,
  className,
  acoes,
}: {
  titulo: string
  subtitulo?: ReactNode
  children: ReactNode
  className?: string
  acoes?: ReactNode
}) {
  return (
    <Card className={cn('flex min-w-0 flex-col gap-4', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[20px]">{titulo}</h3>
          {subtitulo && <p className="mt-1 text-[14px] text-text-mid">{subtitulo}</p>}
        </div>
        {acoes}
      </div>
      {children}
    </Card>
  )
}

const TOM: Record<EstadoFinanceiro, 'ok' | 'perigo' | 'destaque' | 'apagado'> = {
  ok: 'ok',
  risco: 'destaque',
  prejuizo: 'perigo',
  sem_valor: 'apagado',
}

export async function BadgeFinanceiro({ estado }: { estado: EstadoFinanceiro }) {
  const { t } = await getI18n()
  return <Badge tom={TOM[estado]}>{t.financeiro.estado[estado]}</Badge>
}

/** Seletor segmentado por URL (período, separadores de análise). */
export async function Segmentos({ opcoes, atual }: { opcoes: { id: string; label: string; href: string }[]; atual: string }) {
  const { t } = await getI18n()
  return (
    <nav className="flex w-full gap-1 overflow-x-auto rounded-full bg-dark2 p-1 shadow-suave sm:w-auto" aria-label={t.financeiro.periodo}>
      {opcoes.map((o) => (
        <Link
          key={o.id}
          href={o.href}
          scroll={false}
          aria-current={o.id === atual ? 'page' : undefined}
          className={cn(
            'flex-1 whitespace-nowrap rounded-full px-3 py-2.5 text-center text-[14px] sm:py-2 sm:px-4 font-medium transition-colors sm:flex-none',
            o.id === atual ? 'bg-ink text-on-ink' : 'text-text-mid hover:text-white',
          )}
        >
          {o.label}
        </Link>
      ))}
    </nav>
  )
}
