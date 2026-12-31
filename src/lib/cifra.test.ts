import { describe, expect, it } from 'vitest'
import { cifrar, decifrar } from './cifra'

const S = 'x'.repeat(40)

describe('cifra', () => {
  it('ida e volta', () => {
    const t = cifrar({ perfilId: 'p1', n: 2 }, S, '2fa')
    expect(t).not.toContain('perfilId') // «p1» pode calhar por acaso no texto cifrado
    expect(decifrar(t, S, '2fa')).toEqual({ perfilId: 'p1', n: 2 })
  })
  it('alterado, outro segredo ou outro uso → null', () => {
    const t = cifrar({ a: 1 }, S, '2fa')
    const mexido = t.slice(0, -2) + (t.endsWith('A') ? 'BB' : 'AA')
    expect(decifrar(mexido, S, '2fa')).toBeNull()
    expect(decifrar(t, 'y'.repeat(40), '2fa')).toBeNull()
    expect(decifrar(t, S, 'outro')).toBeNull()
    expect(decifrar(undefined, S, '2fa')).toBeNull()
  })
})
