const { Prisma: { sql } } = require('@prisma/client');

// Apply before search filters. openedAt stores UTC without a time zone.
module.exports = sql`(row_number() OVER (
  PARTITION BY a."userId", a.type,
    (a."openedAt" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo')::date
  ORDER BY a."openedAt", a.number, a.id
))::int AS "dailyNumber"`;
