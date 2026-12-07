'use client'
/**
 * Seletor de hora em quartos, feito para o dedo: hora em grande com −15 / +15.
 * Tocar na hora abre uma gaveta: escolhe-se a hora e depois o quarto (dois toques).
 */
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Minus, Plus } from 'lucide-react'
import { useI18n } from '@/i18n/client'
import { ajustarHora, horaDeMinutos, minutosDe, QUARTO_MIN } from '@/lib/quartos'
import { cn } from '@/lib/utils'

interface Props {
  label: string
  value: string
  onChange: (h: string) => void
  /** Limites inclusivos ("HH:MM"; "24:00" é o fim do dia). */
  min?: string
  max?: string
  /** Com nome, vai no formulário como campo escondido. */
  name?: string
  className?: string
}

/** Hora de Lisboa agora, arredondada ao quarto seguinte ("HH:MM"). */
export function agoraParaCima() {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .format(new Date())
    .split(':')
    .map(Number)
  return horaDeMinutos(Math.min(24 * 60, Math.ceil((h * 60 + m) / QUARTO_MIN) * QUARTO_MIN))
}

/** Hora de Lisboa agora, arredondada ao quarto anterior ("HH:MM"). */
export function agoraParaBaixo() {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .format(new Date())
    .split(':')
    .map(Number)
  return horaDeMinutos(Math.floor((h * 60 + m) / QUARTO_MIN) * QUARTO_MIN)
}

const redondo =
  'grid size-12 shrink-0 place-items-center rounded-full bg-dark3 transition-colors hover:text-accent active:bg-line disabled:opacity-30'

export function HoraQuartos({ label, value, onChange, min = '00:00', max = '24:00', name, className }: Props) {
  const { t } = useI18n()
  const [aberto, setAberto] = useState(false)
  return (
    <div className={cn('flex items-center justify-between gap-3', className)}>
      {name && <input type="hidden" name={name} value={value} />}
      <span className="text-[11px] font-medium uppercase tracking-[1.2px] text-text-dim">{label}</span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label={t.rastreador.menos15(label)}
          disabled={value <= min}
          onClick={() => onChange(ajustarHora(value, -QUARTO_MIN, min, max))}
          className={redondo}
        >
          <Minus size={18} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          onClick={() => setAberto(true)}
          aria-label={t.rastreador.escolherHora(label)}
          className="min-w-[4.4ch] text-[32px] font-light leading-none tracking-[-1px] tabular-nums hover:text-accent"
        >
          {value}
        </button>
        <button
          type="button"
          aria-label={t.rastreador.mais15(label)}
          disabled={value >= max}
          onClick={() => onChange(ajustarHora(value, QUARTO_MIN, min, max))}
          className={redondo}
        >
          <Plus size={18} strokeWidth={1.75} />
        </button>
      </div>
      {aberto && (
        <Gaveta
          label={label}
          value={value}
          min={min}
          max={max}
          onFechar={() => setAberto(false)}
          onEscolher={(h) => {
            onChange(h)
            setAberto(false)
          }}
        />
      )}
    </div>
  )
}

function Gaveta({
  label,
  value,
  min,
  max,
  onFechar,
  onEscolher,
}: {
  label: string
  value: string
  min: string
  max: string
  onFechar: () => void
  onEscolher: (h: string) => void
}) {
  const { t } = useI18n()
  const [hora, setHora] = useState(Math.floor(minutosDe(value) / 60))
  const [a, b] = [minutosDe(min), minutosDe(max)]
  const horas = Array.from({ length: 25 }, (_, h) => h).filter((h) => h * 60 + 45 >= a && h * 60 <= b)
  const quartos = [0, 15, 30, 45].map((q) => hora * 60 + q).filter((m) => m >= a && m <= b)

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onFechar()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onFechar])

  const ficha = (ativa: boolean) =>
    cn('min-h-12 rounded-full text-[17px] tabular-nums transition-colors', ativa ? 'bg-ink text-on-ink' : 'bg-dark3 hover:text-accent')

  // Num portal, por cima da barra de navegação do telemóvel.
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/25 sm:items-center" onClick={onFechar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
        className="vidro w-full max-w-md rounded-t-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-3xl"
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line sm:hidden" />
        <div className="mb-4 flex items-baseline justify-between">
          <p className="text-[11px] font-medium uppercase tracking-[1.2px] text-text-dim">{label}</p>
          <button type="button" onClick={onFechar} className="text-[12px] font-medium uppercase tracking-[1.2px] text-text-mid">
            {t.rastreador.cancelar}
          </button>
        </div>
        <div className="grid grid-cols-6 gap-2">
          {horas.map((h) => (
            <button key={h} type="button" onClick={() => setHora(h)} className={ficha(h === hora)}>
              {String(h).padStart(2, '0')}
            </button>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-4 gap-2 border-t border-line pt-4">
          {quartos.map((m) => {
            const h = horaDeMinutos(m)
            return (
              <button key={m} type="button" onClick={() => onEscolher(h)} className={ficha(h === value)}>
                {h}
              </button>
            )
          })}
        </div>
      </div>
    </div>,
    document.body,
  )
}
