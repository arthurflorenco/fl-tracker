import { describe, expect, it } from 'vitest'
import { agregar, semanaDe, type LinhaTempo } from './agregados'

const t = (perfilId: string, obraId: string, dia: string, minutos: number, tarefa = 'Montagem', km: number | null = null): LinhaTempo => ({
  perfilId,
  obraId,
  dia,
  minutos,
  tarefa,
  etapa: 'Obra',
  km,
})

describe('semanaDe', () => {
  it('devolve a segunda-feira', () => {
    expect(semanaDe('2026-11-30')).toBe('2026-11-30') // segunda
    expect(semanaDe('2026-12-06')).toBe('2026-11-30') // domingo
    expect(semanaDe('2026-12-01')).toBe('2026-11-30')
  })
})

describe('agregar', () => {
  const r = agregar(
    [t('ana', 'o1', '2026-11-30', 240), t('ana', 'o2', '2026-11-30', 180, 'Viagem', 46), t('rui', 'o1', '2026-12-01', 120)],
    [
      { perfilId: 'ana', dia: '2026-11-30', minutos: 480 }, // lançou 420 → faltam 60
      { perfilId: 'rui', dia: '2026-12-01', minutos: 480 }, // lançou 120 → faltam 360
      { perfilId: 'rui', dia: '2026-12-02', minutos: 480 }, // nada lançado
    ],
  )

  it('totais e o que ficou por lançar', () => {
    expect(r.totais).toMatchObject({
      lancado: 540,
      presente: 1440,
      lancadoComPresenca: 540,
      porLancar: 60 + 360 + 480,
      km: 46,
      pessoas: 2,
      obras: 2,
    })
  })

  it('por pessoa', () => {
    const rui = r.porPessoa.find((p) => p.perfilId === 'rui')!
    expect(rui).toMatchObject({ lancado: 120, presente: 960, lancadoComPresenca: 120, porLancar: 840, diasPresente: 2, diasSemHoras: 1 })
  })

  it('por obra, tarefa e semana', () => {
    expect(r.porObra[0]).toMatchObject({ obraId: 'o1', minutos: 360, pessoas: 2, ultimoDia: '2026-12-01' })
    expect(r.porTarefa).toEqual([
      ['Montagem', 360],
      ['Viagem', 180],
    ])
    expect(r.porSemana).toEqual([['2026-11-30', 540]])
  })
})
