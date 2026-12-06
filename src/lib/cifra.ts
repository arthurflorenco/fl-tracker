/**
 * Cifra simétrica (AES-256-GCM) para guardar dados num cookie sem que o browser os leia ou altere.
 * Usada no passo entre a palavra-passe e o código do autenticador (lib/supabase/mfa.ts).
 * A chave deriva do SESSION_SECRET; o GCM deteta qualquer alteração (devolve null).
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

const chave = (segredo: string, uso: string) => createHash('sha256').update(`${uso}|${segredo}`).digest()

export function cifrar(dados: unknown, segredo: string, uso: string): string {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', chave(segredo, uso), iv)
  const corpo = Buffer.concat([c.update(JSON.stringify(dados), 'utf8'), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), corpo]).toString('base64url')
}

export function decifrar<T>(texto: string | undefined, segredo: string, uso: string): T | null {
  if (!texto) return null
  try {
    const b = Buffer.from(texto, 'base64url')
    const d = createDecipheriv('aes-256-gcm', chave(segredo, uso), b.subarray(0, 12))
    d.setAuthTag(b.subarray(12, 28))
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')) as T
  } catch {
    return null
  }
}
