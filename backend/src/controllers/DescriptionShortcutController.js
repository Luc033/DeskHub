const router = require('express').Router();
const db = require('../lib/prisma');
const fields = ['name', 'description', 'type', 'modifier', 'digit', 'active'];
const text = (s, limit) =>
  typeof s === 'string' && s.trim() && s.length <= limit && !/[\x00-\x1f\x7f]/.test(s);
function validate(body) {
  if (!body || Object.keys(body).some((k) => !fields.includes(k))) return null;
  const { name, description, type = 'both', modifier = 'none', digit, active = true } = body;
  if (
    !text(name, 80) ||
    !text(description, 500) ||
    !['phone', 'ticket', 'both'].includes(type) ||
    !['none', 'shift', 'ctrl_shift'].includes(modifier) ||
    typeof active !== 'boolean' ||
    !Number.isInteger(digit) ||
    digit < 0 ||
    digit > 9
  )
    return null;
  return { name: name.trim(), description, type, modifier, digit, active };
}

function handle(action) {
  return async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!req.userId) return res.sendStatus(401);
    try {
      const table = db.descriptionShortcut;
      const where = { userId: req.userId, id: req.params.id };
      if (action === 'list') return res.json(await table.findMany({ where: { userId: req.userId } }));
      if (action === 'delete') {
        await table.delete({ where });
        return res.status(204).end();
      }
      const data = validate(req.body);
      if (!data) return res.status(400).json({ error: 'Confira os campos e a combinação do atalho.' });
      if (action === 'create')
        return res.status(201).json(await table.create({ data: { ...data, userId: req.userId } }));
      return res.json(await table.update({ where, data }));
    } catch (err) {
      if (err.code === 'P2002')
        return res.status(409).json({ error: 'Combinação já ocupada. Escolha outra posição.' });
      if (err.code === 'P2025')
        return res.status(404).json({ error: 'Atalho indisponível. Atualize a lista.' });
      return res.status(503).json({ error: 'Não foi possível acessar os atalhos. Tente novamente.' });
    }
  };
}

router.route('/').get(handle('list')).post(handle('create'));
router.route('/:id').put(handle('update')).delete(handle('delete'));
module.exports = router;
