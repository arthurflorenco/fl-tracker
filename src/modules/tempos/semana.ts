/**
 * Resumo de uma semana (segunda a domingo): por pessoa e por dia, horas lançadas e presentes.
 * Função pura (testada em semana.test.ts); os dados vêm de `dadosSemana` em dashboard.ts.
 */
import type { LinhaPresenca, LinhaTempo } from './agregados'

/** Os 7 dias da semana a partir da segunda ("AAAA-MM-DD"). */
export function diasDaSemana(segunda: string) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${segunda}T12:00:00Z`)
    d.setUTCDate(d.getUTCDate() + i)
    return d.toISOString().slice(0, 10)
  })
}

/** Segunda-feira da semana anterior (-1) ou seguinte (+1). */
export function outraSemana(segunda: string, delta: number) {
  const d = new Date(`${segunda}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 7 * delta)
  return d.toISOString().slice(0, 10)
}

export interface Celula {
  lancado: number
  /** null = sem presença registada nesse dia */
  presente: number | null
}

export function resumoSemana(tempos: LinhaTempo[], presencas: LinhaPresenca[], segunda: string) {
  const dias = diasDaSemana(segunda)
  const naSemana = (dia: string) => dia >= dias[0] && dia <= dias[6]
  const pessoas = new Map<string, Celula[]>()
  const linha = (id: string) =>
    pessoas.get(id) ??
    pessoas
      .set(
        id,
        dias.map(() => ({ lancado: 0, presente: null })),
      )
      .get(id)!
  const porObra = new Map<string, { minutos: number; pessoas: Set<string> }>()

  for (const t of tempos) {
    if (!naSemana(t.dia)) continue
    linha(t.perfilId)[dias.indexOf(t.dia)].lancado += t.minutos
    const o = porObra.get(t.obraId) ?? porObra.set(t.obraId, { minutos: 0, pessoas: new Set() }).get(t.obraId)!
    o.minutos += t.minutos
    o.pessoas.add(t.perfilId)
  }
  for (const p of presencas) {
    if (!naSemana(p.dia)) continue
    const c = linha(p.perfilId)[dias.indexOf(p.dia)]
    c.presente = (c.presente ?? 0) + p.minutos
  }

  const linhas = [...pessoas.entries()].map(([perfilId, celulas]) => {
    const lancado = celulas.reduce((s, c) => s + c.lancado, 0)
    const presente = celulas.reduce((s, c) => s + (c.presente ?? 0), 0)
    const porLancar = celulas.reduce((s, c) => s + (c.presente != null ? Math.max(0, c.presente - c.lancado) : 0), 0)
    return { perfilId, celulas, lancado, presente, porLancar }
  })
  return {
    dias,
    linhas,
    totaisDia: dias.map((_, i) => ({
      lancado: linhas.reduce((s, l) => s + l.celulas[i].lancado, 0),
      presente: linhas.reduce((s, l) => s + (l.celulas[i].presente ?? 0), 0),
    })),
    total: { lancado: linhas.reduce((s, l) => s + l.lancado, 0), presente: linhas.reduce((s, l) => s + l.presente, 0) },
    porObra: [...porObra.entries()]
      .map(([obraId, o]) => ({ obraId, minutos: o.minutos, pessoas: o.pessoas.size }))
      .sort((a, b) => b.minutos - a.minutos),
  }
}
