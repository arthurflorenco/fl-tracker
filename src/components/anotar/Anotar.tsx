'use client'
/**
 * Anotar numa obra: texto, fotografias ou as duas coisas, num só formulário e com um só botão.
 * O tipo começa em "Observação geral" e a etapa é a atual da obra; só se muda o que for preciso.
 * Cada fotografia tem o seu `clientId`: se a rede falhar a meio, "Guardar" volta a enviar só o que falta.
 */
import { useId, useRef, useState } from 'react'
import { Camera, ImagePlus, X } from 'lucide-react'
import { useAviso } from '@/components/ui/Aviso'
import { Button } from '@/components/ui/Button'
import { Field, Select } from '@/components/ui/Field'
import { useI18n } from '@/i18n/client'
import type { Resultado } from '@/lib/acao'
import { prepararFotografia } from '@/lib/imagem'
import { cn } from '@/lib/utils'
import { carregarFotografia } from '@/modules/fotografias/actions'
import { FOTO_MAX_BYTES, MINIATURA_MAX_BYTES } from '@/modules/fotografias/schema'
import { criarNota } from '@/modules/notas/actions'
import { TIPOS_NOTA, type TipoNota } from '@/modules/notas/schema'

const MAX_FOTOS = 10

interface Foto {
  clientId: string
  dataUrl: string
  miniatura: string
}

export interface AnotarProps {
  obraId: string
  obraEtapaId?: string | null
  elementoId?: string | null
  /** Com listas, mostra "Etapa e elemento" (fechado por defeito). */
  etapas?: { id: string; nome: string }[]
  elementos?: { id: string; referencia: string; descricao: string }[]
  comNotas: boolean
  comFotos: boolean
  onGuardado?: () => void
}

export function Anotar({ obraId, obraEtapaId, elementoId, etapas, elementos, comNotas, comFotos, onGuardado }: AnotarProps) {
  const { t, msg } = useI18n()
  const aviso = useAviso()
  const uid = useId()
  const camara = useRef<HTMLInputElement>(null)
  const galeria = useRef<HTMLInputElement>(null)
  const [tipo, setTipo] = useState<TipoNota>('observacao')
  const [texto, setTexto] = useState('')
  const [etapa, setEtapa] = useState(obraEtapaId ?? '')
  const [elemento, setElemento] = useState(elementoId ?? '')
  const [fotos, setFotos] = useState<Foto[]>([])
  const [notaClientId, setNotaClientId] = useState(() => crypto.randomUUID())
  const [notaGravada, setNotaGravada] = useState(false)
  const [aPreparar, setAPreparar] = useState(false)
  const [aGuardar, setAGuardar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const ocupado = aPreparar || aGuardar

  async function juntar(ficheiros: File[]) {
    if (!ficheiros.length) return
    const livres = MAX_FOTOS - fotos.length
    setErro(ficheiros.length > livres ? t.anotar.maximo(MAX_FOTOS) : null)
    setAPreparar(true)
    // Uma de cada vez: várias fotografias grandes ao mesmo tempo esgotam a memória de um telemóvel.
    for (const ficheiro of ficheiros.slice(0, livres)) {
      try {
        const pronta = await prepararFotografia(ficheiro, FOTO_MAX_BYTES, MINIATURA_MAX_BYTES)
        setFotos((l) => [...l, { clientId: crypto.randomUUID(), ...pronta }])
      } catch {
        setErro(t.foto.ilegivel)
      }
    }
    setAPreparar(false)
  }

  async function enviar(acao: (r: null, fd: FormData) => Promise<Resultado>, campos: Record<string, string>) {
    const fd = new FormData()
    for (const [k, v] of Object.entries({ obraId, obraEtapaId: etapa, elementoId: elemento, ...campos })) fd.set(k, v)
    try {
      return await acao(null, fd)
    } catch {
      return { ok: false, erro: t.aviso.semLigacao } as const
    }
  }

  async function guardar() {
    const nota = comNotas ? texto.trim() : ''
    if (!nota && !fotos.length) return setErro(t.anotar.vazia)
    setErro(null)
    setAGuardar(true)
    try {
      if (nota) {
        const r = await enviar(criarNota, { clientId: notaClientId, tipo, texto: nota })
        if (!r.ok) return setErro(msg(r.erro))
        setNotaGravada(true)
      }
      const falharam: Foto[] = []
      let motivo = ''
      for (const f of fotos) {
        const r = await enviar(carregarFotografia, {
          clientId: f.clientId,
          notaClientId: nota ? notaClientId : '',
          legenda: '',
          dataUrl: f.dataUrl,
          miniatura: f.miniatura,
        })
        if (!r.ok) {
          falharam.push(f)
          motivo = msg(r.erro)
        }
      }
      setFotos(falharam)
      if (falharam.length) return setErro(`${motivo} ${t.anotar.fotosPorEnviar(falharam.length)}`)
      setTexto('')
      setNotaGravada(false)
      setTipo('observacao')
      setNotaClientId(crypto.randomUUID())
      aviso.ok(t.anotar.guardada)
      onGuardado?.()
    } finally {
      setAGuardar(false)
    }
  }

  const escolher = (e: React.ChangeEvent<HTMLInputElement>) => {
    const lista = Array.from(e.target.files ?? [])
    e.target.value = ''
    void juntar(lista)
  }
  const botaoFoto =
    'flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-dark3 px-2 text-[15px] font-medium shadow-[inset_0_0_0_1px_var(--linha-campo)] transition-colors hover:text-accent disabled:opacity-50'

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        void guardar()
      }}
    >
      {comNotas && (
        <>
          <textarea
            aria-label={t.anotar.oQue}
            placeholder={t.anotar.oQue}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            maxLength={2000}
            rows={3}
            // A nota já está gravada e faltam fotografias: o reenvio só leva as fotografias.
            readOnly={notaGravada}
            className="w-full resize-y rounded-[var(--radius-ctl)] bg-dark3 px-4 py-3 text-[17px] text-white outline-none shadow-[inset_0_0_0_1px_var(--linha-campo)] placeholder:text-text-dim focus:shadow-[inset_0_0_0_2px_var(--accent)]"
          />
          <div className="desliza -mx-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label={t.nota.tipo}>
            {TIPOS_NOTA.map((x) => (
              <button
                key={x}
                type="button"
                aria-pressed={tipo === x}
                onClick={() => setTipo(x)}
                className={cn(
                  'min-h-11 shrink-0 rounded-full px-3.5 text-[14px] font-medium transition-colors',
                  tipo === x ? 'bg-ink text-on-ink' : 'shadow-[inset_0_0_0_1px_var(--linha-campo)] hover:text-accent',
                )}
              >
                {t.rotulos.tipoNota[x]}
              </button>
            ))}
          </div>
        </>
      )}

      {comFotos && (
        <>
          {fotos.length > 0 && (
            <ul className="grid grid-cols-4 gap-2 sm:grid-cols-5">
              {fotos.map((f) => (
                <li key={f.clientId} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element -- imagem local, ainda por enviar */}
                  <img src={f.miniatura} alt="" className="aspect-square w-full rounded-2xl object-cover" />
                  <button
                    type="button"
                    disabled={ocupado}
                    onClick={() => setFotos((l) => l.filter((x) => x !== f))}
                    aria-label={t.anotar.tirarDaLista}
                    className="absolute -right-1.5 -top-1.5 grid size-8 place-items-center rounded-full bg-ink text-on-ink"
                  >
                    <X size={16} strokeWidth={2} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <input ref={camara} type="file" accept="image/*" capture="environment" className="hidden" onChange={escolher} />
          <input ref={galeria} type="file" accept="image/*" multiple className="hidden" onChange={escolher} />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={ocupado} onClick={() => camara.current?.click()} className={botaoFoto}>
              <Camera size={20} strokeWidth={1.75} /> {t.anotar.tirarFoto}
            </button>
            <button type="button" disabled={ocupado} onClick={() => galeria.current?.click()} className={botaoFoto}>
              <ImagePlus size={20} strokeWidth={1.75} /> {t.anotar.escolherFotos}
            </button>
          </div>
        </>
      )}

      {etapas && (
        <details>
          <summary className="-my-2 cursor-pointer py-3 text-[14px] font-medium text-text-mid hover:text-accent">
            {t.anotar.detalhes}
          </summary>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={t.registo.etapa} name={`${uid}-etapa`}>
              <Select name={`${uid}-etapa`} value={etapa} onChange={(e) => setEtapa(e.target.value)}>
                <option value="">—</option>
                {etapas.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nome}
                  </option>
                ))}
              </Select>
            </Field>
            {!!elementos?.length && (
              <Field label={t.registo.elemento} name={`${uid}-elemento`}>
                <Select name={`${uid}-elemento`} value={elemento} onChange={(e) => setElemento(e.target.value)}>
                  <option value="">{t.nota.obraCompleta}</option>
                  {elementos.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.referencia} — {e.descricao}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </div>
        </details>
      )}

      {erro && (
        <p role="alert" className="text-[14px] font-medium text-danger">
          {erro}
        </p>
      )}
      <Button type="submit" size="lg" disabled={ocupado} aria-busy={ocupado || undefined}>
        {ocupado && <span aria-hidden className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" />}
        {aPreparar ? t.anotar.aPreparar : aGuardar ? (fotos.length ? t.foto.aEnviar : t.comum.aGuardar) : t.anotar.guardar}
      </Button>
    </form>
  )
}
