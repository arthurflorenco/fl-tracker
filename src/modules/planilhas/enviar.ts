/**
 * Envia para as planilhas da empresa (Google Sheets, via o Apps Script em docs/planilhas/) as horas e
 * as presenças lançadas na app — com as mesmas colunas das respostas dos Google Forms que a empresa já usa.
 *
 * - Só o que foi feito na app (não o histórico importado das folhas).
 * - Cada linha leva o id da app: o script atualiza a mesma linha quando o registo é corrigido.
 * - Envia só o que mudou desde o último envio (`planilhaHash`); o que falhar segue no próximo.
 * - Configuração por empresa (`empresa.planilhas`, guardada no Supabase, nunca no repositório).
 */
import { createHash } from 'node:crypto'
import { chaveDia } from '@/lib/format'
import { horaDe } from '@/lib/quartos'
import { agendarGravacao, db } from '@/lib/mock/store'
import type { Presenca } from '@/modules/presencas/schema'
import type { RegistoTempo } from '@/modules/tempos/schema'

export interface LinhaPlanilha {
  id: string
  valores: Record<string, string>
}

/** Tarefas que o formulário da empresa põe na secção "Oficina"; as restantes vão para "Montagem". */
const TAREFAS_OFICINA = ['corte', 'cnc', 'cunho', 'estruturacao', 'ferragens', 'acabamentos']
const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
export const departamentoDe = (tarefa: string) => (TAREFAS_OFICINA.includes(normal(tarefa)) ? 'Oficina' : 'Montagem')

const ANULADO = 'ANULADO NA APP'
const nota = (texto: string | null, anulado: boolean) => [anulado ? ANULADO : '', texto ?? ''].filter(Boolean).join(' · ')

/** Um registo de horas → linha da planilha "Diário de Trabalho" (colunas do formulário). */
export function linhaHoras(r: RegistoTempo, nomes: { pessoa: string; obra: string; tarefa: string }): LinhaPlanilha {
  const dep = departamentoDe(nomes.tarefa)
  const base = {
    'Carimbo de data/hora': r.criadoEm,
    Nome: nomes.pessoa,
    Data: chaveDia(r.inicio),
    departamento: dep,
  }
  const obs = nota(r.nota, !!r.arquivadoEm)
  const ini = horaDe(r.inicio)
  const fim = r.fim ? horaDe(r.fim) : ''
  const valores =
    dep === 'Oficina'
      ? {
          ...base,
          'Obra Oficina': nomes.obra,
          'Tarefa oficina': nomes.tarefa,
          'hora inicio oficina': ini,
          'Hora fim oficina': fim,
          'Vao oficina': r.vao ?? '',
          'obs oficina': obs,
        }
      : {
          ...base,
          'Obra montagem': nomes.obra,
          'Tarefa montagem': nomes.tarefa,
          'Hora inicio montagem': ini,
          'Hora fim montagem': fim,
          'obs montagem': [obs, r.km != null ? `${r.km} km` : ''].filter(Boolean).join(' · '),
        }
  return { id: r.id, valores }
}

/** Uma presença → linha da planilha "Registo de Presença". */
export function linhaPresenca(p: Presenca, pessoa: string): LinhaPlanilha {
  return {
    id: p.id,
    valores: {
      'Carimbo de data/hora': p.alteradoEm,
      nome: pessoa,
      data: p.dia,
      'entrada manha': p.entradaManha ?? '',
      'saida manha': p.saidaManha ?? '',
      'entrada tarde': p.entradaTarde ?? '',
      'saida tarde': p.saidaTarde ?? '',
    },
  }
}

/** Impressão digital do que foi enviado: muda quando qualquer coluna muda. */
export const hashDe = (l: LinhaPlanilha) => createHash('sha1').update(JSON.stringify(l.valores)).digest('hex').slice(0, 16)

type ComEnvio = { planilhaHash?: string | null; planilhaEnviadoEm?: string | null }

/** Linhas ainda por enviar (ou alteradas) de uma empresa. Função pura sobre o Db. */
export function pendentes(empresaId: string) {
  const d = db()
  const pessoa = new Map(d.perfis.map((p) => [p.id, p.nome]))
  const obra = new Map(d.obras.map((o) => [o.id, o.titulo]))
  const tarefa = new Map(d.atividades.map((a) => [a.id, a.nome]))
  const horas = d.registosTempo
    .filter((r) => r.empresaId === empresaId && r.origem !== 'importacao' && r.fim)
    .map((r) => ({
      registo: r as RegistoTempo & ComEnvio,
      linha: linhaHoras(r, {
        pessoa: pessoa.get(r.perfilId) ?? '',
        obra: obra.get(r.obraId) ?? '',
        tarefa: (r.atividadeId && tarefa.get(r.atividadeId)) || 'Outros',
      }),
    }))
  const presencas = d.presencas
    .filter((p) => p.empresaId === empresaId && p.origem !== 'importacao')
    .map((p) => ({ registo: p as Presenca & ComEnvio, linha: linhaPresenca(p, pessoa.get(p.perfilId) ?? '') }))
  const porEnviar = <T extends { registo: ComEnvio; linha: LinhaPlanilha }>(l: T[]) =>
    l.filter((x) => x.registo.planilhaHash !== hashDe(x.linha))
  return { horas: porEnviar(horas), presencas: porEnviar(presencas) }
}

async function enviar(url: string, segredo: string, folha: 'horas' | 'presenca', linhas: LinhaPlanilha[]) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // o Apps Script lê o corpo como texto
    body: JSON.stringify({ segredo, folha, linhas }),
    redirect: 'follow',
  })
  const j = (await r.json().catch(() => null)) as { ok?: boolean; erro?: string } | null
  if (!r.ok || !j?.ok) throw new Error(`Planilha (${folha}): ${j?.erro ?? r.status}`)
}

/** Envia o que falta para as planilhas da empresa. Devolve quantas linhas foram enviadas. */
export async function sincronizarPlanilhas(empresaId: string): Promise<number> {
  const cfg = db().empresas.find((e) => e.id === empresaId)?.planilhas
  if (!cfg?.url || !cfg.segredo) return 0
  const { horas, presencas } = pendentes(empresaId)
  let n = 0
  for (const [folha, lista] of [
    ['horas', horas],
    ['presenca', presencas],
  ] as const) {
    if (!lista.length) continue
    await enviar(
      cfg.url,
      cfg.segredo,
      folha,
      lista.map((x) => x.linha),
    )
    const agora = new Date().toISOString()
    for (const x of lista) Object.assign(x.registo, { planilhaHash: hashDe(x.linha), planilhaEnviadoEm: agora })
    n += lista.length
  }
  if (n) await agendarGravacao()
  return n
}
