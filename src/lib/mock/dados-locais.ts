/**
 * Dados REAIS de uma empresa, só na máquina local (nunca no repositório nem no site de demonstração).
 *
 * Se `DADOS_LOCAIS` (no .env.local) apontar para a pasta gerada por scripts/importar/limpar.ts,
 * junta-se à base em memória uma terceira empresa com essas pessoas, obras, horas e presenças.
 * Serve para ver o rastreador e o dashboard com dados verdadeiros antes de ligar o Supabase.
 *
 *   DADOS_LOCAIS=../dados-empresa
 *   DADOS_LOCAIS_NOME=Nome da empresa
 *   DADOS_LOCAIS_LOGO=/local/logo.png      (opcional; ficheiro em public/local/, ignorado pelo git)
 *   DADOS_LOCAIS_ADMINS=Ana,Rui Costa      (nomes da administração; quem não estiver nos dados é criado)
 *   DADOS_LOCAIS_EMPRESA_ID=empresa        (opcional; id da empresa e prefixo de todos os ids)
 *   DADOS_LOCAIS_ATE=2026-12-08            (opcional; só registos e presenças até este dia)
 *
 * Os ids são estáveis (nome da pessoa, código da obra, linha da folha): importar de novo os
 * mesmos dados dá os mesmos ids, por isso nunca duplica (scripts/supabase/enviar-dados.ts).
 *
 * Com DADOS_LOCAIS, a base fica SÓ com esta empresa (as empresas fictícias da demonstração saem).
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { lerCsv } from '@/lib/importar/limpeza'
import { isoDe } from '@/lib/quartos'
import { MODULOS_RASTREADOR } from '@/modules/empresas/schema'
import type { Db } from './store'

export const EMPRESA_LOCAL = 'emp-local'

/** Tarefas (atividades) por etapa, pela ordem em que aparecem no ecrã. */
export const TAREFAS_POR_ETAPA: [etapa: string, tarefas: string[]][] = [
  ['Medição', ['Medida']],
  ['Fábrica', ['Corte', 'CNC', 'Estruturação', 'Ferragens', 'Cunho']],
  ['Transporte', ['Carga', 'Descarga', 'Viagem']],
  ['Obra', ['Montagem', 'Desmontagem', 'Acabamentos']],
  ['Outros', ['Outros']],
]

function ler(pasta: string, ficheiro: string) {
  const f = path.resolve(process.cwd(), pasta, ficheiro)
  if (!fs.existsSync(f)) return []
  const [cab, ...linhas] = lerCsv(fs.readFileSync(f, 'utf8'))
  return linhas
    .filter((l) => l.length === cab.length)
    .map((l) => Object.fromEntries(cab.map((c, i) => [c, l[i]])) as Record<string, string>)
}

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.|\.$/g, '')

/** Texto estável → formato UUID (para clientId, que tem de parecer um UUID). */
const uuidDe = (texto: string) => {
  const h = createHash('sha256').update(texto).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`
}

export function juntarDadosLocais(base: Db): Db {
  const pasta = process.env.DADOS_LOCAIS
  if (!pasta) return base
  const ate = process.env.DADOS_LOCAIS_ATE || '9999-12-31'
  const registos = ler(pasta, 'limpo/registos.csv').filter((r) => r.dia <= ate)
  if (registos.length === 0) {
    console.warn(`[dados-locais] ${pasta}/limpo/registos.csv não encontrado — correr scripts/importar/limpar.ts`)
    return base
  }
  const presencas = ler(pasta, 'limpo/presencas.csv').filter((p) => p.dia <= ate)
  const emails = new Map(ler(pasta, 'revisao/pessoas.csv').map((p) => [p.pessoa, p.email]))
  const empresaId = process.env.DADOS_LOCAIS_EMPRESA_ID || EMPRESA_LOCAL
  const pre = `${empresaId}-`
  const desde = registos.reduce((m, r) => (r.dia < m ? r.dia : m), '9999')
  const criadoEm = `${desde}T00:00:00.000Z`

  // Etapas e tarefas
  const etapasModelo = TAREFAS_POR_ETAPA.map(([nome], i) => ({
    id: `${pre}et-${i + 1}`,
    empresaId,
    nome,
    ordem: i + 1,
    ativa: true,
    visivelCliente: false,
  }))
  const atividades = TAREFAS_POR_ETAPA.flatMap(([, tarefas], i) =>
    tarefas.map((nome) => ({ id: `${pre}at-${slug(nome)}`, empresaId, etapaModeloId: `${pre}et-${i + 1}`, nome, ativa: true })),
  )
  const etapaDaTarefa = new Map(atividades.map((a) => [a.nome, a]))

  // Pessoas: todas numa equipa (vêem todas as obras). A administração vem de DADOS_LOCAIS_ADMINS:
  // um nome igual a uma pessoa dos dados torna-a administração; um nome novo cria a pessoa.
  const equipa = { id: `${pre}eq-1`, empresaId, nome: 'Equipa', tipo: 'montagem' as const, ativa: true }
  const admins = (process.env.DADOS_LOCAIS_ADMINS ?? '')
    .split(',')
    .map((n) => n.trim())
    .filter(Boolean)
  const doDados = [...new Set([...registos.map((r) => r.pessoa), ...presencas.map((p) => p.pessoa)])]
  const eAdmin = (nome: string) => admins.some((a) => slug(a) === slug(nome))
  const novos = admins.filter((a) => !doDados.some((n) => slug(n) === slug(a)))
  const nomes = [...doDados, ...novos].sort((a, b) => a.localeCompare(b, 'pt'))
  const perfis = nomes.map((nome) => ({
    id: `${pre}p-${slug(nome)}`,
    empresaId,
    nome,
    email: emails.get(nome) || `${slug(nome)}@local.invalid`,
    papel: eAdmin(nome) ? ('admin' as const) : ('montagem' as const),
    equipaId: equipa.id,
    ativo: true,
    criadoEm,
  }))
  if (!perfis.some((p) => p.papel === 'admin'))
    perfis.push({
      id: `${pre}admin`,
      empresaId,
      nome: 'Administração',
      email: 'admin@local.invalid',
      papel: 'admin',
      equipaId: equipa.id,
      ativo: true,
      criadoEm,
    })
  const responsavel = perfis.find((p) => p.papel === 'admin')!.id
  const perfilDe = new Map(perfis.map((p) => [p.nome, p]))

  // Obras (uma por código), com cliente e projeto mínimos
  const porObra = new Map<string, { titulo: string; primeiro: string; ultimo: string }>()
  for (const r of registos) {
    const o = porObra.get(r.obra_codigo)
    if (!o) porObra.set(r.obra_codigo, { titulo: r.obra, primeiro: r.dia, ultimo: r.dia })
    else {
      if (r.dia < o.primeiro) o.primeiro = r.dia
      if (r.dia > o.ultimo) o.ultimo = r.dia
    }
  }
  const hoje = new Date().toISOString().slice(0, 10)
  const diasDesde = (dia: string) => (Date.parse(hoje) - Date.parse(dia)) / 86_400_000
  const obrasLista = [...porObra.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  const clientes = obrasLista.map(([codigo, o]) => ({
    id: `${pre}cl-${codigo}`,
    empresaId,
    nome: o.titulo,
    email: null,
    telefone: null,
    nif: null,
  }))
  const projetos = obrasLista.map(([codigo, o]) => ({
    id: `${pre}pr-${codigo}`,
    empresaId,
    referencia: codigo,
    titulo: o.titulo,
    clienteId: `${pre}cl-${codigo}`,
    morada: null,
    estado: 'aprovado' as const,
    valorProposta: null,
    responsavelId: responsavel,
    obraId: `${pre}ob-${codigo}`,
    criadoEm: `${o.primeiro}T08:00:00.000Z`,
    atualizadoEm: `${o.primeiro}T08:00:00.000Z`,
  }))
  const obras = obrasLista.map(([codigo, o]) => ({
    id: `${pre}ob-${codigo}`,
    empresaId,
    codigo,
    projetoId: `${pre}pr-${codigo}`,
    clienteId: `${pre}cl-${codigo}`,
    titulo: o.titulo,
    morada: null,
    // Sem horas há mais de 30 dias: dá-se por concluída (a empresa pode reabrir).
    estado: diasDesde(o.ultimo) > 30 ? ('concluida' as const) : ('ativa' as const),
    qrToken: createHash('sha256')
      .update(`${empresaId}|qr|${codigo}|${process.env.SESSION_SECRET ?? ''}`)
      .digest('hex')
      .slice(0, 24),
    dataInicio: `${o.primeiro}T08:00:00.000Z`,
    dataPrevistaFim: null,
    valorContratado: null,
    criadoEm: `${o.primeiro}T08:00:00.000Z`,
  }))
  const obraEquipas = obras.map((o) => ({ empresaId, obraId: o.id, equipaId: equipa.id }))
  const obraEtapas = obras.flatMap((o) =>
    etapasModelo.map((e) => ({
      id: `${o.id}-et-${e.ordem}`,
      empresaId,
      obraId: o.id,
      etapaModeloId: e.id,
      nome: e.nome,
      ordem: e.ordem,
      estado: o.estado === 'concluida' ? ('concluida' as const) : ('em_curso' as const),
      visivelCliente: false,
      dataPrevista: null,
      iniciadaEm: o.dataInicio,
      concluidaEm: null,
      horasPrevistas: null,
    })),
  )

  const registosTempo = registos.flatMap((r) => {
    const perfil = perfilDe.get(r.pessoa)
    const atividade = etapaDaTarefa.get(r.tarefa) ?? etapaDaTarefa.get('Outros')!
    if (!perfil) return []
    const inicio = isoDe(r.dia, r.inicio)
    const fim = isoDe(r.dia, r.fim)
    const ordem = Number(atividade.etapaModeloId.split('-').at(-1))
    return [
      {
        id: `${pre}rt-${slug(r.linha_folha)}`,
        empresaId,
        clientId: uuidDe(`${empresaId}|rt|${r.linha_folha}`),
        obraId: `${pre}ob-${r.obra_codigo}`,
        obraEtapaId: `${pre}ob-${r.obra_codigo}-et-${ordem}`,
        atividadeId: atividade.id,
        elementoId: null,
        perfilId: perfil.id,
        equipaId: equipa.id,
        inicio,
        fim,
        duracaoMin: Number(r.minutos),
        nota: r.nota || null,
        km: r.km ? Number(r.km) : null,
        vao: r.vao || null,
        origem: 'importacao' as const,
        estadoSync: 'sincronizado' as const,
        criadoEm: fim,
        arquivadoEm: null,
      },
    ]
  })

  const presencasLocais = presencas.flatMap((p) => {
    const perfil = perfilDe.get(p.pessoa)
    if (!perfil) return []
    const h = (v: string) => v || null
    return [
      {
        id: `${pre}pres-${slug(p.linha_folha)}`,
        empresaId,
        perfilId: perfil.id,
        dia: p.dia,
        entradaManha: h(p.entrada_manha),
        saidaManha: h(p.saida_manha),
        entradaTarde: h(p.entrada_tarde),
        saidaTarde: h(p.saida_tarde),
        minutos: Number(p.minutos),
        origem: 'importacao' as const,
        criadoEm: `${p.dia}T18:00:00.000Z`,
        alteradoEm: `${p.dia}T18:00:00.000Z`,
      },
    ]
  })

  console.info(
    `[dados-locais] ${perfis.length} pessoas (${perfis.filter((p) => p.papel === 'admin').length} na administração), ${obras.length} obras, ${registosTempo.length} registos, ${presencasLocais.length} presenças`,
  )
  // Só a empresa local: as tabelas da demonstração ficam vazias.
  base = Object.fromEntries(Object.keys(base).map((k) => [k, []])) as unknown as Db
  return {
    ...base,
    empresas: [
      ...base.empresas,
      {
        id: empresaId,
        nome: process.env.DADOS_LOCAIS_NOME || 'Empresa (dados reais)',
        modulos: [...MODULOS_RASTREADOR],
        logoUrl: process.env.DADOS_LOCAIS_LOGO || null,
        criadoEm,
      },
    ],
    equipas: [...base.equipas, equipa],
    perfis: [...base.perfis, ...perfis],
    clientes: [...base.clientes, ...clientes],
    projetos: [...base.projetos, ...projetos],
    obras: [...base.obras, ...obras],
    obraEquipas: [...base.obraEquipas, ...obraEquipas],
    etapasModelo: [...base.etapasModelo, ...etapasModelo],
    atividades: [...base.atividades, ...atividades],
    obraEtapas: [...base.obraEtapas, ...obraEtapas],
    registosTempo: [...base.registosTempo, ...registosTempo],
    presencas: [...base.presencas, ...presencasLocais],
  }
}
