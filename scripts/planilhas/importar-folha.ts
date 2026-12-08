/**
 * Traz para a app o que está nas planilhas e ainda não está na app (sem duplicar — ver
 * src/lib/importar/fundir.ts). Usa a pasta gerada por scripts/importar/limpar.ts (FORA do repositório).
 *
 *   npx vite-node --config vitest.config.ts scripts/planilhas/importar-folha.ts -- \
 *     --pasta ../dados-empresa/sync-AAAAMMDD --empresa empresa --nome "Nome" --admins "Nome Admin" [--enviar]
 *
 * Sem --enviar só mostra o que faria (nada é gravado). Com --enviar, só ACRESCENTA.
 * Lê .env.local (URL e chave secreta). Nunca imprime chaves nem dados pessoais além de contagens.
 */
import { parseArgs } from 'node:util'
import { createClient } from '@supabase/supabase-js'
import { juntarDadosLocais } from '../../src/lib/mock/dados-locais'
import { dbVazia } from '../../src/lib/mock/supabase-loja'
import { fundir, type Existentes } from '../../src/lib/importar/fundir'

process.loadEnvFile('.env.local')
const { values: a } = parseArgs({
  args: process.argv.slice(2).filter((x) => x !== '--'),
  options: {
    pasta: { type: 'string' },
    empresa: { type: 'string' },
    nome: { type: 'string' },
    admins: { type: 'string', default: '' },
    enviar: { type: 'boolean', default: false },
  },
})
if (!a.pasta || !a.empresa || !a.nome) {
  console.error('Faltam --pasta, --empresa e --nome.')
  process.exit(1)
}
Object.assign(process.env, {
  DADOS_LOCAIS: a.pasta,
  DADOS_LOCAIS_EMPRESA_ID: a.empresa,
  DADOS_LOCAIS_NOME: a.nome,
  DADOS_LOCAIS_ADMINS: a.admins,
  DADOS_LOCAIS_ATE: new Date().toISOString().slice(0, 10),
})
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })

async function todos<T>(tabela: string): Promise<T[]> {
  const out: T[] = []
  for (let de = 0; ; de += 1000) {
    const { data, error } = await sb
      .from('dados_app')
      .select('dados')
      .eq('empresa_id', a.empresa!)
      .eq('tabela', tabela)
      .range(de, de + 999)
    if (error) throw new Error(`Supabase: ${error.message}`)
    out.push(...data.map((d) => d.dados as T))
    if (data.length < 1000) return out
  }
}

const novo = juntarDadosLocais(dbVazia())
const [perfis, obras, obraEtapas, registos, presencas] = await Promise.all([
  todos<Existentes['perfis'][number]>('perfis'),
  todos<Existentes['obras'][number]>('obras'),
  todos<Existentes['obraEtapas'][number]>('obraEtapas'),
  todos<Existentes['registos'][number]>('registosTempo'),
  todos<Existentes['presencas'][number]>('presencas'),
])
const r = fundir(novo, { perfis, obras, obraEtapas, registos, presencas }, a.empresa)
const horas = r.registosTempo.reduce((s, x) => s + (x.duracaoMin ?? 0), 0) / 60
console.log(`Na folha: ${novo.registosTempo.length} registos, ${novo.presencas.length} presenças.`)
console.log(
  `A acrescentar: ${r.registosTempo.length} registos (${horas.toFixed(1)} h), ${r.presencas.length} presenças, ` +
    `${r.perfis.length} pessoas novas, ${r.obras.length} obras novas.`,
)
console.log(`De fora: ${JSON.stringify(r.fora)}`)
if (r.registosTempo.length) {
  const dias = r.registosTempo.map((x) => x.inicio.slice(0, 10)).sort()
  console.log(`Horas novas de ${dias[0]} a ${dias.at(-1)}.`)
}

if (!a.enviar) {
  console.log('\n(simulação — nada foi gravado; correr com --enviar para acrescentar)')
  process.exit(0)
}
const linhas = (
  [
    ['perfis', r.perfis],
    ['clientes', r.clientes],
    ['projetos', r.projetos],
    ['obras', r.obras],
    ['obraEquipas', r.obraEquipas],
    ['obraEtapas', r.obraEtapas],
    ['registosTempo', r.registosTempo],
    ['presencas', r.presencas],
  ] as const
).flatMap(([tabela, lista]) =>
  (lista as { id?: string; obraId?: string; equipaId?: string }[]).map((x) => ({
    tabela,
    id: tabela === 'obraEquipas' ? `${x.obraId}:${x.equipaId}` : x.id!,
    empresa_id: a.empresa!,
    dados: x,
  })),
)
for (let i = 0; i < linhas.length; i += 500) {
  const { error } = await sb.from('dados_app').upsert(linhas.slice(i, i + 500), { onConflict: 'tabela,id', ignoreDuplicates: true })
  if (error) throw new Error(`Supabase: ${error.message}`)
}
console.log(`\nEnviadas ${linhas.length} linhas (só acrescentadas).`)
