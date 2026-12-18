import { z } from 'zod'

/**
 * Banco de horas: horas USADAS (gozadas em folga ou pagas) que saem do saldo de horas extra.
 * O saldo em si não se guarda — calcula-se das presenças (src/modules/horas/calculos.ts).
 * Ninguém apaga: um movimento errado é ANULADO (anuladoEm) e pode ser reposto; tudo no histórico.
 */
export interface MovimentoHoras {
  id: string
  empresaId: string
  perfilId: string
  /** Dia a que se refere ("AAAA-MM-DD"), ex.: o dia da folga. */
  dia: string
  /** Minutos usados (positivo, em quartos de hora). */
  minutos: number
  /** folga = gozou as horas; pagas = a empresa pagou-as. */
  tipo: TipoMovimento
  nota: string | null
  criadoPor: string
  criadoEm: string
  anuladoEm: string | null
  anuladoPor: string | null
}

export const TIPOS_MOVIMENTO = ['folga', 'pagas'] as const
export type TipoMovimento = (typeof TIPOS_MOVIMENTO)[number]

export const registarHorasUsadasSchema = z.object({
  perfilId: z.string().min(1),
  dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Escolha o dia.'),
  minutos: z.coerce
    .number()
    .int()
    .min(15, 'Mínimo 15 min.')
    .max(24 * 60, 'Máximo 24 h.')
    .refine((m) => m % 15 === 0, 'Em quartos de hora.'),
  tipo: z.enum(TIPOS_MOVIMENTO),
  nota: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => v || null),
})

export const movimentoSchema = z.object({ movimentoId: z.string().min(1) })

/** O próprio anula/repõe os seus movimentos nas primeiras 24 h; a administração sempre. */
export const podeAlterarMovimento = (
  eu: { id: string; papel: string },
  m: Pick<MovimentoHoras, 'criadoPor' | 'perfilId' | 'criadoEm'>,
  agora = Date.now(),
) => eu.papel === 'admin' || (m.criadoPor === eu.id && m.perfilId === eu.id && agora - new Date(m.criadoEm).getTime() < 24 * 3600e3)
