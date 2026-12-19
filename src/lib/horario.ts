/**
 * Horário de trabalho e almoço (regra do negócio, função pura — usada no browser e no servidor).
 *
 * - O almoço (12:30–13:30 por defeito) NÃO conta como trabalho: desconta-se de qualquer período
 *   (presença ou tarefa de obra) que o atravesse.
 * - Um dia útil (seg–sex, sem feriado) prevê 8 h; o que passar é hora extra. Sábado, domingo e
 *   feriados nacionais preveem 0 h (tudo o que se trabalhar é extra).
 * - Banco de horas: soma das diferenças (trabalhado − previsto) dos dias com presença desde
 *   `inicioBanco`, menos as horas usadas (folga ou pagas). Ver src/modules/horas/.
 */

export interface Horario {
  entrada: string
  saida: string
  almocoInicio: string
  almocoFim: string
  /** Minutos previstos num dia útil. */
  minutosDia: number
  /** Primeiro dia ("AAAA-MM-DD") que conta para o banco de horas. */
  inicioBanco: string
}

export const HORARIO_PADRAO: Horario = {
  entrada: '08:30',
  saida: '17:30',
  almocoInicio: '12:30',
  almocoFim: '13:30',
  minutosDia: 480,
  inicioBanco: '2026-12-01',
}

/** O horário da empresa (com os valores por defeito no que faltar). */
export const horarioDe = (empresa?: { horario?: Partial<Horario> | null } | null): Horario => ({
  ...HORARIO_PADRAO,
  ...(empresa?.horario ?? {}),
})

const min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))

/** Minutos de [a, b] (minutos desde as 00:00) que caem dentro do almoço. */
export function sobreposicaoAlmoco(a: number, b: number, horario: Horario = HORARIO_PADRAO) {
  const ai = min(horario.almocoInicio)
  const af = min(horario.almocoFim)
  return Math.max(0, Math.min(b, af) - Math.max(a, ai))
}

/** Minutos trabalhados num período "HH:MM"–"HH:MM" do mesmo dia, sem o almoço. */
export function minutosPeriodo(entrada: string | null, saida: string | null, horario: Horario = HORARIO_PADRAO) {
  if (!entrada || !saida || saida <= entrada) return 0
  const a = min(entrada)
  const b = min(saida)
  return b - a - sobreposicaoAlmoco(a, b, horario)
}

// ── Feriados nacionais de Portugal ────────────────────────────────────────────

const iso = (d: Date) => d.toISOString().slice(0, 10)
const somarDias = (d: Date, n: number) => new Date(d.getTime() + n * 864e5)

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher), em UTC. */
export function pascoa(ano: number) {
  const a = ano % 19
  const b = Math.floor(ano / 100)
  const c = ano % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mes = Math.floor((h + l - 7 * m + 114) / 31)
  const dia = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(Date.UTC(ano, mes - 1, dia))
}

const cacheFeriados = new Map<number, Set<string>>()

/** Feriados nacionais obrigatórios de Portugal ("AAAA-MM-DD"). */
export function feriados(ano: number): Set<string> {
  const ja = cacheFeriados.get(ano)
  if (ja) return ja
  const p = pascoa(ano)
  const fixos = ['01-01', '04-25', '05-01', '06-10', '08-15', '10-05', '11-01', '12-01', '12-08', '12-25'].map((md) => `${ano}-${md}`)
  const s = new Set([...fixos, iso(somarDias(p, -2)), iso(p), iso(somarDias(p, 60))])
  cacheFeriados.set(ano, s)
  return s
}

export const eFimDeSemana = (dia: string) => [0, 6].includes(new Date(`${dia}T12:00:00Z`).getUTCDay())
export const eFeriado = (dia: string) => feriados(Number(dia.slice(0, 4))).has(dia)

/** Minutos previstos num dia: 0 ao fim de semana e nos feriados. */
export const minutosPrevistos = (dia: string, horario: Horario = HORARIO_PADRAO) =>
  eFimDeSemana(dia) || eFeriado(dia) ? 0 : horario.minutosDia
