'use client'
/**
 * Rastreador de tempo "fica no ecrã": a pessoa escolhe a obra do dia uma vez e, a cada troca
 * de tarefa, só muda o que mudou e carrega em Enviar. O início do registo seguinte é sempre
 * o fim do anterior (vem do servidor, depois de gravar). Tudo em quartos de hora.
 */
import Link from 'next/link'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, ScanLine, Search } from 'lucide-react'
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm'
import { Card } from '@/components/ui/Card'
import { Field, Input, Textarea } from '@/components/ui/Field'
import { agoraParaCima, HoraQuartos } from '@/components/ui/HoraQuartos'
import { useI18n } from '@/i18n/client'
import { COOKIE_OBRA_DO_DIA } from '@/lib/obra-do-dia'
import { cn } from '@/lib/utils'
import { minutosPeriodo, sobreposicaoAlmoco } from '@/lib/horario'
import { registarHoras } from '@/modules/tempos/actions'
import { LeitorQr } from './LeitorQr'
import { Relogio } from './Relogio'

export interface ObraRastreador {
  id: string
  codigo: string
  titulo: string
  ativa: boolean
  /** Token do QR Code da obra (para escolher a obra do dia lendo a etiqueta). */
  qrToken: string
  /** Último dia com horas registadas ("AAAA-MM-DD" ou ""), para mostrar as mais recentes. */
  ultimoDia: string
  /** etapaModeloId → obraEtapaId (a etapa da obra onde cai cada tarefa). */
  etapas: Record<string, string>
}

export interface TarefaRastreador {
  id: string
  nome: string
  etapaModeloId: string
  etapaNome: string
}

export interface RegistoDoDia {
  id: string
  dia: string
  inicio: string
  fim: string
  minutos: number
  obraCodigo: string
  tarefa: string
}

interface Props {
  perfilId: string
  /** Obra do dia já escolhida neste dispositivo (cookie lido no servidor). */
  obraDoDia: string | null
  /** Tarefa do último registo (para não ter de a escolher outra vez). */
  ultimaTarefa: string | null
  obras: ObraRastreador[]
  tarefas: TarefaRastreador[]
  /** Dias em que se pode lançar (hoje … 7 dias atrás), "AAAA-MM-DD". */
  dias: string[]
  /** Fim do último registo de cada dia ("HH:MM") — o início sugerido. */
  ultimoFim: Record<string, string>
  /** Entrada da manhã registada na presença (se houver) — início do primeiro registo do dia. */
  entrada: Record<string, string>
  registos: RegistoDoDia[]
}

const min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))
/** Duração no relógio: "1:45". */
const relogioTexto = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

export function Rastreador({ perfilId, obraDoDia, ultimaTarefa, obras, tarefas, dias, ultimoFim, entrada, registos }: Props) {
  const { t, f } = useI18n()
  const hoje = dias[0]
  const [dia, setDia] = useState(hoje)
  const [obraId, setObraId] = useState<string | null>(obraDoDia)
  const [aEscolher, setAEscolher] = useState(false)
  const [tarefaId, setTarefaId] = useState(ultimaTarefa && tarefas.some((x) => x.id === ultimaTarefa) ? ultimaTarefa : '')
  const [inicioManual, setInicioManual] = useState<string | null>(null)
  const [fimManual, setFimManual] = useState<string | null>(null)
  const [clientId, setClientId] = useState(() => crypto.randomUUID())
  const [agora, setAgora] = useState(agoraParaCima)
  const [lendoQr, setLendoQr] = useState(false)

  // O "agora" avança sozinho: o tablet pode ficar horas com a página aberta.
  useEffect(() => {
    const id = setInterval(() => setAgora(agoraParaCima()), 30_000)
    return () => clearInterval(id)
  }, [])

  const obra = obras.find((o) => o.id === obraId) ?? null
  const tarefa = tarefas.find((x) => x.id === tarefaId) ?? null
  const inicio = inicioManual ?? ultimoFim[dia] ?? entrada[dia] ?? '08:30'
  const fimAuto = dia === hoje && agora > inicio ? agora : hhmm(Math.min(24 * 60, min(inicio) + 60))
  const fim = fimManual ?? fimAuto
  const doDia = registos.filter((r) => r.dia === dia)
  const totalDia = doDia.reduce((s, r) => s + r.minutos, 0)

  const guardarObraDoDia = (id: string) => {
    document.cookie = `${COOKIE_OBRA_DO_DIA}=${encodeURIComponent(`${perfilId}|${hoje}|${id}`)}; path=/; max-age=${60 * 60 * 24}; samesite=lax`
  }
  function escolherObra(id: string) {
    setObraId(id)
    setAEscolher(false)
    guardarObraDoDia(id)
  }
  // A obra pode vir do servidor (cookie ou QR lido pela câmara do telemóvel: ?obra=): fica guardada.
  useEffect(() => {
    if (obraDoDia) guardarObraDoDia(obraDoDia)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** QR lido no leitor da app: escolhe a obra se for uma das visíveis. */
  function lerQr(token: string) {
    const o = obras.find((x) => x.qrToken === token)
    if (!o) return false
    escolherObra(o.id)
    setLendoQr(false)
    return true
  }
  const gavetaQr = lendoQr && <GavetaQr titulo={t.rastreador.lerQr} onToken={lerQr} onFechar={() => setLendoQr(false)} />
  const botaoQr = (
    <button
      type="button"
      onClick={() => setLendoQr(true)}
      aria-label={t.rastreador.lerQr}
      title={t.rastreador.lerQr}
      className="grid size-[60px] shrink-0 place-items-center rounded-full bg-ink text-on-ink transition-opacity hover:opacity-90"
    >
      <ScanLine size={22} strokeWidth={1.75} />
    </button>
  )

  function depoisDeEnviar() {
    // Fica a obra, o dia e a tarefa; o início passa a ser o fim acabado de gravar (vem do servidor).
    setInicioManual(null)
    setFimManual(null)
    setClientId(crypto.randomUUID())
  }

  if (!obra || aEscolher)
    return (
      <>
        <EscolherObra
          obras={obras}
          atual={obra?.id ?? null}
          onEscolher={escolherObra}
          onCancelar={obra ? () => setAEscolher(false) : undefined}
          botaoQr={botaoQr}
        />
        {gavetaQr}
      </>
    )

  const rotuloDia = (valor: string, i: number) => (i === 0 ? t.registo.hoje : i === 1 ? t.registo.ontem : f.diaSemana(`${valor}T12:00:00Z`))
  // O almoço (12:30–13:30) não conta como trabalho (src/lib/horario.ts).
  const duracao = minutosPeriodo(inicio, fim)
  const almoco = fim > inicio ? sobreposicaoAlmoco(min(inicio), min(fim)) : 0
  // Abre com a hora atual, mas pode escolher-se qualquer hora do dia (também mais tarde do que agora).
  const limiteFim = '24:00'

  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-col gap-5 lg:grid lg:max-w-none lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start lg:gap-6">
      {gavetaQr}
      {/* Esquerda (no computador): obra, dia e relógio — fica à vista ao descer. */}
      <section className="flex flex-col gap-5 lg:sticky lg:top-6 lg:rounded-[var(--radius-card)] lg:bg-dark2 lg:p-6 lg:shadow-suave">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setAEscolher(true)}
            className="flex min-w-0 flex-1 items-center justify-between gap-4 rounded-[var(--radius-card)] bg-dark2 px-5 py-4 text-left shadow-suave hover:shadow-[inset_0_0_0_2px_var(--accent)]"
          >
            <span className="min-w-0">
              <span className="block text-[11px] font-medium uppercase tracking-[1.2px] text-text-dim">{t.rastreador.obraDoDia}</span>
              <span className="block truncate text-[18px] font-bold leading-tight">
                <span className="text-accent">{obra.codigo}</span> · {obra.titulo}
              </span>
            </span>
            <ChevronDown size={20} strokeWidth={1.5} className="shrink-0 text-text-mid" aria-label={t.rastreador.mudarObra} />
          </button>
          {botaoQr}
        </div>

        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label={t.registo.dia}>
          {dias.map((d, i) => (
            <button
              key={d}
              type="button"
              aria-pressed={d === dia}
              onClick={() => {
                setDia(d)
                setInicioManual(null)
                setFimManual(null)
              }}
              className={cn(
                'shrink-0 rounded-full px-4 py-2 text-[12px] font-semibold uppercase tracking-[1px] transition-colors',
                d === dia ? 'bg-ink text-on-ink' : 'text-text-mid shadow-[inset_0_0_0_1px_var(--line)] hover:text-accent',
              )}
            >
              {rotuloDia(d, i)}
            </button>
          ))}
        </div>

        <Relogio minutos={duracao} className="lg:max-w-[420px]">
          <span className="text-[12px] text-text-mid">
            {dia === hoje && !fimManual ? t.rastreador.aTrabalharDesde(inicio) : `${inicio}–${fim}`}
          </span>
          <span className="numero-pixel text-[64px] leading-none tabular-nums lg:text-[104px]">{relogioTexto(duracao)}</span>
          {almoco > 0 && <span className="mt-1 text-[12px] font-medium text-accent">{t.rastreador.semAlmoco(f.duracao(almoco))}</span>}
          <span className="mt-1 text-[12px] text-text-dim">{t.rastreador.totalDia(f.duracao(totalDia))}</span>
        </Relogio>
      </section>

      {/* Direita (no computador): horas, tarefa, gravar e a lista do dia. */}
      <div className="flex flex-col gap-6">
        <ActionForm action={registarHoras} resetOnSuccess={false} onSuccess={depoisDeEnviar} className="flex flex-col gap-6">
          <input type="hidden" name="clientId" value={clientId} />
          <input type="hidden" name="obraId" value={obra.id} />
          <input type="hidden" name="obraEtapaId" value={tarefa ? (obra.etapas[tarefa.etapaModeloId] ?? '') : ''} />
          <input type="hidden" name="atividadeId" value={tarefa?.id ?? ''} />
          <input type="hidden" name="data" value={dia} />

          <div className="flex flex-col divide-y divide-line rounded-[var(--radius-card)] bg-dark2 px-4 shadow-suave [&>div]:py-3">
            <HoraQuartos
              name="inicio"
              label={t.rastreador.inicio}
              value={inicio}
              onChange={(h) => {
                setInicioManual(h)
                if (min(fim) <= min(h)) setFimManual(hhmm(min(h) + 15))
              }}
              max={hhmm(Math.max(0, min(limiteFim) - 15))}
            />
            <HoraQuartos
              name="fim"
              label={t.rastreador.fim}
              value={fim}
              onChange={setFimManual}
              min={hhmm(min(inicio) + 15)}
              max={limiteFim}
            />
          </div>

          <div>
            <p className="mb-3 text-[11px] font-medium uppercase tracking-[1.2px] text-text-mid">{t.rastreador.tarefa}</p>
            <div className="flex flex-wrap gap-2">
              {tarefas.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={x.id === tarefaId}
                  onClick={() => setTarefaId(x.id)}
                  className={cn(
                    'min-h-11 rounded-full px-4 text-[14px] transition-colors',
                    x.id === tarefaId ? 'bg-ink text-on-ink' : 'bg-dark2 shadow-suave hover:text-accent',
                  )}
                >
                  {x.nome}
                </button>
              ))}
            </div>
            {!tarefa && <p className="mt-2 text-[12px] text-text-dim">{t.rastreador.escolhaTarefa}</p>}
          </div>

          <details className="group">
            <summary className="cursor-pointer text-[12px] font-medium uppercase tracking-[1.2px] text-text-mid hover:text-accent">
              {t.rastreador.maisDetalhes}
            </summary>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label={t.rastreador.km} name="km">
                <Input key={`km-${clientId}`} name="km" inputMode="decimal" placeholder="0" />
              </Field>
              <Field label={t.rastreador.vao} name="vao">
                <Input key={`vao-${clientId}`} name="vao" placeholder={t.rastreador.vaoExemplo} />
              </Field>
              <Field label={t.registo.notaOpcional} name="nota" className="sm:col-span-2">
                <Textarea key={`nota-${clientId}`} name="nota" rows={2} placeholder={t.registo.oQueFicouFeito} />
              </Field>
            </div>
          </details>

          {/* Sempre à mão: fica colado ao fundo do ecrã (acima da barra de navegação no telemóvel). */}
          <div className="sticky bottom-[calc(1rem+env(safe-area-inset-bottom))] z-20 lg:static">
            <SubmitButton
              size="lg"
              disabled={!tarefa || duracao <= 0}
              className="min-h-[60px] rounded-full py-4 text-[16px] normal-case tracking-normal shadow-[0_8px_24px_rgba(244,81,30,0.35)] disabled:opacity-100 disabled:bg-dark3 disabled:text-text-mid"
            >
              {tarefa ? t.rastreador.gravar(tarefa.nome) : t.rastreador.enviarSemTarefa}
            </SubmitButton>
          </div>
        </ActionForm>

        <div>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-[12px] font-medium uppercase tracking-[1.2px] text-text-mid">
              {dia === hoje ? t.registo.hoje : f.diaSemana(`${dia}T12:00:00Z`)}
            </h2>
            <span className="text-[14px] font-bold">{f.duracao(totalDia)}</span>
          </div>
          <div className="flex flex-col gap-2">
            {doDia.length === 0 && (
              <p className="rounded-2xl bg-dark2 p-5 text-[14px] text-text-dim shadow-suave">{t.rastreador.semRegistosDia}</p>
            )}
            {doDia.map((r) => (
              <Link
                key={r.id}
                href={`/admin/tempos/${r.id}`}
                className="flex items-center justify-between gap-4 rounded-2xl bg-dark2 px-5 py-4 shadow-suave hover:bg-dark3"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[15px]">
                    <span className="tabular-nums">
                      {r.inicio}–{r.fim}
                    </span>{' '}
                    · {r.tarefa}
                  </span>
                  <span className="block truncate text-[12px] text-text-mid">{r.obraCodigo}</span>
                </span>
                <span className="shrink-0 text-[15px] font-bold tabular-nums">{relogioTexto(r.minutos)}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Leitor de QR numa gaveta de vidro, por cima de tudo (portal). */
function GavetaQr({ titulo, onToken, onFechar }: { titulo: string; onToken: (token: string) => boolean; onFechar: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onFechar()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onFechar])
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/25 sm:items-center" onClick={onFechar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
        className="vidro w-full max-w-lg rounded-t-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-3xl"
      >
        <p className="mb-4 text-[18px] font-medium tracking-[-0.3px]">{titulo}</p>
        <LeitorQr onToken={onToken} onCancelar={onFechar} />
      </div>
    </div>,
    document.body,
  )
}

function EscolherObra({
  obras,
  atual,
  onEscolher,
  onCancelar,
  botaoQr,
}: {
  obras: ObraRastreador[]
  atual: string | null
  onEscolher: (id: string) => void
  onCancelar?: () => void
  botaoQr: ReactNode
}) {
  const { t } = useI18n()
  const [busca, setBusca] = useState('')
  const lista = useMemo(() => {
    const q = busca.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
    const filtradas = q
      ? obras.filter((o) => `${o.codigo} ${o.titulo}`.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().includes(q))
      : obras.some((o) => o.ativa)
        ? obras.filter((o) => o.ativa)
        : [...obras].sort((a, b) => b.ultimoDia.localeCompare(a.ultimoDia)).slice(0, 20)
    return filtradas.slice(0, 60)
  }, [busca, obras])

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-[22px] font-medium tracking-[-0.5px]">{t.rastreador.qualObra}</h2>
        {onCancelar && (
          <button
            type="button"
            onClick={onCancelar}
            className="text-[12px] font-medium uppercase tracking-[1.2px] text-text-mid hover:text-accent"
          >
            {t.rastreador.cancelar}
          </button>
        )}
      </div>
      <div className="flex items-center gap-3">
        <label className="relative block flex-1">
          <Search size={18} strokeWidth={1.5} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-dim" />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder={t.rastreador.procurarObra}
            className="py-4 pl-11 text-[17px]"
            autoFocus
            aria-label={t.rastreador.procurarObra}
          />
        </label>
        {botaoQr}
      </div>
      {!busca && <p className="text-[12px] text-text-dim">{obras.some((o) => o.ativa) ? t.rastreador.soAtivas : t.rastreador.recentes}</p>}
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {lista.map((o) => (
          <li key={o.id}>
            <button
              type="button"
              onClick={() => onEscolher(o.id)}
              className={cn(
                'flex w-full min-h-14 items-center gap-3 rounded-2xl bg-dark3 px-4 py-3 text-left hover:text-accent',
                o.id === atual && 'shadow-[inset_0_0_0_2px_var(--accent)]',
              )}
            >
              <span className="shrink-0 text-[12px] font-semibold tracking-[1px] text-accent">{o.codigo}</span>
              <span className="min-w-0 truncate text-[15px]">{o.titulo}</span>
            </button>
          </li>
        ))}
        {lista.length === 0 && <li className="text-[14px] text-text-dim">{t.rastreador.nenhumaObra}</li>}
      </ul>
    </Card>
  )
}
