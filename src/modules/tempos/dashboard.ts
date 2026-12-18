import 'server-only'
import { minutosPresentes } from '@/modules/presencas/schema'
/**
 * Dados do dashboard de horas (só administração). Lê registos e presenças da empresa,
 * aplica os filtros e agrega com `agregar` (funções puras em agregados.ts).
 */
import { db } from '@/lib/mock/store'
import { chaveDia } from '@/lib/format'
import { agregar, semanaDe, type LinhaPresenca, type LinhaTempo } from './agregados'
import { resumoSemana } from './semana'

export const PERIODOS_DASHBOARD = ['7', '30', '90', '365', 'tudo'] as const
export type PeriodoDashboard = (typeof PERIODOS_DASHBOARD)[number]

export interface FiltrosDashboard {
  periodo: PeriodoDashboard
  de: string
  ate: string
  perfilId: string | null
  obraId: string | null
  tarefa: string | null
}

const DIA = /^\d{4}-\d{2}-\d{2}$/

/** Lê os filtros do URL. Sem período escolhido: últimos 30 dias, ou tudo se não houver nada nesse intervalo. */
export function lerFiltros(empresaId: string, sp: Record<string, string | string[] | undefined>): FiltrosDashboard {
  const s = (k: string) => (typeof sp[k] === 'string' && sp[k] ? (sp[k] as string) : null)
  const hoje = chaveDia(new Date())
  const desde = (dias: number) => chaveDia(new Date(Date.now() - (dias - 1) * 86_400_000))
  const primeiro = () =>
    db().registosTempo.reduce((m, r) => (r.empresaId === empresaId && !r.arquivadoEm && r.inicio < m ? r.inicio : m), hoje)
  let periodo = (PERIODOS_DASHBOARD as readonly string[]).includes(s('p') ?? '') ? (s('p') as PeriodoDashboard) : null
  if (!periodo && !s('de')) {
    const recente = db().registosTempo.some((r) => r.empresaId === empresaId && !r.arquivadoEm && chaveDia(r.inicio) >= desde(30))
    periodo = recente ? '30' : 'tudo'
  }
  const de = s('de') && DIA.test(s('de')!) ? s('de')! : periodo === 'tudo' || !periodo ? chaveDia(primeiro()) : desde(Number(periodo))
  const ate = s('ate') && DIA.test(s('ate')!) ? s('ate')! : hoje
  return { periodo: periodo ?? 'tudo', de, ate, perfilId: s('pessoa'), obraId: s('obra'), tarefa: s('tarefa') }
}

/** Registos da empresa (com nomes) dentro dos filtros. */
export function registosFiltrados(empresaId: string, fl: FiltrosDashboard) {
  const d = db()
  const atividades = new Map(d.atividades.map((a) => [a.id, a.nome]))
  const etapas = new Map(d.obraEtapas.map((e) => [e.id, e.nome]))
  return d.registosTempo
    .filter((r) => r.empresaId === empresaId && !r.arquivadoEm && r.duracaoMin != null)
    .map((r) => ({
      r,
      dia: chaveDia(r.inicio),
      tarefa: (r.atividadeId && atividades.get(r.atividadeId)) || etapas.get(r.obraEtapaId) || '—',
    }))
    .filter(
      ({ r, dia, tarefa }) =>
        dia >= fl.de &&
        dia <= fl.ate &&
        (!fl.perfilId || r.perfilId === fl.perfilId) &&
        (!fl.obraId || r.obraId === fl.obraId) &&
        (!fl.tarefa || tarefa === fl.tarefa),
    )
    .map(({ r, dia, tarefa }) => ({ ...r, dia, tarefa, etapa: etapas.get(r.obraEtapaId) ?? '—' }))
}

export function dadosDashboard(empresaId: string, fl: FiltrosDashboard) {
  const d = db()
  const registos = registosFiltrados(empresaId, fl)
  const tempos: LinhaTempo[] = registos.map((r) => ({
    perfilId: r.perfilId,
    obraId: r.obraId,
    tarefa: r.tarefa,
    etapa: r.etapa,
    dia: r.dia,
    minutos: r.duracaoMin ?? 0,
    km: r.km,
  }))
  // A presença é da pessoa, não da obra/tarefa: com filtro de obra ou tarefa não se compara.
  const comPresenca = !fl.obraId && !fl.tarefa
  const presencas: LinhaPresenca[] = comPresenca
    ? d.presencas
        .filter((p) => p.empresaId === empresaId && p.dia >= fl.de && p.dia <= fl.ate && (!fl.perfilId || p.perfilId === fl.perfilId))
        .map((p) => ({ perfilId: p.perfilId, dia: p.dia, minutos: minutosPresentes(p) }))
    : []

  const perfis = d.perfis.filter((p) => p.empresaId === empresaId)
  const obras = d.obras.filter((o) => o.empresaId === empresaId)
  const tarefas = [
    ...new Set(
      d.atividades
        .filter((a) => a.empresaId === empresaId && a.ativa)
        .map((a) => a.nome)
        .concat(tempos.map((t) => t.tarefa)),
    ),
  ].sort((a, b) => a.localeCompare(b, 'pt'))
  return {
    ...agregar(tempos, presencas),
    comPresenca,
    temPresencas: d.presencas.some((p) => p.empresaId === empresaId),
    nomePessoa: new Map(perfis.map((p) => [p.id, p.nome])),
    obra: new Map(obras.map((o) => [o.id, o])),
    opcoes: {
      pessoas: perfis
        .filter((p) => p.papel !== 'admin' || tempos.some((t) => t.perfilId === p.id))
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt')),
      // Só obras com horas (no período inteiro da empresa): a lista completa pode ter centenas.
      obras: obras
        .filter((o) => d.registosTempo.some((r) => r.obraId === o.id && !r.arquivadoEm))
        .sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt')),
      tarefas,
    },
  }
}

/**
 * Resumo de uma semana (administração). Sem semana escolhida: a atual, ou a última com horas
 * ou presenças (útil com histórico importado).
 */
export function dadosSemana(empresaId: string, pedida: string | null) {
  const d = db()
  const atividades = new Map(d.atividades.map((a) => [a.id, a.nome]))
  const etapas = new Map(d.obraEtapas.map((e) => [e.id, e.nome]))
  const tempos: LinhaTempo[] = d.registosTempo
    .filter((r) => r.empresaId === empresaId && !r.arquivadoEm && r.duracaoMin != null)
    .map((r) => ({
      perfilId: r.perfilId,
      obraId: r.obraId,
      tarefa: (r.atividadeId && atividades.get(r.atividadeId)) || etapas.get(r.obraEtapaId) || '—',
      etapa: etapas.get(r.obraEtapaId) ?? '—',
      dia: chaveDia(r.inicio),
      minutos: r.duracaoMin ?? 0,
      km: r.km,
    }))
  const presencas: LinhaPresenca[] = d.presencas
    .filter((p) => p.empresaId === empresaId)
    .map((p) => ({ perfilId: p.perfilId, dia: p.dia, minutos: minutosPresentes(p) }))

  const atual = semanaDe(chaveDia(new Date()))
  const ultimoDia = [...tempos.map((t) => t.dia), ...presencas.map((p) => p.dia)].reduce((m, x) => (x > m ? x : m), '')
  const temNaAtual = ultimoDia >= atual
  const segunda = pedida && DIA.test(pedida) ? semanaDe(pedida) : temNaAtual || !ultimoDia ? atual : semanaDe(ultimoDia)

  return {
    segunda,
    atual,
    ...resumoSemana(tempos, presencas, segunda),
    nomePessoa: new Map(d.perfis.filter((p) => p.empresaId === empresaId).map((p) => [p.id, p.nome])),
    obra: new Map(d.obras.filter((o) => o.empresaId === empresaId).map((o) => [o.id, o])),
  }
}
