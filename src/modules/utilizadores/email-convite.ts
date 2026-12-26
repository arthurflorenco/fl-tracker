/**
 * Email do convite (PT/EN/DE): botão para criar a palavra-passe. HTML simples com tabelas e estilos
 * inline — funciona no Gmail, Outlook e telemóvel. Função pura (testável).
 */
import type { Idioma } from '@/i18n/config'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

const TEXTOS = {
  pt: {
    assunto: (empresa: string) => `Convite para o FL Tracker — ${empresa}`,
    ola: (nome: string) => `Olá ${nome},`,
    corpo: (quem: string, empresa: string) => `${quem} convidou-o para registar as horas de trabalho da ${empresa} no FL Tracker.`,
    passo: 'Carregue no botão para criar a sua palavra-passe e entrar.',
    botao: 'Criar palavra-passe',
    validade: (dias: number) => `O link é pessoal e válido durante ${dias} dias.`,
    seNaoFunciona: 'Se o botão não funcionar, copie este endereço para o browser:',
  },
  en: {
    assunto: (empresa: string) => `Invitation to FL Tracker — ${empresa}`,
    ola: (nome: string) => `Hi ${nome},`,
    corpo: (quem: string, empresa: string) => `${quem} invited you to log your working hours for ${empresa} in FL Tracker.`,
    passo: 'Tap the button to create your password and sign in.',
    botao: 'Create password',
    validade: (dias: number) => `This link is personal and valid for ${dias} days.`,
    seNaoFunciona: "If the button doesn't work, copy this address into your browser:",
  },
  de: {
    assunto: (empresa: string) => `Einladung zu FL Tracker — ${empresa}`,
    ola: (nome: string) => `Hallo ${nome}`,
    corpo: (quem: string, empresa: string) => `${quem} hat Sie eingeladen, Ihre Arbeitsstunden für ${empresa} in FL Tracker zu erfassen.`,
    passo: 'Tippen Sie auf die Schaltfläche, um Ihr Passwort zu erstellen und sich anzumelden.',
    botao: 'Passwort erstellen',
    validade: (dias: number) => `Der Link ist persönlich und ${dias} Tage gültig.`,
    seNaoFunciona: 'Falls die Schaltfläche nicht funktioniert, kopieren Sie diese Adresse in den Browser:',
  },
} as const

export function emailConvite(o: { idioma: Idioma; nome: string; quem: string; empresa: string; link: string; dias: number }) {
  const t = TEXTOS[o.idioma]
  const primeiro = o.nome.split(' ')[0]
  const assunto = t.assunto(o.empresa)
  const texto = [
    t.ola(primeiro),
    '',
    t.corpo(o.quem, o.empresa),
    t.passo,
    '',
    o.link,
    '',
    t.validade(o.dias),
    '',
    "FL Tracker · by Florenço's Studio",
  ].join('\n')
  const html = `<!doctype html><html><body style="margin:0;background:#EFE6DD;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#151515">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EFE6DD;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:24px;padding:36px 32px">
<tr><td style="font-size:22px;font-weight:600;letter-spacing:-0.5px;padding-bottom:24px"><span style="color:#F4511E">F</span>/ FL Tracker</td></tr>
<tr><td style="font-size:16px;line-height:1.55;padding-bottom:8px">${esc(t.ola(primeiro))}</td></tr>
<tr><td style="font-size:16px;line-height:1.55;padding-bottom:8px">${esc(t.corpo(o.quem, o.empresa))}</td></tr>
<tr><td style="font-size:16px;line-height:1.55;padding-bottom:28px">${esc(t.passo)}</td></tr>
<tr><td align="left" style="padding-bottom:28px"><a href="${esc(o.link)}" style="display:inline-block;background:#F4511E;color:#ffffff;text-decoration:none;font-size:16px;font-weight:600;padding:15px 28px;border-radius:999px">${esc(t.botao)}</a></td></tr>
<tr><td style="font-size:13px;line-height:1.5;color:#6b6b6b;padding-bottom:6px">${esc(t.validade(o.dias))}</td></tr>
<tr><td style="font-size:13px;line-height:1.5;color:#6b6b6b;padding-bottom:4px">${esc(t.seNaoFunciona)}</td></tr>
<tr><td style="font-size:13px;line-height:1.5;word-break:break-all;padding-bottom:28px"><a href="${esc(o.link)}" style="color:#F4511E">${esc(o.link)}</a></td></tr>
<tr><td style="font-size:12px;color:#9a9a9a;border-top:1px solid #eee;padding-top:16px">FL Tracker · by Florenço&#39;s Studio</td></tr>
</table></td></tr></table></body></html>`
  return { assunto, html, texto }
}
