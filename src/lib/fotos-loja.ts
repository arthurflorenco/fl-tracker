/**
 * Onde ficam os ficheiros das fotografias (o registo com obra, autor e data fica na base de dados):
 * - Produção (FL_ARMAZENAMENTO=supabase): bucket PRIVADO `fotografias`, caminho `<obraId>/<id>.jpg`.
 * - Demonstração no Netlify: Netlify Blobs, para todas as instâncias verem as mesmas fotografias.
 * - Máquina local e testes: memória.
 * Ninguém lê daqui diretamente: as imagens saem por /admin/fotografias/[id], que verifica o acesso à obra.
 */
import 'server-only'
import { cliente, usaSupabase } from '@/lib/mock/supabase-loja'

const BUCKET = 'fotografias'

interface LojaFotos {
  get(chave: string, opcoes: { type: 'arrayBuffer' }): Promise<ArrayBuffer | null>
  set(chave: string, dados: ArrayBuffer): Promise<unknown>
}
const g = globalThis as unknown as { __flFotos?: Map<string, ArrayBuffer>; __flLojaFotos?: LojaFotos | null }
const memoria = () => (g.__flFotos ??= new Map())

async function blobs(): Promise<LojaFotos | null> {
  if (g.__flLojaFotos !== undefined) return g.__flLojaFotos
  try {
    const { getStore } = await import('@netlify/blobs')
    const l = getStore({ name: 'fl-demo-fotos', consistency: 'strong' })
    await l.getMetadata('-') // falha fora do Netlify (sem contexto de Blobs)
    g.__flLojaFotos = l as unknown as LojaFotos
  } catch {
    g.__flLojaFotos = null
  }
  return g.__flLojaFotos
}

const paraBuffer = (b: Uint8Array) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer

/** Guarda um JPEG. Repetir com o mesmo caminho substitui (reenvio depois de uma falha de rede). */
export async function guardarFicheiro(caminho: string, bytes: Uint8Array) {
  if (usaSupabase()) {
    const sb = await cliente()
    const { error } = await sb.storage.from(BUCKET).upload(caminho, bytes, { contentType: 'image/jpeg', upsert: true })
    if (error) throw new Error(`Supabase (fotografia): ${error.message}`)
    return
  }
  const l = await blobs()
  if (l) await l.set(caminho, paraBuffer(bytes))
  else memoria().set(caminho, paraBuffer(bytes))
}

export async function lerFicheiro(caminho: string): Promise<ArrayBuffer | null> {
  if (usaSupabase()) {
    const sb = await cliente()
    const { data, error } = await sb.storage.from(BUCKET).download(caminho)
    return error || !data ? null : data.arrayBuffer()
  }
  const l = await blobs()
  return l ? l.get(caminho, { type: 'arrayBuffer' }) : (memoria().get(caminho) ?? null)
}

export const caminhoMiniatura = (caminho: string) => caminho.replace(/\.jpg$/, '-m.jpg')
