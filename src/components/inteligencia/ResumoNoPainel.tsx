import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { getI18n } from '@/i18n/server'
import { dadosEmpresa } from '@/modules/inteligencia/dados'
import { ultimaAnalise } from '@/modules/inteligencia/queries'
import { avisos } from '@/modules/inteligencia/regras'

/** No painel da administração: quantos assuntos há para tratar e o último resumo, com um toque para a página toda. */
export async function ResumoNoPainel({ empresaId }: { empresaId: string }) {
  const { t, idioma } = await getI18n()
  const a = avisos(dadosEmpresa(empresaId))
  const analise = ultimaAnalise(empresaId, idioma)
  return (
    <Link href="/admin/inteligencia" className="group mb-4 block rounded-[var(--radius-card)] md:mb-6">
      <Card className="flex items-center gap-4">
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-medium text-text-mid">{t.titulos.inteligencia}</span>
          <span className="mt-1 block text-[18px] font-semibold">{t.inteligencia.noPainel(a.obras.length + a.gerais.length)}</span>
          {analise && (
            <span lang={analise.idioma} className="mt-1.5 line-clamp-2 text-[15px] text-text-mid">
              {analise.resumo}
            </span>
          )}
          <span className="mt-2 block text-[14px] font-medium text-accent">{t.inteligencia.verDicas}</span>
        </span>
        <ChevronRight size={20} strokeWidth={1.75} className="shrink-0 text-text-mid group-hover:text-accent" />
      </Card>
    </Link>
  )
}
