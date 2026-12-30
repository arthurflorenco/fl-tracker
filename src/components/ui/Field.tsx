'use client'
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'
import { controlo } from './controlo'
import { useErrosForm } from './ActionForm'
import { useI18n } from '@/i18n/client'
export { Select } from './Select'

export function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 block text-[13px] font-medium text-text-mid">
      {children}
    </label>
  )
}

export function Field({
  label,
  name,
  erro,
  children,
  className,
}: {
  label: string
  name: string
  erro?: string[]
  children: ReactNode
  className?: string
}) {
  const doForm = useErrosForm()[name]
  const { msg } = useI18n()
  erro ??= doForm
  return (
    <div className={className}>
      <Label htmlFor={name}>{label}</Label>
      {children}
      {erro?.[0] && <p className="mt-1.5 text-[12px] font-normal text-danger">{msg(erro[0])}</p>}
    </div>
  )
}

export function Input({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) {
  return <input id={p.name} className={cn(controlo, className)} {...p} />
}

export function Textarea({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea id={p.name} rows={3} className={cn(controlo, 'resize-y', className)} {...p} />
}
