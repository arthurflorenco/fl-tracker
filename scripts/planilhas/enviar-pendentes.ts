/**
 * Envia já para as planilhas da empresa o que foi lançado na app e ainda lá não está
 * (o mesmo que a app faz sozinha a cada gravação — útil logo depois de ligar o Apps Script).
 *
 *   npx vite-node --config vitest.config.ts scripts/planilhas/enviar-pendentes.ts -- --empresa empresa
 *
 * Lê .env.local; usa o Supabase (FL_ARMAZENAMENTO=supabase). Nunca imprime chaves.
 */
import { parseArgs } from 'node:util'

process.loadEnvFile('.env.local')
process.env.FL_ARMAZENAMENTO = 'supabase'
const { values: a } = parseArgs({ args: process.argv.slice(2).filter((x) => x !== '--'), options: { empresa: { type: 'string' } } })
if (!a.empresa) throw new Error('Falta --empresa.')

const { sincronizarDb } = await import('../../src/lib/mock/store')
const { pendentes, sincronizarPlanilhas } = await import('../../src/modules/planilhas/enviar')
await sincronizarDb()
const p = pendentes(a.empresa)
console.log(`Por enviar: ${p.horas.length} horas, ${p.presencas.length} presenças.`)
const n = await sincronizarPlanilhas(a.empresa)
console.log(`Enviadas ${n} linhas para as planilhas.`)
