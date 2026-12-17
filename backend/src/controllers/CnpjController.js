const db = require('../lib/prisma');
const { valid, normalizeCNPJ, uuid } = require('../lib/cnpj/validate');
const lookup = require('../services/CnpjCacheService').service();
const { rateLimit } = require('express-rate-limit');
const limiter = rateLimit({
  windowMs: 60000,
  limit: 60,
  keyGenerator: (req) => req.userId,
  handler: (req, res) =>
    res
      .status(429)
      .json({
        code: 'LOCAL_LIMIT',
        retryAt: req.rateLimit.resetTime,
        message: 'Aguarde para consultar novamente.',
      }),
});
function handle(fn) {
  return async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      const data = await fn(req);
      if (!data) return res.status(404).json({ code: 'UNAVAILABLE', message: 'Cadastro indisponível.' });
      const { status = 200, ...body } = data;
      if (status !== 200)
        body.message =
          {
            400: 'CNPJ recusado.',
            404: 'Cadastro não encontrado.',
            429: 'Consultas pausadas.',
            403: 'Provedor bloqueou a consulta.',
            504: 'Tempo de consulta excedido.',
          }[status] || 'Serviço indisponível.';
      res.status(status).json(body);
    } catch {
      res.status(503).json({ code: 'UNAVAILABLE', message: 'Cadastro indisponível.' });
    }
  };
}
module.exports = {
  limiter,
  lookup: handle((req) => {
    const { cnpj, retry } = req.body ?? {};
    if (
      !valid(cnpj) ||
      (retry !== undefined && typeof retry !== 'boolean') ||
      Object.keys(req.body).some((k) => !['cnpj', 'retry'].includes(k))
    )
      return { status: 400, code: 'INVALID_CNPJ' };
    return lookup(req.userId, normalizeCNPJ(cnpj));
  }),
  detail: handle((req) =>
    uuid(req.params.id)
      ? db.cnpjSnapshot.findFirst({
          where: { id: req.params.id, userId: req.userId },
          select: { id: true, cnpj: true, payload: true, fetchedAt: true, provider: true },
        })
      : null,
  ),
  attach: handle((req) =>
    db.$transaction(async (tx) => {
      const id = req.params.id,
        userId = req.userId,
        snapshotId = req.body?.snapshotId;
      if (!uuid(snapshotId)) return null;
      const [row] =
        await tx.$queryRaw`SELECT * FROM "Attendance" WHERE id=${id} AND "userId"=${userId} AND status='finalized' FOR UPDATE`;
      if (!row || !valid(row.cnpj) || (row.cnpjSnapshotId && row.cnpjSnapshotId !== snapshotId))
        return null;
      if (
        !(await tx.cnpjSnapshot.findFirst({
          where: { id: snapshotId, userId, cnpj: normalizeCNPJ(row.cnpj) },
          select: { id: true },
        }))
      )
        return null;
      const attachedAt = row.cnpjSnapshotAttachedAt ?? new Date();
      if (!row.cnpjSnapshotId)
        await tx.attendance.update({
          where: { id, userId },
          data: { cnpjSnapshotId: snapshotId, cnpjSnapshotAttachedAt: attachedAt, cnpjComplement: true },
        });
      return { snapshotId, attachedAt, complement: true };
    }),
  ),
};
