import type { Area } from '@/lib/permissions'
import type { Dicionario } from '@/i18n'
import type { Modulo } from '@/modules/empresas/schema'

/**
 * Navegação. Pós-venda e portal do cliente não aparecem (Fase 2).
 * `modulo`: a entrada só aparece se a empresa tiver esse módulo ligado (src/lib/modulos.ts).
 * `grupo`: secção do menu. Na barra de baixo do telemóvel, `registar` fica ao centro e à volta os primeiros `barra` que a pessoa pode ver.
 */
export const GRUPOS = ['dia', 'gestao', 'empresa'] as const
export type Grupo = (typeof GRUPOS)[number]

export const NAV: {
  area: Area
  href: string
  label:
    | 'painel'
    | 'obras'
    | 'registar'
    | 'projetos'
    | 'analise'
    | 'dashboard'
    | 'presenca'
    | 'bancoHoras'
    | 'semana'
    | 'inteligencia'
    | 'utilizadores'
    | 'equipas'
    | 'definicoes'
    | 'historico'
  icone: string
  grupo: Grupo
  barra?: keyof Dicionario['nav']['curto']
  modulo?: Modulo
}[] = [
  { area: 'painel', href: '/admin', label: 'painel', icone: 'painel', grupo: 'dia', barra: 'painel', modulo: 'painel' },
  { area: 'obras', href: '/admin/obras', label: 'obras', icone: 'obras', grupo: 'dia', barra: 'obras' },
  { area: 'registar', href: '/admin/registar', label: 'registar', icone: 'registar', grupo: 'dia', barra: 'registar' },
  { area: 'presenca', href: '/admin/presenca', label: 'presenca', icone: 'presenca', grupo: 'dia', barra: 'presenca', modulo: 'presencas' },
  { area: 'horas', href: '/admin/horas', label: 'bancoHoras', icone: 'horas', grupo: 'dia', barra: 'bancoHoras', modulo: 'presencas' },
  {
    area: 'inteligencia',
    href: '/admin/inteligencia',
    label: 'inteligencia',
    icone: 'inteligencia',
    grupo: 'gestao',
    modulo: 'inteligencia',
  },
  { area: 'dashboard', href: '/admin/dashboard', label: 'dashboard', icone: 'dashboard', grupo: 'gestao', modulo: 'dashboard' },
  { area: 'semana', href: '/admin/resumo-semanal', label: 'semana', icone: 'semana', grupo: 'gestao', modulo: 'dashboard' },
  { area: 'projetos', href: '/admin/projetos', label: 'projetos', icone: 'projetos', grupo: 'gestao', modulo: 'projetos' },
  { area: 'analise', href: '/admin/analise', label: 'analise', icone: 'analise', grupo: 'gestao', modulo: 'financeiro' },
  { area: 'utilizadores', href: '/admin/utilizadores', label: 'utilizadores', icone: 'utilizadores', grupo: 'empresa' },
  { area: 'equipas', href: '/admin/equipas', label: 'equipas', icone: 'equipas', grupo: 'empresa' },
  { area: 'definicoes', href: '/admin/definicoes/etapas', label: 'definicoes', icone: 'definicoes', grupo: 'empresa' },
  { area: 'historico', href: '/admin/historico', label: 'historico', icone: 'historico', grupo: 'empresa' },
]
