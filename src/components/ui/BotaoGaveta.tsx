'use client'
import { createContext, useContext, useState, type ReactNode } from 'react'
import { useI18n } from '@/i18n/client'
import { Gaveta } from './Gaveta'

const FecharContext = createContext<(() => void) | null>(null)
/** Fecha a gaveta onde o componente está (null fora de uma). O <ActionForm> chama-o ao gravar com sucesso. */
export const useFecharGaveta = () => useContext(FecharContext)

/** Botão que abre um formulário numa gaveta. O conteúdo pode vir de um server component. */
export function BotaoGaveta({
  rotulo,
  titulo,
  className,
  children,
}: {
  rotulo: ReactNode
  titulo: string
  className?: string
  children: ReactNode
}) {
  const { t } = useI18n()
  const [aberta, setAberta] = useState(false)
  const fechar = () => setAberta(false)
  return (
    <>
      <button type="button" className={className} onClick={() => setAberta(true)}>
        {rotulo}
      </button>
      {aberta && (
        <Gaveta titulo={titulo} fechar={t.galeria.fechar} onFechar={fechar}>
          <FecharContext.Provider value={fechar}>{children}</FecharContext.Provider>
        </Gaveta>
      )}
    </>
  )
}
