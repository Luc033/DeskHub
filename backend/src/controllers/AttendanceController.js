const withDailyNumber = require('../lib/withDailyNumber');
const { Prisma } = require('@prisma/client');
const prisma = require('../lib/prisma');
const dailyNumber = require('../lib/dailyNumber');

const { normalizeCNPJ } = require('../lib/cnpj/validate');
const attach = require('../lib/cnpj/attach');
const validMeta=require('../lib/attendanceMeta');
const fields = [
  'clientName','automationMeta',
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
      fields.some((k) => k !== 'cnpjSnapshotId' && !(['clientName','automationMeta'].includes(k)&&base[k]===undefined) && base[k] !== null && typeof base[k] !== 'string')
    )
      return res.sendStatus(400);
    try {
      const result = await prisma.$transaction(async (tx) => {
        const [row] =
          await tx.$queryRaw`SELECT * FROM "Attendance" WHERE id=${where.id} AND "userId"=${req.userId} AND status='in_progress' FOR UPDATE`;
        if (!row || (type && type !== row.type)) return null;
        if (!(await validMeta.forUser(tx, req.userId, data, row, finalize))) return 'metadata';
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
              if(['clientName','automationMeta'].includes(k)&&values[k]===undefined)return row[k]===null;
              return row[k] === values[k];
            });
          if (!matches(base) && !matches(data)) return null;
        }
        if (!(await attach(tx, req.userId, data, row))) return false;
        const updated = await tx.attendance.update({
          where,
          data: finalize ? { ...data, status: 'finalized', closedAt: new Date() } : data,
        });
        if(base) {
          const [version]=await tx.$queryRaw`SELECT xmin::text AS rev FROM "Attendance" WHERE id=${where.id}`;
          updated.runRevision=version.rev;
        }
        return updated;
      });
      if(result?.runRevision){
        require('../routers/automationRuntime').ownSave(req,result.id,result.runRevision);
        result.revision=result.runRevision;
        delete result.runRevision;
      }
      if(result==='metadata')return res.sendStatus(400);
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
    if (!(await validMeta.forUser(prisma, req.userId, req.body))) return res.sendStatus(400);
    const data = { ...pick(req.body), type, userId: req.userId, id: draftId, status: 'in_progress' };
    try {
      const row = await prisma.$transaction(async (tx) =>
        (await attach(tx, req.userId, data)) ? tx.attendance.create({ data }) : null,
      );
      return row ? res.status(201).json(await withDailyNumber(row, req.userId)) : res.status(400).json({ code: 'INVALID_SNAPSHOT' });
    } catch (err) {
      if (!draftId || err.code !== 'P2002') throw err;
      const row = await prisma.attendance.findFirst({
        where: { id: draftId, userId: req.userId, type, status: 'in_progress' },
      });
      return row ? res.json(await withDailyNumber(row, req.userId)) : conflict(res);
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
        ) SELECT a.*, a.xmin::text AS revision, ${dailyNumber} FROM days d JOIN "Attendance" a ON
        a."openedAt">=(d.date::timestamp AT TIME ZONE 'America/Sao_Paulo' AT TIME ZONE 'UTC')
        AND a."openedAt"<((d.date+1)::timestamp AT TIME ZONE 'America/Sao_Paulo' AT TIME ZONE 'UTC')
        WHERE a."userId"=${req.userId} ORDER BY a."openedAt" DESC,a.number DESC,a.id DESC`;
        return res.json(rows);
      }
      const attendances = await prisma.$queryRaw`SELECT a.*, a.xmin::text AS revision, ${dailyNumber} FROM "Attendance" a
        WHERE a."userId"=${req.userId} ORDER BY a."openedAt" DESC,a.number DESC,a.id DESC`;
      return res.json(attendances);
    } catch (error) {
      require('../utils/logger').error('AttendanceController.js');
      return res.status(500).json({ error: 'Erro ao buscar atendimentos' });
    }
  },

  async deleteBatch(req, res) {
    const { ids, revisions } = req.body ?? {};
    if (!Array.isArray(ids) || !ids.length || ids.length > 200 ||
      !Array.isArray(revisions) || revisions.length !== ids.length ||
      Object.keys(req.body).some(k => !['ids','revisions'].includes(k)) ||
      ids.some(id => typeof id !== 'string' || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)) ||
      revisions.some(v => typeof v !== 'string' || !/^\d{1,10}$/.test(v)) ||
      new Set(ids).size !== ids.length) return res.sendStatus(400);
    const expected = new Map(ids.map((id,i) => [id,revisions[i]]));
    try {
      const ok = await prisma.$transaction(async tx => {
        const rows = await tx.$queryRaw`SELECT id, xmin::text AS revision FROM "Attendance"
          WHERE "userId" = ${req.userId} AND id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`;
        if(rows.length !== ids.length || rows.some(r => expected.get(r.id) !== r.revision)) return false;
        const {count} = await tx.attendance.deleteMany({where:{userId:req.userId,id:{in:ids}}});
        if(count !== ids.length) throw new Error('Conflito na exclusão');
        return true;
      });
      return res.sendStatus(ok ? 204 : 409);
    } catch {
      return res.sendStatus(409);
    }
  },

  async delete(req, res) {
    const revision = req.get('If-Match');
    if (revision !== undefined) {
      req.body = { ids: [req.params.id], revisions: [revision] };
      return module.exports.deleteBatch(req, res);
    }
    try {
      const { id } = req.params;
      const result = await prisma.attendance.deleteMany({
        where: { id: String(id), userId: req.userId },
      });
      return res.sendStatus(result.count ? 204 : 404);
    } catch (error) {
      require('../utils/logger').error('AttendanceController.js');
      return res.status(500).json({ error: 'Erro ao deletar atendimento' });
    }
  },

  finalize: change(true),
  update: change(false),
};
