import 'server-only'
/**
 * Os números que o FL Tracker Intelligence lê. Aproveita as contas que já existem (financeiro, presenças,
 * notas): o que for acrescentado a `resumoFinanceiroObra` entra aqui sem mais nada.
 * Nunca junta dados por pessoa: nem nomes, nem salários, nem horas de cada um.
 */
import { chaveDia } from '@/lib/format'
import { db } from '@/lib/mock/store'
import { moduloLigado } from '@/lib/modulos-regra'
import { empresaPorId } from '@/modules/empresas/queries'
import { custoHoraAtual } from '@/modules/financeiro/calculos'
import { financeiroDasObras } from '@/modules/financeiro/queries'
import { horarioDaEmpresa } from '@/modules/horas/queries'
import { diaHoras } from '@/modules/horas/calculos'
import { alertasAbertos } from '@/modules/notas/queries'
import { minutosPresentes } from '@/modules/presencas/schema'
import { DIAS_PROPOSTA } from './regras'

const DIA = 864e5
const h1 = (minutos: number) => Math.round((minutos / 60) * 10) / 10

export function dadosEmpresa(empresaId: string, agora = new Date()) {
  const d = db()
  const empresa = empresaPorId(empresaId)
  const comDinheiro = moduloLigado(empresa, 'financeiro')
  const comPresencas = moduloLigado(empresa, 'presencas')
  /** Dias de calendário (Lisboa) entre uma data e hoje. */
  const hoje = chaveDia(agora)
  const diasDesde = (iso: string) => Math.round((Date.parse(`${hoje}T12:00:00Z`) - Date.parse(`${chaveDia(iso)}T12:00:00Z`)) / DIA)

  const registos = d.registosTempo.filter((r) => r.empresaId === empresaId && !r.arquivadoEm)
  const resumos = financeiroDasObras(empresaId)

  const obras = resumos
    .filter((r) => r.obra.estado === 'ativa')
    .map((r) => {
      const meus = registos.filter((x) => x.obraId === r.obra.id)
      const ultimo = meus.reduce((m, x) => (x.inicio > m ? x.inicio : m), '')
      const aDecorrer = meus.some((x) => x.duracaoMin == null)
      return {
        id: r.obra.id,
        titulo: r.obra.titulo,
        diasAtraso: r.obra.dataPrevistaFim ? diasDesde(r.obra.dataPrevistaFim) : 0,
        temPrazo: r.obra.dataPrevistaFim != null,
        diasSemHoras: aDecorrer ? 0 : ultimo ? diasDesde(ultimo) : diasDesde(r.obra.dataInicio),
        horas: h1(r.minutos),
        horasPrevistas: r.horasPrevistas,
        etapas: r.porEtapa.map((e) => ({
          nome: e.nome,
          concluida: e.estado === 'concluida',
          horas: h1(e.minutos),
          previstas: e.horasPrevistas,
        })),
        problemas: alertasAbertos([r.obra.id]).length,
        dinheiro: comDinheiro
          ? {
              valor: r.valorContratado,
              custo: Math.round(r.custoTotal),
              margemProjetada: r.margemProjetada != null ? Math.round(r.margemProjetada) : null,
            }
          : null,
      }
    })
    // Primeiro as atrasadas, depois as que têm trabalho mais recente: são as que a IA recebe quando há muitas.
    .sort((a, b) => Number(b.diasAtraso > 0) - Number(a.diasAtraso > 0) || a.diasSemHoras - b.diasSemHoras)

  // Horas: os últimos 7 dias completos contra os 7 anteriores (hoje ainda vai a meio).
  const minutosEntre = (de: number, ate: number) =>
    registos.reduce((s, r) => {
      const n = diasDesde(r.inicio)
      return r.duracaoMin != null && n >= de && n <= ate ? s + r.duracaoMin : s
    }, 0)

  // Horas por etapa, nos últimos 30 dias e nos 30 anteriores: serve também a quem não usa horas previstas.
  const nomeEtapa = new Map(d.obraEtapas.filter((e) => e.empresaId === empresaId).map((e) => [e.id, e.nome]))
  const porEtapa30 = new Map<string, { minutos: number; anterior: number }>()
  for (const r of registos) {
    const n = diasDesde(r.inicio)
    const nome = nomeEtapa.get(r.obraEtapaId)
    if (r.duracaoMin == null || !nome || n < 1 || n > 60) continue
    const x = porEtapa30.get(nome) ?? { minutos: 0, anterior: 0 }
    if (n <= 30) x.minutos += r.duracaoMin
    else x.anterior += r.duracaoMin
    porEtapa30.set(nome, x)
  }

  let porLancar = 0
  let extra30 = 0
  if (comPresencas) {
    const horario = horarioDaEmpresa(empresaId)
    const lancado = new Map<string, number>()
    for (const r of registos)
      if (r.duracaoMin != null) {
        const k = `${r.perfilId}|${chaveDia(r.inicio)}`
        lancado.set(k, (lancado.get(k) ?? 0) + r.duracaoMin)
      }
    for (const p of d.presencas) {
      if (p.empresaId !== empresaId) continue
      const n = diasDesde(`${p.dia}T12:00:00Z`)
      if (n >= 1 && n <= 7) porLancar += Math.max(0, minutosPresentes(p, horario) - (lancado.get(`${p.perfilId}|${p.dia}`) ?? 0))
      if (n >= 1 && n <= 30) extra30 += Math.max(0, diaHoras(p, horario).diferenca)
    }
  }

  // Etapas concluídas de todas as obras: onde os orçamentos costumam falhar.
  const etapas = new Map<string, { previstas: number; horas: number; obras: number }>()
  for (const r of resumos)
    for (const e of r.porEtapa)
      if (e.estado === 'concluida' && e.horasPrevistas) {
        const x = etapas.get(e.nome) ?? { previstas: 0, horas: 0, obras: 0 }
        etapas.set(e.nome, { previstas: x.previstas + e.horasPrevistas, horas: x.horas + e.minutos / 60, obras: x.obras + 1 })
      }

  const concluidas = resumos.filter((r) => r.obra.estado === 'concluida' && r.valorContratado)
  const valorConcluidas = concluidas.reduce((s, r) => s + r.valorContratado!, 0)

  const propostas = d.projetos.filter(
    (p) => p.empresaId === empresaId && !p.obraId && (p.estado === 'proposta' || p.estado === 'em_revisao'),
  )
  const antigas = propostas.map((p) => diasDesde(p.criadoEm)).filter((n) => n >= DIAS_PROPOSTA)

  const comHoras30 = new Set(registos.filter((r) => diasDesde(r.inicio) <= 30).map((r) => r.perfilId))

  return {
    hoje,
    obras,
    semana: { minutos: minutosEntre(1, 7), anterior: minutosEntre(8, 14), porLancar },
    comPresencas,
    comNotas: moduloLigado(empresa, 'notas'),
    horasExtra30: h1(extra30),
    horasPorEtapa: [...porEtapa30.entries()]
      .map(([nome, e]) => ({ nome, horas: Math.round(e.minutos / 60), anterior: Math.round(e.anterior / 60) }))
      .sort((a, b) => b.horas - a.horas),
    etapasConcluidas: [...etapas.entries()]
      .map(([nome, e]) => ({ nome, obras: e.obras, previstas: Math.round(e.previstas), horas: Math.round(e.horas) }))
      .filter((e) => e.previstas > 0),
    concluidas: comDinheiro
      ? {
          n: concluidas.length,
          margemPct: valorConcluidas ? Math.round((concluidas.reduce((s, r) => s + r.margem!, 0) / valorConcluidas) * 100) : null,
          comPrejuizo: concluidas.filter((r) => r.margem! < 0).length,
        }
      : null,
    propostas: moduloLigado(empresa, 'projetos')
      ? {
          n: propostas.length,
          valor: comDinheiro ? propostas.reduce((s, p) => s + (p.valorProposta ?? 0), 0) : null,
          semResposta: antigas.length,
          diasMaisAntiga: Math.max(0, ...antigas),
        }
      : null,
    pessoasSemCusto: comDinheiro ? [...comHoras30].filter((id) => custoHoraAtual(d.custosHora, id, agora) == null).length : 0,
    temHoras: registos.some((r) => r.duracaoMin != null),
  }
}
export type DadosEmpresa = ReturnType<typeof dadosEmpresa>
export type DadosObra = DadosEmpresa['obras'][number]
