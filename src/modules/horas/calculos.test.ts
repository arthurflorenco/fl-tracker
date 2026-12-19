import { describe, expect, it } from 'vitest'
import { feriados, HORARIO_PADRAO as H, minutosPeriodo, pascoa } from '@/lib/horario'
import { duracaoTrabalho, isoDe } from '@/lib/quartos'
import { limitesMes, resumoPeriodo, saldoBanco, somarMes } from './calculos'
import type { MovimentoHoras } from './schema'

const p = (dia: string, entrada: string, saida: string) => ({
  dia,
  entradaManha: entrada,
  saidaManha: saida,
  entradaTarde: null,
  saidaTarde: null,
})
const mov = (dia: string, minutos: number, anulado = false): MovimentoHoras => ({
  id: dia + minutos,
  empresaId: 'e',
  perfilId: 'ana',
  dia,
  minutos,
  tipo: 'folga',
  nota: null,
  criadoPor: 'ana',
  criadoEm: '2026-12-01T10:00:00Z',
  anuladoEm: anulado ? '2026-12-02T10:00:00Z' : null,
  anuladoPor: anulado ? 'admin' : null,
})

describe('almoço', () => {
  it('desconta o almoço de um período que o atravessa', () => {
    expect(minutosPeriodo('08:30', '17:30')).toBe(480)
    expect(minutosPeriodo('08:30', '12:30')).toBe(240)
    expect(minutosPeriodo('13:30', '17:30')).toBe(240)
    expect(minutosPeriodo('07:00', '12:00')).toBe(300)
    expect(minutosPeriodo('12:00', '13:00')).toBe(30) // meia hora antes do almoço
    expect(minutosPeriodo('12:45', '13:15')).toBe(0)
    expect(minutosPeriodo(null, '17:30')).toBe(0)
  })
  it('nas tarefas das obras (hora de Lisboa, também no horário de verão)', () => {
    expect(duracaoTrabalho(isoDe('2026-12-15', '08:30'), isoDe('2026-12-15', '17:30'))).toBe(480)
    expect(duracaoTrabalho(isoDe('2026-07-15', '08:30'), isoDe('2026-07-15', '17:30'))).toBe(480)
    expect(duracaoTrabalho(isoDe('2026-12-15', '14:00'), isoDe('2026-12-15', '16:00'))).toBe(120)
  })
})

describe('feriados de Portugal', () => {
  it('Páscoa e móveis', () => {
    expect(pascoa(2026).toISOString().slice(0, 10)).toBe('2026-04-05')
    const f = feriados(2026)
    expect(f.has('2026-04-03')).toBe(true) // Sexta-feira Santa
    expect(f.has('2026-06-04')).toBe(true) // Corpo de Deus
    expect(f.has('2026-12-08')).toBe(true)
    expect(f.has('2026-12-09')).toBe(false)
    expect(feriados(2027).has('2027-03-26')).toBe(true) // Sexta Santa 2027 (Páscoa 28/3)
  })
})

describe('banco de horas', () => {
  const presencas = [
    p('2026-12-14', '08:30', '18:30'), // seg: 9 h → +1 h
    p('2026-12-15', '08:30', '16:30'), // ter: 7 h → −1 h
    p('2026-12-16', '08:30', '17:45'), // qua: 8h15 → +15 min
    p('2026-12-19', '09:00', '12:00'), // sáb: 3 h → tudo extra
    p('2026-12-08', '08:30', '12:30'), // feriado: 4 h extra
    p('2026-11-30', '08:30', '20:30'), // antes do início do banco
  ]
  it('resumo do mês', () => {
    const [de, ate] = limitesMes('2026-12')
    const r = resumoPeriodo(presencas, [mov('2026-12-18', 60), mov('2026-12-17', 120, true)], de, ate, H)
    expect(r.dias.map((d) => d.dia)).toEqual(['2026-12-08', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-19'])
    expect(r.extra).toBe(240 + 60 + 15 + 180)
    expect(r.emFalta).toBe(60)
    expect(r.usadas).toBe(60) // o anulado não conta
    expect(r.dias.find((d) => d.dia === '2026-12-19')?.tipo).toBe('fimDeSemana')
    expect(r.dias.find((d) => d.dia === '2026-12-08')?.tipo).toBe('feriado')
  })
  it('saldo acumulado desde o início do banco, menos as horas usadas', () => {
    expect(saldoBanco(presencas, [], '2026-12-31', H)).toBe(240 + 60 - 60 + 15 + 180)
    expect(saldoBanco(presencas, [mov('2026-12-18', 60), mov('2026-12-17', 120, true)], '2026-12-31', H)).toBe(435 - 60)
    expect(saldoBanco(presencas, [], '2026-12-14', H)).toBe(240 + 60)
  })
  it('meses', () => {
    expect(limitesMes('2027-02')).toEqual(['2027-02-01', '2027-02-28'])
    expect(somarMes('2026-12', 1)).toBe('2027-01')
    expect(somarMes('2027-01', -1)).toBe('2026-12')
  })
})
