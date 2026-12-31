import Link from 'next/link'
import { buttonClass } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { getI18n } from '@/i18n/server'
import { valoresParaPreencher } from '@/modules/financeiro/queries'

/** Aviso da administração: obras com horas e sem valor, pessoas com horas e sem salário. Some quando está tudo preenchido. */
export async function FaltaPreencher({ empresaId }: { empresaId: string }) {
  const { t } = await getI18n()
  const tv = t.valores
  const { faltamSalarios, faltamValores } = valoresParaPreencher(empresaId)
  if (!faltamSalarios && !faltamValores) return null
  return (
    <Card className="mb-5 flex flex-wrap items-center justify-between gap-3 md:mb-6">
      <div>
        <p className="text-[16px] font-medium">
          {[faltamValores && tv.avisoValores(faltamValores), faltamSalarios && tv.avisoSalarios(faltamSalarios)]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <p className="mt-0.5 text-[14px] text-text-mid">{tv.avisoTexto}</p>
      </div>
      <Link href="/admin/analise?tab=valores" className={buttonClass()}>
        {tv.preencher}
      </Link>
    </Card>
  )
}
