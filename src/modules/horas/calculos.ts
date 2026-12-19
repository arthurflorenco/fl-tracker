/**
 * Contas do banco de horas (funções puras, testadas em calculos.test.ts). Regras em src/lib/horario.ts:
 * almoço não conta; dia útil = 8 h; fim de semana e feriados = 0 h previstas (tudo é extra);
 * dia útil SEM presença não conta como dívida (só contam os dias com presença lançada).
 */
import { eFeriado, eFimDeSemana, minutosPrevistos, type Horario } from '@/lib/horario'
import { minutosPresentes, periodoUnico, type Presenca } from '@/modules/presencas/schema'
import type { MovimentoHoras } from './schema'

export type PresencaHoras = Pick<Presenca, 'dia' | 'entradaManha' | 'saidaManha' | 'entradaTarde' | 'saidaTarde'>

export interface DiaHoras {
  dia: string
  entrada: string | null
  saida: string | null
  trabalhados: number
  previstos: number
  /** trabalhados − previstos (positivo = extra; negativo = em falta). */
  diferenca: number
  tipo: 'util' | 'fimDeSemana' | 'feriado'
}

export interface ResumoHoras {
  dias: DiaHoras[]
  trabalhados: number
  extra: number
  emFalta: number
  usadas: number
}

export const tipoDia = (dia: string): DiaHoras['tipo'] => (eFeriado(dia) ? 'feriado' : eFimDeSemana(dia) ? 'fimDeSemana' : 'util')

export function diaHoras(p: PresencaHoras, horario: Horario): DiaHoras {
  const trabalhados = minutosPresentes(p, horario)
  const previstos = minutosPrevistos(p.dia, horario)
  const { entrada, saida } = periodoUnico(p)
  return { dia: p.dia, entrada, saida, trabalhados, previstos, diferenca: trabalhados - previstos, tipo: tipoDia(p.dia) }
}

const ativos = (m: MovimentoHoras[]) => m.filter((x) => !x.anuladoEm)

/** Resumo de um período [de, ate] (inclusive): dias com presença, extra, em falta e horas usadas. */
export function resumoPeriodo(
  presencas: PresencaHoras[],
  movimentos: MovimentoHoras[],
  de: string,
  ate: string,
  horario: Horario,
): ResumoHoras {
  const dias = presencas
    .filter((p) => p.dia >= de && p.dia <= ate)
    .map((p) => diaHoras(p, horario))
    .filter((d) => d.trabalhados > 0)
    .sort((a, b) => a.dia.localeCompare(b.dia))
  return {
    dias,
    trabalhados: dias.reduce((s, d) => s + d.trabalhados, 0),
    extra: dias.reduce((s, d) => s + Math.max(0, d.diferenca), 0),
    emFalta: dias.reduce((s, d) => s + Math.max(0, -d.diferenca), 0),
    usadas: ativos(movimentos)
      .filter((m) => m.dia >= de && m.dia <= ate)
      .reduce((s, m) => s + m.minutos, 0),
  }
}

/** Saldo do banco até `ate` (inclusive): Σ diferenças desde o início do banco − horas usadas. */
export function saldoBanco(presencas: PresencaHoras[], movimentos: MovimentoHoras[], ate: string, horario: Horario) {
  const diferencas = presencas
    .filter((p) => p.dia >= horario.inicioBanco && p.dia <= ate)
    .reduce((s, p) => {
      const d = diaHoras(p, horario)
      return d.trabalhados > 0 ? s + d.diferenca : s
    }, 0)
  const usadas = ativos(movimentos)
    .filter((m) => m.dia <= ate)
    .reduce((s, m) => s + m.minutos, 0)
  return diferencas - usadas
}

/** "2026-12" → ["2026-12-01", "2026-12-31"]. */
export function limitesMes(mes: string): [string, string] {
  const [a, m] = mes.split('-').map(Number)
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate()
  return [`${mes}-01`, `${mes}-${String(ultimo).padStart(2, '0')}`]
}

/** Mês anterior/seguinte ("2026-12", ±1 → "2027-01"). */
export function somarMes(mes: string, n: number) {
  const [a, m] = mes.split('-').map(Number)
  const d = new Date(Date.UTC(a, m - 1 + n, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}
