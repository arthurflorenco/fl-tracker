import 'server-only'
import { db } from '@/lib/mock/store'

/** Pessoas de uma empresa. Sem `empresaId` (só o ecrã de demonstração /entrar): todas. */
export const listarPerfis = (empresaId?: string) =>
  db()
    .perfis.filter((p) => !empresaId || p.empresaId === empresaId)
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))
export const perfilPorId = (id: string) => db().perfis.find((p) => p.id === id) ?? null
export const nomeDe = (id: string | null) => (id ? (perfilPorId(id)?.nome ?? '—') : '—')

/** Convite válido (existe, não usado, não expirado, pessoa ativa) → { id, nome }; senão null. */
export function perfilDoConvite(token: string) {
  if (!token || token.length < 20) return null
  const p = db().perfis.find((x) => x.conviteToken === token && x.ativo)
  if (!p || !p.conviteExpiraEm || p.conviteExpiraEm < new Date().toISOString()) return null
  return { id: p.id, nome: p.nome, email: p.email } // o email é o que a pessoa vai usar para entrar
}
