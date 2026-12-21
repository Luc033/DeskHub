const prisma = require('./prisma');
const dailyNumber = require('./dailyNumber');

// Rank the full operational day before selecting the requested record.
module.exports = async function withDailyNumber(row, userId) {
  if (!row) return null;
  const [rank] = await prisma.$queryRaw`
    WITH day AS (
      SELECT (${row.openedAt}::timestamptz AT TIME ZONE 'America/Sao_Paulo')::date AS d
    ), ranked AS (
      SELECT a.id, a.xmin::text AS revision, ${dailyNumber}
      FROM "Attendance" a CROSS JOIN day
      WHERE a."userId"=${userId} AND a.type=${row.type}
        AND a."openedAt">=(d::timestamp AT TIME ZONE 'America/Sao_Paulo' AT TIME ZONE 'UTC')
        AND a."openedAt"<((d+1)::timestamp AT TIME ZONE 'America/Sao_Paulo' AT TIME ZONE 'UTC')
    ) SELECT "dailyNumber",revision FROM ranked WHERE id=${row.id}`;
  return { ...row, ...rank };
};
