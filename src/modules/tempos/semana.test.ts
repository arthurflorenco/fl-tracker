import { describe, expect, it } from 'vitest'
import { diasDaSemana, outraSemana, resumoSemana } from './semana'

const t = (perfilId: string, dia: string, minutos: number, obraId = 'o1') => ({
  perfilId,
  obraId,
  dia,
  minutos,
  tarefa: 'x',
  etapa: 'y',
  km: null,
})

describe('semana', () => {
  it('dias e navegação', () => {
    expect(diasDaSemana('2026-11-30')).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ])
    expect(outraSemana('2026-11-30', -1)).toBe('2026-11-23')
    expect(outraSemana('2026-11-30', 1)).toBe('2026-12-07')
  })

  it('pessoa × dia, totais e o que falta lançar', () => {
    const r = resumoSemana(
      [t('ana', '2026-11-30', 240), t('ana', '2026-11-30', 180, 'o2'), t('ana', '2026-12-08', 60), t('rui', '2026-12-01', 120)],
      [
        { perfilId: 'ana', dia: '2026-11-30', minutos: 480 },
        { perfilId: 'rui', dia: '2026-12-02', minutos: 480 },
      ],
      '2026-11-30',
    )
    const ana = r.linhas.find((l) => l.perfilId === 'ana')!
    expect(ana.celulas[0]).toEqual({ lancado: 420, presente: 480 })
    expect(ana).toMatchObject({ lancado: 420, presente: 480, porLancar: 60 }) // o registo de 08/12 é de outra semana
    const rui = r.linhas.find((l) => l.perfilId === 'rui')!
    expect(rui.celulas[1]).toEqual({ lancado: 120, presente: null })
    expect(rui.porLancar).toBe(480) // presente no dia 2 sem nada lançado
    expect(r.totaisDia[0]).toEqual({ lancado: 420, presente: 480 })
    expect(r.total).toEqual({ lancado: 540, presente: 960 })
    expect(r.porObra[0]).toEqual({ obraId: 'o1', minutos: 360, pessoas: 2 })
  })
})
