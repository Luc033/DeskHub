const {saveContent}=require('../lib/templateBindings');
const prisma = require('../lib/prisma');

module.exports = {
  async index(req, res) {
    try {
      const shortcuts = await prisma.shortcut.findMany({
        where: { userId: req.userId },
        orderBy: { createdAt: 'desc' }
      });
      return res.json(shortcuts);
    } catch (error) {
      require('../utils/logger').error('ShortcutController.js');
      return res.status(500).json({ error: 'Erro ao buscar rotas' });
    }
  },

  create(req,res){return saveContent(req,res,'shortcut',true)},

  async delete(req, res) {
    try {
      const { id } = req.params;
      await prisma.shortcut.deleteMany({
        where: { id, userId: req.userId }
      });
      return res.status(204).send();
    } catch (error) {
      require('../utils/logger').error('ShortcutController.js');
      return res.status(500).json({ error: 'Erro ao deletar rota' });
    }
  },

  update(req,res){return saveContent(req,res,'shortcut')}
};
