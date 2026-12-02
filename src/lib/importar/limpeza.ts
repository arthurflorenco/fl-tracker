/**
 * Limpeza de dados importados de folhas de cálculo (ex.: respostas de Google Forms).
 * Funções puras, sem dependências, para poderem correr no script de importação
 * (`node --experimental-strip-types scripts/importar/limpar.ts`) e nos testes.
 *
 * Problemas típicos que resolvem:
 * - o mesmo nome escrito de várias formas ("Helio costa", "HELIO COSTA", "Hélio  costa");
 * - datas com o ano mal escrito ("0026/05/12", "1016/11/26");
 * - quilómetros escritos como texto ("46 km", "7,5") ou leitura do conta-quilómetros.
 */

/** Lê CSV (RFC 4180: aspas, vírgulas e quebras de linha dentro de aspas). */
export function lerCsv(texto: string): string[][] {
  const linhas: string[][] = []
  let linha: string[] = []
  let campo = ''
  let aspas = false
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]
    if (aspas) {
      if (c === '"') {
        if (texto[i + 1] === '"') {
          campo += '"'
          i++
        } else aspas = false
      } else campo += c
    } else if (c === '"') aspas = true
    else if (c === ',') {
      linha.push(campo)
      campo = ''
    } else if (c === '\n') {
      linha.push(campo)
      linhas.push(linha)
      linha = []
      campo = ''
    } else if (c !== '\r') campo += c
  }
  if (campo || linha.length) {
    linha.push(campo)
    linhas.push(linha)
  }
  return linhas
}

/** Escreve CSV (sempre com aspas, para o Excel e o Google Sheets abrirem bem). */
export function escreverCsv(linhas: (string | number | null | undefined)[][]): string {
  return linhas.map((l) => l.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n') + '\n'
}

/** Chave de comparação: minúsculas, sem acentos, só letras/números, espaços simples. */
export function normalizar(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** Distância de edição (quantas letras é preciso mudar para passar de `a` a `b`). */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  let anterior = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const atual = [i]
    for (let j = 1; j <= b.length; j++) {
      atual[j] = Math.min(anterior[j] + 1, atual[j - 1] + 1, anterior[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    anterior = atual
  }
  return anterior[b.length]
}

const MINUSCULAS = new Set(['da', 'de', 'do', 'das', 'dos', 'e'])
/** "MARIA COSTA" / "rui pedro" → "Maria Costa" / "Rui Pedro" (siglas curtas ficam: "ABC"). */
export function bonito(s: string): string {
  return s
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((p, i) => {
      if (/^[A-Z0-9&.-]{2,4}$/.test(p)) return p // sigla
      const m = p.toLocaleLowerCase('pt-PT')
      return i > 0 && MINUSCULAS.has(m) ? m : m.charAt(0).toLocaleUpperCase('pt-PT') + m.slice(1)
    })
    .join(' ')
}

/** Quantos erros de escrita se toleram, conforme o tamanho do nome. */
const tolerancia = (n: number) => (n <= 4 ? 0 : n <= 8 ? 1 : n <= 14 ? 2 : 3)

export type Metodo = 'igual' | 'parecido' | 'primeiro-nome' | 'novo'

export interface Agrupamento {
  /** Texto tal como veio da folha (sem espaços nas pontas). */
  grafia: string
  /** Nome escolhido para o grupo (a grafia mais usada, com maiúsculas arrumadas). */
  canonico: string
  registos: number
  /** Como foi agrupado — "parecido" e "primeiro-nome" devem ser revistos por uma pessoa. */
  metodo: Metodo
}

/**
 * Agrupa grafias do mesmo nome. Começa pelas mais usadas (que viram o nome do grupo);
 * as restantes juntam-se a um grupo se forem iguais depois de normalizar, ou parecidas
 * (poucas letras de diferença). Com `primeiroNome`, um nome só com uma palavra ("Helio")
 * junta-se ao único grupo cujo primeiro nome é esse ("Helio Costa").
 */
export function agrupar(textos: string[], opcoes: { primeiroNome?: boolean } = {}): Agrupamento[] {
  const contagem = new Map<string, number>()
  for (const t of textos) {
    const g = t.trim().replace(/\s+/g, ' ')
    if (!g) continue
    contagem.set(g, (contagem.get(g) ?? 0) + 1)
  }
  const ordenadas = [...contagem.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  const grupos: { chave: string; canonico: string }[] = []
  const resultado: Agrupamento[] = []
  const pendentesPrimeiroNome: [string, number][] = []

  for (const [grafia, registos] of ordenadas) {
    const chave = normalizar(grafia)
    if (!chave) continue
    const igual = grupos.find((g) => g.chave === chave)
    if (igual) {
      resultado.push({ grafia, canonico: igual.canonico, registos, metodo: 'igual' })
      continue
    }
    const parecido = grupos.find(
      (g) =>
        Math.abs(g.chave.length - chave.length) <= 3 && levenshtein(g.chave, chave) <= tolerancia(Math.min(g.chave.length, chave.length)),
    )
    if (parecido) {
      resultado.push({ grafia, canonico: parecido.canonico, registos, metodo: 'parecido' })
      continue
    }
    if (opcoes.primeiroNome && !chave.includes(' ')) {
      pendentesPrimeiroNome.push([grafia, registos])
      continue
    }
    grupos.push({ chave, canonico: bonito(grafia) })
    resultado.push({ grafia, canonico: bonito(grafia), registos, metodo: 'novo' })
  }

  // Nomes de uma só palavra: só depois de conhecer todos os nomes completos.
  for (const [grafia, registos] of pendentesPrimeiroNome) {
    const chave = normalizar(grafia)
    const candidatos = grupos.filter((g) => g.chave.split(' ')[0] === chave && g.chave.includes(' '))
    const mesmo = grupos.find((g) => g.chave === chave)
    if (mesmo) resultado.push({ grafia, canonico: mesmo.canonico, registos, metodo: 'igual' })
    else if (candidatos.length === 1) resultado.push({ grafia, canonico: candidatos[0].canonico, registos, metodo: 'primeiro-nome' })
    else {
      grupos.push({ chave, canonico: bonito(grafia) })
      resultado.push({ grafia, canonico: bonito(grafia), registos, metodo: 'novo' })
    }
  }
  return resultado
}

const DIA_MS = 86_400_000
const paraData = (a: number, m: number, d: number) => {
  const dt = new Date(Date.UTC(a, m - 1, d))
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? dt : null
}
const iso = (dt: Date) => dt.toISOString().slice(0, 10)

/**
 * Escolhe o dia do trabalho. Usa a coluna "data" se for plausível (até 31 dias antes do envio
 * do formulário e nunca depois); corrige anos como "0026" → 2026; senão usa o dia do envio.
 */
export function corrigirData(data: string, carimbo: string): { dia: string; origem: 'data' | 'data-corrigida' | 'carimbo' } {
  const [ca, cm, cd] = carimbo.slice(0, 10).split(/[/-]/).map(Number)
  const envio = paraData(ca, cm, cd)
  if (!envio) throw new Error(`Carimbo inválido: ${carimbo}`)
  const plausivel = (dt: Date | null) => dt && dt.getTime() <= envio.getTime() && envio.getTime() - dt.getTime() <= 31 * DIA_MS
  const partes = data.trim().split(/[/-]/).map(Number)
  if (partes.length === 3 && partes.every(Number.isFinite)) {
    const [a, m, d] = partes
    const direta = paraData(a, m, d)
    if (plausivel(direta)) return { dia: iso(direta!), origem: 'data' }
    const corrigida = paraData(ca, m, d) // ano mal escrito: usar o ano do envio
    if (plausivel(corrigida)) return { dia: iso(corrigida!), origem: 'data-corrigida' }
  }
  return { dia: iso(envio), origem: 'carimbo' }
}

/** "46 km", "7,5", "5km" → 46 / 7.5 / 5. Acima de 1000 é leitura do conta-quilómetros, não distância. */
export function lerKm(texto: string): { km: number | null; odometro: number | null } {
  const m = texto.replace(',', '.').match(/\d+(\.\d+)?/)
  if (!m) return { km: null, odometro: null }
  const n = Number(m[0])
  return n > 1000 ? { km: null, odometro: n } : { km: n, odometro: null }
}

/** "08:30:00" ou "8:30" → minutos desde a meia-noite. */
export function lerHora(texto: string): number | null {
  const m = texto.trim().match(/^(\d{1,2}):(\d{2})/)
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  return h < 24 && min < 60 ? h * 60 + min : null
}
