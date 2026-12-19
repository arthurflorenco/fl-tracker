import { paraCsv, respostaCsv } from '@/lib/csv'
import { chaveDia } from '@/lib/format'
import { soAdmin } from '@/modules/financeiro/exportar'
import { bancoDaEquipa } from '@/modules/horas/queries'

const h2 = (min: number) => Math.round((min / 60) * 100) / 100

/** CSV do banco de horas de um mês: uma linha por pessoa (para salários). Só administração. */
export const GET = (req: Request) =>
  soAdmin((eu, { t }) => {
    const hoje = chaveDia(new Date())
    const pedido = new URL(req.url).searchParams.get('mes')
    const mes = pedido && /^\d{4}-\d{2}$/.test(pedido) ? pedido : hoje.slice(0, 7)
    const c = t.horas.csv
    const linhas = bancoDaEquipa(eu.empresaId, mes, hoje).map((l) => [
      l.perfil.nome,
      mes,
      h2(l.trabalhados),
      h2(l.extra),
      h2(l.emFalta),
      h2(l.usadas),
      h2(l.saldo),
    ])
    return respostaCsv(
      `banco-de-horas-${mes}.csv`,
      paraCsv([c.pessoa, c.mes, c.trabalhadas, c.extra, c.emFalta, c.usadas, c.saldo], linhas),
    )
  })
