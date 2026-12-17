const prisma = require('../lib/prisma');

const defaults = {
  dailyCallTarget: 25,
  dailyTicketTarget: 3,
  attendanceRateTarget: 94,
  dailyPauseLimitMins: 150,
};
const integer = (value, max) => Number.isInteger(value) && value >= 0 && value <= max;

function present(row) {
  if (!row) return defaults;
  const { dailyCallTarget, dailyTicketTarget, dailyPauseLimitMins, attendanceRateTarget } = row;
  return {
    dailyCallTarget,
    dailyTicketTarget,
    dailyPauseLimitMins,
    attendanceRateTarget: Number(attendanceRateTarget),
  };
}

function withKpiStorage(handler) {
  return async (req, res) => {
    if (!prisma.userKpiSetting) {
      return res.status(503).json({ code: 'KPI_CLIENT_OUTDATED' });
    }
    try {
      return await handler(req, res);
    } catch (error) {
      if (error.code === 'P2021' || error.code === 'P2022') {
        return res.status(503).json({ code: 'KPI_SCHEMA_OUTDATED' });
      }
      throw error;
    }
  };
}

exports.get = withKpiStorage(async (req, res) => {
  const row = await prisma.userKpiSetting.findUnique({ where: { userId: req.userId } });
  res.json({ ...present(row), defaults });
});

exports.save = withKpiStorage(async (req, res) => {
  const {
    dailyCallTarget,
    dailyTicketTarget,
    dailyPauseLimitMins,
    attendanceRateTarget: rate,
  } = req.body ?? {};
  if (
    !integer(dailyCallTarget, 10000) ||
    !integer(dailyTicketTarget, 10000) ||
    !integer(dailyPauseLimitMins, 1440) ||
    !Number.isFinite(rate) ||
    rate < 0 ||
    rate > 100 ||
    Number(rate.toFixed(2)) !== rate
  ) {
    return res.status(400).json({ error: 'Metas inválidas' });
  }
  const userId = req.userId;
  const data = { dailyCallTarget, dailyTicketTarget, dailyPauseLimitMins, attendanceRateTarget: rate };
  const row = await prisma.userKpiSetting.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });
  res.json(present(row));
});
