import { db } from '@/lib/mock/store'
import { paraCsv, respostaCsv } from '@/lib/csv'
import { horaDe } from '@/lib/quartos'
import { moduloLigado } from '@/lib/modulos-regra'
import { soAdmin } from '@/modules/financeiro/exportar'
import { lerFiltros, registosFiltrados } from '@/modules/tempos/dashboard'

/** CSV dos registos do dashboard, com os mesmos filtros (só administração). */
export const GET = (req: Request) =>
  soAdmin((eu, { t }) => {
    const d = db()
    if (
      !moduloLigado(
        d.empresas.find((e) => e.id === eu.empresaId),
        'dashboard',
      )
    )
      return null
    const fl = lerFiltros(eu.empresaId, Object.fromEntries(new URL(req.url).searchParams))
    const nome = new Map(d.perfis.map((p) => [p.id, p.nome]))
    const obra = new Map(d.obras.map((o) => [o.id, o]))
    const linhas = registosFiltrados(eu.empresaId, fl)
      .sort((a, b) => a.inicio.localeCompare(b.inicio))
      .map((r) => [
        r.dia,
        horaDe(r.inicio),
        r.fim ? horaDe(r.fim) : null,
        Math.round(((r.duracaoMin ?? 0) / 60) * 100) / 100,
        nome.get(r.perfilId) ?? '',
        obra.get(r.obraId)?.codigo ?? '',
        obra.get(r.obraId)?.titulo ?? '',
        r.etapa,
        r.tarefa,
        r.km,
        r.vao,
        r.nota,
      ])
    const c = t.dashboard.csv
    return respostaCsv(
      `horas-${fl.de}-${fl.ate}.csv`,
      paraCsv([c.dia, c.inicio, c.fim, c.horas, c.pessoa, c.codigo, c.obra, c.etapa, c.tarefa, c.km, c.vao, c.nota], linhas),
    )
  })
