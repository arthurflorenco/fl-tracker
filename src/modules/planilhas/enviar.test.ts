import { describe, expect, it } from 'vitest'
import type { RegistoTempo } from '@/modules/tempos/schema'
import { departamentoDe, hashDe, linhaHoras, linhaPresenca } from './enviar'

const r = (extra: Partial<RegistoTempo> = {}): RegistoTempo => ({
  id: 'rt1',
  empresaId: 'e',
  clientId: 'c',
  obraId: 'o',
  obraEtapaId: 'oe',
  atividadeId: 'a',
  elementoId: null,
  perfilId: 'p',
  equipaId: null,
  inicio: '2026-12-04T08:30:00.000Z', // inverno: Lisboa = UTC
  fim: '2026-12-04T17:15:00.000Z',
  duracaoMin: 525,
  nota: null,
  km: null,
  vao: null,
  origem: 'manual',
  estadoSync: 'sincronizado',
  criadoEm: '2026-12-06T10:00:00.000Z',
  arquivadoEm: null,
  ...extra,
})

describe('planilhas: linhas como as do formulário', () => {
  it('departamento pela tarefa', () => {
    expect(departamentoDe('Estruturação')).toBe('Oficina')
    expect(departamentoDe('Acabamentos')).toBe('Oficina')
    expect(departamentoDe('Montagem')).toBe('Montagem')
    expect(departamentoDe('Viagem')).toBe('Montagem')
  })

  it('montagem: colunas da secção Montagem, km na observação', () => {
    const l = linhaHoras(r({ km: 40 }), { pessoa: 'Arthur', obra: 'Obra X', tarefa: 'Montagem' })
    expect(l.id).toBe('rt1')
    expect(l.valores).toMatchObject({
      Nome: 'Arthur',
      Data: '2026-12-04',
      departamento: 'Montagem',
      'Obra montagem': 'Obra X',
      'Tarefa montagem': 'Montagem',
      'Hora inicio montagem': '08:30',
      'Hora fim montagem': '17:15',
      'obs montagem': '40 km',
    })
    expect(l.valores['Obra Oficina']).toBeUndefined()
  })

  it('oficina: vão e colunas da secção Oficina; anulado na observação', () => {
    const l = linhaHoras(r({ vao: '1.1', arquivadoEm: '2026-12-05T00:00:00Z', nota: 'x' }), { pessoa: 'A', obra: 'O', tarefa: 'Corte' })
    expect(l.valores).toMatchObject({
      departamento: 'Oficina',
      'Obra Oficina': 'O',
      'Vao oficina': '1.1',
      'obs oficina': 'ANULADO NA APP · x',
    })
  })

  it('presença e impressão digital', () => {
    const p = linhaPresenca(
      {
        id: 'pr',
        empresaId: 'e',
        perfilId: 'p',
        dia: '2026-12-04',
        entradaManha: '08:30',
        saidaManha: '17:15',
        entradaTarde: null,
        saidaTarde: null,
        minutos: 525,
        origem: 'manual',
        criadoEm: 'x',
        alteradoEm: 'y',
      },
      'Arthur',
    )
    expect(p.valores).toMatchObject({ nome: 'Arthur', data: '2026-12-04', 'entrada manha': '08:30', 'saida tarde': '' })
    const a = linhaHoras(r(), { pessoa: 'A', obra: 'O', tarefa: 'Montagem' })
    const b = linhaHoras(r({ fim: '2026-12-04T17:30:00.000Z' }), { pessoa: 'A', obra: 'O', tarefa: 'Montagem' })
    expect(hashDe(a)).toBe(hashDe(linhaHoras(r(), { pessoa: 'A', obra: 'O', tarefa: 'Montagem' })))
    expect(hashDe(a)).not.toBe(hashDe(b))
  })
})
