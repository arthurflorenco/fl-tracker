import 'server-only'

/**
 * Envio de emails (Resend, https://resend.com) — só com RESEND_API_KEY definida (produção).
 * Sem chave (demonstração, desenvolvimento) não envia e diz porquê: quem chama mostra o link para copiar.
 * O remetente (EMAIL_REMETENTE) tem de estar num domínio verificado no Resend.
 */
export interface Email {
  para: string
  assunto: string
  html: string
  texto: string
  /** As respostas vão para aqui (ex.: quem convidou). */
  responderPara?: string | null
}

export async function enviarEmail(e: Email): Promise<{ enviado: boolean; erro?: string }> {
  const chave = process.env.RESEND_API_KEY
  const de = process.env.EMAIL_REMETENTE
  if (!chave || !de) return { enviado: false, erro: 'sem configuração de email' }
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: de,
        to: [e.para],
        subject: e.assunto,
        html: e.html,
        text: e.texto,
        ...(e.responderPara ? { reply_to: e.responderPara } : {}),
      }),
    })
    if (!r.ok) return { enviado: false, erro: `Resend ${r.status}: ${(await r.text()).slice(0, 200)}` }
    return { enviado: true }
  } catch (err) {
    return { enviado: false, erro: String(err) }
  }
}
