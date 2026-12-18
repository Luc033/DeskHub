const prisma = require('../lib/prisma');
const dailyNumber = require('../lib/dailyNumber');

const { normalizeCNPJ } = require('../lib/cnpj/validate');
const attach = require('../lib/cnpj/attach');
const fields = [
  'ticket',
  'descricao',
  'category',
  'cnpj',
  'companyName',
  'tratativa',
  'notes',
  'cnpjSnapshotId',
];
const pick = (body) =>
  Object.fromEntries(fields.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));
const conflict = (res) =>
  res.status(409).json({ error: 'Atendimento alterado, finalizado ou indisponível' });

function change(finalize) {
  return async (req, res) => {
    if (!req.body || (req.body.type !== undefined && !['phone', 'ticket'].includes(req.body.type)))
      return res.sendStatus(400);
    const { type, base } = req.body;
    const data = pick(req.body);
    if (Object.values(data).some((v) => v !== null && typeof v !== 'string')) return res.sendStatus(400);
    const where = { id: req.params.id, userId: req.userId, status: 'in_progress', type };
    if (
      base &&
      fields.some((k) => k !== 'cnpjSnapshotId' && base[k] !== null && typeof base[k] !== 'string')
    )
      return res.sendStatus(400);
    try {
      const result = await prisma.$transaction(async (tx) => {
        const [row] =
          await tx.$queryRaw`SELECT * FROM "Attendance" WHERE id=${where.id} AND "userId"=${req.userId} AND status='in_progress' FOR UPDATE`;
        if (!row || (type && type !== row.type)) return null;
        if (base) {
          // Uma repetição só é idempotente quando o formulário completo já coincide.
          // Clientes v2 antigos omitem a referência. Não podem apagar um vínculo novo.
          const matches = (values) =>
            fields.every((k) => {
              if (k === 'cnpjSnapshotId' && values[k] === undefined)
                return (
                  !row.cnpjSnapshotId ||
                  (data.cnpjSnapshotId === undefined &&
                    normalizeCNPJ(data.cnpj ?? row.cnpj) === normalizeCNPJ(row.cnpj) &&
                    data.cnpj !== null)
                );
              return row[k] === values[k];
            });
          if (!matches(base) && !matches(data)) return null;
        }
        if (!(await attach(tx, req.userId, data, row))) return false;
        return tx.attendance.update({
          where,
          data: finalize ? { ...data, status: 'finalized', closedAt: new Date() } : data,
        });
      });
      if (result === false) return res.status(400).json({ code: 'INVALID_SNAPSHOT' });
      return result ? res.json(result) : conflict(res);
    } catch (err) {
      if (err.code === 'P2025') return conflict(res);
      throw err;
    }
  };
}

module.exports = {
  async create(req, res) {
    const { draftId, type } = req.body ?? {};
    if (
      !['phone', 'ticket'].includes(type) ||
      (draftId !== undefined && !/^[a-f0-9-]{36}$/i.test(draftId))
    )
      return res.sendStatus(400);
    if (Object.values(pick(req.body)).some((v) => v !== null && typeof v !== 'string'))
      return res.sendStatus(400);
    const data = { ...pick(req.body), type, userId: req.userId, id: draftId, status: 'in_progress' };
    try {
      const row = await prisma.$transaction(async (tx) =>
        (await attach(tx, req.userId, data)) ? tx.attendance.create({ data }) : null,
      );
      return row ? res.status(201).json(row) : res.status(400).json({ code: 'INVALID_SNAPSHOT' });
    } catch (err) {
      if (!draftId || err.code !== 'P2002') throw err;
      const row = await prisma.attendance.findFirst({
        where: { id: draftId, userId: req.userId, type, status: 'in_progress' },
      });
      return row ? res.json(row) : conflict(res);
    }
  },

  async index(req, res) {
    try {
      res.set('Cache-Control', 'no-store');
      const { day } = req.query;
      if (day !== undefined) {
        if (
          typeof day !== 'string' ||
          !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
          !Number.isFinite(Date.parse(day)) ||
          new Date(day).toISOString().slice(0, 10) !== day
        )
          return res.sendStatus(400);
        const rows = await prisma.$queryRaw`WITH days AS (
          SELECT ${day}::date AS date UNION SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date
        ) SELECT a.*, ${dailyNumber} FROM days d JOIN "Attendance" a ON
        a."openedAt">=(d.date::timestamp AT TIME ZONE 'America/Sao_Paulo' AT TIME ZONE 'UTC')
        AND a."openedAt"<((d.date+1)::timestamp AT TIME ZONE 'America/Sao_Paulo' AT TIME ZONE 'UTC')
        WHERE a."userId"=${req.userId} ORDER BY a."openedAt" DESC,a.number DESC,a.id DESC`;
        return res.json(rows);
      }
      const attendances = await prisma.$queryRaw`SELECT a.*, ${dailyNumber} FROM "Attendance" a
        WHERE a."userId"=${req.userId} ORDER BY a."openedAt" DESC,a.number DESC,a.id DESC`;
      return res.json(attendances);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: 'Erro ao buscar atendimentos' });
    }
  },

  async deleteBatch(req, res) {
    const { ids, type, date } = req.body ?? {};
    if (
      !Array.isArray(ids) ||
      !ids.length ||
      ids.length > 5000 ||
      ids.some(
        (id) => typeof id !== 'string' || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id),
      ) ||
      new Set(ids).size !== ids.length ||
      !['phone', 'ticket'].includes(type) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date)
    )
      return res.sendStatus(400);
    if (!Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)
      return res.sendStatus(400);
    const where = { userId: req.userId, type, id: { in: ids } };
    const ok = await prisma.$transaction(
      async (tx) => {
        const rows = await tx.$queryRaw`SELECT id FROM "Attendance"
          WHERE "userId" = ${req.userId} AND type = ${type}
          AND "openedAt" >= (${date}::date::timestamp AT TIME ZONE 'America/Sao_Paulo' AT TIME ZONE 'UTC')
          AND "openedAt" < ((${date}::date + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo' AT TIME ZONE 'UTC')
          FOR UPDATE`;
        const confirmed = new Set(ids);
        if (rows.length !== ids.length || rows.some((row) => !confirmed.has(row.id))) return false;
        const result = await tx.attendance.deleteMany({ where });
        if (result.count !== ids.length) throw new Error('Conflito na exclusão');
        return true;
      },
      { isolationLevel: 'Serializable' },
    );
    return res.sendStatus(ok ? 204 : 409);
  },

  async delete(req, res) {
    try {
      const { id } = req.params;
      const result = await prisma.attendance.deleteMany({
        where: { id: String(id), userId: req.userId },
      });
      return res.sendStatus(result.count ? 204 : 404);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: 'Erro ao deletar atendimento' });
    }
  },

  finalize: change(true),
  update: change(false),
};
