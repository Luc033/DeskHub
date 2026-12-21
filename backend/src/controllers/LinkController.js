const prisma = require('../lib/prisma');

const { saveContent } = require('../lib/templateBindings');
module.exports = {
  async index(req, res) {
    try {
      const links = await prisma.link.findMany({
        where: { userId: req.userId },
        orderBy: { createdAt: 'desc' },
      });
      return res.json(links);
    } catch (error) {
      require('../utils/logger').error('LinkController.js');
      return res.status(500).json({ error: 'Erro ao buscar links' });
    }
  },

  create(req, res) {
    return saveContent(req, res, 'link', true);
  },
  async delete(req, res) {
    try {
      const { id } = req.params;
      await prisma.link.deleteMany({
        where: { id, userId: req.userId },
      });
      return res.status(204).send();
    } catch (error) {
      require('../utils/logger').error('LinkController.js');
      return res.status(500).json({ error: 'Erro ao deletar link' });
    }
  },

  update(req, res) {
    return saveContent(req, res, 'link');
  },
};
