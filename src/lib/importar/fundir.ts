/**
 * Junta dados importados de uma folha (Db montado por lib/mock/dados-locais.ts) ao que JÁ existe
 * no Supabase, devolvendo só o que falta acrescentar — sem duplicar nem trocar nada:
 *
 * - Pessoas: pelo nome (sem acentos/maiúsculas) → usa a que já existe; senão é nova.
 * - Obras: pelo título → usa a que já existe (e as etapas dela); senão é nova, com um CÓDIGO NOVO
 *   (o seguinte livre, ex.: H-412) — os códigos gerados pela limpeza de outra folha podem já
 *   pertencer a outras obras.
 * - Horas: ficam de fora as que já existem (mesma pessoa, início e fim) ou que se sobrepõem a horas
 *   já registadas dessa pessoa (vale o que está na app).
 * - Presenças: ficam de fora se a pessoa já tem presença nesse dia.
 * - Ids novos derivados do conteúdo (não da linha da folha), para nunca colidirem com importações
 *   anteriores; voltar a correr dá os mesmos ids (e o envio só acrescenta).
 *
 * Função pura (testada em fundir.test.ts).
 */
import { createHash } from 'node:crypto'
import type { Db } from '@/lib/mock/store'

export interface Existentes {
  perfis: { id: string; nome: string }[]
  obras: { id: string; codigo: string; titulo: string }[]
  obraEtapas: { id: string; obraId: string; etapaModeloId: string }[]
  registos: { perfilId: string; inicio: string; fim: string | null }[]
  presencas: { perfilId: string; dia: string }[]
}

export const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

const hash = (s: string) => createHash('sha256').update(s).digest('hex')
const uuidDe = (s: string) => {
  const h = hash(s)
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`
}

export function fundir(novo: Db, ex: Existentes, empresaId: string) {
  const pre = `${empresaId}-`

  // ── Pessoas
  const perfilPorNome = new Map(ex.perfis.map((p) => [normalizar(p.nome), p.id]))
  const idsPerfis = new Set(ex.perfis.map((p) => p.id))
  const perfilId = new Map<string, string>()
  const perfisNovos: Db['perfis'] = []
  for (const p of novo.perfis) {
    const ja = perfilPorNome.get(normalizar(p.nome))
    if (ja) {
      perfilId.set(p.id, ja)
      continue
    }
    let id = p.id
    for (let n = 2; idsPerfis.has(id); n++) id = `${p.id}-${n}`
    idsPerfis.add(id)
    perfilPorNome.set(normalizar(p.nome), id)
    perfilId.set(p.id, id)
    perfisNovos.push({ ...p, id, papel: p.papel === 'admin' ? 'montagem' : p.papel })
  }

  // ── Obras
  const obraPorTitulo = new Map(ex.obras.map((o) => [normalizar(o.titulo), o.id]))
  const etapaDe = new Map(ex.obraEtapas.map((e) => [`${e.obraId}|${e.etapaModeloId}`, e.id]))
  const numeros = ex.obras.map((o) => Number(/^H-(\d+)$/.exec(o.codigo)?.[1] ?? 0))
  let proximo = Math.max(0, ...numeros) + 1
  const codigosUsados = new Set(ex.obras.map((o) => o.codigo))
  const obraId = new Map<string, string>()
  const novaObra = new Map<string, { codigo: string; id: string }>()
  for (const o of novo.obras) {
    const ja = obraPorTitulo.get(normalizar(o.titulo))
    if (ja) {
      obraId.set(o.id, ja)
      continue
    }
    let codigo = `H-${proximo++}`
    while (codigosUsados.has(codigo)) codigo = `H-${proximo++}`
    codigosUsados.add(codigo)
    const id = `${pre}ob-${codigo}`
    obraId.set(o.id, id)
    novaObra.set(o.id, { codigo, id })
    obraPorTitulo.set(normalizar(o.titulo), id)
  }
  const obrasNovas = novo.obras
    .filter((o) => novaObra.has(o.id))
    .map((o) => {
      const { codigo, id } = novaObra.get(o.id)!
      return {
        ...o,
        id,
        codigo,
        projetoId: `${pre}pr-${codigo}`,
        clienteId: `${pre}cl-${codigo}`,
        qrToken: hash(`${empresaId}|qr|${codigo}|${o.qrToken}`).slice(0, 24),
      }
    })
  const antigoDe = new Map([...novaObra].map(([antigo, n]) => [n.id, antigo]))
  const clientesNovos = obrasNovas.map((o) => {
    const c = novo.clientes.find((x) => x.id === novo.obras.find((y) => y.id === antigoDe.get(o.id))?.clienteId)!
    return { ...c, id: o.clienteId }
  })
  const projetosNovos = obrasNovas.map((o) => {
    const p = novo.projetos.find((x) => x.obraId === antigoDe.get(o.id))!
    return { ...p, id: o.projetoId, referencia: o.codigo, clienteId: o.clienteId, obraId: o.id }
  })
  const obraEquipasNovas = novo.obraEquipas.filter((x) => novaObra.has(x.obraId)).map((x) => ({ ...x, obraId: novaObra.get(x.obraId)!.id }))
  const obraEtapasNovas = novo.obraEtapas
    .filter((e) => novaObra.has(e.obraId))
    .map((e) => {
      const id = `${novaObra.get(e.obraId)!.id}-et-${e.ordem}`
      etapaDe.set(`${novaObra.get(e.obraId)!.id}|${e.etapaModeloId}`, id)
      return { ...e, id, obraId: novaObra.get(e.obraId)!.id }
    })

  // ── Horas
  const etapaModeloDe = new Map(novo.obraEtapas.map((e) => [e.id, e.etapaModeloId]))
  const ocupado = new Map<string, { inicio: string; fim: string }[]>()
  for (const r of ex.registos) {
    if (!r.fim) continue
    ocupado.set(r.perfilId, [...(ocupado.get(r.perfilId) ?? []), { inicio: r.inicio, fim: r.fim }])
  }
  const sobrepoe = (pid: string, inicio: string, fim: string) => (ocupado.get(pid) ?? []).some((o) => inicio < o.fim && fim > o.inicio)
  const fora = { repetidas: 0, sobrepostas: 0, semObraOuEtapa: 0 }
  const registosNovos: Db['registosTempo'] = []
  for (const r of novo.registosTempo) {
    const pid = perfilId.get(r.perfilId)
    const oid = obraId.get(r.obraId)
    const etapaId = oid && etapaDe.get(`${oid}|${etapaModeloDe.get(r.obraEtapaId)}`)
    if (!pid || !oid || !etapaId || !r.fim) {
      fora.semObraOuEtapa++
      continue
    }
    const chave = `${pid}|${r.inicio}|${r.fim}`
    const iguais = (ocupado.get(pid) ?? []).some((o) => o.inicio === r.inicio && o.fim === r.fim)
    if (iguais) {
      fora.repetidas++
      continue
    }
    if (sobrepoe(pid, r.inicio, r.fim)) {
      fora.sobrepostas++
      continue
    }
    ocupado.set(pid, [...(ocupado.get(pid) ?? []), { inicio: r.inicio, fim: r.fim }])
    registosNovos.push({
      ...r,
      id: `${pre}rt-f-${hash(chave).slice(0, 20)}`,
      clientId: uuidDe(`${empresaId}|rt|${chave}`),
      perfilId: pid,
      obraId: oid,
      obraEtapaId: etapaId,
    })
  }

  // ── Presenças
  const diaOcupado = new Set(ex.presencas.map((p) => `${p.perfilId}|${p.dia}`))
  let presencasRepetidas = 0
  const presencasNovas: Db['presencas'] = []
  for (const p of novo.presencas) {
    const pid = perfilId.get(p.perfilId)
    if (!pid) continue
    const chave = `${pid}|${p.dia}`
    if (diaOcupado.has(chave)) {
      presencasRepetidas++
      continue
    }
    diaOcupado.add(chave)
    presencasNovas.push({ ...p, id: `${pre}pres-f-${hash(chave).slice(0, 20)}`, perfilId: pid })
  }

  return {
    perfis: perfisNovos,
    clientes: clientesNovos,
    projetos: projetosNovos,
    obras: obrasNovas,
    obraEquipas: obraEquipasNovas,
    obraEtapas: obraEtapasNovas,
    registosTempo: registosNovos,
    presencas: presencasNovas,
    fora: { ...fora, presencasRepetidas },
  }
}
