import { getSessao } from '@/lib/session'
import { obrasVisiveis } from '@/modules/obras/queries'
import { registoAtivo, ultimoDiaPorObra } from '@/modules/tempos/queries'
import type { ObraParaAnotar } from '@/components/anotar/tipos'

/** Obras onde a pessoa pode anotar, para a janela "Nova anotação": em curso primeiro, depois as mais recentes. */
export async function GET() {
  const eu = await getSessao()
  if (!eu) return new Response(null, { status: 401 })
  const ultimo = ultimoDiaPorObra(eu.empresaId)
  const obras: ObraParaAnotar[] = obrasVisiveis(eu)
    .sort((a, b) => Number(b.estado === 'ativa') - Number(a.estado === 'ativa') || (ultimo[b.id] ?? '').localeCompare(ultimo[a.id] ?? ''))
    .map((o) => ({ id: o.id, codigo: o.codigo, titulo: o.titulo, obraEtapaId: o.etapaAtual?.id ?? null }))
  return Response.json({ obras, emCurso: registoAtivo(eu.id)?.obraId ?? null }, { headers: { 'Cache-Control': 'private, no-store' } })
}
