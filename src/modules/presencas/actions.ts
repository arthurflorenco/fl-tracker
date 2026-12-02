'use server'
import { revalidatePath } from 'next/cache'
import { db, novoId } from '@/lib/mock/store'
import { exigirSessao } from '@/lib/session'
import { diasPermitidos } from '@/lib/quartos'
import { falhaValidacao, lerForm, type Resultado } from '@/lib/acao'
import { registarHistorico } from '@/modules/auditoria/registar'
import { minutosPresentes, registarPresencaSchema } from './schema'

/**
 * Grava (ou atualiza) a presença da própria pessoa num dia: entrada/saída da manhã e da tarde.
 * Como as horas: só nos últimos 7 dias. Fica no histórico com o antes/depois.
 */
export async function registarPresenca(_: Resultado | null, formData: FormData): Promise<Resultado> {
  const eu = await exigirSessao()
  const v = registarPresencaSchema.safeParse(lerForm(formData))
  if (!v.success) return falhaValidacao(v.error)
  if (!diasPermitidos(new Date()).includes(v.data.dia))
    return { ok: false, erro: 'Só pode registar a presença dos últimos 7 dias.', campos: { dia: ['Fora do prazo.'] } }

  const d = db()
  const agora = new Date().toISOString()
  const horas = {
    entradaManha: v.data.entradaManha,
    saidaManha: v.data.saidaManha,
    entradaTarde: v.data.entradaTarde,
    saidaTarde: v.data.saidaTarde,
  }
  const existente = d.presencas.find((p) => p.perfilId === eu.id && p.dia === v.data.dia)
  if (existente) {
    const antes = { ...existente }
    Object.assign(existente, horas, { minutos: minutosPresentes(horas), alteradoEm: agora })
    registarHistorico({
      entidade: 'presencas',
      entidadeId: existente.id,
      acao: 'alterar',
      resumo: `Alterou a presença de ${v.data.dia}`,
      antes,
      depois: existente,
      autorId: eu.id,
    })
  } else {
    const nova = {
      id: novoId(),
      empresaId: eu.empresaId,
      perfilId: eu.id,
      dia: v.data.dia,
      ...horas,
      minutos: minutosPresentes(horas),
      origem: 'manual' as const,
      criadoEm: agora,
      alteradoEm: agora,
    }
    d.presencas.push(nova)
    registarHistorico({
      entidade: 'presencas',
      entidadeId: nova.id,
      acao: 'criar',
      resumo: `Registou a presença de ${v.data.dia}`,
      depois: nova,
      autorId: eu.id,
    })
  }
  revalidatePath('/admin', 'layout')
  return { ok: true, mensagem: 'Presença guardada.' }
}
