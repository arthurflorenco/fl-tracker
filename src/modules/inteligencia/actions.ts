'use server'
import { revalidatePath } from 'next/cache'
import { getIdioma } from '@/i18n/server'
import { semPermissao, type Resultado } from '@/lib/acao'
import { MODO_DEMO } from '@/lib/demo'
import { agendarGravacao, db, gravacaoPendente, novoId, sincronizarDb } from '@/lib/mock/store'
import { temModulo } from '@/lib/modulos'
import { podeVerFinanceiro } from '@/lib/permissions'
import { exigirSessao } from '@/lib/session'
import { registarHistorico } from '@/modules/auditoria/registar'
import { dadosEmpresa } from './dados'
import { escreverAnalise, iaLigada } from './ia'
import { analisesDe } from './queries'
import { vaga, type Analise } from './schema'

const gravar = async () => {
  agendarGravacao()
  await gravacaoPendente()
}

/** Pede à IA o resumo e as dicas da semana. Chamada pela página (sozinha, uma vez por semana) ou pelo botão. */
export async function pedirAnalise(): Promise<Resultado> {
  const eu = await exigirSessao()
  if (!podeVerFinanceiro(eu) || !temModulo(eu, 'inteligencia')) return semPermissao()
  if (!iaLigada()) return { ok: false, erro: 'A análise não está disponível.' }
  const idioma = await getIdioma()
  const livre = vaga(analisesDe(eu.empresaId), idioma, MODO_DEMO)
  if (livre === 'em_curso') return { ok: false, erro: 'Já há uma análise a ser escrita. Espere um minuto.' }
  if (livre === 'limite') return { ok: false, erro: 'As análises desta semana já foram feitas.' }
  if (livre === 'falhas') return { ok: false, erro: 'Não foi possível escrever a análise. Tente amanhã.' }
  const dados = dadosEmpresa(eu.empresaId)
  if (!dados.temHoras) return { ok: false, erro: 'Ainda não há horas registadas para analisar.' }

  // A vaga grava-se antes de chamar a IA: dois pedidos seguidos não pagam duas análises.
  const nova: Analise = {
    id: novoId(),
    empresaId: eu.empresaId,
    autorId: eu.id,
    idioma,
    estado: 'a_pensar',
    conteudo: null,
    obras: [],
    criadoEm: new Date().toISOString(),
  }
  db().analises.push(nova)
  await gravar()

  let fim: Pick<Analise, 'estado' | 'conteudo' | 'obras'>
  try {
    fim = { estado: 'feita', ...(await escreverAnalise(dados, idioma)) }
  } catch (e) {
    console.error('[inteligencia]', e instanceof Error ? e.message : e)
    fim = { estado: 'falhou', conteudo: null, obras: [] }
  }
  // Durante a espera outros pedidos podem ter trocado a base em memória: volta a procurar a linha.
  await sincronizarDb()
  const linha = db().analises.find((a) => a.id === nova.id)
  if (linha) Object.assign(linha, fim)
  else db().analises.push({ ...nova, ...fim })
  if (fim.estado === 'falhou') {
    await gravar()
    return { ok: false, erro: 'Não foi possível escrever a análise. Tente de novo daqui a pouco.' }
  }
  registarHistorico({ entidade: 'analises', entidadeId: nova.id, acao: 'criar', resumo: 'Pediu uma análise', autorId: eu.id, origem: 'ia' })
  revalidatePath('/admin')
  revalidatePath('/admin/inteligencia')
  return { ok: true, mensagem: 'Análise pronta.' }
}
