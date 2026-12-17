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

exports.get = async (req, res) => {
  const row = await prisma.userKpiSetting.findUnique({ where: { userId: req.userId } });
  res.json({ ...present(row), defaults });
};

exports.save = async (req, res) => {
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
};
