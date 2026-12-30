import { caminhoMiniatura, lerFicheiro } from '@/lib/fotos-loja'
import { podeVerObra } from '@/lib/permissions'
import { getSessao } from '@/lib/session'
import { acessoObra } from '@/modules/equipas/queries'
import { fotografiaPorId } from '@/modules/fotografias/queries'

/** Imagem de uma fotografia (`?m=1`: miniatura). Só para quem pode ver a obra; senão 404. */
export async function GET(pedido: Request, { params }: RouteContext<'/admin/fotografias/[id]'>) {
  const eu = await getSessao()
  const { id } = await params
  const foto = eu && fotografiaPorId(id)
  if (!eu || !foto || !podeVerObra(eu, acessoObra(foto.obraId))) return new Response(null, { status: 404 })
  const mini = new URL(pedido.url).searchParams.has('m')
  const bytes = (mini && (await lerFicheiro(caminhoMiniatura(foto.caminho)))) || (await lerFicheiro(foto.caminho))
  if (!bytes) return new Response(null, { status: 404 })
  return new Response(bytes, {
    headers: {
      'Content-Type': 'image/jpeg',
      'X-Content-Type-Options': 'nosniff',
      // O ficheiro de um id nunca muda; `private`: nunca em caches partilhadas.
      'Cache-Control': 'private, max-age=86400',
    },
  })
}
