'use server'
import { revalidatePath } from 'next/cache'
import { db, novoId } from '@/lib/mock/store'
import { caminhoMiniatura, guardarFicheiro } from '@/lib/fotos-loja'
import { exigirSessao } from '@/lib/session'
import { temModulo } from '@/lib/modulos'
import { podeArquivar, podeVerObra } from '@/lib/permissions'
import { falhaValidacao, lerForm, naoEncontrado, semPermissao, type Resultado } from '@/lib/acao'
import { registarHistorico } from '@/modules/auditoria/registar'
import { acessoObra } from '@/modules/equipas/queries'
import { contextoDaObra } from '@/modules/obras/contexto'
import { novaFotografiaSchema } from './schema'

const bytesDe = (dataUrl: string) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64')

/** Guarda a imagem (já comprimida no dispositivo) no armazenamento privado e o registo na base de dados. */
export async function carregarFotografia(_: Resultado | null, formData: FormData): Promise<Resultado> {
  const eu = await exigirSessao()
  if (!temModulo(eu, 'fotografias')) return semPermissao()
  const v = novaFotografiaSchema.safeParse(lerForm(formData))
  if (!v.success) return falhaValidacao(v.error)
  if (!podeVerObra(eu, acessoObra(v.data.obraId))) return { ok: false, erro: 'Não tem acesso a esta obra.' }
  const d = db()
  if (!contextoDaObra(v.data)) return naoEncontrado('Elemento')
  if (d.fotografias.some((f) => f.clientId === v.data.clientId)) return { ok: true }
  const nota = v.data.notaClientId
    ? d.notas.find((n) => n.clientId === v.data.notaClientId && n.obraId === v.data.obraId && n.autorId === eu.id)
    : null
  const id = novoId()
  const caminho = `${v.data.obraId}/${id}.jpg`
  try {
    await Promise.all([
      guardarFicheiro(caminho, bytesDe(v.data.dataUrl)),
      guardarFicheiro(caminhoMiniatura(caminho), bytesDe(v.data.miniatura)),
    ])
  } catch (e) {
    console.error('[fotografias] a gravação falhou:', e)
    return { ok: false, erro: 'Não foi possível guardar a fotografia. Tente de novo.' }
  }
  const foto = {
    id,
    empresaId: eu.empresaId,
    clientId: v.data.clientId,
    obraId: v.data.obraId,
    obraEtapaId: v.data.obraEtapaId,
    elementoId: v.data.elementoId,
    notaId: nota?.id ?? null,
    caminho,
    legenda: v.data.legenda || null,
    aprovadaCliente: false,
    autorId: eu.id,
    criadoEm: new Date().toISOString(),
    arquivadoEm: null,
  }
  // Um reenvio pode ter acabado enquanto o ficheiro subia. db() de novo: os dados podem ter sido recarregados.
  const atual = db()
  if (atual.fotografias.some((f) => f.clientId === foto.clientId)) return { ok: true }
  atual.fotografias.push(foto)
  registarHistorico({
    entidade: 'fotografias',
    entidadeId: foto.id,
    obraId: foto.obraId,
    acao: 'criar',
    resumo: 'Adicionou fotografia',
    depois: { legenda: foto.legenda, elementoId: foto.elementoId },
    autorId: eu.id,
  })
  revalidatePath('/admin', 'layout')
  return { ok: true, mensagem: 'Fotografia guardada.' }
}

/** Tira uma fotografia da obra (só a administração). O ficheiro fica guardado: ninguém apaga definitivamente. */
export async function arquivarFotografia(id: string): Promise<Resultado> {
  const eu = await exigirSessao()
  const foto = db().fotografias.find((f) => f.id === id && !f.arquivadoEm)
  if (!foto || !podeVerObra(eu, acessoObra(foto.obraId))) return naoEncontrado('Fotografia')
  if (!podeArquivar(eu)) return semPermissao()
  foto.arquivadoEm = new Date().toISOString()
  registarHistorico({
    entidade: 'fotografias',
    entidadeId: foto.id,
    obraId: foto.obraId,
    acao: 'arquivar',
    resumo: 'Arquivou fotografia',
    antes: { arquivadoEm: null },
    depois: { arquivadoEm: foto.arquivadoEm },
    autorId: eu.id,
  })
  revalidatePath('/admin', 'layout')
  return { ok: true, mensagem: 'Fotografia arquivada.' }
}
