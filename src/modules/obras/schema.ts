import { z } from 'zod'
import { lerEuros } from '@/modules/financeiro/schema'

export const ESTADOS_OBRA = ['ativa', 'suspensa', 'concluida', 'arquivada'] as const
export type EstadoObra = (typeof ESTADOS_OBRA)[number]

export const ESTADO_OBRA_LABEL: Record<EstadoObra, string> = {
  ativa: 'Em curso',
  suspensa: 'Suspensa',
  concluida: 'Concluída',
  arquivada: 'Arquivada',
}

export interface Obra {
  id: string
  /** Empresa dona do registo (multi-empresa: cada empresa só vê os seus dados). */
  empresaId: string
  /** Código visível e no QR, ex.: "2026-014". */
  codigo: string
  projetoId: string
  clienteId: string
  titulo: string
  morada: string | null
  estado: EstadoObra
  /** Token opaco usado no URL do QR Code da obra (/q/<token>). */
  qrToken: string
  dataInicio: string
  dataPrevistaFim: string | null
  /** € contratado (copiado do valor da proposta na conversão). Dado financeiro: só administração. */
  valorContratado: number | null
  criadoEm: string
}

/**
 * Responsável pela obra (N:N: uma obra tem vários responsáveis; uma pessoa, várias obras).
 * Remover não apaga: marca `removidoEm` (fica no histórico quem foi responsável e quando).
 */
export interface ObraResponsavel {
  id: string
  empresaId: string
  obraId: string
  perfilId: string
  criadoEm: string
  removidoEm: string | null
}

export const responsavelSchema = z.object({
  obraId: z.string().min(1),
  perfilId: z.string().min(1, 'Escolha uma pessoa.'),
})

/** Equipas atribuídas à obra (os funcionários só veem as obras das suas equipas). */
export interface ObraEquipa {
  empresaId: string
  obraId: string
  equipaId: string
}

const opcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || null)

/** Dia ("AAAA-MM-DD") → fim da tarde desse dia, para a obra só contar como atrasada depois. Vazio = sem prazo. */
const prazo = z
  .union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.'), z.literal('')])
  .optional()
  .transform((v) => (v ? `${v}T20:00:00.000Z` : null))

/** Obra criada diretamente (sem passar por projeto/orçamento) — rastreador de tempo. */
export const novaObraSchema = z.object({
  titulo: z.string().trim().min(2, 'Indique o nome da obra.').max(120),
  cliente: opcional(120),
  morada: opcional(200),
  codigo: opcional(30),
  /** Só a administração cria obras, por isso pode logo indicar o valor. */
  valor: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? (lerEuros(v) ?? NaN) : null))
    .refine((v) => v == null || v > 0, 'Valor inválido.'),
  dataPrevistaFim: prazo,
})

export const dadosObraSchema = z.object({
  obraId: z.string().min(1),
  titulo: z.string().trim().min(2, 'Indique o nome da obra.').max(120),
  cliente: z.string().trim().min(2, 'Indique o cliente.').max(120),
  telefone: opcional(40),
  email: z
    .union([z.email('Email inválido.'), z.literal('')])
    .optional()
    .transform((v) => v || null),
  morada: opcional(200),
  dataPrevistaFim: prazo,
})

export const estadoObraSchema = z.object({
  obraId: z.string().min(1),
  estado: z.enum(ESTADOS_OBRA),
})
