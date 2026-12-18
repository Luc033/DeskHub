const prisma = require('../lib/prisma');
const { catalog, mutate } = require('../emojis/catalog');
const handle = (action) => async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const userId = req.userId;
  if (!userId) return res.sendStatus(401);
  try {
    if (action === 'index')
      return res.json(
        await prisma.emoji.findMany({
          where: { userId, defaultKey: null, archivedAt: null },
          orderBy: { createdAt: 'desc' },
        }),
      );
    if (action === 'catalog')
      return res.json(
        await prisma.$transaction((tx) => catalog(tx, userId), {
          isolationLevel: 'RepeatableRead',
        }),
      );
    const row = await prisma.$transaction((tx) =>
      mutate(tx, userId, req.params.id, action, req.body),
    );
    if (action === 'archive') return res.status(204).end();
    return res
      .status(req.params.id ? 200 : 201)
      .json({ ...row, id: req.params.id ?? row.id });
  } catch (e) {
    if ([400, 404, 409, 422].includes(e.status))
      return res.status(e.status).json({ error: e.message });
    return res
      .status(500)
      .json({ error: 'Não foi possível acessar o catálogo.' });
  }
};
module.exports = {
  index: handle('index'),
  catalog: handle('catalog'),
  create: handle('save'),
  update: handle('save'),
  delete: handle('archive'),
  restore: handle('restore'),
  reset: handle('reset'),
};
