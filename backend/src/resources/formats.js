const { deflateSync, zipSync, unzipSync, strToU8 } = require('fflate');
const { SaxesParser } = require('saxes');
const { parse } = require('csv-parse/sync');
const { randomUUID, createHash } = require('node:crypto');
const { ensure } = require('../lib/engine.mjs');
const { manifest, verify, tables } = require('./transfer');
const names = {
  nfeAnalysis: 'Análise fiscal',
  message: 'Mensagens',
  shortcut: 'Rotas',
  emoji: 'Emojis',
  link: 'Links',
  quickLink: 'QuickLinks',
  category: 'Categorias',
  descriptionShortcut: 'Atalhos',
  variable: 'Variáveis',
  flow: 'Automações',
  model: 'Modelos',
};
const escape = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
// Dados repetitivos legítimos também precisam respeitar o limite de expansão na leitura.
function packEntry(text) {
  const bytes = strToU8(text);
  if (bytes.length > 1024 && bytes.length > 200 * deflateSync(bytes).length + 1024)
    return [bytes, { level: 0 }];
  return bytes;
}
const encode = (files) =>
  Buffer.from(
    zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, packEntry(v)]))),
  );
const utf8 = (b) => new TextDecoder('utf8', { fatal: true }).decode(b);
function unpack(buffer, zip) {
  let bytes = 0,
    count = 0;
  const files = unzipSync(buffer, {
    filter: ({ name, size, originalSize }) => {
      ensure(
        ++count <= 40 &&
          /^[\w.\[\]/-]+$/.test(name) &&
          !name.includes('..') &&
          !name.startsWith('/'),
      );
      ensure(
        zip
          ? name === 'manifest.json'
          : /^(?:\[Content_Types\]\.xml|_rels\/\.rels|xl\/(?:workbook.xml|styles.xml|_rels\/workbook.xml.rels|worksheets\/sheet\d+\.xml))$/.test(
              name,
            ),
      );
      bytes += originalSize;
      ensure(bytes <= 12000000 && originalSize <= 200 * size + 1024);
      return true;
    },
  });
  ensure(count === Object.keys(files).length);
  return files;
}
const cols = [
  'Tipo',
  'Título',
  'Comando',
  'Categoria',
  'Conteúdo',
  'Favorito',
  'Modalidade',
  'Modificador',
  'Dígito',
  'Ativo',
];
function cells({ kind, data: d, binding }) {
  ensure(tables.includes(kind) && !binding);
  return [
    kind,
    d.title ?? d.name,
    d.command,
    d.topic ?? d.category,
    d.content ?? d.value ?? d.url ?? d.description,
    d.favorite,
    d.type,
    d.modifier,
    d.digit,
    d.active,
  ].map((v) => String(v ?? ''));
}
function tabular(rows) {
  ensure(rows.length > 1 && rows.length <= 501 && JSON.stringify(rows[0]) === JSON.stringify(cols));
  return rows.slice(1).map((r) => {
    ensure(r.length === cols.length);
    const [kind, title, cmd, category, content, fav, type, modifier, digit, active] = r;
    ensure(tables.includes(kind));
    const command = cmd || null;
    const data = {
      message: { title, command, topic: category, content },
      shortcut: { title, command, content },
      link: { title, command, url: content },
      emoji: { name: title, value: content, command },
      category: { name: title },
      quickLink: { title, url: content, category, favorite: fav === 'true' },
      descriptionShortcut: {
        name: title,
        description: content,
        type,
        modifier,
        digit: Number(digit),
        active: active === 'true',
      },
    }[kind];
    const item = { kind, data, id: randomUUID(), dependencies: [] };
    ensure(JSON.stringify(cells(item)) === JSON.stringify(r));
    return item;
  });
}
const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const sheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
function officeFile(doc, parts, extra) {
  const root = doc ? 'word/document.xml' : 'xl/workbook.xml';
  const mime = 'application/vnd.openxmlformats-officedocument.';
  const types = {
    [root]: doc ? 'wordprocessingml.document.main' : 'spreadsheetml.sheet.main',
    ...extra,
  };
  return encode({
    ...parts,
    '[Content_Types].xml':
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      Object.entries(types)
        .map(([p, t]) => '<Override PartName="/' + p + '" ContentType="' + mime + t + '+xml"/>')
        .join('') +
      '</Types>',
    '_rels/.rels': rels([['officeDocument', root]]),
  });
}
function rels(items) {
  return (
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    items
      .map(
        ([type, file], i) =>
          '<Relationship Id="r' +
          i +
          '" Type="' +
          office +
          '/' +
          type +
          '" Target="' +
          file +
          '"/>',
      )
      .join('') +
    '</Relationships>'
  );
}
function xlsx(items, fiscalRows) {
  const kinds = [...new Set(items.map((i) => i.kind))];
  const parts = {},
    extra = {},
    links = [];
  kinds.forEach((k, i) => {
    const path = 'worksheets/sheet' + (i + 1) + '.xml';
    links.push(['worksheet', path]);
    extra['xl/' + path] = 'spreadsheetml.worksheet';
    const rows = fiscalRows || [cols, ...items.filter((r) => r.kind === k).map(cells)];
    parts['xl/' + path] =
      '<worksheet xmlns="' +
      sheet +
      '"><cols><col min="1" max="4" width="25" customWidth="1"/><col min="5" max="10" width="48" customWidth="1"/></cols><sheetData>' +
      rows
        .map(
          (row, j) =>
            '<row>' +
            row
              .map((v) => {
                ensure(v.length <= 32767);
                return (
                  '<c t="inlineStr" s="' +
                  (j ? 0 : 1) +
                  '"><is><t xml:space="preserve">' +
                  escape(v) +
                  '</t></is></c>'
                );
              })
              .join('') +
            '</row>',
        )
        .join('') +
      '</sheetData><autoFilter ref="A1:J' +
      rows.length +
      '"/></worksheet>';
  });
  parts['xl/workbook.xml'] =
    '<workbook xmlns="' +
    sheet +
    '" xmlns:r="' +
    office +
    '"><sheets>' +
    kinds
      .map((k, i) => '<sheet name="' + names[k] + '" sheetId="' + (i + 1) + '" r:id="r' + i + '"/>')
      .join('') +
    '</sheets></workbook>';
  parts['xl/_rels/workbook.xml.rels'] = rels([...links, ['styles', 'styles.xml']]);
  parts['xl/styles.xml'] =
    '<styleSheet xmlns="' +
    sheet +
    '"><fonts count="2"><font><sz val="11"/></font><font><b/><color rgb="FF00695C"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellXfs count="2">' +
    [0, 1]
      .map(
        (i) =>
          '<xf numFmtId="0" fontId="' +
          i +
          '" fillId="0" borderId="0" applyAlignment="1" applyFont="1"><alignment wrapText="1" vertical="top"/></xf>',
      )
      .join('') +
    '</cellXfs></styleSheet>';
  return officeFile(false, parts, { ...extra, 'xl/styles.xml': 'spreadsheetml.styles' });
}
function readSheet(bytes) {
  let rows = [],
    row,
    value,
    inside = false;
  const parser = new SaxesParser();
  parser.on('doctype', () => ensure(false));
  parser.on('opentag', (t) => {
    ensure(
      ['worksheet', 'cols', 'col', 'sheetData', 'row', 'c', 'is', 't', 'autoFilter'].includes(
        t.name,
      ),
    );
    if (t.name === 'row') {
      ensure(rows.length < 501);
      row = [];
    }
    if (t.name === 'c') {
      ensure(t.attributes.t === 'inlineStr');
      value = '';
    }
    if (t.name === 't') inside = true;
  });
  parser.on('text', (s) => {
    if (inside) value += s;
  });
  parser.on('closetag', (t) => {
    if (t.name === 't') inside = false;
    if (t.name === 'c') row.push(value);
    if (t.name === 'row') rows.push(row);
  });
  parser.write(utf8(bytes)).close();
  return tabular(rows);
}
function read(format, buf) {
  ensure(buf.length <= 2800000);
  if (format === 'json' || format === 'zip') {
    const input = JSON.parse(utf8(format === 'zip' ? unpack(buf, true)['manifest.json'] : buf));
    verify(input);
    return input;
  }
  ensure(['xlsx', 'csv'].includes(format));
  const rows =
    format === 'csv'
      ? tabular(
          parse(utf8(buf), { bom: true, max_record_size: 150000, skip_empty_lines: true }).map(
            (r) => r.map((s) => s.replace(/^'(?=['=+\-@\t\r])/, '')),
          ),
        )
      : Object.entries(unpack(buf, false))
          .filter(([path]) => path.startsWith('xl/worksheets/'))
          .flatMap(([, bytes]) => readSheet(bytes));
  const result = manifest(
    rows,
    rows.map((r) => r.id),
    { name: 'Importação', description: '', version: '1.0' },
  );
  result.items.forEach((row, i) => {
    row.id = createHash('sha256')
      .update(String(i) + JSON.stringify(row.data))
      .digest('hex');
  });
  result.created = null;
  result.id = createHash('sha256').update(buf).digest('hex');
  delete result.integrity;
  return { ...result, integrity: require('./transfer').digest(result) };
}
async function write(format, m, options = {}, index) {
  const rows = index === undefined ? verify(m) : [m.items[index]];
  if (format === 'json') return Buffer.from(JSON.stringify(m));
  if (format === 'zip') return encode({ 'manifest.json': JSON.stringify(m) });
  if (format === 'xlsx') return xlsx(rows);
  if (format === 'csv')
    return Buffer.from(
      '\ufeff' +
        [cols, ...rows.map(cells)]
          .map((r) =>
            r
              .map((s) => '"' + s.replace(/^(['=+\-@\t\r])/, "'$1").replaceAll('"', '""') + '"')
              .join(','),
          )
          .join('\r\n'),
    );
  const sections = rows.map(({ kind, data: d }) => [
    names[kind] +
      (options.categories !== false && (d.topic || d.category)
        ? ' / ' + (d.topic || d.category)
        : ''),
    [options.titles !== false && (d.title || d.name), options.commands !== false && d.command]
      .filter(Boolean)
      .join('  '),
    d.content ??
      d.url ??
      d.value ??
      (kind === 'descriptionShortcut' ? d.description : JSON.stringify(d, null, 2)),
  ]);
  sections.sort((a, b) => a[0].localeCompare(b[0]));
  if (options.metadata)
    sections.unshift(['DeskHub ' + m.deskHub, m.name + ' / ' + m.version, m.description || '']);
  if (format === 'pdf') {
    const PDF = require('pdfkit');
    const doc = new PDF({ size: 'A4', margin: 52 });
    const chunks = [];
    const done = new Promise((resolve, reject) => {
      doc
        .on('error', reject)
        .on('data', (b) => chunks.push(b))
        .on('end', () => resolve(Buffer.concat(chunks)));
    });
    let n = 0;
    function page() {
      doc
        .fontSize(9)
        .fillColor('#526278')
        .text('DeskHub    /    ' + ++n, 52, 26, { lineBreak: false });
      doc.y = 52;
    }
    doc.on('pageAdded', page);
    page();
    for (const [k, title, body] of sections) {
      if (doc.y > 700) doc.addPage();
      doc
        .font('Helvetica-Bold')
        .fontSize(11)
        .fillColor('#00695c')
        .text(k)
        .fontSize(15)
        .text(title)
        .moveDown(0.4);
      doc
        .font('Helvetica')
        .fontSize(11)
        .fillColor('#142639')
        .text(String(body), { lineGap: 3 })
        .moveDown();
    }
    doc.end();
    return done;
  }
  if (format === 'docx')
    return officeFile(
      true,
      {
        'word/document.xml':
          '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
          sections
            .map((parts) =>
              parts
                .map((v, i) =>
                  String(v)
                    .split(/\r?\n/)
                    .map(
                      (p) =>
                        '<w:p><w:r><w:rPr>' +
                        (i === 2 ? '' : '<w:b/><w:color w:val="00695C"/><w:sz w:val="28"/>') +
                        '</w:rPr><w:t xml:space="preserve">' +
                        escape(p) +
                        '</w:t></w:r></w:p>',
                    )
                    .join(''),
                )
                .join(''),
            )
            .join('') +
          '</w:body></w:document>',
      },
      {},
    );
  if (format === 'html')
    return Buffer.from(
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>DeskHub</title><style>body{font:16px/1.6 system-ui;margin:4vw auto;padding:1em;max-width:70ch;overflow-wrap:anywhere}h2{color:#00695c}article{white-space:pre-wrap}</style>' +
        sections
          .map(
            ([k, t, b]) =>
              '<h2>' +
              escape(k) +
              '</h2><h3>' +
              escape(t) +
              '</h3><article>' +
              escape(b) +
              '</article>',
          )
          .join(''),
    );
  ensure(['txt', 'md'].includes(format));
  return Buffer.from(
    sections
      .map(([k, t, b]) => (format === 'md' ? '## ' : '') + k + '\n' + t + '\n\n' + b)
      .join('\n\n---\n\n'),
  );
}
module.exports = { read, write, fiscalSheet: rows => xlsx([{kind:'nfeAnalysis'}],rows) };
