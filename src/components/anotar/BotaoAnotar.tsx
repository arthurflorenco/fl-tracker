'use client'
/** Botão "Anotar", sempre à mão no menu. Dentro de uma obra já vem com essa obra escolhida. */
import { useEffect, useState, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Plus, Search } from 'lucide-react'
import { Gaveta } from '@/components/ui/Gaveta'
import { Input } from '@/components/ui/Field'
import { useI18n } from '@/i18n/client'
import { cn } from '@/lib/utils'
import { Anotar } from './Anotar'
import type { ObraParaAnotar } from './tipos'

const semAcentos = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

export function BotaoAnotar({
  comNotas,
  comFotos,
  className,
  soIcone,
  icone,
}: {
  comNotas: boolean
  comFotos: boolean
  className?: string
  soIcone?: boolean
  /** Em vez do "+". */
  icone?: ReactNode
}) {
  const { t } = useI18n()
  const [aberto, setAberto] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        aria-haspopup="dialog"
        aria-label={soIcone ? t.anotar.botao : undefined}
        title={soIcone ? t.anotar.botao : undefined}
        className={className}
      >
        {icone ?? <Plus size={20} strokeWidth={2.25} className="shrink-0" />}
        {!soIcone && <span className="max-w-full truncate">{t.anotar.botao}</span>}
      </button>
      {aberto && (
        <Gaveta titulo={t.anotar.titulo} fechar={t.galeria.fechar} onFechar={() => setAberto(false)}>
          <Conteudo comNotas={comNotas} comFotos={comFotos} onGuardado={() => setAberto(false)} />
        </Gaveta>
      )}
    </>
  )
}

function Conteudo({ comNotas, comFotos, onGuardado }: { comNotas: boolean; comFotos: boolean; onGuardado: () => void }) {
  const { t } = useI18n()
  const router = useRouter()
  const daPagina = usePathname().match(/^\/admin\/obras\/([^/]+)/)?.[1] ?? null
  const [obras, setObras] = useState<ObraParaAnotar[] | null>(null)
  const [obraId, setObraId] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [falhou, setFalhou] = useState(false)

  useEffect(() => {
    let vivo = true
    fetch('/admin/anotar/obras')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(({ obras, emCurso }: { obras: ObraParaAnotar[]; emCurso: string | null }) => {
        if (!vivo) return
        setObras(obras)
        const existe = (id: string | null) => (obras.some((o) => o.id === id) ? id : null)
        setObraId(existe(daPagina) ?? existe(emCurso) ?? (obras.length === 1 ? obras[0].id : null))
      })
      .catch(() => vivo && setFalhou(true))
    return () => {
      vivo = false
    }
  }, [daPagina])

  if (falhou) return <p className="text-[15px] text-danger">{t.aviso.semLigacao}</p>
  if (!obras) return <p className="text-[15px] text-text-mid">{t.anotar.aCarregar}</p>

  const obra = obras.find((o) => o.id === obraId)
  if (!obra) {
    const q = semAcentos(busca.trim())
    const lista = obras.filter((o) => semAcentos(`${o.codigo} ${o.titulo}`).includes(q)).slice(0, 8)
    return (
      <div className="flex flex-col gap-3">
        <p className="text-[15px] text-text-mid">{t.anotar.qualObra}</p>
        <label className="relative block">
          <Search size={18} strokeWidth={1.75} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-dim" />
          <Input
            name="obra-busca"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder={t.anotar.procurarObra}
            aria-label={t.anotar.procurarObra}
            autoComplete="off"
            className="pl-11"
          />
        </label>
        <ul className="flex flex-col gap-2">
          {lista.length === 0 && <li className="text-[15px] text-text-mid">{t.anotar.semObras}</li>}
          {lista.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => setObraId(o.id)}
                className="flex min-h-[52px] w-full items-center gap-3 rounded-2xl bg-dark3 px-4 py-2 text-left shadow-[inset_0_0_0_1px_var(--line)] hover:text-accent"
              >
                <span className="shrink-0 text-[13px] font-semibold text-accent">{o.codigo}</span>
                <span className="min-w-0 truncate text-[16px]">{o.titulo}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    )
  }

  return (
    <>
      <div
        className={cn('flex items-center justify-between gap-3 rounded-2xl bg-dark3 py-2 pl-4 pr-2 shadow-[inset_0_0_0_1px_var(--line)]')}
      >
        <p className="min-w-0 truncate text-[15px]">
          <span className="mr-2 font-semibold text-accent">{obra.codigo}</span>
          {obra.titulo}
        </p>
        {obras.length > 1 && (
          <button
            type="button"
            onClick={() => setObraId(null)}
            className="min-h-9 shrink-0 rounded-full px-3 text-[14px] font-medium text-text-mid hover:text-accent"
          >
            {t.anotar.mudarObra}
          </button>
        )}
      </div>
      <Anotar
        key={obra.id}
        obraId={obra.id}
        obraEtapaId={obra.obraEtapaId}
        comNotas={comNotas}
        comFotos={comFotos}
        onGuardado={() => {
          onGuardado()
          router.refresh()
        }}
      />
    </>
  )
}
