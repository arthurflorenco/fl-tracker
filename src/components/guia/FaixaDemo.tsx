import { getI18n } from '@/i18n/server'

/** Aviso discreto no topo de todas as páginas, no modo de demonstração. */
export async function FaixaDemo() {
  const { t } = await getI18n()
  return (
    <div className="no-print relative flex min-h-9 items-center justify-center gap-1 border-b border-line bg-dark2 px-4 text-center text-[12px] font-medium text-text-mid sm:text-[13px]">
      <span className="text-accent">{t.demo.faixa}</span> <span>· {t.demo.faixaTexto}</span>
    </div>
  )
}
