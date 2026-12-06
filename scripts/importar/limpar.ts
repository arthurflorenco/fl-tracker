/**
 * Limpa as respostas dos Google Forms (diário de trabalho + registo de presença) e prepara a revisão.
 *
 *   node --experimental-strip-types scripts/importar/limpar.ts <pasta>
 *
 * <pasta> (FORA do repositório — tem dados pessoais) deve ter:
 *   diario.csv    Carimbo, Obra, Tarefa, Nome do Colaborador, Hora de Inicio, Hora de Fim, VÃO, KM, OBS, data
 *   presenca.csv  Carimbo, nome, data, entrada manha, saida manha, entrada tarde, saida tarde
 *   diario-novo.csv (opcional) formulário novo, com secções por departamento:
 *                 Carimbo, Nome, Data, departamento, Tarefa, Hora inicio/fim man, Obs man,
 *                 Obra/Tarefa/Hora inicio/Hora fim/obs montagem, Obra/Tarefa/hora inicio/Hora fim/Vao/obs oficina
 *
 * Gera:
 *   <pasta>/revisao/pessoas.csv  grafia → pessoa   (a empresa revê a coluna "pessoa")
 *   <pasta>/revisao/obras.csv    grafia → obra     (a empresa revê as colunas "obra" e "codigo")
 *   <pasta>/limpo/registos.csv   registos de tempo já com pessoa/obra/dia corrigidos
 *   <pasta>/limpo/presencas.csv
 *   <pasta>/relatorio.md         números e linhas com problemas
 *
 * Correr de novo é seguro: as alterações feitas à mão em revisao/*.csv são mantidas.
 */
import fs from 'node:fs'
import path from 'node:path'
import { agrupar, corrigirData, escreverCsv, lerCsv, lerHora, lerKm, normalizar, type Agrupamento } from '../../src/lib/importar/limpeza.ts'

const pasta = process.argv[2]
if (!pasta) {
  console.error('Uso: node --experimental-strip-types scripts/importar/limpar.ts <pasta-dos-dados>')
  process.exit(1)
}
const ler = (f: string) => lerCsv(fs.readFileSync(path.join(pasta, f), 'utf8')).slice(1)
const gravar = (f: string, conteudo: string) => {
  fs.mkdirSync(path.dirname(path.join(pasta, f)), { recursive: true })
  fs.writeFileSync(path.join(pasta, f), conteudo)
}
const limpa = (s: string | undefined) => (s ?? '').trim().replace(/\s+/g, ' ')

/** Tarefas do formulário → etapa da obra (as tarefas viram "atividades" no FL Tracker). */
export const ETAPA_DA_TAREFA: Record<string, string> = {
  Medida: 'Medição',
  Corte: 'Fábrica',
  CNC: 'Fábrica',
  Estruturação: 'Fábrica',
  Ferragens: 'Fábrica',
  Cunho: 'Fábrica',
  Carga: 'Transporte',
  Descarga: 'Transporte',
  Viagem: 'Transporte',
  Montagem: 'Obra',
  Desmontagem: 'Obra',
  Acabamentos: 'Obra',
  Outros: 'Outros',
}

/** Tarefa escrita de qualquer forma ("Estruturaçao", "estruturação") → nome canónico. */
const TAREFA_NORMALIZADA = new Map(Object.keys(ETAPA_DA_TAREFA).map((t) => [normalizar(t), t]))
const tarefaCanonica = (t: string) => TAREFA_NORMALIZADA.get(normalizar(t)) ?? t

/**
 * Formulário novo → mesmo formato do diário antigo:
 * [carimbo, obra, tarefa, nome, inicio, fim, vao, km, obs, data]. Cada linha tem uma secção preenchida
 * (montagem, oficina ou outra — "man", sem obra: fica com o departamento como obra).
 */
function doFormularioNovo(l: string[]): string[] {
  const [carimbo, nome, data, departamento, tarefaMan, iniMan, fimMan, obsMan] = l
  const [obraMont, tarefaMont, iniMont, fimMont, obsMont] = l.slice(8, 13)
  const [obraOf, tarefaOf, iniOf, fimOf, vaoOf, obsOf] = l.slice(13, 19)
  if (limpa(obraMont) || limpa(iniMont)) return [carimbo, obraMont, tarefaMont, nome, iniMont, fimMont, '', '', obsMont, data]
  if (limpa(obraOf) || limpa(iniOf)) return [carimbo, obraOf, tarefaOf, nome, iniOf, fimOf, vaoOf, '', obsOf, data]
  return [carimbo, departamento, tarefaMan, nome, iniMan, fimMan, '', '', obsMan, data]
}

/** Linhas escritas pela própria app (coluna "Origem"): já estão na app, não se importam outra vez. */
const daApp = (l: string[]) => l.some((c) => c.trim() === 'App FL Tracker')
const novoCaminho = path.join(pasta, 'diario-novo.csv')
const diarioNovo = fs.existsSync(novoCaminho) ? ler('diario-novo.csv').filter((l) => l.length >= 10 && l[0] && !daApp(l)) : []
/** Linha na folha de origem ("12" no diário antigo, "novo 3" no formulário novo; 1 = cabeçalho). */
const diarioAntigo = ler('diario.csv').filter((l) => l.length >= 6 && l[0])
const diario = [...diarioAntigo, ...diarioNovo.map(doFormularioNovo)]
const linhaDoDiario = (i: number) => (i < diarioAntigo.length ? String(i + 2) : `novo ${i - diarioAntigo.length + 2}`)
const presenca = ler('presenca.csv').filter((l) => l.length >= 3 && l[0] && !daApp(l))

/** Junta o agrupamento automático com o que já foi revisto à mão (coluna 2 do ficheiro existente). */
function comRevisao(ficheiro: string, automatico: Agrupamento[]) {
  const revisto = new Map<string, string[]>()
  const caminho = path.join(pasta, ficheiro)
  if (fs.existsSync(caminho)) for (const l of lerCsv(fs.readFileSync(caminho, 'utf8')).slice(1)) revisto.set(l[0], l)
  return automatico.map((a) => ({ ...a, revisto: revisto.get(a.grafia) }))
}

// ── Pessoas (diário + presença, juntas) ───────────────────────────────────────
const linhasTeste = (nome: string) => /^teste$/i.test(nome.trim())
const pessoasAuto = agrupar(
  [...diario.map((l) => l[3]), ...presenca.map((l) => l[1])].filter((n) => n && !linhasTeste(n)),
  { primeiroNome: true },
)
const pessoas = comRevisao('revisao/pessoas.csv', pessoasAuto)
const pessoaDe = new Map(pessoas.map((p) => [p.grafia, limpa(p.revisto?.[1]) || p.canonico]))
gravar(
  'revisao/pessoas.csv',
  escreverCsv([
    ['grafia', 'pessoa', 'registos', 'como_foi_agrupado', 'email'],
    ...pessoas
      .sort((a, b) => (pessoaDe.get(a.grafia) ?? '').localeCompare(pessoaDe.get(b.grafia) ?? '') || b.registos - a.registos)
      .map((p) => [p.grafia, pessoaDe.get(p.grafia), p.registos, p.revisto ? 'revisto' : p.metodo, p.revisto?.[4] ?? '']),
  ]),
)

// ── Obras ─────────────────────────────────────────────────────────────────────
const obrasAuto = agrupar(diario.map((l) => l[1]))
const obras = comRevisao('revisao/obras.csv', obrasAuto)
const obraDe = new Map(obras.map((o) => [o.grafia, limpa(o.revisto?.[1]) || o.canonico]))
const nomesObra = [...new Set(obraDe.values())]
const registosPorObra = new Map<string, number>()
for (const o of obras) registosPorObra.set(obraDe.get(o.grafia)!, (registosPorObra.get(obraDe.get(o.grafia)!) ?? 0) + o.registos)
// Código: o revisto, se houver; senão H-001… por ordem de nº de registos (H = histórico importado).
// Obras novas numa nova corrida recebem o próximo H-nnn livre (os códigos já revistos nunca mudam).
const codigoRevisto = new Map(obras.filter((o) => limpa(o.revisto?.[2])).map((o) => [obraDe.get(o.grafia)!, limpa(o.revisto![2])]))
const usados = new Set(codigoRevisto.values())
let proximoH = 1
const novoCodigo = () => {
  while (usados.has(`H-${String(proximoH).padStart(3, '0')}`)) proximoH++
  const c = `H-${String(proximoH).padStart(3, '0')}`
  usados.add(c)
  return c
}
const codigoDe = new Map(
  nomesObra
    .sort((a, b) => (registosPorObra.get(b) ?? 0) - (registosPorObra.get(a) ?? 0) || a.localeCompare(b))
    .map((nome) => [nome, codigoRevisto.get(nome) ?? novoCodigo()]),
)
gravar(
  'revisao/obras.csv',
  escreverCsv([
    ['grafia', 'obra', 'codigo', 'registos', 'como_foi_agrupado'],
    ...obras
      .sort((a, b) => codigoDe.get(obraDe.get(a.grafia)!)!.localeCompare(codigoDe.get(obraDe.get(b.grafia)!)!) || b.registos - a.registos)
      .map((o) => [o.grafia, obraDe.get(o.grafia), codigoDe.get(obraDe.get(o.grafia)!), o.registos, o.revisto ? 'revisto' : o.metodo]),
  ]),
)

// ── Registos de tempo ─────────────────────────────────────────────────────────
type Problema = { linha: number | string; motivo: string; texto: string }
const problemas: Problema[] = []
const avisos: Problema[] = []
const datasCorrigidas = { 'data-corrigida': 0, carimbo: 0 }
const registos: (string | number | null)[][] = []
diario.forEach((l, i) => {
  const linha = linhaDoDiario(i)
  const [carimbo, obraTxt, tarefaTxt, nome, ini, fim, vao, kmTxt, obs, data] = l
  const tarefa = tarefaCanonica(limpa(tarefaTxt))
  const texto = `${carimbo} · ${limpa(nome)} · ${limpa(obraTxt)} · ${tarefa} · ${ini}–${fim}`
  if (linhasTeste(nome)) return problemas.push({ linha, motivo: 'linha de teste', texto })
  const pessoa = pessoaDe.get(limpa(nome))
  const obra = obraDe.get(limpa(obraTxt))
  if (!pessoa) return problemas.push({ linha, motivo: 'sem nome', texto })
  if (!obra) return problemas.push({ linha, motivo: 'sem obra', texto })
  const tarefaLimpa = limpa(tarefa) || 'Outros'
  if (!ETAPA_DA_TAREFA[tarefaLimpa]) avisos.push({ linha, motivo: `tarefa desconhecida "${tarefa}" → Outros`, texto })
  const a = lerHora(ini)
  const b = lerHora(fim)
  if (a === null || b === null) return problemas.push({ linha, motivo: 'hora inválida', texto })
  if (b <= a) return problemas.push({ linha, motivo: 'fim antes do início', texto })
  if (b - a > 12 * 60) avisos.push({ linha, motivo: 'mais de 12 h seguidas', texto })
  const { dia, origem } = corrigirData(data ?? '', carimbo)
  if (origem !== 'data') datasCorrigidas[origem]++
  const { km, odometro } = lerKm(kmTxt ?? '')
  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  registos.push([
    linha,
    dia,
    hhmm(a),
    hhmm(b),
    b - a,
    pessoa,
    codigoDe.get(obra)!,
    obra,
    ETAPA_DA_TAREFA[tarefaLimpa] ?? 'Outros',
    ETAPA_DA_TAREFA[tarefaLimpa] ? tarefaLimpa : 'Outros',
    limpa(vao),
    km,
    odometro,
    limpa(obs),
    origem,
  ])
})
gravar(
  'limpo/registos.csv',
  escreverCsv([
    [
      'linha_folha',
      'dia',
      'inicio',
      'fim',
      'minutos',
      'pessoa',
      'obra_codigo',
      'obra',
      'etapa',
      'tarefa',
      'vao',
      'km',
      'conta_km',
      'nota',
      'origem_data',
    ],
    ...registos,
  ]),
)

// Registos repetidos (mesma pessoa, dia e hora) e sobrepostos.
const porPessoaDia = new Map<string, (string | number | null)[][]>()
for (const r of registos) {
  const k = `${r[5]}|${r[1]}`
  porPessoaDia.set(k, [...(porPessoaDia.get(k) ?? []), r])
}
let sobrepostos = 0
for (const lista of porPessoaDia.values()) {
  lista.sort((x, y) => String(x[2]).localeCompare(String(y[2])))
  for (let i = 1; i < lista.length; i++)
    if (String(lista[i][2]) < String(lista[i - 1][3])) {
      sobrepostos++
      avisos.push({
        linha: String(lista[i][0]),
        motivo: `sobreposto à linha ${lista[i - 1][0]}`,
        texto: `${lista[i][5]} · ${lista[i][1]} · ${lista[i][2]}–${lista[i][3]}`,
      })
    }
}

// ── Presenças ─────────────────────────────────────────────────────────────────
const presencas: (string | number | null)[][] = []
presenca.forEach((l, i) => {
  const [carimbo, nome, data, em, sm, et, st] = l
  const pessoa = pessoaDe.get(limpa(nome))
  if (!pessoa) return problemas.push({ linha: i + 2, motivo: 'presença sem nome', texto: l.join(' · ') })
  const { dia, origem } = corrigirData(data ?? '', carimbo)
  if (origem !== 'data') avisos.push({ linha: i + 2, motivo: `presença: data "${data}" → ${dia}`, texto: `${pessoa}` })
  const h = (s?: string) => {
    const m = lerHora(s ?? '')
    return m === null ? '' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  }
  const periodos: [string, string][] = [
    [h(em), h(sm)],
    [h(et), h(st)],
  ]
  // Formulário respondido com uma coluna a menos (ex.: "", 08:30, 12:30): encostar à esquerda.
  const horas = [h(em), h(sm), h(et), h(st)].filter(Boolean)
  if (horas.length === 2 && !h(em)) periodos.splice(0, 2, [horas[0], horas[1]], ['', ''])
  const minutos = periodos.reduce((t, [a, b]) => (a && b && b > a ? t + lerHora(b)! - lerHora(a)! : t), 0)
  presencas.push([i + 2, dia, pessoa, periodos[0][0], periodos[0][1], periodos[1][0], periodos[1][1], minutos])
})
// Se a mesma pessoa respondeu duas vezes para o mesmo dia, fica a última resposta.
const ultimaPresenca = new Map(presencas.map((p) => [`${p[2]}|${p[1]}`, p]))
gravar(
  'limpo/presencas.csv',
  escreverCsv([
    ['linha_folha', 'dia', 'pessoa', 'entrada_manha', 'saida_manha', 'entrada_tarde', 'saida_tarde', 'minutos'],
    ...ultimaPresenca.values(),
  ]),
)

// ── Relatório ─────────────────────────────────────────────────────────────────
const horas = (min: number) => `${(min / 60).toLocaleString('pt-PT', { maximumFractionDigits: 1 })} h`
const totalMin = registos.reduce((t, r) => t + Number(r[4]), 0)
const nPessoas = new Set(pessoaDe.values()).size
const porPessoa = new Map<string, number>()
for (const r of registos) porPessoa.set(String(r[5]), (porPessoa.get(String(r[5])) ?? 0) + Number(r[4]))
const dias = registos.map((r) => String(r[1])).sort()
const rever = (lista: { metodo: string; revisto?: unknown }[]) =>
  lista.filter((x) => !x.revisto && (x.metodo === 'parecido' || x.metodo === 'primeiro-nome')).length

gravar(
  'relatorio.md',
  `# Relatório da limpeza — ${new Date().toISOString().slice(0, 16).replace('T', ' ')}

## Diário de trabalho
- Linhas na folha: **${diario.length}** → importáveis: **${registos.length}**, rejeitadas: **${problemas.filter((p) => !p.motivo.startsWith('presença')).length}**
- Período: ${dias[0]} a ${dias.at(-1)} · Total: **${horas(totalMin)}**
- Datas: ${datasCorrigidas['data-corrigida']} com o ano corrigido; ${datasCorrigidas.carimbo} sem data válida (usado o dia do envio do formulário)
- Registos sobrepostos (mesma pessoa, mesma hora): ${sobrepostos}

## Pessoas: ${pessoas.length} grafias → **${nPessoas} pessoas** (${rever(pessoas)} agrupamentos a confirmar)
${[...porPessoa.entries()]
  .sort((a, b) => b[1] - a[1])
  .map(([p, m]) => `- ${p}: ${horas(m)}`)
  .join('\n')}

## Obras: ${obras.length} grafias → **${nomesObra.length} obras** (${rever(obras)} agrupamentos a confirmar)

## Presença
- ${presenca.length} respostas → ${ultimaPresenca.size} dias-pessoa

## Como rever
1. Abrir \`revisao/pessoas.csv\`: na coluna **pessoa**, escrever o mesmo nome para grafias que são a mesma pessoa. Preencher **email** para quem vai usar a app.
2. Abrir \`revisao/obras.csv\`: na coluna **obra**, escrever o mesmo nome para grafias que são a mesma obra; ajustar **codigo** se quiser.
3. Linhas com "parecido" ou "primeiro-nome" foram agrupadas automaticamente — confirmar.
4. Correr o script outra vez: as correções ficam guardadas.

## Linhas rejeitadas
${problemas.map((p) => `- linha ${p.linha} — ${p.motivo}: ${p.texto}`).join('\n') || '- nenhuma'}

## Avisos (importadas, mas convém ver)
${avisos.map((p) => `- linha ${p.linha} — ${p.motivo}: ${p.texto}`).join('\n') || '- nenhum'}
`,
)

console.log(
  `Diário: ${registos.length}/${diario.length} importáveis (${horas(totalMin)}) · ${nPessoas} pessoas · ${nomesObra.length} obras · presenças: ${ultimaPresenca.size}`,
)
console.log(`Ver ${path.join(pasta, 'relatorio.md')}`)
