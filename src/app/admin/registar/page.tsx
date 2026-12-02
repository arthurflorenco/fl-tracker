import { cookies } from 'next/headers'
import Link from 'next/link'
import { getI18n, tituloDaPagina } from '@/i18n/server'
import { ScanLine } from 'lucide-react'
import { buttonClass } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { Rastreador, type ObraRastreador, type RegistoDoDia, type TarefaRastreador } from '@/components/registo/Rastreador'
import { chaveDia } from '@/lib/format'
import { COOKIE_OBRA_DO_DIA } from '@/lib/obra-do-dia'
import { temModulo } from '@/lib/modulos'
import { diasPermitidos, horaDe } from '@/lib/quartos'
import { exigirArea } from '@/lib/session'
import { atividadesDe, etapasModelo, obraEtapasDasObras } from '@/modules/etapas/queries'
import { obrasVisiveis } from '@/modules/obras/queries'
import { presencaDoDia, presencasDoPerfil } from '@/modules/presencas/queries'
import { registosDoPerfil, ultimoDiaPorObra } from '@/modules/tempos/queries'

export const generateMetadata = tituloDaPagina('registar')

/** A presença pode ter qualquer minuto (08:07); o rastreador trabalha em quartos (08:00). */
const quartoAbaixo = (h: string) => `${h.slice(0, 3)}${String(Math.floor(Number(h.slice(3, 5)) / 15) * 15).padStart(2, '0')}`

export default async function RegistarPage() {
  const eu = await exigirArea('registar')
  const { t } = await getI18n()
  const dias = diasPermitidos(new Date())
  const hoje = dias[0]

  // Obras: as ativas aparecem logo; as concluídas só ao procurar.
  const visiveis = obrasVisiveis(eu)
  const etapasPorObra = obraEtapasDasObras(visiveis.map((o) => o.id))
  const ultimoDiaDasObras = ultimoDiaPorObra(eu.empresaId)
  const obras: ObraRastreador[] = visiveis
    .map((o) => ({
      id: o.id,
      codigo: o.codigo,
      titulo: o.titulo,
      ativa: o.estado === 'ativa',
      ultimoDia: ultimoDiaDasObras[o.id] ?? '',
      etapas: etapasPorObra[o.id] ?? {},
    }))
    .sort((a, b) => Number(b.ativa) - Number(a.ativa) || b.ultimoDia.localeCompare(a.ultimoDia))

  // Tarefas = atividades ativas, agrupadas pela etapa (a etapa deduz-se da tarefa).
  const tarefas: TarefaRastreador[] = etapasModelo(eu.empresaId)
    .filter((e) => e.ativa)
    .flatMap((e) => atividadesDe(e.id).map((a) => ({ id: a.id, nome: a.nome, etapaModeloId: e.id, etapaNome: e.nome })))

  // Registos dos últimos 7 dias: lista do dia e início encadeado (= fim do último).
  const registos: RegistoDoDia[] = registosDoPerfil(eu.id, 300)
    .filter((r) => r.fim && dias.includes(chaveDia(r.inicio)))
    .map((r) => ({
      id: r.id,
      dia: chaveDia(r.inicio),
      inicio: horaDe(r.inicio),
      fim: chaveDia(r.fim!) === chaveDia(r.inicio) ? horaDe(r.fim!) : '24:00',
      minutos: r.duracaoMin ?? 0,
      obraCodigo: `${r.obra?.codigo ?? ''} · ${r.obra?.titulo ?? ''}`,
      tarefa: r.atividade?.nome ?? r.etapa?.nome ?? '',
    }))
    .sort((a, b) => a.inicio.localeCompare(b.inicio))
  const ultimoFim: Record<string, string> = {}
  for (const r of registos) if (!ultimoFim[r.dia] || r.fim > ultimoFim[r.dia]) ultimoFim[r.dia] = r.fim

  const comPresenca = temModulo(eu, 'presencas')
  const entrada: Record<string, string> = {}
  if (comPresenca)
    for (const p of presencasDoPerfil(eu.id, dias)) {
      const h = p.entradaManha ?? p.entradaTarde
      if (h) entrada[p.dia] = quartoAbaixo(h)
    }
  const presencaHoje = comPresenca ? presencaDoDia(eu.id, hoje) : null
  // Pausa de almoço: se o último registo acabou na saída da manhã, o seguinte começa na entrada da tarde.
  if (comPresenca)
    for (const p of presencasDoPerfil(eu.id, dias))
      if (p.saidaManha && p.entradaTarde && ultimoFim[p.dia] === p.saidaManha) ultimoFim[p.dia] = quartoAbaixo(p.entradaTarde)

  // Obra do dia escolhida neste dispositivo (só vale para esta pessoa e para hoje).
  const [cPessoa, cDia, cObra] = decodeURIComponent((await cookies()).get(COOKIE_OBRA_DO_DIA)?.value ?? '').split('|')
  const obraDoDia = cPessoa === eu.id && cDia === hoje && obras.some((o) => o.id === cObra) ? cObra : null

  return (
    <>
      <PageHeader
        eyebrow={t.nav.registar}
        titulo={t.rastreador.titulo}
        descricao={t.rastreador.descricao}
        acoes={
          temModulo(eu, 'qr') ? (
            <Link href="/admin/ler-qr" className={buttonClass({ variant: 'secondary' })}>
              <ScanLine size={16} strokeWidth={1.5} /> {t.registar.lerQr}
            </Link>
          ) : undefined
        }
      />

      <div className="flex flex-col gap-6">
        {comPresenca && !presencaHoje && (
          <Link href="/admin/presenca" className="block text-[13px] text-text-mid hover:text-accent">
            {t.presenca.lembrete} <span className="text-accent">{t.presenca.registarAgora} →</span>
          </Link>
        )}
        {obras.length === 0 || tarefas.length === 0 ? (
          <EmptyState titulo={obras.length === 0 ? t.registar.semObras : t.rastreador.semTarefas} />
        ) : (
          <Rastreador
            perfilId={eu.id}
            obraDoDia={obraDoDia}
            ultimaTarefa={registosDoPerfil(eu.id, 1)[0]?.atividadeId ?? null}
            obras={obras}
            tarefas={tarefas}
            dias={dias}
            ultimoFim={ultimoFim}
            entrada={entrada}
            registos={registos}
          />
        )}
      </div>
    </>
  )
}
