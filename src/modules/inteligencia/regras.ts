/**
 * "Para tratar agora": avisos calculados pela app, sem IA e sem custo (funções puras, testadas).
 * Cada aviso diz o que se passa com um número e abre a página onde se resolve.
 */
import type { DadosEmpresa, DadosObra } from './dados'

export type Aviso = { obraId: string; titulo: string } & (
  | { tipo: 'prejuizo'; valor: number }
  | { tipo: 'etapaExcedida'; etapa: string; horas: number; previstas: number }
  | { tipo: 'prazo'; dias: number }
  | { tipo: 'parada'; dias: number }
  | { tipo: 'problemas'; n: number }
  | { tipo: 'semValor' }
)
export type AvisoGeral =
  | { tipo: 'horasPorLancar'; minutos: number }
  | { tipo: 'orcamentos'; n: number; dias: number }
  | { tipo: 'semCusto'; n: number }
  /** Muitas obras com o mesmo aviso: uma linha em vez de uma por obra. */
  | { tipo: 'paradas'; n: number }
  | { tipo: 'semValores'; n: number }

/** Dias sem ninguém registar horas a partir dos quais uma obra em curso conta como parada. */
export const DIAS_PARADA = 10
/** Dias de uma proposta sem resposta a partir dos quais vale a pena ligar ao cliente. */
export const DIAS_PROPOSTA = 7
/** Acima disto, os avisos menos graves (parada, sem valor) juntam-se numa linha só. */
export const MAX_IGUAIS = 3

/** O mais grave de cada obra (um aviso por obra, para a lista ficar curta). */
function avisoDaObra(o: DadosObra): Aviso | null {
  const base = { obraId: o.id, titulo: o.titulo }
  if (o.dinheiro?.margemProjetada != null && o.dinheiro.margemProjetada < 0)
    return { ...base, tipo: 'prejuizo', valor: -o.dinheiro.margemProjetada }
  if (o.diasAtraso > 0) return { ...base, tipo: 'prazo', dias: o.diasAtraso }
  const pior = o.etapas
    .filter((e) => !e.concluida && e.previstas && e.horas > e.previstas)
    .sort((a, b) => b.horas / b.previstas! - a.horas / a.previstas!)[0]
  if (pior) return { ...base, tipo: 'etapaExcedida', etapa: pior.nome, horas: pior.horas, previstas: pior.previstas! }
  if (o.problemas > 0) return { ...base, tipo: 'problemas', n: o.problemas }
  if (o.diasSemHoras != null && o.diasSemHoras >= DIAS_PARADA) return { ...base, tipo: 'parada', dias: o.diasSemHoras }
  if (o.dinheiro && o.dinheiro.valor == null) return { ...base, tipo: 'semValor' }
  return null
}

const GRAVIDADE: Aviso['tipo'][] = ['prejuizo', 'prazo', 'etapaExcedida', 'problemas', 'parada', 'semValor']

export function avisos(d: DadosEmpresa): { obras: Aviso[]; gerais: AvisoGeral[] } {
  const todas = d.obras
    .map(avisoDaObra)
    .filter((a) => a != null)
    .sort((a, b) => GRAVIDADE.indexOf(a.tipo) - GRAVIDADE.indexOf(b.tipo))
  const quantas = (tipo: Aviso['tipo']) => todas.filter((a) => a.tipo === tipo).length
  const paradas = quantas('parada')
  const semValores = quantas('semValor')
  const obras = todas.filter((a) => !(a.tipo === 'parada' && paradas > MAX_IGUAIS) && !(a.tipo === 'semValor' && semValores > MAX_IGUAIS))
  const gerais: AvisoGeral[] = []
  if (d.semana.porLancar >= 60) gerais.push({ tipo: 'horasPorLancar', minutos: d.semana.porLancar })
  if (d.propostas && d.propostas.semResposta > 0)
    gerais.push({ tipo: 'orcamentos', n: d.propostas.semResposta, dias: d.propostas.diasMaisAntiga })
  if (paradas > MAX_IGUAIS) gerais.push({ tipo: 'paradas', n: paradas })
  if (semValores > MAX_IGUAIS) gerais.push({ tipo: 'semValores', n: semValores })
  if (d.pessoasSemCusto) gerais.push({ tipo: 'semCusto', n: d.pessoasSemCusto })
  return { obras, gerais }
}
