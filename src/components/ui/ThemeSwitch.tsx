'use client'
import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme, type Preferencia } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { useI18n } from '@/i18n/client'

/**
 * Auto | Claro | Escuro — pílula com a opção ativa em "tinta". "Auto" (o padrão) segue o dispositivo.
 * `grande`: versão para o menu do telemóvel (alvos de toque maiores).
 */
export default function ThemeSwitch({ grande = false }: { grande?: boolean }) {
  const { preferencia, escolher } = useTheme()
  const { t } = useI18n()
  const opcoes: { p: Preferencia; Icone: typeof Sun; rotulo: string }[] = [
    { p: 'auto', Icone: Monitor, rotulo: t.tema.auto },
    { p: 'claro', Icone: Sun, rotulo: t.tema.claro },
    { p: 'escuro', Icone: Moon, rotulo: t.tema.escuro },
  ]
  return (
    <div role="group" aria-label={t.tema.rotulo} className="flex shrink-0 rounded-full bg-dark3 p-0.5">
      {opcoes.map(({ p, Icone, rotulo }) => (
        <button
          key={p}
          type="button"
          onClick={() => escolher(p)}
          aria-pressed={preferencia === p}
          aria-label={rotulo}
          title={rotulo}
          className={cn(
            'grid place-items-center rounded-full transition-colors',
            grande ? 'size-11' : 'size-7',
            preferencia === p ? 'bg-ink text-on-ink' : 'text-text-mid hover:text-white',
          )}
        >
          <Icone size={grande ? 20 : 14} strokeWidth={1.75} />
        </button>
      ))}
    </div>
  )
}
