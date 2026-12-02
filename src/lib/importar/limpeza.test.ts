import { describe, expect, it } from 'vitest'
import { agrupar, bonito, corrigirData, escreverCsv, lerCsv, lerHora, lerKm, normalizar } from './limpeza'

describe('lerCsv / escreverCsv', () => {
  it('lê aspas, vírgulas e quebras de linha dentro de campos', () => {
    expect(lerCsv('a,"b,c","d ""e"""\n"x\ny",2\n')).toEqual([
      ['a', 'b,c', 'd "e"'],
      ['x\ny', '2'],
    ])
  })
  it('ida e volta', () => {
    const linhas = [
      ['Obra "A"', 'x,y'],
      ['1', ''],
    ]
    expect(lerCsv(escreverCsv(linhas))).toEqual(linhas)
  })
})

describe('agrupar', () => {
  it('junta maiúsculas, acentos e espaços', () => {
    expect(normalizar('  HÉLIO   costa ')).toBe('helio costa')
    const r = agrupar(['Helio costa', 'Helio costa', 'HELIO COSTA', 'Hélio  costa'])
    expect(new Set(r.map((g) => g.canonico))).toEqual(new Set(['Helio Costa']))
  })
  it('junta erros de escrita pequenos, mas não nomes curtos diferentes', () => {
    const r = agrupar(['Márcia Simões', 'Márcia Simões', 'Marcia simos', 'Alameda', 'Alamera', 'ABC', 'ABD'])
    const de = (g: string) => r.find((x) => x.grafia === g)!
    expect(de('Marcia simos')).toMatchObject({ canonico: 'Márcia Simões', metodo: 'parecido' })
    expect(de('Alamera').canonico).toBe('Alameda') // 1 letra em 7: parecido (a rever)
    expect(de('ABD').canonico).toBe('ABD') // nomes curtos: tem de ser igual
  })
  it('primeiro nome só junta quando há um único candidato', () => {
    const r = agrupar(['Helio Costa', 'Helio', 'Nuno Reis', 'Nuno Lopes', 'Nuno'], { primeiroNome: true })
    expect(r.find((x) => x.grafia === 'Helio')).toMatchObject({ canonico: 'Helio Costa', metodo: 'primeiro-nome' })
    expect(r.find((x) => x.grafia === 'Nuno')).toMatchObject({ canonico: 'Nuno', metodo: 'novo' })
  })
})

describe('bonito', () => {
  it('arruma maiúsculas e mantém siglas', () => {
    expect(bonito('MARIA  COSTA')).toBe('Maria Costa')
    expect(bonito('joana maria pereira da silva')).toBe('Joana Maria Pereira da Silva')
    expect(bonito('ABC 051')).toBe('ABC 051')
  })
})

describe('corrigirData', () => {
  it('usa a data quando é plausível', () => {
    expect(corrigirData('2026/06/12', '2026/06/12 17:30:38')).toEqual({ dia: '2026-06-12', origem: 'data' })
  })
  it('corrige o ano mal escrito', () => {
    expect(corrigirData('0026/05/11', '2026/05/12 18:00:00')).toEqual({ dia: '2026-05-11', origem: 'data-corrigida' })
  })
  it('usa o dia do envio quando a data é impossível ou está vazia', () => {
    expect(corrigirData('', '2026/05/15 19:32:15')).toEqual({ dia: '2026-05-15', origem: 'carimbo' })
    expect(corrigirData('2023/06/01', '2026/06/03 10:00:00')).toEqual({ dia: '2026-06-01', origem: 'data-corrigida' })
    expect(corrigirData('2026/13/40', '2026/06/03 10:00:00').origem).toBe('carimbo')
    expect(corrigirData('2026/07/20', '2026/07/02 10:00:00').origem).toBe('carimbo') // futuro
  })
})

describe('lerKm / lerHora', () => {
  it('lê distâncias e separa leituras do conta-quilómetros', () => {
    expect(lerKm('46 km')).toEqual({ km: 46, odometro: null })
    expect(lerKm('7,5')).toEqual({ km: 7.5, odometro: null })
    expect(lerKm('56305 km')).toEqual({ km: null, odometro: 56305 })
    expect(lerKm('')).toEqual({ km: null, odometro: null })
  })
  it('lê horas', () => {
    expect(lerHora('08:30:00')).toBe(510)
    expect(lerHora('8:05')).toBe(485)
    expect(lerHora('25:00')).toBeNull()
  })
})
