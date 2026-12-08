import { describe, expect, it } from 'vitest'
import { dbVazia } from '@/lib/mock/supabase-loja'
import { fundir, type Existentes } from './fundir'

/** Folha nova: 2 pessoas (uma já existe com outra grafia), 2 obras (uma já existe), 3 horas, 2 presenças. */
function folha() {
  const d = dbVazia()
  d.perfis.push(
    {
      id: 'e-p-ana',
      empresaId: 'e',
      nome: 'Ána Silva',
      email: 'x',
      papel: 'montagem',
      equipaId: 'e-eq-1',
      ativo: true,
      criadoEm: '',
    } as never,
    {
      id: 'e-p-rui',
      empresaId: 'e',
      nome: 'Rui Novo',
      email: 'x',
      papel: 'montagem',
      equipaId: 'e-eq-1',
      ativo: true,
      criadoEm: '',
    } as never,
  )
  for (const [codigo, titulo] of [
    ['H-001', 'Casa Azul'],
    ['H-002', 'Prédio Novo'],
  ]) {
    d.obras.push({ id: `e-ob-${codigo}`, codigo, titulo, clienteId: `e-cl-${codigo}`, projetoId: `e-pr-${codigo}`, qrToken: 't' } as never)
    d.clientes.push({ id: `e-cl-${codigo}`, nome: titulo } as never)
    d.projetos.push({ id: `e-pr-${codigo}`, obraId: `e-ob-${codigo}`, referencia: codigo } as never)
    d.obraEquipas.push({ empresaId: 'e', obraId: `e-ob-${codigo}`, equipaId: 'e-eq-1' } as never)
    d.obraEtapas.push({ id: `e-ob-${codigo}-et-4`, obraId: `e-ob-${codigo}`, etapaModeloId: 'e-et-4', ordem: 4 } as never)
  }
  const reg = (id: string, perfilId: string, obra: string, inicio: string, fim: string) =>
    ({ id, perfilId, obraId: `e-ob-${obra}`, obraEtapaId: `e-ob-${obra}-et-4`, inicio, fim, duracaoMin: 60 }) as never
  d.registosTempo.push(
    reg('a', 'e-p-ana', 'H-001', '2026-12-03T08:00:00.000Z', '2026-12-03T09:00:00.000Z'), // já existe igual
    reg('b', 'e-p-ana', 'H-001', '2026-12-03T08:30:00.000Z', '2026-12-03T10:00:00.000Z'), // sobrepõe
    reg('c', 'e-p-rui', 'H-002', '2026-12-03T08:00:00.000Z', '2026-12-03T09:00:00.000Z'), // novo
  )
  d.presencas.push(
    { id: 'p1', perfilId: 'e-p-ana', dia: '2026-12-03' } as never,
    { id: 'p2', perfilId: 'e-p-rui', dia: '2026-12-03' } as never,
  )
  return d
}

const existentes: Existentes = {
  perfis: [{ id: 'e-p-ana.silva', nome: 'Ana Silva' }],
  obras: [
    { id: 'e-ob-H-001', codigo: 'H-001', titulo: 'Outra Obra' }, // mesmo código, obra diferente!
    { id: 'e-ob-H-340', codigo: 'H-340', titulo: 'casa azul' },
  ],
  obraEtapas: [{ id: 'e-ob-H-340-et-4', obraId: 'e-ob-H-340', etapaModeloId: 'e-et-4' }],
  registos: [{ perfilId: 'e-p-ana.silva', inicio: '2026-12-03T08:00:00.000Z', fim: '2026-12-03T09:00:00.000Z' }],
  presencas: [{ perfilId: 'e-p-ana.silva', dia: '2026-12-03' }],
}

describe('fundir uma folha com o que já existe', () => {
  const r = fundir(folha(), existentes, 'e')

  it('liga pessoas e obras pelo nome; obras novas recebem um código livre', () => {
    expect(r.perfis.map((p) => p.nome)).toEqual(['Rui Novo'])
    expect(r.obras).toHaveLength(1)
    expect(r.obras[0]).toMatchObject({ titulo: 'Prédio Novo', codigo: 'H-341', id: 'e-ob-H-341' })
    expect(r.obraEtapas.map((e) => e.id)).toEqual(['e-ob-H-341-et-4'])
  })

  it('não repete horas nem cria sobreposições; presenças só em dias livres', () => {
    expect(r.registosTempo).toHaveLength(1)
    expect(r.registosTempo[0]).toMatchObject({ obraId: 'e-ob-H-341', obraEtapaId: 'e-ob-H-341-et-4' })
    expect(r.fora).toMatchObject({ repetidas: 1, sobrepostas: 1, presencasRepetidas: 1 })
    expect(r.presencas.map((p) => p.perfilId)).toEqual([r.perfis[0].id])
  })

  it('é estável: correr outra vez dá os mesmos ids', () => {
    expect(fundir(folha(), existentes, 'e').registosTempo[0].id).toBe(r.registosTempo[0].id)
  })
})
