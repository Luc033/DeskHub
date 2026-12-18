const { createHmac } = require('node:crypto');
const prisma = require('../lib/prisma');
const day = (d) => d.toISOString().slice(0, 10);
const limits = { missedCalls: 2147483647, pausesMins: 1440 };
const invalid = (message) => {
  throw Object.assign(new Error(message), { status: 400 });
};
function validate(body, apply) {
  const { from, to, skipWeekends = false, mode = 'fill', values, token } = body || {};
  const keys = ['from', 'to', 'skipWeekends', 'mode', 'values', ...(apply ? ['token'] : [])];
  if (
    !body ||
    Object.keys(body).some((k) => !keys.includes(k)) ||
    typeof skipWeekends !== 'boolean' ||
    !['fill', 'replace'].includes(mode) ||
    (apply && typeof token !== 'string')
  )
    invalid('Opções inválidas. Revise o lançamento.');
  for (const d of [from, to]) {
    if (
      typeof d !== 'string' ||
      !/^\d{4}-\d\d-\d\d$/.test(d) ||
      d.startsWith('0000') ||
      !Number.isFinite(Date.parse(d)) ||
      day(new Date(d)) !== d
    )
      invalid('Informe datas válidas.');
  }
  if (to < from) invalid('A data final deve ser igual ou posterior à inicial.');
  if (to > new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }))
    invalid('Datas futuras não são permitidas.');
  if (Date.parse(to) - Date.parse(from) >= 366 * 86400000) invalid('Selecione no máximo 366 dias.');
  if (
    !values ||
    !Object.keys(values).length ||
    Object.entries(values).some(
      ([k, v]) => !Object.hasOwn(limits, k) || !Number.isInteger(v) || v < 0 || v > limits[k],
    )
  )
    invalid('Selecione indicadores com valores inteiros válidos.');
  const dates = [];
  for (let d = new Date(from); day(d) <= to; d.setUTCDate(d.getUTCDate() + 1)) {
    if (!skipWeekends || ![0, 6].includes(d.getUTCDay())) dates.push(new Date(d));
  }
  if (!dates.length) invalid('Nenhum dia elegível no período.');
  return {
    from,
    to,
    skipWeekends,
    mode,
    values: Object.fromEntries(Object.entries(values).sort()),
    dates,
  };
}
async function plan(db, userId, params) {
  const { dates, values, mode } = params;
  const rows = await db.dailyKpi.findMany({
    where: { userId, date: { in: dates } },
    orderBy: { date: 'asc' },
  });
  const token = createHmac('sha256', process.env.JWT_SECRET)
    .update(JSON.stringify(['history', userId, params, rows]))
    .digest('hex');
  const byDay = new Map(rows.map((r) => [day(r.date), r]));
  const create = [],
    update = [],
    changes = [];
  for (const date of dates) {
    const row = byDay.get(day(date));
    if (!row) create.push({ ...values, date, userId });
    else if (mode === 'replace' && Object.keys(values).some((k) => row[k] !== values[k])) {
      update.push(row.id);
      changes.push({
        date: day(date),
        before: Object.fromEntries(Object.keys(values).map((k) => [k, row[k]])),
      });
    }
  }
  const count = create.length + update.length;
  const totals = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v * count]));
  return {
    create,
    update,
    summary: {
      token,
      eligible: dates.length,
      created: create.length,
      updated: update.length,
      preserved: dates.length - count,
      changes,
      totals,
    },
  };
}
function handler(apply) {
  return async (req, res) => {
    try {
      if (req.invalidHistoryNumber) invalid('Use números inteiros sem expoente.');
      const params = validate(req.body, apply);
      if (!apply) return res.json((await plan(prisma, req.userId, params)).summary);
      const result = await prisma.$transaction(
        async (tx) => {
          const { create, update, summary } = await plan(tx, req.userId, params);
          if (req.body.token !== summary.token) return null;
          if (create.length) await tx.dailyKpi.createMany({ data: create });
          if (update.length)
            await tx.dailyKpi.updateMany({
              where: { userId: req.userId, id: { in: update } },
              data: params.values,
            });
          return summary;
        },
        { isolationLevel: 'Serializable' },
      );
      if (result) return res.json(result);
    } catch (e) {
      if (e.status === 400) return res.status(400).json({ error: e.message });
      if (!['P2002', 'P2034'].includes(e.code))
        return res.status(500).json({ error: 'Não foi possível processar o ajuste.' });
    }
    return res
      .status(409)
      .json({ error: 'Os indicadores mudaram. Revise novamente antes de confirmar.' });
  };
}
// Antes do JSON.parse, que converte 1e2 ou 100.0 no mesmo inteiro 100.
function verifyNumbers(req, res, buffer, encoding) {
  if (/^\/settings\/kpi\/history\/(preview|apply)\/?$/i.test(req.path))
    req.invalidHistoryNumber = /:\s*-?\d+[.eE]/.test(buffer.toString(encoding));
}
module.exports = { preview: handler(false), apply: handler(true), verifyNumbers };
