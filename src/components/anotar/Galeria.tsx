'use client'
/** Miniaturas das fotografias; tocar numa abre-a em grande, com anterior/seguinte (também com as setas). */
import { useEffect, useRef, useState, useTransition } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useAviso } from '@/components/ui/Aviso'
import { useI18n } from '@/i18n/client'
import { cn } from '@/lib/utils'
import { arquivarFotografia } from '@/modules/fotografias/actions'

export interface FotoGaleria {
  id: string
  legenda: string | null
  /** "Tiago Costa · 14/10 10:07 · J01", já formatado no servidor. */
  detalhe: string
  alt: string
}

export function Galeria({ fotos, podeArquivar, className }: { fotos: FotoGaleria[]; podeArquivar?: boolean; className?: string }) {
  const { t } = useI18n()
  const [aberta, setAberta] = useState<string | null>(null)
  const indice = fotos.findIndex((f) => f.id === aberta)
  return (
    <>
      <ul className={cn('grid grid-cols-3 gap-2 sm:grid-cols-4', className)}>
        {fotos.map((f) => (
          <li key={f.id}>
            <button
              type="button"
              onClick={() => setAberta(f.id)}
              aria-label={`${t.galeria.abrir}: ${f.legenda ?? f.detalhe}`}
              className="block w-full overflow-hidden rounded-2xl bg-dark3 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- já vem em miniatura e exige sessão (o otimizador do Next não a tem) */}
              <img
                src={`/admin/fotografias/${f.id}?m=1`}
                alt=""
                loading="lazy"
                className="aspect-square w-full object-cover transition-transform duration-300 hover:scale-105"
              />
            </button>
          </li>
        ))}
      </ul>
      {indice >= 0 && (
        <Visor
          fotos={fotos}
          indice={indice}
          onMudar={(i) => setAberta(fotos[i].id)}
          onFechar={() => setAberta(null)}
          podeArquivar={podeArquivar}
        />
      )}
    </>
  )
}

function Visor({
  fotos,
  indice,
  onMudar,
  onFechar,
  podeArquivar,
}: {
  fotos: FotoGaleria[]
  indice: number
  onMudar: (i: number) => void
  onFechar: () => void
  podeArquivar?: boolean
}) {
  const { t, msg } = useI18n()
  const aviso = useAviso()
  const ref = useRef<HTMLDialogElement>(null)
  const [confirmar, setConfirmar] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()
  const foto = fotos[indice]
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])
  const ir = (passo: number) => {
    const i = indice + passo
    if (i >= 0 && i < fotos.length) onMudar(i)
  }
  const arquivar = () =>
    iniciar(async () => {
      const r = await arquivarFotografia(foto.id).catch(() => ({ ok: false, erro: t.aviso.semLigacao }) as const)
      onFechar()
      if (r.ok) aviso.ok(r.mensagem && msg(r.mensagem))
      else aviso.erro(msg(r.erro))
    })
  const redondo =
    'grid size-12 shrink-0 place-items-center rounded-full bg-[rgba(20,17,15,0.72)] text-[#fff] transition-opacity disabled:opacity-25'
  const botao = 'min-h-11 rounded-full px-4 text-[14px] font-medium'

  return (
    <dialog
      ref={ref}
      aria-label={foto.legenda ?? foto.alt}
      onCancel={(e) => {
        e.preventDefault()
        onFechar()
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') ir(-1)
        if (e.key === 'ArrowRight') ir(1)
      }}
      className="gaveta m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-0 text-[#fff]"
    >
      <div className="relative flex h-full flex-col bg-[rgba(20,17,15,0.86)] backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3 px-3 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <span className="px-2 text-[14px] tabular-nums">
            {indice + 1} / {fotos.length}
          </span>
          <button type="button" onClick={onFechar} aria-label={t.galeria.fechar} className={redondo}>
            <X size={22} strokeWidth={1.75} />
          </button>
        </div>
        <div className="relative min-h-0 flex-1 px-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- exige sessão */}
          <img
            key={foto.id}
            src={`/admin/fotografias/${foto.id}`}
            alt={foto.legenda ?? foto.alt}
            className="h-full w-full object-contain"
          />
          {fotos.length > 1 && (
            <div className="pointer-events-none absolute inset-x-3 top-1/2 flex -translate-y-1/2 justify-between *:pointer-events-auto">
              <button type="button" onClick={() => ir(-1)} disabled={indice === 0} aria-label={t.galeria.anterior} className={redondo}>
                <ChevronLeft size={24} strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={() => ir(1)}
                disabled={indice === fotos.length - 1}
                aria-label={t.galeria.seguinte}
                className={redondo}
              >
                <ChevronRight size={24} strokeWidth={1.75} />
              </button>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          <p className="min-w-0 text-[14px]">
            {foto.legenda && <span className="block text-[16px] font-medium">{foto.legenda}</span>}
            {foto.detalhe}
          </p>
          {podeArquivar &&
            (confirmar === foto.id ? (
              <span className="flex flex-wrap items-center gap-2 text-[14px]">
                {t.galeria.confirmar}
                <button type="button" disabled={pendente} onClick={arquivar} className={cn(botao, 'bg-[#fff] text-[#14110F]')}>
                  {t.galeria.arquivar}
                </button>
                <button type="button" onClick={() => setConfirmar(null)} className={botao}>
                  {t.galeria.cancelar}
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmar(foto.id)}
                className={cn(botao, 'shadow-[inset_0_0_0_1px_rgba(255,255,255,0.4)]')}
              >
                {t.galeria.arquivar}
              </button>
            ))}
        </div>
      </div>
    </dialog>
  )
}
