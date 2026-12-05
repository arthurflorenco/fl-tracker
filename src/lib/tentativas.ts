/**
 * Limite de tentativas de login: 5 palavras-passe erradas seguidas para o mesmo email → bloqueio
 * de 15 minutos. Protege contra quem tenta adivinhar palavras-passe, sem nada para o utilizador fazer.
 * Fica na memória de cada instância do servidor (soma-se aos limites do próprio Supabase Auth).
 */
export const MAX_FALHAS = 5
export const BLOQUEIO_MS = 15 * 60_000

interface Estado {
  falhas: number
  bloqueadoAte: number
}

export function criarLimite(agora: () => number = Date.now) {
  const porEmail = new Map<string, Estado>()
  const chave = (email: string) => email.trim().toLowerCase()
  return {
    /** true se este email está bloqueado neste momento. */
    bloqueado(email: string) {
      const e = porEmail.get(chave(email))
      return !!e && e.bloqueadoAte > agora()
    },
    falhou(email: string) {
      const k = chave(email)
      const e = porEmail.get(k) ?? { falhas: 0, bloqueadoAte: 0 }
      if (e.bloqueadoAte && e.bloqueadoAte <= agora()) e.falhas = 0 // o bloqueio já passou: recomeça
      e.falhas++
      if (e.falhas >= MAX_FALHAS) e.bloqueadoAte = agora() + BLOQUEIO_MS
      porEmail.set(k, e)
    },
    acertou(email: string) {
      porEmail.delete(chave(email))
    },
  }
}

const g = globalThis as unknown as { __flLimiteLogin?: ReturnType<typeof criarLimite> }
export const limiteLogin = () => (g.__flLimiteLogin ??= criarLimite())
