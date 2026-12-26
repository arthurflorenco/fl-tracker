'use client'
import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from 'react'

/**
 * Tema: por defeito segue o dispositivo (prefers-color-scheme). A pessoa pode fixar claro ou escuro;
 * a escolha fica em localStorage['fl-tema'] ('claro' | 'escuro'; sem valor = automático). O script
 * anti-flash em app/layout.tsx aplica o tema antes de o React arrancar, com a mesma regra.
 */
export type Theme = 'dark' | 'light'
export type Preferencia = 'auto' | 'claro' | 'escuro'

export const CHAVE_TEMA = 'fl-tema'
const MEDIA_ESCURO = '(prefers-color-scheme: dark)'

interface ThemeCtx {
  theme: Theme
  preferencia: Preferencia
  escolher: (p: Preferencia) => void
}

const ThemeContext = createContext<ThemeCtx>({ theme: 'light', preferencia: 'auto', escolher: () => {} })

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

function lerPreferencia(): Preferencia {
  try {
    const p = localStorage.getItem(CHAVE_TEMA)
    return p === 'claro' || p === 'escuro' ? p : 'auto'
  } catch {
    return 'auto'
  }
}

const sistemaEscuro = () => typeof window !== 'undefined' && !!window.matchMedia?.(MEDIA_ESCURO).matches

function temaDe(p: Preferencia): Theme {
  if (p === 'claro') return 'light'
  if (p === 'escuro') return 'dark'
  return sistemaEscuro() ? 'dark' : 'light'
}

/** Põe o tema no <html> (fonte de verdade para o CSS) e avisa quem está a ouvir. */
function aplicar() {
  document.documentElement.setAttribute('data-theme', temaDe(lerPreferencia()))
  emit()
}

const lerTema = (): Theme =>
  typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(subscribe, lerTema, () => 'light' as Theme)
  const preferencia = useSyncExternalStore(subscribe, lerPreferencia, () => 'auto' as Preferencia)

  // Em "auto", acompanha o dispositivo mesmo com a página aberta (ex.: o Mac passa a escuro ao fim do dia).
  useEffect(() => {
    const mq = window.matchMedia?.(MEDIA_ESCURO)
    if (!mq) return
    const mudou = () => {
      if (lerPreferencia() === 'auto') aplicar()
    }
    mq.addEventListener('change', mudou)
    return () => mq.removeEventListener('change', mudou)
  }, [])

  const escolher = (p: Preferencia) => {
    try {
      if (p === 'auto') localStorage.removeItem(CHAVE_TEMA)
      else localStorage.setItem(CHAVE_TEMA, p)
    } catch {}
    aplicar()
  }

  return <ThemeContext.Provider value={{ theme, preferencia, escolher }}>{children}</ThemeContext.Provider>
}

export const useTheme = () => useContext(ThemeContext)
