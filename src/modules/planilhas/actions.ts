'use server'
import { revalidatePath } from 'next/cache'
import { exigirSessao } from '@/lib/session'
import { eAdmin } from '@/lib/permissions'
import { semPermissao, type Resultado } from '@/lib/acao'
import { sincronizarPlanilhas } from './enviar'

/** Botão do Dashboard: envia já para as planilhas o que ainda não foi (ex.: depois de uma falha de rede). */
export async function sincronizarPlanilhasAgora(): Promise<Resultado> {
  const eu = await exigirSessao()
  if (!eAdmin(eu)) return semPermissao()
  try {
    const n = await sincronizarPlanilhas(eu.empresaId)
    revalidatePath('/admin/dashboard')
    return { ok: true, mensagem: n ? `Enviadas ${n} linhas para a planilha.` : 'A planilha já está em dia.' }
  } catch (e) {
    console.error('[planilhas]', e)
    return { ok: false, erro: 'Não foi possível enviar para a planilha. Tente de novo daqui a pouco.' }
  }
}
