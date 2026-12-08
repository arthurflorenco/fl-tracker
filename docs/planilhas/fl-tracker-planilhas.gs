/**
 * FL Tracker → Google Sheets (Google Apps Script, aplicação Web).
 *
 * A app envia as horas e as presenças lançadas e este script escreve-as nas planilhas onde caem as
 * respostas dos Google Forms da empresa — com as mesmas colunas, como se tivessem vindo do formulário.
 *
 * Instalação (uma vez, na conta Google dona das planilhas):
 *  1. script.google.com → Novo projeto → colar este ficheiro.
 *  2. ⚙ Definições do projeto → Fuso horário: o da empresa (ex.: Europe/Lisbon).
 *     Configuração — em CONFIG (abaixo, só na cópia privada do projeto, nunca no repositório) ou nas
 *     Propriedades do script (têm prioridade):
 *       SEGREDO           (dado pela app; o mesmo fica configurado na app)
 *       PLANILHA_HORAS    (ID da planilha das horas: o texto entre /d/ e /edit no endereço)
 *       PLANILHA_PRESENCA (ID da planilha das presenças)
 *  3. Implementar → Nova implementação → Aplicação Web → Executar como: eu; Quem tem acesso: Qualquer pessoa
 *     → Implementar → Autorizar → copiar o URL da aplicação Web e configurá-lo na app.
 *
 * Pedido (POST, JSON): { segredo, folha: 'horas' | 'presenca', linhas: [{ id, valores: { "Cabeçalho": valor } }] }
 * - Escreve por NOME de coluna (lê a 1.ª linha). Colunas que não existam são ignoradas.
 * - Acrescenta no fim as colunas "ID FL Tracker" e "Origem" (se ainda não existirem).
 * - Se o ID já estiver na planilha, ATUALIZA essa linha (correções feitas na app); senão acrescenta uma linha.
 * - Valores "AAAA-MM-DD" → data; "HH:MM" → hora; "AAAA-MM-DDTHH:MM…Z" → data e hora (como texto, ver converter).
 */
var CONFIG = { SEGREDO: '', PLANILHA_HORAS: '', PLANILHA_PRESENCA: '' }
var COL_ID = 'ID FL Tracker'
var COL_ORIGEM = 'Origem'
var ORIGEM = 'App FL Tracker'
// Coluna que identifica o separador certo dentro de cada planilha (o das respostas do formulário).
var MARCA = { horas: 'Hora inicio montagem', presenca: 'entrada manha' }

/** Propriedade do script ou, se não existir, o valor em CONFIG. */
function cfg(nome) {
  return PropertiesService.getScriptProperties().getProperty(nome) || CONFIG[nome] || ''
}

function doPost(e) {
  var pedido
  try {
    pedido = JSON.parse(e.postData.contents)
  } catch (err) {
    return resposta({ ok: false, erro: 'JSON inválido' })
  }
  if (!pedido || !cfg('SEGREDO') || pedido.segredo !== cfg('SEGREDO')) return resposta({ ok: false, erro: 'Sem autorização' })
  var idPlanilha = cfg(pedido.folha === 'presenca' ? 'PLANILHA_PRESENCA' : 'PLANILHA_HORAS')
  if (!idPlanilha) return resposta({ ok: false, erro: 'Planilha não configurada' })

  var lock = LockService.getScriptLock()
  lock.waitLock(30000)
  try {
    var folha = separador(SpreadsheetApp.openById(idPlanilha), MARCA[pedido.folha] || MARCA.horas)
    var cab = cabecalhos(folha)
    var colId = cab.indexOf(COL_ID)
    var ultima = folha.getLastRow()
    var ids =
      ultima > 1
        ? folha
            .getRange(2, colId + 1, ultima - 1, 1)
            .getValues()
            .map(function (l) {
              return String(l[0])
            })
        : []
    var escritas = 0
    ;(pedido.linhas || []).forEach(function (l) {
      var valores = l.valores || {}
      valores[COL_ID] = l.id
      valores[COL_ORIGEM] = ORIGEM
      var i = ids.indexOf(String(l.id))
      var n = i >= 0 ? i + 2 : folha.getLastRow() + 1
      var atual =
        i >= 0
          ? folha.getRange(n, 1, 1, cab.length).getValues()[0]
          : cab.map(function () {
              return ''
            })
      var nova = cab.map(function (c, k) {
        return c in valores ? converter(valores[c]) : atual[k]
      })
      folha.getRange(n, 1, 1, cab.length).setValues([nova])
      if (i < 0) ids.push(String(l.id))
      escritas++
    })
    return resposta({ ok: true, escritas: escritas })
  } catch (err) {
    return resposta({ ok: false, erro: String(err) })
  } finally {
    lock.releaseLock()
  }
}

/** Para testar no browser: abrir o URL da aplicação Web mostra se está configurada (sem dados). */
function doGet() {
  return resposta({ ok: true, horas: !!cfg('PLANILHA_HORAS'), presenca: !!cfg('PLANILHA_PRESENCA'), segredo: !!cfg('SEGREDO') })
}

function separador(planilha, marca) {
  var folhas = planilha.getSheets()
  for (var i = 0; i < folhas.length; i++) if (cabecalhos(folhas[i]).indexOf(marca) >= 0) return folhas[i]
  return folhas[0]
}

/** Cabeçalhos da 1.ª linha, a garantir que existem as colunas "ID FL Tracker" e "Origem". */
function cabecalhos(folha) {
  var largura = Math.max(folha.getLastColumn(), 1)
  var cab = folha
    .getRange(1, 1, 1, largura)
    .getValues()[0]
    .map(function (c) {
      return String(c).trim()
    })
  while (cab.length && cab[cab.length - 1] === '') cab.pop()
  ;[COL_ID, COL_ORIGEM].forEach(function (c) {
    if (cab.indexOf(c) < 0) {
      cab.push(c)
      folha.getRange(1, cab.length).setValue(c)
    }
  })
  return cab
}

/**
 * Datas e horas vão como TEXTO no formato das respostas do formulário ("2026/12/04",
 * "2026/12/07 13:00:03", "08:30:00"): a planilha converte-os como se fossem escritos à mão.
 * (Um objeto Date não é gravado em linhas escondidas por um filtro da tabela — ficava vazio.)
 */
function converter(v) {
  if (typeof v !== 'string') return v
  var m
  if ((m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/))) return m[1] + '/' + m[2] + '/' + m[3]
  // Horas como texto "HH:MM:00": a planilha converte-as como se fossem escritas à mão (um Date de 1899
  // ficaria desviado pelo fuso histórico de Lisboa).
  if ((m = v.match(/^(\d{2}):(\d{2})$/))) return v + ':00'
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) return Utilities.formatDate(new Date(v), Session.getScriptTimeZone(), 'yyyy/MM/dd HH:mm:ss')
  return v
}

function resposta(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)
}
