import type { Area } from '@/lib/permissions'
import type { Dicionario } from '@/i18n'
import type { Modulo } from '@/modules/empresas/schema'

/**
 * Navegação. Pós-venda e portal do cliente não aparecem (Fase 2).
 * `modulo`: a entrada só aparece se a empresa tiver esse módulo ligado (src/lib/modulos.ts).
 */
export const NAV: { area: Area; href: string; label: keyof Dicionario['nav']; icone: string; principal?: boolean; modulo?: Modulo }[] = [
  { area: 'painel', href: '/admin', label: 'painel', icone: 'painel', principal: true, modulo: 'painel' },
  { area: 'registar', href: '/admin/registar', label: 'registar', icone: 'registar', principal: true },
  { area: 'presenca', href: '/admin/presenca', label: 'presenca', icone: 'presenca', principal: true, modulo: 'presencas' },
  { area: 'horas', href: '/admin/horas', label: 'bancoHoras', icone: 'horas', principal: true, modulo: 'presencas' },
  { area: 'dashboard', href: '/admin/dashboard', label: 'dashboard', icone: 'dashboard', principal: true, modulo: 'dashboard' },
  { area: 'semana', href: '/admin/resumo-semanal', label: 'semana', icone: 'semana', modulo: 'dashboard' },
  { area: 'obras', href: '/admin/obras', label: 'obras', icone: 'obras', principal: true },
  { area: 'projetos', href: '/admin/projetos', label: 'projetos', icone: 'projetos', principal: true, modulo: 'projetos' },
  { area: 'analise', href: '/admin/analise', label: 'analise', icone: 'analise', modulo: 'financeiro' },
  { area: 'utilizadores', href: '/admin/utilizadores', label: 'utilizadores', icone: 'utilizadores' },
  { area: 'equipas', href: '/admin/equipas', label: 'equipas', icone: 'equipas' },
  { area: 'definicoes', href: '/admin/definicoes/etapas', label: 'definicoes', icone: 'definicoes' },
  { area: 'historico', href: '/admin/historico', label: 'historico', icone: 'historico' },
]
