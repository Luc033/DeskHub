const prisma = require('../lib/prisma');

module.exports = {
  // Traz os KPIs ordenados apenas do usuário logado
  async index(req, res) {
    try {
      const kpis = await prisma.dailyKpi.findMany({
        where: { userId: req.userId },
        orderBy: { date: 'desc' },
      });
      return res.json(kpis);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: 'Erro ao buscar KPIs' });
    }
  },

  // Registra ou Atualiza o KPI do dia atual para o usuário
  async register(req, res) {
    try {
      const { missedCalls, pausesMins, date } = req.body ?? {};
      const valid = (n, limit) => n === undefined || (Number.isInteger(n) && n >= 0 && n <= limit);
      if (
        (missedCalls === undefined && pausesMins === undefined) ||
        !valid(missedCalls, 2147483647) ||
        !valid(pausesMins, 1440)
      ) {
        return res.status(400).json({ error: 'Indicadores inválidos' });
      }
      const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
      if (date !== undefined && date !== today) {
        return res.status(409).json({ error: 'O dia operacional mudou' });
      }
      const key = { userId: req.userId, date: new Date(today + 'T00:00:00Z') };
      const data = { missedCalls, pausesMins };
      const kpi = await prisma.dailyKpi.upsert({
        where: { userId_date: key },
        create: { ...key, ...data },
        update: data,
      });
      return res.json(kpi);
    } catch (error) {
      console.error('Erro no KpiController:', error);
      return res.status(500).json({ error: 'Erro ao atualizar KPI' });
    }
  },
};
