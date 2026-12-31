import { z } from 'zod'

/**
 * Dados financeiros: só a administração vê e altera (UI, ações e RLS).
 * Nunca entram na vista do cliente (`vistaCliente`).
 */

/**
 * O que a empresa paga além do salário base. Define-se uma vez por empresa (`Empresa.custos`);
 * por pessoa só se escreve o salário mensal. Valores por defeito: Portugal.
 */
export interface ParametrosSalario {
  /** Salários por ano (14 = com subsídios de férias e de Natal). */
  meses: number
  /** Segurança social a cargo da empresa, em % do salário bruto. */
  encargosPct: number
  /** Subsídio de alimentação por dia trabalhado (€). */
  alimentacaoDia: number
  /** Outros custos por pessoa e por mês: seguro, telemóvel, viatura… (€). */
  outrosMes: number
  /** Dias trabalhados por ano (sem fins de semana, férias e feriados). */
  diasAno: number
  horasSemana: number
}
export const PARAMETROS_SALARIO_PADRAO: ParametrosSalario = {
  meses: 14,
  encargosPct: 23.75,
  alimentacaoDia: 6,
  outrosMes: 0,
  diasAno: 225,
  horasSemana: 40,
}

/** Salário mensal bruto e as regras da empresa no momento em que foi gravado. */
export interface Salario extends ParametrosSalario {
  mensal: number
}

/** Dinheiro da obra além do valor contratado: trabalhos a mais (somam ao valor) e pagamentos recebidos do cliente. */
export const TIPOS_MOVIMENTO = ['extra', 'pagamento'] as const
export type TipoMovimento = (typeof TIPOS_MOVIMENTO)[number]
export interface ObraMovimento {
  id: string
  empresaId: string
  obraId: string
  tipo: TipoMovimento
  valor: number
  /** Opcional (pode ficar vazia). */
  descricao: string
  /** "AAAA-MM-DD" */
  data: string
  autorId: string
  criadoEm: string
  arquivadoEm: string | null
}

/** Custo/hora de uma pessoa a partir de uma data. O valor em vigor é o último com `desde` <= data do registo. */
export interface CustoHora {
  id: string
  /** Empresa dona do registo (multi-empresa: cada empresa só vê os seus dados). */
  empresaId: string
  perfilId: string
  /** € por hora (custo para a empresa). */
  valor: number
  /** Salário de que saiu o `valor` (null/ausente: o custo/hora foi escrito à mão). */
  salario?: Salario | null
  /** "AAAA-MM-DD" (dia em Lisboa). */
  desde: string
  criadoEm: string
  autorId: string
}

export const TIPOS_CUSTO = ['materiais', 'vidro', 'acessorios', 'transporte', 'subempreitada', 'outros'] as const
export type TipoCusto = (typeof TIPOS_CUSTO)[number]

export const TIPO_CUSTO_LABEL: Record<TipoCusto, string> = {
  materiais: 'Perfis e materiais',
  vidro: 'Vidro',
  acessorios: 'Ferragens e acessórios',
  transporte: 'Transporte',
  subempreitada: 'Subempreitada',
  outros: 'Outros',
}

/** Custo direto lançado na obra (registo leve; não é o módulo de compras). */
export interface CustoDireto {
  id: string
  /** Empresa dona do registo (multi-empresa: cada empresa só vê os seus dados). */
  empresaId: string
  obraId: string
  tipo: TipoCusto
  descricao: string
  valor: number
  /** "AAAA-MM-DD" */
  data: string
  autorId: string
  criadoEm: string
  arquivadoEm: string | null
}

const euros = (msg: string) =>
  z.preprocess(
    (v) => (typeof v === 'string' ? (lerEuros(v) ?? NaN) : v),
    z.number({ error: msg }).finite(msg).nonnegative('O valor não pode ser negativo.'),
  )

const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.')

export const definirCustoHoraSchema = z.object({
  perfilId: z.string().min(1),
  valor: euros('Indique o custo por hora.').refine((v) => v > 0 && v < 500, 'Valor fora do normal (0–500 €/h).'),
  desde: dia,
})

export const lancarCustoSchema = z.object({
  obraId: z.string().min(1),
  tipo: z.enum(TIPOS_CUSTO),
  descricao: z.string().trim().max(200).default(''),
  valor: euros('Indique o valor.').refine((v) => v > 0, 'Indique o valor.'),
  data: dia,
})

export const lancarMovimentoSchema = z.object({
  obraId: z.string().min(1),
  tipo: z.enum(TIPOS_MOVIMENTO),
  valor: euros('Indique o valor.').refine((v) => v > 0, 'Indique o valor.'),
  descricao: z.string().trim().max(200).default(''),
  data: dia,
})

const numero = (min: number, max: number) =>
  z.preprocess(
    (v) => (typeof v === 'string' ? (v.trim() === '' ? NaN : Number(v.replace(/\s/g, '').replace(',', '.'))) : v),
    z.number({ error: 'Valor inválido.' }).min(min, 'Valor inválido.').max(max, 'Valor inválido.'),
  )
export const parametrosSalarioSchema = z.object({
  meses: numero(12, 16),
  encargosPct: numero(0, 100),
  alimentacaoDia: numero(0, 100),
  outrosMes: numero(0, 10000),
  diasAno: numero(100, 366),
  horasSemana: numero(1, 60),
})

/**
 * Lista "Valores": campos `s_<perfilId>` (salário mensal) e `v_<obraId>` (valor da obra) num só formulário.
 * Vazio = não mexer (nunca apaga um valor).
 */
export function lerValores(form: Record<string, unknown>) {
  const salarios: Record<string, number> = {}
  const obras: Record<string, number> = {}
  const erros: Record<string, string[]> = {}
  for (const [k, v] of Object.entries(form)) {
    const alvo = k.startsWith('s_') ? salarios : k.startsWith('v_') ? obras : null
    const texto = String(v ?? '').trim()
    if (!alvo || !texto) continue
    const n = lerEuros(texto)
    const max = alvo === salarios ? 50_000 : 100_000_000
    if (n == null || n <= 0 || n > max) erros[k] = ['Valor inválido.']
    else alvo[k.slice(2)] = n
  }
  return { salarios, obras, erros }
}

/** "1 250,50", "1.250,50", "1'250.50", "1,250.50" e "1250" → número. Null se não for um valor. */
export function lerEuros(texto: string): number | null {
  let s = texto.replace(/[\s€'’]/g, '')
  if (!/^\d[\d.,]*$/.test(s)) return null
  const ultimo = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'))
  if (ultimo >= 0) {
    const sep = s[ultimo]
    const outro = sep === ',' ? '.' : ','
    const milhares = s.split(sep).length > 2 || (s.length - ultimo - 1 === 3 && !s.includes(outro) && !s.startsWith('0'))
    s = milhares ? s.replace(/[.,]/g, '') : s.replaceAll(outro, '').replace(sep, '.')
  }
  const n = Number(s)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null
}

export const definirSalarioSchema = z.object({
  perfilId: z.string().min(1),
  mensal: euros('Indique o salário.').refine((v) => v > 0 && v <= 50_000, 'Indique o salário.'),
})

export const alterarValorContratadoSchema = z.object({
  obraId: z.string().min(1),
  valor: euros('Indique o valor contratado.'),
  motivo: z.string().trim().optional(),
})

/** Horas previstas por etapa: campos `h_<obraEtapaId>` no formulário. Vazio = sem previsão. */
export function lerHorasPrevistas(
  form: Record<string, unknown>,
): { horas: Record<string, number | null> } | { erro: string; campo: string } {
  const out: Record<string, number | null> = {}
  for (const [k, v] of Object.entries(form)) {
    if (!k.startsWith('h_')) continue
    const s = String(v ?? '')
      .trim()
      .replace(',', '.')
    if (s === '') out[k.slice(2)] = null
    else {
      const n = Number(s)
      if (!Number.isFinite(n) || n < 0 || n > 10000) return { erro: 'Horas inválidas.', campo: k }
      out[k.slice(2)] = n
    }
  }
  return { horas: out }
}

export const PERIODOS = ['30d', '90d', 'ano', 'tudo'] as const
export type Periodo = (typeof PERIODOS)[number]
export const PERIODO_LABEL: Record<Periodo, string> = { '30d': '30 dias', '90d': '90 dias', ano: 'Este ano', tudo: 'Tudo' }
