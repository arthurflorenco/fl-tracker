import Link from 'next/link'
import { Plus, Search } from 'lucide-react'
import { getI18n, tituloDaPagina } from '@/i18n/server'
import { FaltaPreencher } from '@/components/financeiro/FaltaPreencher'
import { ObraCard } from '@/components/obras/ObraCard'
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm'
import { Exportar } from '@/components/ui/Exportar'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { buttonClass } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import { PageHeader } from '@/components/ui/PageHeader'
import { normalizar } from '@/lib/importar/limpeza'
import { temModulo } from '@/lib/modulos'
import { exigirArea } from '@/lib/session'
import { eAdmin, podeVerFinanceiro } from '@/lib/permissions'
import { cn } from '@/lib/utils'
import { criarObra } from '@/modules/obras/actions'
import { capasDasObras } from '@/modules/fotografias/queries'
import { obrasVisiveis, proximoCodigoObra } from '@/modules/obras/queries'
import { resumoFinanceiroObra, taxaDiretosHistorica } from '@/modules/financeiro/queries'
import { ultimoDiaPorObra } from '@/modules/tempos/queries'

export const generateMetadata = tituloDaPagina('obras')

/** Máximo de cartões por página (com centenas de obras importadas, o resto encontra-se a pesquisar). */
const MAX = 60
const ESTADOS = ['ativa', 'concluida', 'todas'] as const

export default async function ObrasPage(props: PageProps<'/admin/obras'>) {
  const eu = await exigirArea('obras')
  const { t } = await getI18n()
  const sp = await props.searchParams
  const q = typeof sp.q === 'string' ? sp.q.trim() : ''
  const nova = sp.nova === '1' && eAdmin(eu)

  // Pesquisa por código, nome da obra ou cliente — sem acentos nem maiúsculas.
  const termo = normalizar(q)
  const ultimo = ultimoDiaPorObra(eu.empresaId)
  const todas = obrasVisiveis(eu)
  // Por defeito: as obras em curso (ou todas, se não houver nenhuma em curso, ou se houver pesquisa).
  const pedido = ESTADOS.includes(sp.estado as (typeof ESTADOS)[number]) ? (sp.estado as (typeof ESTADOS)[number]) : null
  const estado = pedido ?? (q || !todas.some((o) => o.estado === 'ativa') ? 'todas' : 'ativa')
  const encontradas = todas
    .filter((o) => estado === 'todas' || (estado === 'ativa' ? o.estado === 'ativa' : o.estado !== 'ativa'))
    .filter((o) => !termo || normalizar(`${o.codigo} ${o.titulo} ${o.cliente?.nome ?? ''}`).includes(termo))
    .sort((a, b) => Number(b.estado === 'ativa') - Number(a.estado === 'ativa') || (ultimo[b.id] ?? '').localeCompare(ultimo[a.id] ?? ''))
  const capas = temModulo(eu, 'fotografias') ? capasDasObras() : {}
  const mostradas = encontradas.slice(0, MAX)
  const financeiro = podeVerFinanceiro(eu) && temModulo(eu, 'financeiro')
  const taxa = financeiro ? taxaDiretosHistorica(eu.empresaId) : null
  const dinheiro = (id: string) => {
    const r = financeiro ? resumoFinanceiroObra(eu.empresaId, id, taxa) : null
    if (r?.valorContratado == null) return undefined
    return { valor: r.valorContratado, lucro: (r.obra.estado === 'ativa' ? r.margemProjetada : r.margem) ?? 0 }
  }
  const url = (m: Record<string, string | null>) => {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries({ q: q || null, estado, ...m })) if (v) p.set(k, v)
    return `/admin/obras?${p}`
  }

  return (
    <>
      <PageHeader
        titulo={t.titulos.obras}
        ajuda={eu.papel === 'fabricacao' || eu.papel === 'montagem' ? t.obras.descricaoCampo : t.obras.descricaoEscritorio}
        acoes={
          eAdmin(eu) && (
            <>
              <Link href={url({ nova: nova ? null : '1' })} className={buttonClass({ className: 'whitespace-nowrap' })}>
                <Plus size={16} strokeWidth={1.5} /> {t.obras.novaObra}
              </Link>
              <Exportar href="/admin/obras/exportar" label={t.obras.exportarCsv} />
            </>
          )
        }
      />

      {nova && (
        <Card className="mb-6">
          <h2 className="mb-4 text-[13px] font-medium text-text-mid">{t.obras.novaObra}</h2>
          <ActionForm action={criarObra} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t.obras.nome} name="titulo">
              <Input name="titulo" required placeholder={t.obras.nomeExemplo} autoFocus />
            </Field>
            <Field label={t.obras.cliente} name="cliente">
              <Input name="cliente" placeholder={t.obras.clienteOpcional} />
            </Field>
            <Field label={t.obras.codigo} name="codigo">
              <Input name="codigo" defaultValue={proximoCodigoObra(eu.empresaId)} />
            </Field>
            <Field label={t.obras.morada} name="morada">
              <Input name="morada" placeholder={t.obras.opcional} />
            </Field>
            {financeiro && (
              <Field label={`${t.valores.valorObra} (€)`} name="valor">
                <Input name="valor" inputMode="decimal" placeholder={t.obras.opcional} />
              </Field>
            )}
            <Field label={t.valores.prazo} name="dataPrevistaFim">
              <Input name="dataPrevistaFim" type="date" />
            </Field>
            <div className="flex items-center gap-4 sm:col-span-2">
              <SubmitButton>{t.obras.criar}</SubmitButton>
              <Link href={url({ nova: null })} className="toque text-[13px] text-text-mid hover:text-accent">
                {t.rastreador.cancelar}
              </Link>
            </div>
          </ActionForm>
        </Card>
      )}

      {financeiro && !nova && <FaltaPreencher empresaId={eu.empresaId} />}

      <form method="get" className="mb-5 flex flex-wrap items-center gap-3 md:mb-6">
        <label className="relative min-w-[240px] flex-1">
          <Search size={18} strokeWidth={1.5} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-dim" />
          <Input
            type="search"
            enterKeyHint="search"
            name="q"
            defaultValue={q}
            placeholder={t.obras.procurar}
            aria-label={t.obras.procurar}
            className="pl-11"
          />
        </label>
        <input type="hidden" name="estado" value={estado} />
        <button type="submit" className={buttonClass({ variant: 'secondary', className: 'max-sm:hidden' })}>
          {t.obras.pesquisar}
        </button>
        <div className="flex gap-2 max-sm:w-full">
          {ESTADOS.map((e) => (
            <Link
              key={e}
              href={url({ estado: e })}
              className={cn(
                'rounded-full px-4 py-3 text-center text-[15px] font-medium max-sm:grow max-sm:px-2 sm:py-2.5',
                estado === e ? 'bg-ink text-on-ink' : 'text-text-mid shadow-[inset_0_0_0_1px_var(--line)] hover:text-accent',
              )}
            >
              {t.obras.filtroEstado[e]}
            </Link>
          ))}
        </div>
      </form>

      {todas.length === 0 && <EmptyState titulo={t.obras.semObras} texto={t.obras.semObrasTexto} />}
      {todas.length > 0 && encontradas.length === 0 && <EmptyState titulo={t.obras.nenhumaEncontrada} />}
      {encontradas.length > MAX && <p className="mb-4 text-[13px] text-text-mid">{t.obras.aMostrar(MAX, encontradas.length)}</p>}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {mostradas.map((o) => (
          <div key={o.id} className={cn(o.estado !== 'ativa' && 'opacity-80')}>
            <ObraCard obra={o} foto={capas[o.id]} dinheiro={dinheiro(o.id)} />
          </div>
        ))}
      </div>
    </>
  )
}
