import { describe, expect, it } from 'vitest'
import { BLOQUEIO_MS, criarLimite, MAX_FALHAS } from './tentativas'

describe('limite de tentativas de login', () => {
  it('bloqueia ao fim de 5 falhas e liberta depois de 15 min', () => {
    let t = 0
    const l = criarLimite(() => t)
    for (let i = 0; i < MAX_FALHAS - 1; i++) l.falhou('Ana@x.pt')
    expect(l.bloqueado('ana@x.pt')).toBe(false)
    l.falhou(' ana@x.pt ')
    expect(l.bloqueado('ANA@X.PT')).toBe(true)
    expect(l.bloqueado('rui@x.pt')).toBe(false) // outros emails não são afetados
    t += BLOQUEIO_MS + 1
    expect(l.bloqueado('ana@x.pt')).toBe(false)
    l.falhou('ana@x.pt') // depois do bloqueio, a contagem recomeça
    expect(l.bloqueado('ana@x.pt')).toBe(false)
  })
  it('acertar limpa as falhas', () => {
    const l = criarLimite(() => 0)
    for (let i = 0; i < MAX_FALHAS - 1; i++) l.falhou('a@x.pt')
    l.acertou('a@x.pt')
    l.falhou('a@x.pt')
    expect(l.bloqueado('a@x.pt')).toBe(false)
  })
})
