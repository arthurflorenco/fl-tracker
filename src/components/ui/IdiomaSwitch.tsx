'use client'
import { useTransition } from 'react'
import { definirIdioma } from '@/i18n/actions'
import { useI18n } from '@/i18n/client'
import { IDIOMAS } from '@/i18n/config'
import { cn } from '@/lib/utils'

/** EN | PT — muda o idioma da interface (cookie) sem sair da página. */
/** `grande`: versão para o menu do telemóvel (alvos de toque maiores). */
export function IdiomaSwitch({ className, grande = false }: { className?: string; grande?: boolean }) {
  const { idioma, t } = useI18n()
  const [pendente, iniciar] = useTransition()
  return (
    <div
      role="group"
      aria-label={t.idioma.rotulo}
      className={cn('flex rounded-full bg-dark3 p-0.5 font-semibold tracking-[1px]', grande ? 'text-[15px]' : 'text-[11px]', className)}
    >
      {IDIOMAS.map((i) => (
        <button
          key={i}
          type="button"
          lang={i}
          disabled={pendente}
          aria-pressed={i === idioma}
          aria-label={t.idioma.mudarPara(t.idioma.nomes[i])}
          onClick={() => i !== idioma && iniciar(() => definirIdioma(i))}
          className={cn(
            grande
              ? 'rounded-full px-4 py-2.5 transition-colors disabled:opacity-60'
              : 'rounded-full px-2.5 py-1 transition-colors disabled:opacity-60',
            i === idioma ? 'bg-ink text-on-ink' : 'text-text-mid hover:text-white',
          )}
        >
          {t.idioma[i]}
        </button>
      ))}
    </div>
  )
}
