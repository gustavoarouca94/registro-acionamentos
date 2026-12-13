/**
 * Registro de acionamentos: backend em Google Apps Script.
 *
 * Instalação (resumo; ver README.md):
 *  1. Crie uma Planilha Google, abra Extensões > Apps Script e cole este arquivo.
 *  2. Execute a função `configurar` uma vez (autorize). Ela cria a aba e gera a chave do painel
 *     (veja em Executar > Registro de execução, ou em Configurações do projeto > Propriedades do script).
 *  3. Implantar > Nova implantação > App da Web: "Executar como: Eu", "Quem pode acessar: Qualquer pessoa".
 *  4. Cole a URL /exec no config.js do site.
 */

var ABA = 'Registros';
var CABECALHO = [
  'Protocolo', 'Recebido em', 'Data/hora do acionamento', 'Dia da semana', 'Hora', 'Turno',
  'Hospital', 'Caráter', 'Setor', 'Especialidade', 'Quem acionou', 'Motivos', 'Motivo (detalhe)',
  'Orientação ao cirurgião', 'Atendimento', 'Convênio', 'Registrante', 'Observações', 'ID do envio'
];
var LIMITE_POR_MINUTO = 40;
var DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

// ---------------------------------------------------------------- configuração

function configurar() {
  var props = PropertiesService.getScriptProperties();
  var ss = planilha_();
  props.setProperty('PLANILHA_ID', ss.getId());
  var sh = ss.getSheetByName(ABA) || ss.insertSheet(ABA);
  if (sh.getLastRow() === 0) {
    sh.appendRow(CABECALHO);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, CABECALHO.length).setFontWeight('bold').setBackground('#E6F0F3');
  }
  if (!props.getProperty('PAINEL_CHAVE')) props.setProperty('PAINEL_CHAVE', novaChave_());
  Logger.log('Planilha: ' + ss.getUrl());
  Logger.log('Chave do painel: ' + props.getProperty('PAINEL_CHAVE'));
}

/** Gera uma chave nova e invalida a anterior (use ao trocar quem tem acesso ao painel). */
function trocarChaveDoPainel() {
  var k = novaChave_();
  PropertiesService.getScriptProperties().setProperty('PAINEL_CHAVE', k);
  Logger.log('Nova chave do painel: ' + k);
}

function novaChave_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 40);
}

function planilha_() {
  var id = PropertiesService.getScriptProperties().getProperty('PLANILHA_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

// ---------------------------------------------------------------- rotas

function doGet() {
  return json_({ ok: true, servico: 'registro-acionamentos' });
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (body.action === 'registrar') return json_(registrar_(body.data || {}));
    if (body.action === 'dados') return json_(dados_(body.chave));
    return json_({ ok: false, error: 'Ação desconhecida' });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'Requisição inválida' });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------------------------------------------------------------- registrar

function registrar_(d) {
  if (d.website) return { ok: true, protocolo: 'OK' }; // robô caiu na armadilha: finge sucesso e descarta

  var cache = CacheService.getScriptCache();
  var minuto = 'rl_' + Math.floor(Date.now() / 60000);
  var n = Number(cache.get(minuto) || 0);
  if (n >= LIMITE_POR_MINUTO) return { ok: false, error: 'Muitos envios agora. Tente de novo em 1 minuto.' };
  cache.put(minuto, String(n + 1), 120);

  var faltando = [];
  ['dataHora', 'hospital', 'carater', 'setor', 'especialidade', 'quemAcionou', 'atendimento'].forEach(function (k) {
    if (!txt_(d[k], 200)) faltando.push(k);
  });
  if (!Array.isArray(d.motivos) || !d.motivos.length) faltando.push('motivos');
  if (faltando.length) return { ok: false, error: 'Campos obrigatórios ausentes: ' + faltando.join(', ') };

  var quando = parseDataLocal_(d.dataHora);
  if (!quando) return { ok: false, error: 'Data/hora inválida' };
  if (quando.getTime() > Date.now() + 15 * 60000) return { ok: false, error: 'Data/hora no futuro' };

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = planilha_().getSheetByName(ABA);
    if (!sh) throw new Error('Execute a função configurar() antes.');
    var id = txt_(d.id, 80);

    // Evita duplicar o mesmo envio (reenvio da fila offline)
    if (id && sh.getLastRow() > 1) {
      var achou = sh.getRange(2, CABECALHO.length, sh.getLastRow() - 1, 1)
        .createTextFinder(id).matchEntireCell(true).findNext();
      if (achou) return { ok: true, protocolo: sh.getRange(achou.getRow(), 1).getValue(), duplicado: true };
    }

    var tz = Session.getScriptTimeZone();
    var protocolo = 'AC-' + Utilities.formatDate(new Date(), tz, 'yyMMdd') + '-' +
      Utilities.getUuid().slice(0, 4).toUpperCase();
    var hora = quando.getHours();
    var turno = hora >= 7 && hora < 19 ? 'Diurno (7h-19h)' : 'Noturno (19h-7h)';
    var fds = quando.getDay() === 0 || quando.getDay() === 6;

    var linha = [
      protocolo,
      new Date(),
      quando,
      DIAS[quando.getDay()],
      hora,
      turno + (fds ? ' · fim de semana' : ''),
      comOutro_(d.hospital, d.hospitalOutro),
      txt_(d.carater, 40),
      comOutro_(d.setor, d.setorOutro),
      comOutro_(d.especialidade, d.especialidadeOutro),
      comOutro_(d.quemAcionou, d.quemAcionouOutro),
      d.motivos.slice(0, 10).map(function (m) { return txt_(m, 120); }).join(' | '),
      txt_(d.motivoDetalhe, 1000),
      txt_(d.orientacaoCirurgiao, 60),
      txt_(d.atendimento, 80),
      txt_(d.convenio, 60),
      txt_(d.registrante, 120),
      txt_(d.observacoes, 1500),
      id
    ].map(seguro_);
    sh.appendRow(linha);
    return { ok: true, protocolo: protocolo };
  } finally {
    lock.releaseLock();
  }
}

function comOutro_(v, outro) {
  v = txt_(v, 120);
  outro = txt_(outro, 120);
  return /^outr[oa]$/i.test(v) && outro ? 'Outro: ' + outro : v;
}

function txt_(v, max) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
}

/** Impede que um texto vire fórmula na planilha (injeção de fórmula). */
function seguro_(v) {
  return typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
}

/** "2026-12-14T03:25" no fuso do script. */
function parseDataLocal_(s) {
  var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(s || ''));
  if (!m) return null;
  var d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  return isNaN(d.getTime()) ? null : d;
}

// ---------------------------------------------------------------- painel

function dados_(chave) {
  var certa = PropertiesService.getScriptProperties().getProperty('PAINEL_CHAVE');
  if (!certa || !chave || String(chave) !== certa) {
    Utilities.sleep(800); // atrasa tentativas de adivinhar a chave
    return { ok: false, error: 'Chave inválida' };
  }
  var sh = planilha_().getSheetByName(ABA);
  if (!sh || sh.getLastRow() < 2) return { ok: true, registros: [] };
  var tz = Session.getScriptTimeZone();
  var valores = sh.getRange(2, 1, sh.getLastRow() - 1, CABECALHO.length).getValues();
  var registros = valores.map(function (r) {
    var q = r[2] instanceof Date ? r[2] : new Date(r[2]);
    return {
      protocolo: r[0],
      dataHora: Utilities.formatDate(q, tz, "yyyy-MM-dd'T'HH:mm"),
      diaSemana: r[3], hora: r[4], turno: r[5],
      hospital: r[6], carater: r[7], setor: r[8], especialidade: r[9],
      quemAcionou: r[10], motivos: String(r[11] || '').split(' | ').filter(String),
      motivoDetalhe: r[12], orientacaoCirurgiao: r[13], atendimento: r[14],
      convenio: r[15], registrante: r[16], observacoes: r[17]
    };
  });
  return { ok: true, registros: registros, atualizadoEm: new Date().toISOString() };
}
