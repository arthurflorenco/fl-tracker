import { describe, expect, it } from 'vitest'
import {
  custoAcumulado,
  custoDoSalario,
  custoHoraEm,
  inicioPeriodo,
  resumoObra,
  semanaDe,
  type EtapaCalc,
  type RegistoCalc,
  valoresObra,
} from './calculos'
import { lerEuros, lerValores, PARAMETROS_SALARIO_PADRAO, type CustoHora } from './schema'

const ch = (perfilId: string, valor: number, desde: string): CustoHora => ({
  id: `${perfilId}-${desde}`,
  empresaId: 'emp-a',
  perfilId,
  valor,
  desde,
  criadoEm: '2026-01-01T00:00:00Z',
  autorId: 'u-ana',
})
const reg = (
  perfilId: string,
  obraEtapaId: string,
  inicio: string,
  duracaoMin: number | null,
  arquivadoEm: string | null = null,
): RegistoCalc => ({
  perfilId,
  obraEtapaId,
  inicio,
  duracaoMin,
  arquivadoEm,
})
const etapa = (id: string, ordem: number, estado: EtapaCalc['estado'], horasPrevistas: number | null): EtapaCalc => ({
  id,
  nome: id,
  ordem,
  estado,
  horasPrevistas,
})

const historico = [ch('rui', 15, '2026-01-01'), ch('rui', 18, '2026-06-01'), ch('joao', 12, '2026-01-01')]

describe('custoHoraEm', () => {
  it('usa o valor em vigor no dia do registo', () => {
    expect(custoHoraEm(historico, 'rui', '2026-05-31T10:00:00Z')).toBe(15)
    expect(custoHoraEm(historico, 'rui', '2026-06-01T08:00:00Z')).toBe(18)
    expect(custoHoraEm(historico, 'rui', '2025-12-31T10:00:00Z')).toBeNull()
  })
})

describe('resumoObra', () => {
  it('custo/hora muda a meio da obra: cada registo usa o valor da sua data', () => {
    const r = resumoObra({
      valorContratado: 1000,
      registos: [reg('rui', 'fab', '2026-05-20T08:00:00Z', 120), reg('rui', 'fab', '2026-06-02T08:00:00Z', 120)],
      custosHora: historico,
      custosDiretos: [],
      etapas: [etapa('fab', 1, 'em_curso', null)],
    })
    expect(r.custoMaoObra).toBe(2 * 15 + 2 * 18)
    expect(r.margem).toBe(1000 - 66)
  })

  it('obra em prejuízo quando os custos passam o valor contratado', () => {
    const r = resumoObra({
      valorContratado: 500,
      registos: [reg('joao', 'mont', '2026-03-01T08:00:00Z', 600)],
      custosHora: historico,
      custosDiretos: [{ tipo: 'materiais', valor: 450, data: '2026-02-20', arquivadoEm: null }],
      etapas: [etapa('mont', 1, 'concluida', 10)],
      concluida: true,
    })
    expect(r.custoTotal).toBe(120 + 450)
    expect(r.margem).toBe(-70)
    expect(r.estado).toBe('prejuizo')
  })

  it('sem horas previstas não há desvio nem risco', () => {
    const r = resumoObra({
      valorContratado: 1000,
      registos: [reg('joao', 'mont', '2026-03-01T08:00:00Z', 60)],
      custosHora: historico,
      custosDiretos: [],
      etapas: [etapa('mont', 1, 'em_curso', null)],
    })
    expect(r.horasPrevistas).toBeNull()
    expect(r.porEtapa[0].desvioPct).toBeNull()
    expect(r.estado).toBe('ok')
  })

  it('ignora registos arquivados e em curso, e custos arquivados', () => {
    const r = resumoObra({
      valorContratado: 1000,
      registos: [
        reg('joao', 'mont', '2026-03-01T08:00:00Z', 60),
        reg('joao', 'mont', '2026-03-02T08:00:00Z', 60, '2026-03-03T00:00:00Z'),
        reg('joao', 'mont', '2026-03-04T08:00:00Z', null),
      ],
      custosHora: historico,
      custosDiretos: [{ tipo: 'vidro', valor: 999, data: '2026-03-01', arquivadoEm: '2026-03-02T00:00:00Z' }],
      etapas: [etapa('mont', 1, 'em_curso', null)],
    })
    expect(r.minutos).toBe(60)
    expect(r.registosEmCurso).toBe(1)
    expect(r.custosDiretos).toBe(0)
  })

  it('etapa a passar 80% do previsto fica em risco; projeção soma o que falta', () => {
    const r = resumoObra({
      valorContratado: 400,
      registos: [reg('joao', 'mont', '2026-03-01T08:00:00Z', 9 * 60)],
      custosHora: historico,
      custosDiretos: [],
      etapas: [etapa('mont', 1, 'em_curso', 10), etapa('verif', 2, 'por_iniciar', 20)],
    })
    expect(r.porEtapa[0].risco).toBe(true)
    expect(r.porEtapa[0].desvioPct).toBeCloseTo(-10)
    // 9 h × 12 € = 108 €; falta 1 h + 20 h a 12 €/h = 252 € → 360 €
    expect(r.custoProjetado).toBeCloseTo(360)
    expect(r.estado).toBe('risco')
  })

  it('pessoa sem custo/hora conta 0 € e fica assinalada', () => {
    const r = resumoObra({
      valorContratado: 100,
      registos: [reg('novo', 'mont', '2026-03-01T08:00:00Z', 60)],
      custosHora: historico,
      custosDiretos: [],
      etapas: [etapa('mont', 1, 'em_curso', null)],
    })
    expect(r.custoMaoObra).toBe(0)
    expect(r.semCusto).toEqual(['novo'])
  })
})

describe('auxiliares', () => {
  it('custo acumulado por dia', () => {
    const s = custoAcumulado(
      [reg('joao', 'mont', '2026-03-01T10:00:00Z', 60), reg('joao', 'mont', '2026-03-03T10:00:00Z', 60)],
      historico,
      [{ valor: 100, data: '2026-03-02', arquivadoEm: null }],
    )
    expect(s.map((x) => x.total)).toEqual([12, 112, 124])
  })

  it('períodos e semanas', () => {
    const agora = new Date('2026-10-17T12:00:00Z')
    expect(inicioPeriodo('ano', agora)).toBe('2026-01-01')
    expect(inicioPeriodo('30d', agora)).toBe('2026-09-17')
    expect(inicioPeriodo('tudo', agora)).toBeNull()
    expect(semanaDe('2026-10-17')).toBe('2026-10-12')
    expect(semanaDe('2026-10-12')).toBe('2026-10-12')
  })
})

describe('salário → custo/hora', () => {
  it('soma subsídios, encargos e alimentação, e divide pelas horas trabalhadas', () => {
    // 1000 × 14 × 1,2375 + 6 × 225 = 18 675 € por ano, em 1800 h
    expect(custoDoSalario({ ...PARAMETROS_SALARIO_PADRAO, mensal: 1000 })).toEqual({ anual: 18675, porHora: 10.38 })
  })
})

describe('valores da obra', () => {
  const m = (tipo: 'extra' | 'pagamento', valor: number, arquivadoEm: string | null = null) => ({ tipo, valor, arquivadoEm })
  it('trabalhos a mais somam ao valor; o que falta receber conta com eles; arquivados não contam', () => {
    expect(valoresObra(1000, [m('extra', 200), m('pagamento', 500), m('pagamento', 99, '2026-01-01')])).toEqual({
      extras: 200,
      recebido: 500,
      total: 1200,
      porReceber: 700,
    })
    expect(valoresObra(null, [m('extra', 200)])).toMatchObject({ total: null, porReceber: null })
  })

  it('horas até ao prejuízo: o que sobra do valor ao custo médio; null se houver horas sem custo', () => {
    const base = { custosHora: historico, custosDiretos: [], etapas: [etapa('e1', 1, 'em_curso', null)] }
    const registos = [reg('joao', 'e1', '2026-02-02T09:00:00Z', 600)]
    expect(resumoObra({ ...base, valorContratado: 360, registos }).horasAteZero).toBeCloseTo(20)
    expect(resumoObra({ ...base, valorContratado: 60, registos }).horasAteZero).toBeCloseTo(-5)
    expect(
      resumoObra({ ...base, valorContratado: 360, registos: [...registos, reg('novo', 'e1', '2026-02-02T09:00:00Z', 60)] }).horasAteZero,
    ).toBeNull()
  })
})

describe('ler valores escritos à mão', () => {
  it('aceita os formatos português, inglês e suíço', () => {
    for (const t of ['1250,5', '1 250,50 €', '1.250,50', '1,250.50', "1'250.50"]) expect(lerEuros(t)).toBe(1250.5)
    expect(lerEuros('48.900')).toBe(48900)
    expect(lerEuros('1.250.000')).toBe(1250000)
    expect(lerEuros('15,50')).toBe(15.5)
    for (const t of ['', 'abc', '-5', '12a']) expect(lerEuros(t)).toBeNull()
  })
  it('vazio não mexe; texto que não é número dá erro no campo', () => {
    expect(lerValores({ 's_u-1': '1200', 's_u-2': ' ', 'v_ob-1': '48.900', 'v_ob-2': 'x', outro: '1' })).toEqual({
      salarios: { 'u-1': 1200 },
      obras: { 'ob-1': 48900 },
      erros: { 'v_ob-2': ['Valor inválido.'] },
    })
  })
})
