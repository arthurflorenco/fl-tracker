import { Download } from 'lucide-react'
import { buttonClass } from './Button'

/** Exportar CSV: no telemóvel só o ícone, para o cabeçalho caber numa linha. */
export function Exportar({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      download
      aria-label={label}
      title={label}
      className={buttonClass({ variant: 'secondary', className: 'max-sm:size-12 max-sm:shrink-0 max-sm:p-0' })}
    >
      <Download size={18} strokeWidth={1.75} /> <span className="hidden sm:inline">{label}</span>
    </a>
  )
}
