/**
 * Envia para o Supabase (tabela dados_app, migração 0009) os dados limpos de uma empresa
 * (pasta gerada por scripts/importar/limpar.ts), com os ids estáveis de src/lib/mock/dados-locais.ts.
 *
 *   npx vite-node --config vitest.config.ts scripts/supabase/enviar-dados.ts -- \
 *     --pasta ../dados-empresa --empresa empresa --nome "Nome" --admins "Nome Admin" --ate 2026-12-08 [--convite "Nome Admin"]
 *
 * - Só ACRESCENTA: o que já existe no Supabase (mesmo id) fica como está. Pode correr de novo
 *   sem estragar o que foi alterado na app (ex.: contas, obras concluídas).
 * - Com --convite, cria um link de convite (uso único, 7 dias) para essa pessoa e mostra o caminho.
 * Lê .env.local (URL e chave secreta). Nunca imprime chaves.
 */
import { randomBytes } from 'node:crypto'
import { parseArgs } from 'node:util'
import { createClient } from '@supabase/supabase-js'
import { juntarDadosLocais } from '../../src/lib/mock/dados-locais'
import { alteracoes, dbVazia } from '../../src/lib/mock/supabase-loja'
import { CONVITE_DIAS } from '../../src/modules/utilizadores/schema'

process.loadEnvFile('.env.local')
const { values: a } = parseArgs({
  args: process.argv.slice(2).filter((x) => x !== '--'),
  options: {
    pasta: { type: 'string' },
    empresa: { type: 'string' },
    nome: { type: 'string' },
    admins: { type: 'string', default: '' },
    ate: { type: 'string' },
    logo: { type: 'string' },
    convite: { type: 'string' },
  },
})
if (!a.pasta || !a.empresa || !a.nome || !a.ate) {
  console.error('Faltam --pasta, --empresa, --nome e --ate.')
  process.exit(1)
}
Object.assign(process.env, {
  DADOS_LOCAIS: a.pasta,
  DADOS_LOCAIS_EMPRESA_ID: a.empresa,
  DADOS_LOCAIS_NOME: a.nome,
  DADOS_LOCAIS_ADMINS: a.admins,
  DADOS_LOCAIS_ATE: a.ate,
  DADOS_LOCAIS_LOGO: a.logo ?? '',
})

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !chave) throw new Error('Falta NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY no .env.local.')
const sb = createClient(url, chave, { auth: { persistSession: false } })

const dados = juntarDadosLocais(dbVazia())
if (dados.empresas.length !== 1) throw new Error('Não foram encontrados dados em ' + a.pasta)

let token: string | null = null
if (a.convite) {
  const p = dados.perfis.find((x) => x.nome.toLowerCase() === a.convite!.toLowerCase())
  if (!p) throw new Error(`Pessoa "${a.convite}" não encontrada.`)
  // Só se a pessoa ainda não existir no Supabase (senão, o convite faz-se na app).
  const { data } = await sb.from('dados_app').select('id').eq('tabela', 'perfis').eq('id', p.id).maybeSingle()
  if (data) console.warn(`${p.nome} já existe no Supabase: crie o convite na app (Utilizadores).`)
  else {
    token = randomBytes(24).toString('base64url')
    Object.assign(p, { conviteToken: token, conviteExpiraEm: new Date(Date.now() + CONVITE_DIAS * 86_400_000).toISOString() })
  }
}

const linhas = alteracoes(dados, new Map())
let enviadas = 0
for (let i = 0; i < linhas.length; i += 500) {
  const bloco = linhas.slice(i, i + 500).map(({ tabela, id, empresa_id, dados }) => ({ tabela, id, empresa_id, dados }))
  const { error } = await sb.from('dados_app').upsert(bloco, { onConflict: 'tabela,id', ignoreDuplicates: true })
  if (error) throw new Error(`Supabase: ${error.message}`)
  enviadas += bloco.length
}

const contar = async (tabela: string) =>
  (await sb.from('dados_app').select('*', { count: 'exact', head: true }).eq('empresa_id', a.empresa!).eq('tabela', tabela)).count
console.log(`Enviadas ${enviadas} linhas (as que já existiam ficaram iguais). No Supabase, empresa "${a.empresa}":`)
for (const t of ['perfis', 'obras', 'registosTempo', 'presencas']) console.log(`  ${t.padEnd(14)} ${await contar(t)}`)
if (token) console.log(`\nConvite: /convite/${token}  (juntar ao endereço do site; uso único, ${CONVITE_DIAS} dias)`)
