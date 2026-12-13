/**
 * Mantém o servidor "acordado": chamada de 5 em 5 minutos pela função agendada
 * netlify/functions/aquecer.mts. Traz os dados para a memória desta instância, para a primeira
 * pessoa da manhã não esperar o arranque a frio. Não devolve dados nenhuns.
 */
import { sincronizarDb } from '@/lib/mock/store'

export const dynamic = 'force-dynamic'

export async function GET() {
  const inicio = Date.now()
  await sincronizarDb()
  return Response.json({ ok: true, ms: Date.now() - inicio }, { headers: { 'cache-control': 'no-store' } })
}
