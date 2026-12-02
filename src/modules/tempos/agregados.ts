/**
 * Contas do dashboard de horas — funções puras (testadas em agregados.test.ts).
 * "Presente" vem da presença (entrada/saída); "lançado" vem dos registos de tempo nas obras.
 * A diferença por pessoa e por dia é o que ficou por lançar.
 */

export interface LinhaTempo {
  perfilId: string
  obraId: string
  tarefa: string
  etapa: string
  /** "AAAA-MM-DD" (Lisboa) */
  dia: string
  minutos: number
  km: number | null
}

export interface LinhaPresenca {
  perfilId: string
  dia: string
  minutos: number
}

/** Segunda-feira da semana do dia ("AAAA-MM-DD"). */
export function semanaDe(dia: string) {
  const d = new Date(`${dia}T12:00:00Z`)
  const dow = (d.getUTCDay() + 6) % 7 // 0 = segunda
  d.setUTCDate(d.getUTCDate() - dow)
  return d.toISOString().slice(0, 10)
}

const somar = <K extends string>(m: Map<K, number>, k: K, v: number) => m.set(k, (m.get(k) ?? 0) + v)
const ordenar = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1])

export interface ResumoPessoa {
  perfilId: string
  lancado: number
  presente: number
  /** Lançado só nos dias em que houve presença (para comparar com `presente`). */
  lancadoComPresenca: number
  /** Soma, dia a dia, do que ficou por lançar (presente − lançado, nunca negativo). */
  porLancar: number
  diasPresente: number
  /** Dias com presença mas sem nenhuma hora lançada. */
  diasSemHoras: number
}

export function agregar(tempos: LinhaTempo[], presencas: LinhaPresenca[]) {
  const porSemana = new Map<string, number>()
  const porTarefa = new Map<string, number>()
  const porEtapa = new Map<string, number>()
  const porObra = new Map<string, number>()
  const pessoasPorObra = new Map<string, Set<string>>()
  const ultimoDiaObra = new Map<string, string>()
  const lancadoDia = new Map<string, number>() // perfil|dia
  let km = 0

  for (const t of tempos) {
    somar(porSemana, semanaDe(t.dia), t.minutos)
    somar(porTarefa, t.tarefa, t.minutos)
    somar(porEtapa, t.etapa, t.minutos)
    somar(porObra, t.obraId, t.minutos)
    ;(pessoasPorObra.get(t.obraId) ?? pessoasPorObra.set(t.obraId, new Set()).get(t.obraId)!).add(t.perfilId)
    if ((ultimoDiaObra.get(t.obraId) ?? '') < t.dia) ultimoDiaObra.set(t.obraId, t.dia)
    somar(lancadoDia, `${t.perfilId}|${t.dia}`, t.minutos)
    km += t.km ?? 0
  }

  const pessoas = new Map<string, ResumoPessoa>()
  const pessoa = (id: string) =>
    pessoas.get(id) ??
    pessoas
      .set(id, { perfilId: id, lancado: 0, presente: 0, lancadoComPresenca: 0, porLancar: 0, diasPresente: 0, diasSemHoras: 0 })
      .get(id)!
  for (const [k, m] of lancadoDia) pessoa(k.split('|')[0]).lancado += m
  for (const p of presencas) {
    const r = pessoa(p.perfilId)
    const lancado = lancadoDia.get(`${p.perfilId}|${p.dia}`) ?? 0
    r.presente += p.minutos
    r.lancadoComPresenca += lancado
    r.diasPresente++
    r.porLancar += Math.max(0, p.minutos - lancado)
    if (lancado === 0 && p.minutos > 0) r.diasSemHoras++
  }

  const lancado = tempos.reduce((s, t) => s + t.minutos, 0)
  const presente = presencas.reduce((s, p) => s + p.minutos, 0)
  // Para comparar com a presença, só conta o lançado nos dias em que houve presença.
  const diasComPresenca = new Set(presencas.map((p) => `${p.perfilId}|${p.dia}`))
  const lancadoComPresenca = [...lancadoDia.entries()].reduce((s, [k, m]) => (diasComPresenca.has(k) ? s + m : s), 0)

  return {
    totais: {
      lancado,
      presente,
      lancadoComPresenca,
      porLancar: [...pessoas.values()].reduce((s, p) => s + p.porLancar, 0),
      km,
      pessoas: new Set(tempos.map((t) => t.perfilId)).size,
      obras: porObra.size,
    },
    porSemana: [...porSemana.entries()].sort((a, b) => a[0].localeCompare(b[0])),
    porTarefa: ordenar(porTarefa),
    porEtapa: ordenar(porEtapa),
    porObra: ordenar(porObra).map(([obraId, minutos]) => ({
      obraId,
      minutos,
      pessoas: pessoasPorObra.get(obraId)?.size ?? 0,
      ultimoDia: ultimoDiaObra.get(obraId) ?? '',
    })),
    porPessoa: [...pessoas.values()].sort((a, b) => b.lancado - a.lancado || b.presente - a.presente),
  }
}

export type Agregado = ReturnType<typeof agregar>
