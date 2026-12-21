const withDailyNumber = require('../lib/withDailyNumber');
const search = require('../services/AttendanceSearchService');
const { Invalid } = require('../lib/attendance-search/parse');
const prisma = require('../lib/prisma');
function handle(fn) {
  return async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!req.userId) return res.sendStatus(401);
    try {
      const result = await fn(req);
      return result ? res.json(result) : res.sendStatus(404);
    } catch (e) {
      if (e instanceof Invalid) return res.status(400).json({ error: e.message });
      return res.status(500).json({ error: 'Não foi possível consultar o histórico.' });
    }
  };
}
module.exports = {
  search: handle((req) => search(req.userId, req.body)),
  categories: handle(async (req) =>
    (await prisma.attendance.groupBy({ by: ['category'], where: { userId: req.userId } })).map(
      (r) => r.category,
    ),
  ),
  detail: handle(async (req) => {
    const row = await prisma.attendance.findFirst({
      where: { userId: req.userId, id: req.params.id },
      select: {
        id: true,
        number: true,
        type: true,
        status: true,
        category: true,
        openedAt: true,
        closedAt: true,
        descricao: true,
        clientName:true,automationMeta:true,
        companyName: true,
        cnpj: true,
        cnpjSnapshotId: true,
        cnpjSnapshotAttachedAt: true,
        cnpjComplement: true,
        ticket: true,
        tratativa: true,
        notes: true,
      },
    });
    return withDailyNumber(row, req.userId);
  }),
};
