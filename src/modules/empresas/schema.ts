import type { Horario } from '@/lib/horario'
import type { ParametrosSalario } from '@/modules/financeiro/schema'
/**
 * Empresa (tenant). A plataforma serve várias empresas na mesma base de dados;
 * cada linha de cada tabela tem `empresaId` e ninguém vê dados de outra empresa
 * (na app: `mesmaEmpresa`/`podeVerObra` em src/lib/permissions.ts; no Postgres: RLS
 * restritiva `empresa_id = minha_empresa()` em supabase/migrations/0005_empresas.sql).
 */
export interface Empresa {
  id: string
  nome: string
  /** Partes da app ligadas para esta empresa (ver src/lib/modulos.ts). O núcleo está sempre ligado. */
  modulos: Modulo[]
  /** Logótipo da empresa (URL público), mostrado ao lado de "FL Tracker". */
  logoUrl: string | null
  criadoEm: string
  /**
   * Planilhas Google da empresa (Apps Script em docs/planilhas/): para onde vão as horas e presenças
   * lançadas na app. Só no servidor (o segredo nunca vai para o browser).
   */
  planilhas?: { url: string; segredo: string } | null
  /** Horário (almoço, horas por dia, início do banco de horas). Sem isto: HORARIO_PADRAO (src/lib/horario.ts). */
  horario?: Partial<Horario> | null
  /** Regras de salário (subsídios, encargos, dias). Sem isto: PARAMETROS_SALARIO_PADRAO (modules/financeiro/schema.ts). */
  custos?: ParametrosSalario | null
}

/**
 * Módulos que se ligam/desligam por empresa. O núcleo (registo de tempo, obras,
 * utilizadores, equipas, tarefas, histórico) está sempre ligado.
 */
export const MODULOS = [
  'painel', // painel geral (obras em risco, notas, etc.)
  'presencas', // entrada/saída da manhã e da tarde
  'dashboard', // dashboard de horas (presente vs. lançado, por obra/pessoa/tarefa)
  'projetos', // projetos em orçamento → obra
  'financeiro', // custos, margens, análise
  'qr', // QR Codes de obras e elementos
  'elementos', // vãos/elementos da obra
  'notas', // notas classificadas
  'fotografias',
  'inteligencia', // resumos e dicas (FL Tracker Intelligence); envia números somados à IA
] as const
export type Modulo = (typeof MODULOS)[number]

/** Rastreador de tempo simples (1.ª entrega): só o essencial. */
export const MODULOS_RASTREADOR: Modulo[] = ['presencas', 'dashboard']
