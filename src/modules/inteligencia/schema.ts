import { z } from 'zod'
import type { Idioma } from '@/i18n/config'

/**
 * FL Tracker Intelligence: resumos por escrito e dicas para quem gere a empresa.
 * Só a administração vê (tem valores em €). As dicas de regras (`regras.ts`) são contas da app;
 * o resumo e as sugestões são escritos por IA (`ia.ts`) a partir de números somados.
 */

/** Páginas para onde uma dica pode mandar, além de uma obra. */
export const DESTINOS = ['obras', 'horas', 'orcamentos', 'custos', 'pessoas'] as const
export type Destino = (typeof DESTINOS)[number]

export const HREF_DESTINO: Record<Destino, string> = {
  obras: '/admin/obras',
  horas: '/admin/resumo-semanal',
  orcamentos: '/admin/projetos',
  custos: '/admin/analise',
  pessoas: '/admin/utilizadores',
}

export const dicaSchema = z.object({
  titulo: z.string(),
  porque: z.string(),
  acao: z.string(),
  /** "O1", "O2"… (posição em `Analise.obras`) ou um dos DESTINOS. */
  destino: z.string(),
})
export const conteudoSchema = z.object({ resumo: z.string(), dicas: z.array(dicaSchema) })
export type ConteudoAnalise = z.infer<typeof conteudoSchema>

export interface Analise {
  id: string
  /** Empresa dona do registo (multi-empresa: cada empresa só vê os seus dados). */
  empresaId: string
  autorId: string
  idioma: Idioma
  estado: 'a_pensar' | 'feita' | 'falhou'
  conteudo: ConteudoAnalise | null
  /** Obras enviadas, por ordem: a IA só as conhece por "O1", "O2"… e os nomes voltam a entrar ao mostrar. */
  obras: string[]
  criadoEm: string
}

/** Cada análise custa dinheiro: no máximo duas em 7 dias por empresa, e a primeira é automática. */
export const ANALISES_POR_SEMANA = 2
const SEMANA = 7 * 864e5
const DIA = 864e5
/** Um pedido sem resposta há mais tempo do que isto perdeu-se (a função no Netlify tem 60 s). */
const ESPERA_MAXIMA = 90_000

export type Vaga = 'livre' | 'em_curso' | 'limite' | 'falhas'

/**
 * Pode pedir-se uma análise agora? As que falham não gastam o limite, mas cinco pedidos num dia chegam.
 * Na demonstração pública há uma por idioma e por semana: qualquer visitante pode entrar.
 */
export function vaga(analises: Analise[], idioma: Idioma, demo: boolean, agora = new Date()): Vaga {
  const ha = (a: Analise) => agora.getTime() - new Date(a.criadoEm).getTime()
  if (analises.some((a) => a.estado === 'a_pensar' && ha(a) < ESPERA_MAXIMA)) return 'em_curso'
  const feitas = analises.filter((a) => a.estado === 'feita' && ha(a) < SEMANA)
  if (demo ? feitas.some((a) => a.idioma === idioma) : feitas.length >= ANALISES_POR_SEMANA) return 'limite'
  if (analises.filter((a) => a.estado !== 'feita' && ha(a) < DIA).length >= 5) return 'falhas'
  return 'livre'
}

/** Ao abrir a página: faz sozinha a análise da semana, se ainda não há nenhuma. Depois de uma falha, só com o botão. */
export function devePedirSozinha(analises: Analise[], idioma: Idioma, demo: boolean, agora = new Date()) {
  const ha = (a: Analise) => agora.getTime() - new Date(a.criadoEm).getTime()
  if (vaga(analises, idioma, demo, agora) !== 'livre') return false
  if (analises.some((a) => a.estado !== 'feita' && ha(a) < DIA)) return false
  return !analises.some((a) => a.estado === 'feita' && ha(a) < SEMANA && (!demo || a.idioma === idioma))
}

/** Troca "{{O1}}" pelo nome da obra (a IA às vezes esquece as chavetas). */
export const comNomes = (texto: string, nomes: (string | null)[]) =>
  texto.replace(/\{\{\s*O(\d+)\s*\}\}|\bO(\d+)\b/g, (tudo, a, b) => nomes[Number(a ?? b) - 1] ?? tudo)
