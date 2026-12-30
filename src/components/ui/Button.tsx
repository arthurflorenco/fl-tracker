import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

// Botões em pílula. Primário laranja; "ink" preto (como as pílulas ativas).
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'ink'
type Size = 'sm' | 'md' | 'lg'

const base =
  'inline-flex items-center justify-center gap-2 rounded-full font-sans font-semibold max-sm:whitespace-nowrap transition-colors duration-200 cursor-pointer select-none disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-dk',
  secondary: 'bg-dark2 text-white shadow-[inset_0_0_0_1px_var(--linha-campo)] hover:text-accent',
  ghost: 'bg-transparent text-text-mid hover:text-accent',
  danger: 'bg-transparent text-danger shadow-[inset_0_0_0_1px_currentColor] hover:bg-danger hover:text-solido',
  ink: 'bg-ink text-on-ink hover:opacity-90',
}

const sizes: Record<Size, string> = {
  sm: 'text-[14px] px-4 py-2.5 max-md:min-h-11',
  md: 'text-[15px] px-5 py-3',
  // Modo registo (tablet com luvas): alvos grandes.
  lg: 'text-[16px] px-8 py-4 min-h-[60px] w-full',
}

export function buttonClass({ variant = 'primary', size = 'md', className }: { variant?: Variant; size?: Size; className?: string } = {}) {
  return cn(base, variants[variant], sizes[size], className)
}

export function Button({
  variant,
  size,
  className,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button type={type} className={buttonClass({ variant, size, className })} {...props} />
}
