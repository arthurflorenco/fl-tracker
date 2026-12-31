import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => import('@/test/ambiente').then((m) => m.mockHeaders))
vi.mock('next/navigation', () => import('@/test/ambiente').then((m) => m.mockNavigation))
vi.mock('next/cache', () => import('@/test/ambiente').then((m) => m.mockCache))
vi.mock('next/server', () => import('@/test/ambiente').then((m) => m.mockServer))
const parse = vi.hoisted(() => vi.fn())
vi.mock('@anthropic-ai/sdk', () => ({
  default: class {
    messages = { parse }
  },
}))

import { cookiesDoPedido, sessaoComo } from '@/test/ambiente'
import { db, reporDb, usarLoja } from '@/lib/mock/store'
import { pedirAnalise } from './actions'
import { dadosEmpresa } from './dados'
import { pedidoParaIa } from './ia'
import { ultimaAnalise } from './queries'
import { avisos } from './regras'
import { comNomes, devePedirSozinha, vaga, type Analise } from './schema'

const AGORA = new Date('2026-10-14T09:07:00Z')
const resposta = {
  stop_reason: 'end_turn',
  parsed_output: {
    resumo: 'A obra {{O2}} preocupa.',
    dicas: [{ titulo: 'Rever {{O2}}', porque: 'Passou o prazo.', acao: 'Ligue à equipa.', destino: 'O2' }],
  },
}

beforeEach(() => {
  vi.useFakeTimers({ now: AGORA, toFake: ['Date'] })
  vi.stubEnv('ANTHROPIC_API_KEY', 'teste')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  usarLoja(null)
  ;(globalThis as { __flDb?: unknown }).__flDb = undefined
  db()
  parse.mockReset().mockResolvedValue(resposta)
  sessaoComo('u-ana')
  cookiesDoPedido.set('fl-idioma', 'pt')
})
afterAll(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

const analise = (mudar: Partial<Analise> = {}): Analise => ({
  id: 'x',
  empresaId: 'emp-a',
  autorId: 'u-ana',
  idioma: 'pt',
  estado: 'feita',
  conteudo: null,
  obras: [],
  criadoEm: new Date(AGORA.getTime() - 2 * 864e5).toISOString(),
  ...mudar,
})

describe('limite de análises', () => {
  it('duas por semana, a primeira sozinha', () => {
    expect(devePedirSozinha([], 'pt', false, AGORA)).toBe(true)
    expect(devePedirSozinha([analise()], 'pt', false, AGORA)).toBe(false)
    expect(vaga([analise()], 'pt', false, AGORA)).toBe('livre')
    expect(vaga([analise(), analise()], 'pt', false, AGORA)).toBe('limite')
    const antiga = analise({ criadoEm: new Date(AGORA.getTime() - 8 * 864e5).toISOString() })
    expect(devePedirSozinha([antiga, antiga], 'pt', false, AGORA)).toBe(true)
  })

  it('na demonstração, uma por idioma', () => {
    expect(vaga([analise()], 'pt', true, AGORA)).toBe('limite')
    expect(devePedirSozinha([analise()], 'de', true, AGORA)).toBe(true)
  })

  it('uma a decorrer bloqueia outra; as que falham não gastam o limite, até cinco por dia', () => {
    const agora = { criadoEm: AGORA.toISOString() }
    expect(vaga([analise({ ...agora, estado: 'a_pensar' })], 'pt', false, AGORA)).toBe('em_curso')
    const falhou = analise({ ...agora, estado: 'falhou' })
    expect(vaga([falhou], 'pt', false, AGORA)).toBe('livre')
    expect(devePedirSozinha([falhou], 'pt', false, AGORA)).toBe(false)
    expect(vaga(Array(5).fill(falhou), 'pt', false, AGORA)).toBe('falhas')
  })
})

describe('dados e avisos', () => {
  it('só conta a empresa pedida e assinala a obra atrasada', () => {
    const a = dadosEmpresa('emp-a')
    expect(a.obras.every((o) => !o.id.startsWith('b-'))).toBe(true)
    const obra2 = avisos(a).obras.find((x) => x.obraId === 'ob-2')
    expect(['prejuizo', 'prazo']).toContain(obra2?.tipo)
  })

  it('sem o módulo financeiro não há euros', () => {
    const e = db().empresas.find((x) => x.id === 'emp-a')!
    e.modulos = e.modulos.filter((m) => m !== 'financeiro')
    const texto = JSON.stringify(pedidoParaIa(dadosEmpresa('emp-a')).dados)
    expect(texto).not.toMatch(/margin|cost|value/)
  })

  it('para a IA não vão nomes de pessoas, clientes, obras nem da empresa', () => {
    const texto = JSON.stringify(pedidoParaIa(dadosEmpresa('emp-a')).dados)
    const d = db()
    const nomes = [...d.perfis, ...d.clientes, ...d.empresas].map((x) => x.nome).concat(d.obras.flatMap((o) => [o.titulo, o.codigo, o.id]))
    expect(nomes.filter((n) => texto.includes(n))).toEqual([])
  })

  it('muitas obras paradas juntam-se numa linha, e as com trabalho recente vão primeiro para a IA', () => {
    const d = db()
    const ativas = d.obras.filter((o) => o.empresaId === 'emp-a' && o.estado === 'ativa')
    const modelo = ativas[0]
    for (let i = 0; i < 40; i++)
      d.obras.push({ ...modelo, id: `velha-${i}`, titulo: `Velha ${i}`, dataInicio: '2026-06-01T09:00:00Z', dataPrevistaFim: null })
    const dados = dadosEmpresa('emp-a')
    const a = avisos(dados)
    expect(a.obras.some((x) => x.tipo === 'parada')).toBe(false)
    expect(a.gerais.find((x) => x.tipo === 'paradas')).toMatchObject({ n: 40 })
    const p = pedidoParaIa(dados)
    expect(p.dados.active_jobs_total).toBe(ativas.length + 40)
    expect(p.obras.length).toBe(25)
    for (const o of ativas) expect(p.obras).toContain(o.id)
  })

  it('troca as referências pelos nomes', () => {
    expect(comNomes('{{O1}} e O2, mas não {{O9}}', ['Casa', 'Loja'])).toBe('Casa e Loja, mas não {{O9}}')
  })
})

describe('pedirAnalise', () => {
  it('grava a análise e mostra-a com o nome e a ligação da obra', async () => {
    expect((await pedirAnalise()).ok).toBe(true)
    const v = ultimaAnalise('emp-a', 'pt')!
    const obra = dadosEmpresa('emp-a').obras[1]
    expect(v.resumo).toBe(`A obra ${obra.titulo} preocupa.`)
    expect(v.dicas[0].href).toBe(`/admin/obras/${obra.id}`)
    expect(ultimaAnalise('emp-b', 'pt')).toBeNull()
  })

  it('dois pedidos ao mesmo tempo só chamam a IA uma vez', async () => {
    const r = await Promise.all([pedirAnalise(), pedirAnalise()])
    expect(r.filter((x) => x.ok).length).toBe(1)
    expect(parse).toHaveBeenCalledTimes(1)
  })

  it('só a administração, e só com o módulo ligado', async () => {
    sessaoComo('u-miguel')
    expect((await pedirAnalise()).ok).toBe(false)
    sessaoComo('u-ana')
    const e = db().empresas.find((x) => x.id === 'emp-a')!
    e.modulos = e.modulos.filter((m) => m !== 'inteligencia')
    expect((await pedirAnalise()).ok).toBe(false)
    expect(parse).not.toHaveBeenCalled()
  })

  it('uma falha da IA fica marcada e não aparece na página', async () => {
    parse.mockRejectedValue(new Error('sem rede'))
    expect((await pedirAnalise()).ok).toBe(false)
    expect(db().analises.map((a) => a.estado)).toEqual(['falhou'])
    expect(ultimaAnalise('emp-a', 'pt')).toBeNull()
  })

  it('repor os dados da demonstração não apaga as análises já feitas', async () => {
    await pedirAnalise()
    await reporDb()
    expect(db().analises.length).toBe(1)
  })
})
