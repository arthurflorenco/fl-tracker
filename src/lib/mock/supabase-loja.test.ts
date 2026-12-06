import { describe, expect, it } from 'vitest'
import { alteracoes, dbVazia, idDe } from './supabase-loja'

describe('ponte Supabase: o que gravar', () => {
  it('grava só o que é novo ou mudou', () => {
    const d = dbVazia()
    d.empresas.push({ id: 'e1', nome: 'Empresa', modulos: [], logoUrl: null, criadoEm: '2026-12-01' } as never)
    d.obraEquipas.push({ empresaId: 'e1', obraId: 'o1', equipaId: 'q1' })
    const primeira = alteracoes(d, new Map())
    expect(primeira.map((l) => [l.tabela, l.id, l.empresa_id])).toEqual([
      ['empresas', 'e1', 'e1'],
      ['obraEquipas', 'o1:q1', 'e1'],
    ])

    // Depois de gravar, a fotografia fica igual: nada para gravar.
    const foto = new Map(primeira.map((l) => [`${l.tabela}|${l.id}`, l.json]))
    expect(alteracoes(d, foto)).toEqual([])

    // Mudar um registo grava só esse.
    d.empresas[0].nome = 'Empresa, Lda.'
    expect(alteracoes(d, foto).map((l) => l.id)).toEqual(['e1'])
  })

  it('obraEquipas não tem id: usa obra:equipa', () => {
    expect(idDe('obraEquipas', { obraId: 'o', equipaId: 'q' })).toBe('o:q')
    expect(idDe('obras', { id: 'x' })).toBe('x')
  })
})
