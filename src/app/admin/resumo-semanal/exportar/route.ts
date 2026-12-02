import { db } from '@/lib/mock/store'
import { paraCsv, respostaCsv } from '@/lib/csv'
import { moduloLigado } from '@/lib/modulos-regra'
import { soAdmin } from '@/modules/financeiro/exportar'
import { dadosSemana } from '@/modules/tempos/dashboard'

const h2 = (min: number | null) => (min == null ? null : Math.round((min / 60) * 100) / 100)

/** CSV da semana, uma linha por pessoa e por dia (para salários). Só administração. */
export const GET = (req: Request) =>
  soAdmin((eu, { t }) => {
    if (
      !moduloLigado(
        db().empresas.find((e) => e.id === eu.empresaId),
        'dashboard',
      )
    )
      return null
    const s = dadosSemana(eu.empresaId, new URL(req.url).searchParams.get('semana'))
    const c = t.semana.csv
    const linhas = s.linhas
      .flatMap((l) =>
        l.celulas.map((cel, i) => [
          s.nomePessoa.get(l.perfilId) ?? '',
          s.dias[i],
          h2(cel.presente),
          h2(cel.lancado),
          cel.presente == null ? null : h2(Math.max(0, cel.presente - cel.lancado)),
        ]),
      )
      .filter((l) => l[2] != null || l[3])
    return respostaCsv(`semana-${s.segunda}.csv`, paraCsv([c.pessoa, c.dia, c.presente, c.lancado, c.porLancar], linhas))
  })
