const {saveContent}=require('../lib/templateBindings');
const prisma = require('../lib/prisma');

module.exports = {
  async index(req, res) {
    try {
      const messages = await prisma.message.findMany({
        where: { userId: req.userId }, // Traz só do usuário logado
        orderBy: { createdAt: 'desc' }
      });
      return res.json(messages);
    } catch (error) {
      require('../utils/logger').error('MessageController.js');
      return res.status(500).json({ error: 'Erro ao buscar mensagens' });
    }
  },

  create(req,res){return saveContent(req,res,'message',true)},

  async delete(req, res) {
    try {
      const { id } = req.params;
      // Garante que só deleta se for a mensagem dele
      await prisma.message.deleteMany({
        where: { id, userId: req.userId } 
      });
      return res.status(204).send();
    } catch (error) {
      require('../utils/logger').error('MessageController.js');
      return res.status(500).json({ error: 'Erro ao deletar mensagem' });
    }
  },

  update(req,res){return saveContent(req,res,'message')}
};
