import Link from 'next/link'
import { Desliza } from './Desliza'
import { cn } from '@/lib/utils'
import { getI18n } from '@/i18n/server'

/** Separadores por URL (?tab=) — funcionam sem JavaScript e podem ser partilhados. */
export async function Tabs({
  base,
  atual,
  tabs,
}: {
  base: string
  atual: string
  tabs: { id: string; label: string; contador?: number }[]
}) {
  const { t: i18n } = await getI18n()
  return (
    <Desliza className="mb-5 md:mb-6" aria-label={i18n.ui.seccoes}>
      {tabs.map((t) => {
        const on = t.id === atual
        return (
          <Link
            key={t.id}
            href={`${base}?tab=${t.id}`}
            scroll={false}
            data-guia={`tab-${t.id}`}
            aria-current={on ? 'page' : undefined}
            className={cn(
              'whitespace-nowrap rounded-full px-4 py-3 text-[15px] md:py-2.5 font-medium transition-colors',
              on ? 'bg-ink text-on-ink' : 'bg-dark2 shadow-[inset_0_0_0_1px_var(--line)] hover:text-accent',
            )}
          >
            {t.label}
            {t.contador != null && <span className="ml-1.5 opacity-60">{t.contador}</span>}
          </Link>
        )
      })}
    </Desliza>
  )
}
