/**
 * Modo de demonstração (proposta ao cliente): guia interativo na primeira visita, faixa
 * "dados fictícios" e "Repor dados". Ligado por defeito (a demo pública não define nada).
 * Desliga-se com NEXT_PUBLIC_MODO_DEMO=0 — no .env.local em desenvolvimento e nas variáveis
 * do site de produção (com FL_ARMAZENAMENTO=supabase).
 */
export const MODO_DEMO = process.env.NEXT_PUBLIC_MODO_DEMO !== '0'
