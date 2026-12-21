'use client'
/**
 * Avisos (toasts) depois de enviar: pílula de vidro em baixo, com um visto verde ("Enviado") ou um
 * "!" vermelho ("Não foi possível enviar" + o motivo). Montado no layout raiz, por isso sobrevive à
 * mudança de página. O <ActionForm> chama-o sozinho com o resultado de cada ação.
 */
import { createContext, useCallback, useContext, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useI18n } from '@/i18n/client'

type Tipo = 'ok' | 'erro'
interface Item {
  id: number
  tipo: Tipo
  titulo: string
  detalhe?: string
}

interface Api {
  ok: (detalhe?: string) => void
  erro: (detalhe?: string) => void
}

const AvisoContext = createContext<Api>({ ok: () => {}, erro: () => {} })
export const useAviso = () => useContext(AvisoContext)

const nada = () => () => {}
const DURACAO: Record<Tipo, number> = { ok: 2600, erro: 6500 }

export function AvisoProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  const [itens, setItens] = useState<Item[]>([])
  // Só no browser (o portal precisa do document.body).
  const montado = useSyncExternalStore(
    nada,
    () => true,
    () => false,
  )
  const proximo = useRef(1)

  const fechar = useCallback((id: number) => setItens((l) => l.filter((i) => i.id !== id)), [])

  const mostrar = useCallback(
    (tipo: Tipo, detalhe?: string) => {
      const id = proximo.current++
      const titulo = tipo === 'ok' ? t.aviso.enviado : t.aviso.naoEnviado
      // Só um aviso de cada vez: o novo substitui o anterior (num telemóvel não cabem mais).
      setItens([{ id, tipo, titulo, detalhe }])
      try {
        navigator.vibrate?.(tipo === 'ok' ? 18 : [30, 60, 30])
      } catch {}
      window.setTimeout(() => fechar(id), DURACAO[tipo])
    },
    [t, fechar],
  )

  const api = useMemo<Api>(() => ({ ok: (d) => mostrar('ok', d), erro: (d) => mostrar('erro', d) }), [mostrar])

  return (
    <AvisoContext.Provider value={api}>
      {children}
      {montado &&
        createPortal(
          <div
            aria-live="polite"
            className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[70] flex flex-col items-center gap-2 px-4 lg:bottom-8"
          >
            {itens.map((i) => (
              <button
                key={i.id}
                type="button"
                role="status"
                aria-label={t.aviso.fechar}
                onClick={() => fechar(i.id)}
                className="aviso-entra vidro pointer-events-auto flex w-full max-w-[420px] items-center gap-3 rounded-full py-2.5 pl-2.5 pr-5 text-left shadow-suave"
              >
                <Icone tipo={i.tipo} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium leading-tight">{i.titulo}</span>
                  {i.detalhe && <span className="block text-[13px] leading-snug text-text-mid">{i.detalhe}</span>}
                </span>
              </button>
            ))}
          </div>,
          document.body,
        )}
    </AvisoContext.Provider>
  )
}

function Icone({ tipo }: { tipo: Tipo }) {
  if (tipo === 'ok')
    return (
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ok text-on-accent">
        <svg
          viewBox="0 0 24 24"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path className="aviso-visto" d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
    )
  return (
    <span className="aviso-abana grid size-10 shrink-0 place-items-center rounded-full bg-danger text-[20px] font-bold text-on-accent">
      !
    </span>
  )
}
