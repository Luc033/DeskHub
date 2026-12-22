const prisma = require('../lib/prisma');
const bcrypt = require('bcryptjs');
const sessions = require('../lib/sessions');
const passwords = require('../lib/password');
const logger = require('../utils/logger');

module.exports = {
  
  async register(req, res) {
    const { name, email, password } = req.body ?? {};

    try {
      if (typeof name !== 'string' || typeof email !== 'string' || email.length>254 || !passwords.valid(password)) {
        return res.status(400).json({ error: 'Confira nome, email e senha de 8 caracteres a 72 bytes.' });
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({ error: 'Formato de email inválido' });
      }

      if (name.length < 3 || name.length > 50) {
        return res.status(400).json({ error: 'Nome deve ter entre 3 e 50 caracteres' });
      }


      const userExists = await prisma.user.findFirst({
        where: { OR: [{ email }, { name }] }
      });

      if (userExists) {
        return res.status(400).json({ 
          error: userExists.email === email 
            ? 'Este email já está em uso' 
            : 'Este nome já está em uso' 
        });
      }

      const hashedPassword = await passwords.hash(password);

      const user = await prisma.user.create({
        data: { name, email, password: hashedPassword, role: req.userRole === 'admin' && req.body.role === 'admin' ? 'admin' : 'user' }
      });

      const { password: _, ...userWithoutPassword } = user;

      return res.status(201).json(userWithoutPassword);
    } catch (error) {
      logger.error('Erro no registro', error);
      return res.status(500).json({ error: 'Falha ao criar usuário' });
    }
  },

  async login(req, res) {
    const { email, password } = req.body ?? {};

    try {
      if (typeof email !== 'string' || email.length>254 || !passwords.valid(password,1)) {
        return res.status(400).json({ error: 'Email e senha são obrigatórios' });
      }

      const user = await prisma.user.findUnique({ where: { email } });

      if (!user) {
        return res.status(401).json({ error: 'Email ou senha incorretos' });
      }

      const isValidPassword = await bcrypt.compare(password, user.password);

      if (!isValidPassword) {
        return res.status(401).json({ error: 'Email ou senha incorretos' });
      }

      const ua=req.get('user-agent') || '';
      const browser=[[/Edg(A|iOS)?\//,'Edge'],[/OPR\/|Opera/,'Opera'],[/Vivaldi\//,'Vivaldi'],[/SamsungBrowser\//,'Samsung Internet'],[/Brave\//,'Brave'],[/Firefox\/|FxiOS\//,'Firefox'],[/Chromium\//,'Chromium'],[/Chrome\/|CriOS\//,'Chrome'],[/Safari\//,'Safari']].find(([pattern])=>pattern.test(ua))?.[1]||'Outro'
      const os=/CrOS/.test(ua)?'ChromeOS':ua.match(/Android|Windows|iPhone|iPad|Mac OS|Linux/)?.[0] || 'Outro'
      const token = await sessions.issue(user.id,user.password,browser+' / '+os);
      require('../lib/browserSession').set(res,token);
      req.userId=user.id;
      const { password: _, ...userWithoutPassword } = user;

      return res.json({
        user: userWithoutPassword
      });
    } catch (error) {
      logger.error('Erro no login', error);
      return res.status(500).json({ error: 'Falha na autenticação' });
    }
  },

  async me(req, res) {
    try {
      const user = await prisma.user.findUnique({
        where: { id: req.userId }
      });

      if (!user) {
        return res.status(404).json({ error: 'Usuário não encontrado' });
      }

      const { password: _, ...userWithoutPassword } = user;
      return res.json(userWithoutPassword);
    } catch (error) {
      logger.error('Erro ao buscar perfil', error);
      return res.status(500).json({ error: 'Erro ao buscar perfil' });
    }
  },

  async updateProfile(req, res) {
    const { name } = req.body ?? {};

    try {
      if (typeof name !== 'string' || name.length > 50 || name.length < 3) {
        return res.status(400).json({ error: 'Nome deve ter no mínimo 3 caracteres' });
      }

      // ✅ Verificar se é único (exceto próprio usuário)
      const nameExists = await prisma.user.findFirst({
        where: { name, NOT: { id: req.userId } }
      });

      if (nameExists) {
        return res.status(400).json({ error: 'Este nome já está em uso' });
      }

      const updatedUser = await prisma.user.update({
        where: { id: req.userId },
        data: { name }
      });

      const { password: _, ...userWithoutPassword } = updatedUser;
      return res.json(userWithoutPassword);
    } catch (error) {
      logger.error('Erro ao atualizar perfil', error);
      return res.status(500).json({ error: 'Erro ao atualizar perfil' });
    }
  },

  async updatePassword(req, res) {
    const { oldPassword, newPassword } = req.body ?? {};

    try {
      if (!passwords.valid(oldPassword,1)) {
        return res.status(400).json({ error: 'Senha antiga e nova são obrigatórias' });
      }

      if (!passwords.valid(newPassword)) {
        return res.status(400).json({ error: 'Use pelo menos 8 caracteres e no máximo 72 bytes.' });
      }

      const user = await prisma.user.findUnique({
        where: { id: req.userId }
      });

      const isValid = await bcrypt.compare(oldPassword, user.password);
      if (!isValid) {
        return res.status(400).json({ error: 'Senha atual incorreta' });
      }

      const updatedUser = await sessions.change(req.userId,newPassword,user.password);

      const { password: _, ...userWithoutPassword } = updatedUser;
      return res.json(userWithoutPassword);
    } catch (error) {
      logger.error('Erro ao atualizar senha', error);
      return res.status(500).json({ error: 'Erro ao atualizar senha' });
    }
  },

  async updateAvatar(req, res) {
    const { avatar } = req.body ?? {};

    try {
      if (!avatar) {
        return res.status(400).json({ error: 'Avatar é obrigatório' });
      }

      // Validar que é um data URI de imagem válido e limitar tamanho (~3MB em base64)
      if (typeof avatar !== 'string' || !/^data:image\/(png|webp|jpeg|gif);base64,/.test(avatar) || avatar.length > 3 * 1024 * 1024) {
        return res.status(400).json({ error: 'Avatar inválido. Envie uma imagem de até 2MB.' });
      }

      const updatedUser = await prisma.user.update({
        where: { id: req.userId },
        data: { avatar }
      });

      const { password: _, ...userWithoutPassword } = updatedUser;
      return res.json(userWithoutPassword);
    } catch (error) {
      logger.error('Erro ao atualizar avatar', error);
      return res.status(500).json({ error: 'Erro ao atualizar avatar' });
    }
  },

  async listUsers(req, res) {
    try {
      const users = await prisma.user.findMany({
        select: { id: true, name: true, email: true, role: true, avatar: true, createdAt: true }
      });
      return res.json(users);
    } catch (error) {
      logger.error('Erro ao listar usuários', error);
      return res.status(500).json({ error: 'Erro ao listar usuários' });
    }
  },

  async deleteUser(req, res) {
    const { id } = req.params;

    try {
      if (id === req.userId) {
        return res.status(400).json({ error: 'Você não pode deletar sua própria conta' });
      }

      // Serialize competing deletions and recheck the acting admin under the lock.
      const removed = await prisma.$transaction(async tx => {
        const admins = await tx.$queryRaw`SELECT id FROM users WHERE role = 'admin' ORDER BY id FOR UPDATE`;
        if (!admins.some(a => a.id === req.userId)) return false;
        await tx.user.delete({where:{id}});
        return true;
      });
      if (!removed) return res.sendStatus(403);
      return res.status(204).send();
    } catch (error) {
      logger.error('Erro ao deletar usuário', error);
      return res.status(500).json({ error: 'Erro ao deletar usuário' });
    }
  },

  async resetUserPassword(req, res) {
    const { id } = req.params;
    const { newPassword } = req.body ?? {};

    try {
      if (!passwords.valid(newPassword)) {
        return res.status(400).json({ error: 'Use pelo menos 8 caracteres e no máximo 72 bytes.' });
      }

      await sessions.change(id,newPassword);

      return res.json({ message: 'Senha resetada com sucesso' });
    } catch (error) {
      logger.error('Erro ao resetar senha', error);
      return res.status(500).json({ error: 'Erro ao resetar senha' });
    }
  }
};
