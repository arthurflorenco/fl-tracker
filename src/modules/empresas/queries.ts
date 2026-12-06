import 'server-only'
import { db } from '@/lib/mock/store'
import type { Empresa } from './schema'

/** Sem a configuração das planilhas (tem um segredo): as páginas nunca precisam dela. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const publica = ({ planilhas: _p, ...e }: Empresa): Omit<Empresa, 'planilhas'> => e

export const listarEmpresas = () =>
  db()
    .empresas.map(publica)
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))
export const empresaPorId = (id: string) => {
  const e = db().empresas.find((x) => x.id === id)
  return e ? publica(e) : null
}
