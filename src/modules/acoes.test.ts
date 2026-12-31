/**
 * Testes das server actions (o ponto único de escrita): login, permissões e registo de horas.
 * Correm as ações reais contra a base em memória (seed com duas empresas), com a sessão
 * simulada por um cookie assinado. Ver src/test/ambiente.ts.
 */
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => import('@/test/ambiente').then((m) => m.mockHeaders))
vi.mock('next/navigation', () => import('@/test/ambiente').then((m) => m.mockNavigation))
vi.mock('next/cache', () => import('@/test/ambiente').then((m) => m.mockCache))
vi.mock('next/server', () => import('@/test/ambiente').then((m) => m.mockServer))

import { cookiesDoPedido, form, Redirecionado, semSessao, sessaoComo } from '@/test/ambiente'
import { assinar } from '@/lib/assinatura'
import { db, usarLoja } from '@/lib/mock/store'
import { arquivarMovimento, definirSalario, guardarRegrasSalario, guardarValores, lancarMovimento } from '@/modules/financeiro/actions'
import { custoAtual, horasSemObra, historicoCustoHora, resumoFinanceiroObra, valoresParaPreencher } from '@/modules/financeiro/queries'
import { historicoDaObra } from '@/modules/auditoria/queries'
import { getSessao } from '@/lib/session'
import { entrar } from '@/app/entrar/actions'
import { corrigirTempo, iniciarTempo, registarHoras, terminarTempo } from '@/modules/tempos/actions'
import { criarElemento } from '@/modules/elementos/actions'
import { adicionarResponsavel, alterarDadosObra, alterarEstadoObra, criarObra, removerResponsavel } from '@/modules/obras/actions'
import { aceitarConvite, alterarPessoa, alternarUtilizadorAtivo, convidarPessoa } from '@/modules/utilizadores/actions'
import { registarPresenca } from '@/modules/presencas/actions'
import { anularHorasUsadas, registarHorasUsadas, reporHorasUsadas } from '@/modules/horas/actions'
import { criarNota } from '@/modules/notas/actions'
import { arquivarFotografia, carregarFotografia } from '@/modules/fotografias/actions'
import { fotografiasDaObra } from '@/modules/fotografias/queries'
import { GET as verFotografia } from '@/app/admin/fotografias/[id]/route'
import { obraParaPerfil, obrasVisiveis } from '@/modules/obras/queries'
import { listarProjetos } from '@/modules/projetos/queries'
import { financeiroDasObras } from '@/modules/financeiro/queries'

/* Pessoas do seed (src/lib/mock/seed.ts):
   Empresa A — u-ana (admin), u-carlos (orçamentação), u-miguel (montagem A), u-pedro (montagem B)
   Empresa B — b-u-ana (admin), b-u-miguel (montagem)
   Obras A: ob-1 (fabricação + montagem A), ob-3 (só fabricação). Obra B: b-ob-1. */

// Quarta-feira, 14 de outubro de 2026, 10:07 em Lisboa (09:07 UTC).
const AGORA = new Date('2026-10-14T09:07:00Z')
const uuid = () => crypto.randomUUID()

beforeEach(() => {
  vi.useFakeTimers({ now: AGORA, toFake: ['Date'] })
  usarLoja(null) // sem Netlify Blobs: só memória
  ;(globalThis as { __flDb?: unknown }).__flDb = undefined // seed novo em cada teste
  db()
  semSessao()
})
afterAll(() => vi.useRealTimers())

const pedeRedirect = async (p: Promise<unknown>) => {
  try {
    await p
  } catch (e) {
    if (e instanceof Redirecionado) return e.destino
    throw e
  }
  return null
}

describe('login', () => {
  it('entra com um perfil válido e grava um cookie assinado', async () => {
    const destino = await pedeRedirect(entrar(form({ perfilId: 'u-miguel', destino: '/admin/obras' })))
    expect(destino).toBe('/admin/obras')
    expect(cookiesDoPedido.get('fl-sessao')).toMatch(/^u-miguel\./)
    expect((await getSessao())?.id).toBe('u-miguel')
  })

  it('ignora um destino externo depois do login (redirecionamento aberto)', async () => {
    expect(await pedeRedirect(entrar(form({ perfilId: 'u-miguel', destino: '/\\mau.example' })))).toBe('/admin')
    expect(await pedeRedirect(entrar(form({ perfilId: 'u-miguel', destino: '//mau.example' })))).toBe('/admin')
  })

  it('perfil inexistente volta para /entrar sem sessão', async () => {
    expect(await pedeRedirect(entrar(form({ perfilId: 'u-nao-existe' })))).toBe('/entrar')
    expect(cookiesDoPedido.size).toBe(0)
  })

  it('um cookie forjado (id trocado à mão) não abre sessão', async () => {
    sessaoComo('u-miguel')
    const assinatura = cookiesDoPedido.get('fl-sessao')!.split('.')[1]
    cookiesDoPedido.set('fl-sessao', `u-ana.${assinatura}`)
    expect(await getSessao()).toBeNull()
    cookiesDoPedido.set('fl-sessao', 'u-ana')
    expect(await getSessao()).toBeNull()
    cookiesDoPedido.set('fl-sessao', assinar('u-ana', 'segredo-errado-com-mais-de-32-caracteres!'))
    expect(await getSessao()).toBeNull()
  })

  it('um utilizador desativado perde a sessão', async () => {
    sessaoComo('u-miguel')
    db().perfis.find((p) => p.id === 'u-miguel')!.ativo = false
    expect(await getSessao()).toBeNull()
  })
})

describe('permissões entre empresas (IDOR)', () => {
  const perfil = (id: string) => db().perfis.find((p) => p.id === id)!

  it('a administração da empresa B não vê obras nem projetos da empresa A', () => {
    const adminB = perfil('b-u-ana')
    expect(obraParaPerfil('ob-1', adminB)).toBeNull()
    expect(obrasVisiveis(adminB).every((o) => o.empresaId === 'emp-b')).toBe(true)
    expect(listarProjetos('emp-b').every((p) => p.empresaId === 'emp-b')).toBe(true)
    expect(financeiroDasObras('emp-b').every((r) => r.obra.empresaId === 'emp-b')).toBe(true)
  })

  it('não regista horas numa obra de outra empresa', async () => {
    sessaoComo('b-u-ana')
    const r = await iniciarTempo(null, form({ clientId: uuid(), obraId: 'ob-1', obraEtapaId: 'oe-ob-1-8' }))
    expect(r.ok).toBe(false)
  })

  it('não cria elementos numa obra de outra empresa', async () => {
    sessaoComo('b-u-ana')
    const r = await criarElemento(null, form({ obraId: 'ob-1', referencia: 'X99', tipo: 'janela', descricao: 'Intrusa' }))
    expect(r.ok).toBe(false)
    expect(db().elementos.some((e) => e.referencia === 'X99')).toBe(false)
  })

  it('não corrige registos de outra empresa', async () => {
    sessaoComo('b-u-ana')
    const alvo = db().registosTempo.find((r) => r.empresaId === 'emp-a' && r.fim)!
    const antes = { ...alvo }
    const r = await corrigirTempo(null, form({ registoId: alvo.id, inicio: '2026-10-13T08:00', fim: '2026-10-13T09:00', motivo: 'ataque' }))
    expect(r.ok).toBe(false)
    expect(alvo.inicio).toBe(antes.inicio)
  })

  it('não desativa pessoas de outra empresa', async () => {
    sessaoComo('b-u-ana')
    await alternarUtilizadorAtivo('u-miguel')
    expect(perfil('u-miguel').ativo).toBe(true)
  })

  it('não adiciona responsáveis de outra empresa', async () => {
    sessaoComo('u-ana')
    const r = await adicionarResponsavel(null, form({ obraId: 'ob-1', perfilId: 'b-u-miguel' }))
    expect(r.ok).toBe(false)
  })
})

describe('permissões dentro da empresa', () => {
  it('equipas de campo só registam nas obras das suas equipas', async () => {
    sessaoComo('u-miguel') // montagem A: ob-1 sim, ob-3 não
    const r = await iniciarTempo(null, form({ clientId: uuid(), obraId: 'ob-3', obraEtapaId: 'oe-ob-3-8' }))
    expect(r).toMatchObject({ ok: false })
  })

  it('equipas de campo não definem responsáveis', async () => {
    sessaoComo('u-miguel')
    expect((await adicionarResponsavel(null, form({ obraId: 'ob-1', perfilId: 'u-miguel' }))).ok).toBe(false)
  })

  it('o escritório adiciona e remove responsáveis (vários por obra; remover não apaga)', async () => {
    sessaoComo('u-carlos')
    expect((await adicionarResponsavel(null, form({ obraId: 'ob-1', perfilId: 'u-miguel' }))).ok).toBe(true)
    expect((await adicionarResponsavel(null, form({ obraId: 'ob-1', perfilId: 'u-miguel' }))).ok).toBe(false) // repetido
    const ativos = () => db().obraResponsaveis.filter((r) => r.obraId === 'ob-1' && !r.removidoEm)
    expect(ativos().length).toBeGreaterThanOrEqual(2)
    const miguel = ativos().find((r) => r.perfilId === 'u-miguel')!
    await removerResponsavel(miguel.id)
    expect(ativos().some((r) => r.perfilId === 'u-miguel')).toBe(false)
    expect(db().obraResponsaveis.find((r) => r.id === miguel.id)?.removidoEm).not.toBeNull()
    expect(db().historico.some((h) => h.entidadeId === miguel.id && h.acao === 'arquivar')).toBe(true)
  })
})

describe('registo de horas', () => {
  const contexto = { obraId: 'ob-1', obraEtapaId: 'oe-ob-1-8' } // ob-1, etapa Montagem

  it('iniciar e terminar: quartos de hora, mínimo 15 min, e fica no histórico', async () => {
    sessaoComo('u-miguel')
    const ini = await iniciarTempo(null, form({ clientId: uuid(), ...contexto }))
    expect(ini.ok).toBe(true)
    const r = db().registosTempo.find((x) => x.id === (ini as { id: string }).id)!
    expect(r.inicio).toBe('2026-10-14T09:00:00.000Z') // 10:07 → 10:00 (para baixo)
    expect(r.empresaId).toBe('emp-a')
    const fim = await terminarTempo(null, form({ registoId: r.id }))
    expect(fim.ok).toBe(true)
    expect(r.fim).toBe('2026-10-14T09:15:00.000Z') // → 10:15 (para cima, mínimo 15 min)
    expect(r.duracaoMin).toBe(15)
    expect(
      db()
        .historico.filter((h) => h.entidadeId === r.id)
        .map((h) => h.acao),
    ).toEqual(['alterar', 'criar'])
  })

  it('só um trabalho em curso por pessoa', async () => {
    sessaoComo('u-miguel')
    expect((await iniciarTempo(null, form({ clientId: uuid(), ...contexto }))).ok).toBe(true)
    expect((await iniciarTempo(null, form({ clientId: uuid(), ...contexto }))).ok).toBe(false)
  })

  it('o mesmo clientId (reenvio do tablet) não cria um segundo registo', async () => {
    sessaoComo('u-miguel')
    const clientId = uuid()
    const a = await iniciarTempo(null, form({ clientId, ...contexto }))
    const b = await iniciarTempo(null, form({ clientId, ...contexto }))
    expect(b).toEqual({ ok: true, id: (a as { id: string }).id })
  })

  it('o clientId de outra pessoa não revela o registo dela', async () => {
    sessaoComo('u-miguel')
    const clientId = uuid()
    await iniciarTempo(null, form({ clientId, ...contexto }))
    sessaoComo('u-joao')
    expect((await iniciarTempo(null, form({ clientId, ...contexto }))).ok).toBe(false)
  })

  it('lançar horas à mão: aceita os últimos 7 dias, recusa sobreposições e dias antigos', async () => {
    sessaoComo('u-miguel')
    const horas = (data: string, inicio: string, fim: string) =>
      registarHoras(null, form({ clientId: uuid(), ...contexto, data, inicio, fim }))
    expect((await horas('2026-10-14', '07:00', '08:00')).ok).toBe(true)
    expect((await horas('2026-10-14', '07:30', '08:30')).ok).toBe(false) // sobreposto
    expect((await horas('2026-10-14', '08:00', '08:45')).ok).toBe(true) // encostado: ok
    expect((await horas('2026-10-01', '08:00', '09:00')).ok).toBe(false) // mais de 7 dias
    expect((await horas('2026-10-14', '07:10', '08:00')).ok).toBe(false) // não é quarto de hora
    expect((await horas('2026-10-14', '11:00', '12:00')).ok).toBe(true) // mais tarde hoje: pode
    expect((await horas('2026-10-15', '08:00', '09:00')).ok).toBe(false) // dia futuro
  })

  it('recusa um elemento de outra obra', async () => {
    sessaoComo('u-miguel')
    const r = await iniciarTempo(null, form({ clientId: uuid(), ...contexto, elementoId: 'el-ob-2-J01' }))
    expect(r.ok).toBe(false)
  })

  it('o autor corrige durante 24 h; depois só a administração', async () => {
    sessaoComo('u-miguel')
    await registarHoras(null, form({ clientId: uuid(), ...contexto, data: '2026-10-14', inicio: '07:00', fim: '08:00' }))
    const r = db().registosTempo.find((x) => x.perfilId === 'u-miguel' && x.inicio === '2026-10-14T06:00:00.000Z')!
    const corrigir = () =>
      corrigirTempo(null, form({ registoId: r.id, inicio: '2026-10-14T06:45', fim: '2026-10-14T08:00', motivo: 'Comecei mais cedo' }))
    expect((await corrigir()).ok).toBe(true)
    expect(db().historico.find((h) => h.entidadeId === r.id && h.motivo)?.motivo).toBe('Comecei mais cedo')

    vi.setSystemTime(new Date(AGORA.getTime() + 25 * 3600e3))
    expect((await corrigir()).ok).toBe(false)
    sessaoComo('u-ana')
    expect((await corrigir()).ok).toBe(true)
  })

  it('corrige a tarefa: a etapa da obra segue a tarefa; tarefa de outra empresa recusada', async () => {
    sessaoComo('u-miguel')
    await registarHoras(null, form({ clientId: uuid(), ...contexto, data: '2026-10-14', inicio: '07:00', fim: '08:00' }))
    const r = db().registosTempo.find((x) => x.perfilId === 'u-miguel' && x.inicio === '2026-10-14T06:00:00.000Z')!
    const etapaAtual = db().obraEtapas.find((e) => e.id === r.obraEtapaId)!
    // Uma tarefa de outra etapa que exista nesta obra.
    const outra = db().obraEtapas.find(
      (e) =>
        e.obraId === r.obraId &&
        e.etapaModeloId !== etapaAtual.etapaModeloId &&
        db().atividades.some((a) => a.etapaModeloId === e.etapaModeloId && a.ativa),
    )!
    const tarefa = db().atividades.find((a) => a.etapaModeloId === outra.etapaModeloId && a.ativa)!
    const corrigir = (atividadeId: string) =>
      corrigirTempo(
        null,
        form({ registoId: r.id, atividadeId, inicio: '2026-10-14T07:00', fim: '2026-10-14T08:00', motivo: 'Tarefa errada' }),
      )

    const intrusa = db().atividades.find((a) => a.empresaId === 'emp-b')!
    expect((await corrigir(intrusa.id)).ok).toBe(false)
    expect(r.obraEtapaId).toBe(etapaAtual.id)

    expect((await corrigir(tarefa.id)).ok).toBe(true)
    expect(r.atividadeId).toBe(tarefa.id)
    expect(r.obraEtapaId).toBe(outra.id)
    expect(db().historico.some((h) => h.entidadeId === r.id && h.resumo.includes(tarefa.nome))).toBe(true)
  })
})

describe('rastreador: obras, presença e convites', () => {
  it('a administração cria uma obra visível para as equipas, com as etapas do modelo', async () => {
    sessaoComo('u-ana')
    const destino = await pedeRedirect(criarObra(null, form({ titulo: 'Moradia Teste', cliente: 'Cliente Novo', codigo: 'T-1' })))
    const obra = db().obras.find((o) => o.codigo === 'T-1')!
    expect(destino).toBe(`/admin/obras/${obra.id}`)
    expect(obra).toMatchObject({ empresaId: 'emp-a', estado: 'ativa', titulo: 'Moradia Teste' })
    expect(db().obraEtapas.filter((e) => e.obraId === obra.id).length).toBeGreaterThan(0)
    sessaoComo('u-miguel')
    expect(obraParaPerfil(obra.id, (await getSessao())!)).not.toBeNull()
    sessaoComo('u-ana')
    expect(await criarObra(null, form({ titulo: 'Outra', codigo: 't-1' }))).toMatchObject({ ok: false })
  })

  it('só a administração cria obras e muda o estado', async () => {
    sessaoComo('u-miguel')
    expect(await criarObra(null, form({ titulo: 'Não pode' }))).toMatchObject({ ok: false })
    expect(await alterarEstadoObra(null, form({ obraId: 'ob-1', estado: 'concluida' }))).toMatchObject({ ok: false })
    sessaoComo('b-u-ana')
    expect(await alterarEstadoObra(null, form({ obraId: 'ob-1', estado: 'concluida' }))).toMatchObject({ ok: false })
    sessaoComo('u-ana')
    expect(await alterarEstadoObra(null, form({ obraId: 'ob-1', estado: 'concluida' }))).toMatchObject({ ok: true })
    expect(db().obras.find((o) => o.id === 'ob-1')!.estado).toBe('concluida')
  })

  it('presença: grava e atualiza a do próprio dia; nada fora dos 7 dias', async () => {
    sessaoComo('u-miguel')
    const base = { entradaManha: '08:30', saidaManha: '12:30', entradaTarde: '13:30', saidaTarde: '17:30' }
    expect(await registarPresenca(null, form({ dia: '2026-10-14', ...base }))).toMatchObject({ ok: true })
    expect(await registarPresenca(null, form({ dia: '2026-10-14', ...base, saidaTarde: '18:00' }))).toMatchObject({ ok: true })
    const minhas = db().presencas.filter((p) => p.perfilId === 'u-miguel' && p.dia === '2026-10-14')
    expect(minhas).toHaveLength(1)
    expect(minhas[0].minutos).toBe(510)
    expect(await registarPresenca(null, form({ dia: '2026-09-01', ...base }))).toMatchObject({ ok: false })
    expect(await registarPresenca(null, form({ dia: '2026-10-13', ...base, saidaManha: '' }))).toMatchObject({ ok: false })
  })

  it('convite: só a administração convida; link de uso único que inicia a sessão', async () => {
    sessaoComo('u-miguel')
    expect(await convidarPessoa(null, form({ perfilId: 'u-pedro', email: 'pedro@exemplo.pt' }))).toMatchObject({ ok: false })
    sessaoComo('b-u-ana')
    expect(await convidarPessoa(null, form({ perfilId: 'u-pedro', email: 'pedro@exemplo.pt' }))).toMatchObject({ ok: false })
    sessaoComo('u-ana')
    expect(await convidarPessoa(null, form({ perfilId: 'u-pedro', email: 'pedro@exemplo.pt' }))).toMatchObject({ ok: true })
    const token = db().perfis.find((p) => p.id === 'u-pedro')!.conviteToken!
    expect(token.length).toBeGreaterThanOrEqual(30)

    semSessao()
    expect(await pedeRedirect(aceitarConvite(form({ token })))).toBe('/admin')
    expect((await getSessao())?.id).toBe('u-pedro')
    semSessao()
    expect(await pedeRedirect(aceitarConvite(form({ token })))).toBe(`/convite/${token}`) // já usado
    expect(await getSessao()).toBeNull()
  })

  it('convite expira ao fim de 7 dias', async () => {
    sessaoComo('u-ana')
    await convidarPessoa(null, form({ perfilId: 'u-pedro', email: 'pedro@exemplo.pt' }))
    const token = db().perfis.find((p) => p.id === 'u-pedro')!.conviteToken!
    vi.setSystemTime(new Date(Date.now() + 8 * 86_400_000)) // 8 dias depois de convidar
    semSessao()
    expect(await pedeRedirect(aceitarConvite(form({ token })))).toBe(`/convite/${token}`)
    expect(await getSessao()).toBeNull()
  })

  it('editar pessoa: email único e ninguém se tira da administração', async () => {
    sessaoComo('u-ana')
    expect(
      await alterarPessoa(null, form({ perfilId: 'u-pedro', nome: 'Pedro A.', email: 'pedro.novo@exemplo.pt', papel: 'montagem' })),
    ).toMatchObject({ ok: true })
    const ana = db().perfis.find((p) => p.id === 'u-ana')!
    expect(await alterarPessoa(null, form({ perfilId: 'u-miguel', nome: 'Miguel', email: ana.email, papel: 'montagem' }))).toMatchObject({
      ok: false,
    })
    expect(await alterarPessoa(null, form({ perfilId: 'u-ana', nome: 'Ana', email: ana.email, papel: 'montagem' }))).toMatchObject({
      ok: false,
    })
  })
})

describe('banco de horas: horas usadas', () => {
  const usar = (perfilId: string, tipo = 'folga', minutos = '60') =>
    registarHorasUsadas(null, form({ perfilId, dia: '2026-10-13', minutos, tipo }))

  it('o funcionário marca as suas horas em folga, mas não pagas nem de outra pessoa', async () => {
    sessaoComo('u-miguel')
    expect((await usar('u-miguel')).ok).toBe(true)
    expect((await usar('u-miguel', 'pagas')).ok).toBe(false)
    expect((await usar('u-pedro')).ok).toBe(false)
    expect((await usar('u-miguel', 'folga', '50')).ok).toBe(false) // não é quarto de hora
    expect(db().movimentosHoras).toHaveLength(1)
  })

  it('a administração marca pagas, anula e repõe; nunca noutra empresa', async () => {
    sessaoComo('u-ana')
    expect((await usar('u-miguel', 'pagas')).ok).toBe(true)
    expect((await usar('b-u-miguel')).ok).toBe(false)
    const m = db().movimentosHoras[0]
    expect((await anularHorasUsadas(null, form({ movimentoId: m.id }))).ok).toBe(true)
    expect(m.anuladoEm).not.toBeNull()
    expect((await reporHorasUsadas(null, form({ movimentoId: m.id }))).ok).toBe(true)
    expect(m.anuladoEm).toBeNull()
    sessaoComo('b-u-ana')
    expect((await anularHorasUsadas(null, form({ movimentoId: m.id }))).ok).toBe(false)
  })

  it('o funcionário só anula as suas nas primeiras 24 h', async () => {
    sessaoComo('u-miguel')
    await usar('u-miguel')
    const m = db().movimentosHoras[0]
    sessaoComo('u-pedro')
    expect((await anularHorasUsadas(null, form({ movimentoId: m.id }))).ok).toBe(false)
    sessaoComo('u-miguel')
    expect((await anularHorasUsadas(null, form({ movimentoId: m.id }))).ok).toBe(true)
    // Marcado há 25 h: já só a administração mexe.
    m.criadoEm = new Date(Date.now() - 25 * 3600e3).toISOString()
    expect((await reporHorasUsadas(null, form({ movimentoId: m.id }))).ok).toBe(false)
  })
})

describe('notas e fotografias', () => {
  const jpeg = `data:image/jpeg;base64,/9j/${'A'.repeat(40)}`
  const foto = (extra: Record<string, string> = {}) => form({ clientId: uuid(), obraId: 'ob-1', dataUrl: jpeg, miniatura: jpeg, ...extra })
  const pedir = async (id: string) =>
    (await verFotografia(new Request(`http://localhost/admin/fotografias/${id}`), { params: Promise.resolve({ id }) })).status

  it('a fotografia fica na obra, junto da nota, e um reenvio não a repete', async () => {
    sessaoComo('u-miguel')
    const antes = fotografiasDaObra('ob-1').length
    const notaClientId = uuid()
    expect((await criarNota(null, form({ clientId: notaClientId, obraId: 'ob-1', tipo: 'problema', texto: 'Vidro partido' }))).ok).toBe(
      true,
    )
    const clientId = uuid()
    for (let i = 0; i < 2; i++) expect((await carregarFotografia(null, foto({ clientId, notaClientId }))).ok).toBe(true)
    const fotos = fotografiasDaObra('ob-1')
    expect(fotos).toHaveLength(antes + 1)
    expect(db().notas.find((n) => n.id === fotos.find((f) => f.clientId === clientId)?.notaId)?.clientId).toBe(notaClientId)
  })

  it('só quem vê a obra guarda e abre as fotografias', async () => {
    sessaoComo('u-miguel')
    await carregarFotografia(null, foto())
    const { id } = fotografiasDaObra('ob-1')[0]
    expect(await pedir(id)).toBe(200)
    for (const outro of ['u-pedro', 'b-u-ana']) {
      sessaoComo(outro)
      expect((await carregarFotografia(null, foto())).ok).toBe(false)
      expect(await pedir(id)).toBe(404)
    }
    semSessao()
    expect(await pedir(id)).toBe(404)
  })

  it('recusa ficheiros que não são JPEG e elementos de outra obra', async () => {
    sessaoComo('u-miguel')
    expect((await carregarFotografia(null, foto({ dataUrl: 'data:image/svg+xml;base64,PHN2Zz4=' }))).ok).toBe(false)
    const deOutra = db().elementos.find((e) => e.obraId !== 'ob-1')!.id
    expect((await carregarFotografia(null, foto({ elementoId: deOutra }))).ok).toBe(false)
    const nota = form({ clientId: uuid(), obraId: 'ob-1', tipo: 'problema', texto: 'Teste', elementoId: deOutra })
    expect((await criarNota(null, nota)).ok).toBe(false)
  })

  it('com os módulos desligados não grava', async () => {
    db().empresas.find((e) => e.id === 'emp-a')!.modulos = ['presencas', 'dashboard']
    sessaoComo('u-ana')
    expect((await carregarFotografia(null, foto())).ok).toBe(false)
    expect((await criarNota(null, form({ clientId: uuid(), obraId: 'ob-1', tipo: 'problema', texto: 'Teste' }))).ok).toBe(false)
  })

  it('só a administração arquiva; a fotografia sai da obra mas o registo fica', async () => {
    sessaoComo('u-miguel')
    await carregarFotografia(null, foto())
    const { id } = fotografiasDaObra('ob-1')[0]
    expect((await arquivarFotografia(id)).ok).toBe(false)
    sessaoComo('u-ana')
    expect((await arquivarFotografia(id)).ok).toBe(true)
    expect(fotografiasDaObra('ob-1').some((f) => f.id === id)).toBe(false)
    expect(db().fotografias.find((f) => f.id === id)?.arquivadoEm).toBeTruthy()
  })
})

describe('valores e salários', () => {
  beforeEach(() => sessaoComo('u-ana'))

  it('um só formulário grava salários e valores; o custo/hora sai do salário', async () => {
    const r = await guardarValores(null, form({ 's_u-rui': '1.700', 'v_ob-1': '30 000', 'v_ob-2': '' }))
    expect(r).toMatchObject({ ok: true, mensagem: 'Valores guardados.' })
    expect(custoAtual('u-rui')).toMatchObject({ valor: 17.11, salario: { mensal: 1700 } })
    // O aumento não muda as obras antigas: as linhas anteriores ficam.
    expect(historicoCustoHora('u-rui')).toHaveLength(3)
    expect(db().obras.find((o) => o.id === 'ob-1')!.valorContratado).toBe(30000)
    expect(await guardarValores(null, form({ 's_u-rui': '1700' }))).toMatchObject({ mensagem: 'Sem alterações.' })
  })

  it('primeiro salário vale desde o primeiro registo; corrigir no mesmo dia não cria outra linha', async () => {
    db().custosHora = db().custosHora.filter((c) => c.perfilId !== 'u-joao')
    expect(valoresParaPreencher('emp-a').faltamSalarios).toBe(1)
    await definirSalario(null, form({ perfilId: 'u-joao', mensal: '1400' }))
    expect(valoresParaPreencher('emp-a').faltamSalarios).toBe(0)
    expect(resumoFinanceiroObra('emp-a', 'ob-2')!.semCusto).toEqual([])
    await definirSalario(null, form({ perfilId: 'u-joao', mensal: '1500' }))
    expect(historicoCustoHora('u-joao')).toHaveLength(1)
    expect(custoAtual('u-joao')!.salario!.mensal).toBe(1500)
  })

  it('mudar as regras da empresa recalcula quem tem salário, só nessa empresa', async () => {
    const antes = custoAtual('u-ana')!.valor
    const outra = custoAtual('b-u-ana')!.valor
    const regras = { meses: '14', encargosPct: '30', alimentacaoDia: '6', outrosMes: '50', diasAno: '225', horasSemana: '40' }
    expect(await guardarRegrasSalario(null, form(regras))).toMatchObject({ ok: true })
    expect(custoAtual('u-ana')!.valor).toBeGreaterThan(antes)
    expect(custoAtual('b-u-ana')!.valor).toBe(outra)
  })

  it('pagamentos e trabalhos a mais contam na obra; as equipas não os veem no histórico', async () => {
    const antes = resumoFinanceiroObra('emp-a', 'ob-1')!
    await lancarMovimento(null, form({ obraId: 'ob-1', tipo: 'extra', valor: '500', data: '2026-10-01' }))
    await lancarMovimento(null, form({ obraId: 'ob-1', tipo: 'pagamento', valor: '1000', data: '2026-10-01' }))
    const r = resumoFinanceiroObra('emp-a', 'ob-1')!
    expect(r.valorContratado).toBe(antes.valorContratado! + 500)
    expect(r.recebido).toBe(antes.recebido + 1000)
    expect(r.porReceber).toBeCloseTo(antes.porReceber! - 500)
    expect(historicoDaObra('ob-1', { financeiro: false }).some((h) => h.entidade === 'obra_movimentos')).toBe(false)
    await arquivarMovimento(db().obraMovimentos.at(-1)!.id)
    expect(resumoFinanceiroObra('emp-a', 'ob-1')!.recebido).toBe(antes.recebido)
  })

  it('só a administração, e só na sua empresa', async () => {
    const extra = { obraId: 'ob-1', tipo: 'extra', valor: '500', data: '2026-10-01' }
    const n = db().obraMovimentos.length
    for (const quem of ['u-carlos', 'u-miguel']) {
      sessaoComo(quem)
      expect(await guardarValores(null, form({ 's_u-rui': '9000' }))).toMatchObject({ ok: false })
      expect(await definirSalario(null, form({ perfilId: 'u-rui', mensal: '9000' }))).toMatchObject({ ok: false })
      expect(await lancarMovimento(null, form(extra))).toMatchObject({ ok: false })
    }
    sessaoComo('b-u-ana')
    expect(await guardarValores(null, form({ 'v_b-ob-1': '7777', 's_u-rui': '9000' }))).toMatchObject({ ok: false })
    expect(db().obras.find((o) => o.id === 'b-ob-1')!.valorContratado).not.toBe(7777)
    expect(await lancarMovimento(null, form(extra))).toMatchObject({ ok: false })
    expect(db().obraMovimentos).toHaveLength(n)
    expect(custoAtual('u-rui')!.salario!.mensal).toBe(1640)
  })

  it('presença que não foi para nenhuma obra conta como hora paga sem obra', () => {
    const d = db()
    const antes = horasSemObra('emp-a', 'tudo').minutos
    const p = d.presencas.find((x) => x.empresaId === 'emp-a')!
    d.presencas.push({ ...p, id: 'x', perfilId: 'u-pedro', dia: '2026-01-05' })
    expect(horasSemObra('emp-a', 'tudo').minutos).toBeGreaterThan(antes)
  })

  it('dados da obra: prazo e contacto do cliente; mudar de cliente não altera o anterior', async () => {
    const dados = {
      obraId: 'ob-1',
      titulo: 'Moradia nova',
      cliente: 'Outro Cliente',
      telefone: '910 000 111',
      email: '',
      morada: 'Faro',
      dataPrevistaFim: '2027-03-01',
    }
    const antigo = { ...db().clientes.find((c) => c.id === 'cl-1')! }
    expect(await alterarDadosObra(null, form(dados))).toMatchObject({ ok: true })
    const obra = db().obras.find((o) => o.id === 'ob-1')!
    expect(obra).toMatchObject({ titulo: 'Moradia nova', morada: 'Faro', dataPrevistaFim: '2027-03-01T20:00:00.000Z' })
    expect(db().clientes.find((c) => c.id === obra.clienteId)).toMatchObject({ nome: 'Outro Cliente', telefone: '910 000 111' })
    expect(db().clientes.find((c) => c.id === 'cl-1')).toEqual(antigo)
    sessaoComo('u-miguel')
    expect(await alterarDadosObra(null, form(dados))).toMatchObject({ ok: false })
  })
})
