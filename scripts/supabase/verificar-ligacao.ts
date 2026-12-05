/**
 * Confirma a ligação ao Supabase e mostra a diferença entre as duas chaves (nunca imprime as chaves).
 *
 *   node --env-file=.env.local --experimental-strip-types --no-warnings scripts/supabase/verificar-ligacao.ts
 *
 * - Chave secreta (service role): passa por cima da RLS → vê tudo. Só para o servidor.
 * - Chave pública (anon/publishable) sem login: a RLS bloqueia → não vê nada.
 */
import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const publica = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const secreta = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !publica || !secreta) {
  console.error('Faltam variáveis no .env.local:', { url: !!url, publica: !!publica, secreta: !!secreta })
  process.exit(1)
}

const semSessao = { auth: { persistSession: false } }
const admin = createClient(url, secreta, semSessao)
const anonimo = createClient(url, publica, semSessao)

console.log(`Projeto: ${new URL(url).host}\n`)
console.log('Com a chave SECRETA (ignora a RLS):')
for (const tabela of ['empresas', 'etapas_modelo', 'perfis', 'obras', 'registos_tempo', 'presencas']) {
  const { count, error } = await admin.from(tabela).select('*', { count: 'exact', head: true })
  console.log(`  ${tabela.padEnd(15)} ${error ? `erro: ${error.message}` : `${count} linhas`}`)
}

console.log('\nCom a chave PÚBLICA, sem login (a RLS decide):')
for (const tabela of ['empresas', 'etapas_modelo']) {
  const { data, error } = await anonimo.from(tabela).select('*').limit(5)
  console.log(`  ${tabela.padEnd(15)} ${error ? `bloqueado (${error.message})` : `${data.length} linhas visíveis`}`)
}
