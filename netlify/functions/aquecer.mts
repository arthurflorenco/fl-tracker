/**
 * Função agendada da Netlify: de 5 em 5 minutos chama /api/aquecer no próprio site, para o servidor
 * da app não arrefecer (ver src/app/api/aquecer/route.ts).
 */
const aquecer = async () => {
  const base = process.env.URL
  if (!base) return new Response('sem URL', { status: 200 })
  const r = await fetch(`${base}/api/aquecer`, { headers: { 'user-agent': 'fl-tracker-aquecer' } })
  return new Response(`aquecer: ${r.status}`)
}

export default aquecer

export const config = { schedule: '*/5 * * * *' }
