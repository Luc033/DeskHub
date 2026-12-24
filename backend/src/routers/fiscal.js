const router = require('express').Router();
const analysis = require('../lib/analysisLimit')();
const upload = require('../middlewares/nfeBatchUpload');
const { fiscalSheet } = require('../resources/formats');
const db = require('../lib/prisma');
const { z } = require('zod');
const base = (process.env.NFE_ANALYZER_URL || 'http://nfe-analyzer:8000').replace(/\/+$/, '');
const field = z
  .string()
  .min(1)
  .max(240)
  .regex(/^[\w@/]+$/);
const template = z.object({
  name: z.string().trim().min(1).max(90),
  scope: z.enum(['note', 'item']),
  grouped: z.boolean(),
  groups: z.array(field).max(3),
  columns: z.array(field).min(1).max(60),
  metrics: z.array(field).max(35),
  statuses: z.array(field).max(8),
  logic: z.enum(['AND', 'OR']),
  sort: z.string().max(240).optional(),
  desc: z.boolean().optional(),
  filters: z
    .array(
      z.object({
        key: field,
        op: z.enum(['eq', 'ne', 'present', 'missing', 'list', 'range', 'zero']),
        value: z.string().max(500).default(''),
        end: z.string().max(500).default(''),
        parameter: z.boolean().default(false),
      }),
    )
    .max(25),
});
router.get('/models', async (req, res) => {
  const ownerId = req.userId;
  const records = await db.resourcePackage.findMany({
    where: {
      kinds: { has: 'nfeAnalysis' },
      OR: [
        { ownerId },
        {
          publication: true,
          available: true,
          OR: [{ audience: { isEmpty: true } }, { audience: { has: ownerId } }],
        },
      ],
    },
    select: { id: true, publication: true, manifest: true, ownerId: true, available: true },
    orderBy: { updatedAt: 'desc' },
    take: 500,
  });
  res.json({
    admin: req.userRole === 'admin',
    items: records.map((r) => ({
      id: r.id,
      mine: r.ownerId === ownerId,
      shared: r.publication,
      available: r.available,
      config: template.parse(r.manifest.config),
    })),
  });
});
router.post('/models', async (req, res) => {
  const parsed = template.safeParse(req.body.config);
  if (!parsed.success)
    return res.status(422).json({ error: 'Confira o nome, as colunas e os parâmetros do modelo.' });
  const config = parsed.data,
    publication = req.body.publish === true;
  let audience = [];
  if (publication) {
    if (req.userRole !== 'admin' || req.body.reviewed !== true) return res.sendStatus(403);
    const ids = z.array(z.string().min(1).max(100)).max(500).safeParse(req.body.audience);
    if (!ids.success || (!ids.data.length && req.body.everyone !== true)) return res.sendStatus(422);
    audience = ids.data;
    if (audience.length && (await db.user.count({ where: { id: { in: audience } } })) !== audience.length)
      return res.sendStatus(422);
  }
  for (const f of config.filters)
    if (f.parameter) {
      f.value = '';
      f.end = '';
    }
  const row = await db.resourcePackage.create({
    data: {
      ownerId: req.userId,
      name: config.name,
      version: '1.0',
      description: 'Modelo de análise fiscal',
      publication,
      audience,
      kinds: ['nfeAnalysis'],
      categories: ['NF-e'],
      itemCount: 1,
      manifest: { version: 1, config },
    },
    select: { id: true },
  });
  res.status(201).json(row);
});

function sendExport(res, data, b) {
  const { errors, conflicts, isolated } = data.issues;
  const warning =
    errors || conflicts
      ? [
          'Resultado parcial.',
          errors ? 'XMLs ilegíveis: ' + errors + '.' : '',
          conflicts ? 'Conflitos: ' + conflicts + '. XMLs isolados: ' + isolated + '.' : '',
        ]
          .filter(Boolean)
          .join(' ')
      : '';
  const ext = b.format;
  if (!['xlsx', 'csv', 'json', 'txt', 'pdf'].includes(ext)) return res.sendStatus(422);
  const fields = data.columns;
  const rows = [fields, ...data.rows.map((row) => fields.map((k) => String(row[k] ?? '')))];
  res.attachment('analise' + (warning ? '_parcial' : '') + '.' + ext);
  const extras = {};
  if (b.metadata)
    extras.metadados = {
      geradoEm: new Date().toISOString(),
      documentos: data.documents,
      itens: data.items,
      filtrados: data.filtered,
      linhas: data.rows.length,
    };
  if (b.summary) extras.resumo = data.summary;
  if (b.inconsistencies) extras.inconsistencias=data.inconsistencies;
  if (b.config)
    extras.configuracao = Object.fromEntries(
      [
        'scope',
        'grouped',
        'groups',
        'columns',
        'metrics',
        'statuses',
        'filters',
        'logic',
        'sort',
        'desc',
        'range',
        'search',
        'detail',
      ]
        .filter((k) => k in b)
        .map((k) => [k, b[k]]),
    );
  if (b.totals) extras.totais = data.totals;
  if (ext === 'json')
    return res.json(Object.keys(extras).length ? { ...extras, rows: data.rows } : data.rows);
  for (const [section, values] of Object.entries(extras)) {
    const entries=Object.entries(values);
    for (const [key, value] of section==='inconsistencias'?entries.flatMap(([k,names])=>names.map(name=>[k,name])):entries) {
      const line = [section + ' - ' + key, JSON.stringify(value)];
      rows.push(fields.length === 1 ? [line.join(' = ')] : [...line, ...Array(fields.length - 2).fill('')]);
    }
  }
  if (ext === 'xlsx') {
    if(rows.some(row=>row.some(cell=>cell.length>32767))){
      res.removeHeader('Content-Disposition');
      return res.status(422).json({error:'Uma célula excede o limite do XLSX. Use JSON para preservar o conteúdo.'});
    }
    return res.send(fiscalSheet(warning ? [[warning], ...rows] : rows));
  }
  if (ext === 'pdf') {
    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument({ layout: 'landscape', margin: 36 });
    doc.pipe(res);
    doc.fontSize(16).text('DeskHub - Análise fiscal');
    if (warning) doc.fontSize(11).fillColor('#92400e').text(warning);
    doc.fontSize(9).fillColor('#111827');
    for (const row of rows) doc.moveDown().text(row.join('   |   '));
    return doc.end();
  }
  const cell = (x) => '"' + (/^\s*[=+\-@]/.test(x) ? "'" : '') + x.replaceAll('"', '""') + '"';
  return res.send('\uFEFF' + rows.map((row) => row.map(cell).join(ext === 'csv' ? ';' : '\t')).join('\r\n'));
}

async function forward(req, res) {
  const action = req.file ? (req.body?.staged === '1' ? 'prepare' : 'import') : req.params.action;
  if (
    !['prepare', 'progress', 'import', 'status', 'resolve', 'discard', 'confirm', 'close', 'query', 'export', 'document'].includes(
      action,
    )
  )
    return res.sendStatus(404);
  const headers = { 'X-Owner': req.userId };
  let body;
  if (action === 'import' || action === 'prepare') {
    if (!req.file) return res.status(400).json({ error: 'Selecione um arquivo ZIP.' });
    body = new FormData();
    body.append('file', new Blob([req.file.buffer]), 'lote.zip');
  } else {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(req.body);
  }
  try {
    const response = await fetch(base + '/sessions/' + action, {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(120000),
    });
    const data = await response.json();
    if (!response.ok)
      return res
        .status(response.status)
        .json({ error: typeof data.detail === 'string' ? data.detail : 'Falha na análise.' });
    res.set('Cache-Control', 'no-store');
    if (action === 'export') return sendExport(res, data, req.body);
    return res.json(data);
  } catch {
    if (!res.headersSent)
      return res.status(503).json({ error: 'Não foi possível concluir a operação fiscal.' });
  }
}
router.post('/import', analysis(upload, forward));
router.post(
  '/:action',
  analysis((req, res, next) => next(), forward),
);
module.exports = router;
