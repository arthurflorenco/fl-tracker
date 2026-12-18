import 'server-only'
import { db } from '@/lib/mock/store'
import { horarioDe } from '@/lib/horario'
import { limitesMes, resumoPeriodo, saldoBanco } from './calculos'

export const horarioDaEmpresa = (empresaId: string) => horarioDe(db().empresas.find((e) => e.id === empresaId))

/** Movimentos (horas usadas) da pessoa, mais recentes primeiro (inclui os anulados). */
export const movimentosDe = (perfilId: string) =>
  db()
    .movimentosHoras.filter((m) => m.perfilId === perfilId)
    .sort((a, b) => b.dia.localeCompare(a.dia) || b.criadoEm.localeCompare(a.criadoEm))

/** Banco de horas de uma pessoa: resumo do mês e saldo acumulado até hoje. */
export function bancoDaPessoa(perfilId: string, empresaId: string, mes: string, hoje: string) {
  const horario = horarioDaEmpresa(empresaId)
  const presencas = db().presencas.filter((p) => p.perfilId === perfilId)
  const movimentos = movimentosDe(perfilId)
  const [de, ate] = limitesMes(mes)
  return {
    horario,
    mes: resumoPeriodo(presencas, movimentos, de, ate, horario),
    saldo: saldoBanco(presencas, movimentos, hoje, horario),
    movimentos: movimentos.filter((m) => m.dia >= de && m.dia <= ate),
  }
}

/** Banco de horas de toda a equipa (pessoas ativas da empresa) num mês, ordenado pelo saldo. */
export function bancoDaEquipa(empresaId: string, mes: string, hoje: string) {
  const horario = horarioDaEmpresa(empresaId)
  const [de, ate] = limitesMes(mes)
  const d = db()
  return d.perfis
    .filter((p) => p.empresaId === empresaId && p.ativo)
    .map((p) => {
      const presencas = d.presencas.filter((x) => x.perfilId === p.id)
      const movimentos = d.movimentosHoras.filter((m) => m.perfilId === p.id)
      const r = resumoPeriodo(presencas, movimentos, de, ate, horario)
      return {
        perfil: p,
        trabalhados: r.trabalhados,
        extra: r.extra,
        emFalta: r.emFalta,
        usadas: r.usadas,
        diasComPresenca: r.dias.length,
        saldo: saldoBanco(presencas, movimentos, hoje, horario),
      }
    })
    .sort((a, b) => b.saldo - a.saldo || a.perfil.nome.localeCompare(b.perfil.nome))
}
