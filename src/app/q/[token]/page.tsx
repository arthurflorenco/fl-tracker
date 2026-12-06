import { notFound, redirect } from 'next/navigation'
import { temModulo, usaQrObras } from '@/lib/modulos'
import { exigirSessao } from '@/lib/session'
import { podeVerObra } from '@/lib/permissions'
import { resolverToken } from '@/modules/obras/queries'
import { acessoObra } from '@/modules/equipas/queries'

/**
 * Destino do QR Code — lido pela câmara nativa do telemóvel ou pelo leitor da app (/admin/ler-qr).
 * Abre a página da obra (o QR de um elemento abre o separador Elementos). Em empresas só com o
 * rastreador, abre o ecrã de registar com essa obra já escolhida.
 */
export default async function QrPage(props: PageProps<'/q/[token]'>) {
  const { token } = await props.params
  const eu = await exigirSessao()
  if (!usaQrObras(eu)) notFound()
  const alvo = resolverToken(token)
  if (!alvo?.obra || !podeVerObra(eu, acessoObra(alvo.obra.id))) notFound()
  if (!temModulo(eu, 'qr')) redirect(`/admin/registar?obra=${alvo.obra.id}`)
  redirect(`/admin/obras/${alvo.obra.id}${alvo.elemento ? '?tab=elementos' : ''}`)
}
