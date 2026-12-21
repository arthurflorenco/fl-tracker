'use client'
import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { useI18n } from '@/i18n/client'

/** Claro | Escuro — pílula com o tema ativo em "tinta". */
/** `grande`: versão para o menu do telemóvel (alvos de toque maiores). */
export default function ThemeSwitch({ grande = false }: { grande?: boolean }) {
  const { theme, toggle } = useTheme()
  const { t } = useI18n()
  const item = (ativo: boolean) =>
    cn(
      'grid place-items-center rounded-full transition-colors',
      grande ? 'size-11' : 'size-7',
      ativo ? 'bg-ink text-on-ink' : 'text-text-mid',
    )
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === 'light' ? t.tema.mudarParaEscuro : t.tema.mudarParaClaro}
      title={theme === 'light' ? t.tema.escuro : t.tema.claro}
      className="flex shrink-0 rounded-full bg-dark3 p-0.5 hover:text-white"
    >
      <span className={item(theme === 'light')}>
        <Sun size={grande ? 20 : 14} strokeWidth={1.75} />
      </span>
      <span className={item(theme === 'dark')}>
        <Moon size={grande ? 20 : 14} strokeWidth={1.75} />
      </span>
    </button>
  )
}
