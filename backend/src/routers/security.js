const router = require('express').Router();
const db = require('../lib/prisma');
const { requireAdmin } = require('../middlewares/auth');
const { clear } = require('../lib/browserSession');
router.get('/sessions', async (req, res) => {
  const sessions = await db.authSession.findMany({
    where: { userId: req.userId, revokedAt: null, expiresAt: { gt: new Date() } },
    select: { id: true, createdAt: true, expiresAt: true, lastActiveAt: true, client: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json(sessions.map((s) => ({ ...s, current: s.id === req.sessionId })));
});
router.delete('/sessions/:target', async (req, res) => {
  const { target } = req.params;
  const where = { userId: req.userId, revokedAt: null };
  if (target === 'others') where.id = { not: req.sessionId };
  else if (target !== 'all') where.id = target;
  if (['all', 'others'].includes(target) && req.get('X-Confirm') !== target) return res.sendStatus(400);
  const result = await db.authSession.updateMany({ where, data: { revokedAt: new Date() } });
  if (!result.count && !['others', 'all'].includes(target)) return res.sendStatus(404);
  if (target === 'all' || target === req.sessionId) clear(res);
  res.sendStatus(204);
});
router.post('/sessions/revoke', async (req, res) => {
  const list = req.body?.ids;
  if (
    !Array.isArray(list) ||
    !list.length ||
    list.length > 200 ||
    list.some((id) => typeof id !== 'string' || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id))
  )
    return res.sendStatus(400);
  const ids = [...new Set(list)];
  const where = { userId: req.userId, id: { in: ids } };
  const ok = await db.$transaction(async (tx) => {
    if ((await tx.authSession.count({ where })) !== ids.length) return false;
    const now = new Date();
    await tx.authSession.updateMany({
      where: { ...where, revokedAt: null, expiresAt: { gt: now } },
      data: { revokedAt: now },
    });
    return true;
  });
  if (!ok) return res.sendStatus(404);
  if (ids.includes(req.sessionId)) clear(res);
  res.sendStatus(204);
});
router.get('/events', requireAdmin, async (req, res) => {
  const { page = '1', failures = 'false' } = req.query;
  if (
    typeof page !== 'string' ||
    !/^\d{1,8}$/.test(page) ||
    Number(page) < 1 ||
    !['true', 'false'].includes(failures)
  )
    return res.sendStatus(400);
  const pageSize = 10;
  const where = {
    createdAt: { gte: new Date(Date.now() - 30 * 86400000) },
    ...(failures === 'true' ? { success: false } : {}),
  };
  const result = await db.$transaction(
    async (tx) => {
      const total = await tx.securityEvent.count({ where });
      const pages = Math.ceil(total / pageSize);
      const current = Math.min(Number(page), pages || 1);
      const rows = await tx.securityEvent.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (current - 1) * pageSize,
        take: pageSize,
        select: { createdAt: true, kind: true, success: true, actor: true, id: true },
      });
      const users = await tx.user.findMany({
        where: { id: { in: rows.map((x) => x.actor).filter(Boolean) } },
        select: { id: true, name: true },
      });
      return {
        page: current,
        pageSize,
        total,
        pages,
        hasPrevious: current > 1,
        hasNext: current < pages,
        events: rows.map((e) => ({
          ...e,
          actorName: users.find((u) => u.id === e.actor)?.name || null,
        })),
      };
    },
    { isolationLevel: 'RepeatableRead' },
  );
  res.json(result);
});
router.get('/telemetry',requireAdmin,async(req,res)=>res.json({host:await require('../lib/telemetry').readTelemetry()}))
router.get('/diagnostics', requireAdmin, async (req, res) => {
  const [status, postgres, operations] = await Promise.all([
    fetch((process.env.NFE_ANALYZER_URL || 'http://nfe-analyzer:8000') + '/health', {
      signal: AbortSignal.timeout(2500),
      redirect: 'error',
    }).then(
      (r) => (r.ok ? 'ok' : 'failed'),
      (e) => (e.name === 'TimeoutError' ? 'timeout' : 'unknown'),
    ),
    db.$queryRaw`SELECT 1`.then(
      () => true,
      () => false,
    ),

    require('../lib/operations').readReport(),
  ]);
  res.json({
    checked: new Date(),
    backend: true,
    postgres,
    nfe: status === 'ok',
    nfeStatus: status,
    operations,
  });
});
module.exports = router;
