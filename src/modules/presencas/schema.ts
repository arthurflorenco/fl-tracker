import { z } from 'zod'
import type { Origem } from '@/modules/auditoria/schema'
import { HORARIO_PADRAO, minutosPeriodo, type Horario } from '@/lib/horario'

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
  /** Minutos presentes quando foi gravada (pode incluir o almoço, se antiga): usar `minutosPresentes()`. */
  minutos: number
  origem: Origem
  criadoEm: string
  alteradoEm: string
  /** Último envio para a planilha da empresa (modules/planilhas/enviar.ts). */
  planilhaHash?: string | null
  planilhaEnviadoEm?: string | null
}

/** A presença como um só período (sem almoço): primeira entrada e última saída. */
export const periodoUnico = (p: Pick<Presenca, 'entradaManha' | 'saidaManha' | 'entradaTarde' | 'saidaTarde'>) => ({
  entrada: p.entradaManha ?? p.entradaTarde,
  saida: p.saidaTarde ?? p.saidaManha,
})

/** Horário habitual, para pré-preencher (um só período: entrada e saída). */
export const HORARIO_HABITUAL = { entrada: '08:30', saida: '17:30' } as const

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

/**
 * Minutos trabalhados num dia (períodos incompletos não contam), SEM o almoço (src/lib/horario.ts):
 * 08:30–17:30 → 480. Calcula-se sempre a partir das horas (o `minutos` guardado pode ser antigo).
 */
export function minutosPresentes(
  p: Pick<Presenca, 'entradaManha' | 'saidaManha' | 'entradaTarde' | 'saidaTarde'>,
  horario: Horario = HORARIO_PADRAO,
) {
  return minutosPeriodo(p.entradaManha, p.saidaManha, horario) + minutosPeriodo(p.entradaTarde, p.saidaTarde, horario)
}
