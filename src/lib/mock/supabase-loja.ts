/**
 * Ponte de lançamento: guarda o modelo da app (Db) no Supabase, na tabela `dados_app`
 * (migração 0009), uma linha por registo: (tabela, id) → dados em JSON.
 *
 * - `carregarAlteracoes`: traz só as linhas com `versao` maior do que a última vista
 *   (na primeira vez, tudo). Barato quando nada mudou: uma consulta que devolve 0 linhas.
 * - `gravarAlteracoes`: compara cada registo com a "fotografia" do que já está no Supabase
 *   e grava só os novos/alterados. Ninguém apaga (regra do projeto), por isso não há deletes.
 *
 * Só corre no servidor, com a chave secreta (a tabela não tem políticas RLS: anon e
 * authenticated não a veem). Ativa com FL_ARMAZENAMENTO=supabase.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Db } from './store'

export const usaSupabase = () => process.env.FL_ARMAZENAMENTO === 'supabase'

export const TABELAS = [
  'empresas',
  'equipas',
  'perfis',
  'clientes',
  'projetos',
  'obras',
  'obraEquipas',
  'obraResponsaveis',
  'etapasModelo',
  'atividades',
  'obraEtapas',
  'elementos',
  'registosTempo',
  'notas',
  'fotografias',
  'historico',
  'custosHora',
  'custosDiretos',
  'obraMovimentos',
  'presencas',
  'movimentosHoras',
  'analises',
] as const satisfies readonly (keyof Db)[]
type Tabela = (typeof TABELAS)[number]

export const dbVazia = () => Object.fromEntries(TABELAS.map((t) => [t, []])) as unknown as Db

type Registo = Record<string, unknown>
/** Chave de cada registo. obraEquipas não tem `id`: usa o par obra:equipa. */
export const idDe = (tabela: Tabela, r: Registo) => (tabela === 'obraEquipas' ? `${r.obraId}:${r.equipaId}` : String(r.id))
/** As listas do Db vistas como registos genéricos (a ponte não conhece os tipos de cada tabela). */
const lista = (dados: Db, t: Tabela) => dados[t] as unknown as Registo[]
const empresaDe = (tabela: Tabela, r: Registo) => String(tabela === 'empresas' ? r.id : (r.empresaId ?? ''))

const s = globalThis as unknown as {
  __sbCliente?: SupabaseClient
  __sbVersao?: number
  __sbFoto?: Map<string, string>
}

/** Cliente com a chave secreta (só no servidor). Também usado pelas fotografias (lib/fotos-loja.ts). */
export async function cliente(): Promise<SupabaseClient> {
  if (s.__sbCliente) return s.__sbCliente
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !chave) throw new Error('FL_ARMAZENAMENTO=supabase sem NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY.')
  const { createClient } = await import('@supabase/supabase-js')
  s.__sbCliente = createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } })
  return s.__sbCliente
}

const foto = () => (s.__sbFoto ??= new Map())
const chave = (tabela: string, id: string) => `${tabela}|${id}`

/** Esquece o que foi carregado: o próximo pedido volta a ler tudo do Supabase. */
export function esquecerCarregado() {
  s.__sbVersao = undefined
  s.__sbFoto = undefined
}

type Linha = { tabela: Tabela; id: string; dados: Registo; versao: number }
const PAGINA = 1000
/** Arranque a frio: as linhas lêem-se em tantos intervalos de versão, em paralelo. */
const INTERVALOS = 6

/** Linhas com versão em ]de, ate] (ou > de, sem limite), página a página. */
async function lerIntervalo(de: number, ate: number | null): Promise<Linha[]> {
  const sb = await cliente()
  const out: Linha[] = []
  let ultima = de
  for (;;) {
    let q = sb.from('dados_app').select('tabela, id, dados, versao').gt('versao', ultima)
    if (ate != null) q = q.lte('versao', ate)
    const { data, error } = await q.order('versao').limit(PAGINA)
    if (error) throw new Error(`Supabase (ler): ${error.message}`)
    const linhas = data as Linha[]
    for (const l of linhas) ultima = Math.max(ultima, Number(l.versao))
    out.push(...linhas)
    if (linhas.length < PAGINA) return out
  }
}

/**
 * Aplica ao Db as linhas que mudaram no Supabase desde a última vez. Devolve quantas.
 * Arranque a frio (nada carregado): lê a versão mais alta e divide [0, máx] em intervalos lidos em
 * paralelo — uma linha alterada durante a leitura sobe acima do máximo e vem na consulta seguinte.
 */
export async function carregarAlteracoes(dados: Db): Promise<number> {
  const desde = s.__sbVersao ?? 0
  let linhas: Linha[]
  let ultima = desde
  if (desde === 0) {
    const sb = await cliente()
    const { data, error } = await sb.from('dados_app').select('versao').order('versao', { ascending: false }).limit(1)
    if (error) throw new Error(`Supabase (ler): ${error.message}`)
    const max = Number((data as { versao: number }[])[0]?.versao ?? 0)
    const passo = Math.ceil(max / INTERVALOS)
    const partes = await Promise.all(
      Array.from({ length: INTERVALOS }, (_, i) => lerIntervalo(i * passo, i === INTERVALOS - 1 ? max : (i + 1) * passo)),
    )
    linhas = partes.flat()
    ultima = max
  } else linhas = await lerIntervalo(desde, null)

  const indices = new Map<Tabela, Map<string, number>>()
  const indice = (t: Tabela) => {
    let m = indices.get(t)
    if (!m) {
      m = new Map(lista(dados, t).map((r, i) => [idDe(t, r), i]))
      indices.set(t, m)
    }
    return m
  }
  let total = 0
  for (const l of linhas) {
    ultima = Math.max(ultima, Number(l.versao))
    if (!TABELAS.includes(l.tabela)) continue
    const registos = lista(dados, l.tabela)
    const m = indice(l.tabela)
    const i = m.get(l.id)
    if (i === undefined) {
      m.set(l.id, registos.length)
      registos.push(l.dados)
    } else registos[i] = l.dados
    foto().set(chave(l.tabela, l.id), JSON.stringify(l.dados))
    total++
  }
  s.__sbVersao = ultima
  // O histórico mostra-se do mais recente para o mais antigo (como em registarHistorico).
  if (total) dados.historico.sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
  return total
}

/** Linhas novas ou alteradas desde a última fotografia (função pura, testada). */
export function alteracoes(dados: Db, fotografia: Map<string, string>) {
  const linhas: { tabela: Tabela; id: string; empresa_id: string; dados: Registo; json: string }[] = []
  for (const t of TABELAS)
    for (const r of lista(dados, t)) {
      const id = idDe(t, r)
      const json = JSON.stringify(r)
      if (fotografia.get(chave(t, id)) !== json) linhas.push({ tabela: t, id, empresa_id: empresaDe(t, r), dados: r, json })
    }
  return linhas
}

/** Grava no Supabase o que mudou. Tenta 3 vezes; se falhar, a próxima leitura recarrega tudo. */
export async function gravarAlteracoes(dados: Db): Promise<number> {
  const linhas = alteracoes(dados, foto())
  if (!linhas.length) return 0
  const sb = await cliente()
  for (let i = 0; i < linhas.length; i += 500) {
    const bloco = linhas.slice(i, i + 500)
    let erro: string | null = null
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      const { error } = await sb
        .from('dados_app')
        .upsert(bloco.map(({ tabela, id, empresa_id, dados }) => ({ tabela, id, empresa_id, dados })))
      erro = error?.message ?? null
      if (!erro) break
      await new Promise((r) => setTimeout(r, 300 * (tentativa + 1)))
    }
    if (erro) {
      esquecerCarregado()
      throw new Error(`Supabase (gravar): ${erro}`)
    }
    for (const l of bloco) foto().set(chave(l.tabela, l.id), l.json)
  }
  return linhas.length
}
