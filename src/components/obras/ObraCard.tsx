import Link from 'next/link'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import type { ObraResumo } from '@/modules/obras/queries'
import { getI18n } from '@/i18n/server'

/** `foto`: id da fotografia mais recente da obra (capa). `dinheiro`: só a administração o passa. */
export async function ObraCard({
  obra,
  foto,
  dinheiro,
  href = `/admin/obras/${obra.id}`,
}: {
  obra: ObraResumo
  foto?: string
  dinheiro?: { valor: number; lucro: number }
  href?: string
}) {
  const { t, f } = await getI18n()
  return (
    <Link href={href} className="group block focus-visible:outline-2 focus-visible:outline-accent">
      <Card className="flex h-full flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <p className="text-[14px] font-semibold text-accent">{t.comum.obraCodigo(obra.codigo)}</p>
          {obra.atrasada ? (
            <Badge tom="perigo">{t.obras.atrasada}</Badge>
          ) : (
            obra.estado !== 'ativa' && <Badge tom="apagado">{t.rotulos.estadoObra[obra.estado]}</Badge>
          )}
        </div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[21px] leading-tight transition-colors group-hover:text-accent">{obra.titulo}</h3>
            <p className="mt-1 text-[14px] text-text-mid">{obra.cliente?.nome}</p>
          </div>
          {foto && (
            // eslint-disable-next-line @next/next/no-img-element -- miniatura; exige sessão (o otimizador do Next não a tem)
            <img src={`/admin/fotografias/${foto}?m=1`} alt="" loading="lazy" className="size-[72px] shrink-0 rounded-2xl object-cover" />
          )}
        </div>
        <div className="mt-auto flex flex-col gap-2">
          <div className="flex items-center justify-between text-[14px]">
            <span className="font-normal">{obra.etapaAtual?.nome ?? t.obras.concluida}</span>
            <span className="text-text-dim">{obra.progresso}%</span>
          </div>
          <ProgressBar valor={obra.progresso} label={t.obras.progressoDe(obra.codigo)} />
          {dinheiro && (
            <p className="flex justify-between gap-3 text-[14px] tabular-nums">
              <span>{f.euro(dinheiro.valor)}</span>
              <span className={dinheiro.lucro < 0 ? 'text-danger' : 'text-ok'}>{t.valores.lucro(f.euro(dinheiro.lucro))}</span>
            </p>
          )}
          <p className="text-[13px] text-text-dim">{t.obras.fimPrevisto(f.data(obra.dataPrevistaFim))}</p>
        </div>
      </Card>
    </Link>
  )
}
