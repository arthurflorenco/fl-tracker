import { z } from 'zod'
import type { Origem } from '@/modules/auditoria/schema'

/**
 * Presença: a que horas a pessoa entrou e saiu (manhã e tarde). Uma linha por pessoa e por dia.
 * Serve para comparar "horas presentes" com "horas lançadas" nas obras (o que ficou por lançar).
 */
export interface Presenca {
  id: string
  empresaId: string
  perfilId: string
  /** "AAAA-MM-DD" (dia de Lisboa). */
  dia: string
  /** "HH:MM" ou null. */
  entradaManha: string | null
  saidaManha: string | null
  entradaTarde: string | null
  saidaTarde: string | null
  /** Minutos presentes (soma dos dois períodos). */
  minutos: number
  origem: Origem
  criadoEm: string
  alteradoEm: string
  /** Último envio para a planilha da empresa (modules/planilhas/enviar.ts). */
  planilhaHash?: string | null
  planilhaEnviadoEm?: string | null
}

/** Horário habitual, para pré-preencher. */
export const HORARIO_HABITUAL = { entradaManha: '08:30', saidaManha: '12:30', entradaTarde: '13:30', saidaTarde: '17:30' } as const

const hora = z.preprocess(
  (v) => (v === '' || v == null ? null : v),
  z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora inválida.')
    .nullable(),
)

export const registarPresencaSchema = z
  .object({
    dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Escolha o dia.'),
    entradaManha: hora,
    saidaManha: hora,
    entradaTarde: hora,
    saidaTarde: hora,
  })
  .superRefine((v, ctx) => {
    const par = (a: string | null, b: string | null, campo: 'saidaManha' | 'saidaTarde') => {
      if ((a == null) !== (b == null)) ctx.addIssue({ code: 'custom', path: [campo], message: 'Preencha a entrada e a saída.' })
      else if (a && b && b <= a) ctx.addIssue({ code: 'custom', path: [campo], message: 'A saída tem de ser depois da entrada.' })
    }
    par(v.entradaManha, v.saidaManha, 'saidaManha')
    par(v.entradaTarde, v.saidaTarde, 'saidaTarde')
    if (!v.entradaManha && !v.entradaTarde)
      ctx.addIssue({ code: 'custom', path: ['entradaManha'], message: 'Indique pelo menos um período.' })
    if (v.saidaManha && v.entradaTarde && v.entradaTarde < v.saidaManha)
      ctx.addIssue({ code: 'custom', path: ['entradaTarde'], message: 'A tarde começa depois da manhã.' })
  })

const min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))

/** Minutos presentes num dia (períodos incompletos não contam). */
export function minutosPresentes(p: Pick<Presenca, 'entradaManha' | 'saidaManha' | 'entradaTarde' | 'saidaTarde'>) {
  const periodo = (a: string | null, b: string | null) => (a && b && b > a ? min(b) - min(a) : 0)
  return periodo(p.entradaManha, p.saidaManha) + periodo(p.entradaTarde, p.saidaTarde)
}
