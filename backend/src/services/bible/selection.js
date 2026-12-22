const { randomUUID, randomInt } = require('node:crypto');
const { Prisma } = require('@prisma/client');
const db = require('../../lib/prisma');
const { scopes } = require('./providers');
const { settings, acquire } = require('./acquisition');

const defaults = {
  enabled: false,
  kind: 'system',
  minutes: 5,
  days: 14,
  abbreviated: false,
  revision: 0,
};
function preferences(row) {
  return Object.fromEntries(Object.keys(defaults).map((k) => [k, row?.[k] ?? defaults[k]]));
}
function scope(config) {
  return {
    translationId: config.translation,
    enabled: true,
    ...(config.scope === 'all' ? {} : { bookId: { in: scopes[config.scope] } }),
  };
}
async function counts(userId, c) {
  const where = scope(c);
  const [total, seen] = await db.$transaction(
    [db.bibleVerse.count({ where }), db.bibleHistory.count({ where: { userId, verse: where } })],
    { isolationLevel: 'RepeatableRead' },
  );
  return { total, seen, newCount: total - seen };
}

// Seek from a random position and wrap once. The anti-join uses the history PK.
async function selectLocal(tx, userId, c, days, now) {
  const max = await tx.bibleVerse.findFirst({
    where: scope(c),
    orderBy: { id: 'desc' },
    select: { id: true },
  });
  if (!max) return null;
  const pivot = randomInt(1, max.id + 1);
  const filter =
    c.scope === 'all'
      ? Prisma.empty
      : Prisma.sql`AND v."bookId" IN (${Prisma.join(scopes[c.scope])})`;
  for (const side of [Prisma.sql`>= ${pivot}`, Prisma.sql`< ${pivot}`]) {
    const rows = await tx.$queryRaw`SELECT v.id FROM "BibleVerse" v
    WHERE v.enabled AND v."translationId"=${c.translation} ${filter} AND v.id ${side}
    AND NOT EXISTS (SELECT 1 FROM "BibleHistory" h WHERE h."userId"=${userId} AND h."verseId"=v.id)
    ORDER BY v.id LIMIT 1`;
    if (rows.length) return rows[0].id;
  }
  const eligible = await tx.bibleHistory.findMany({
    where: { userId, lastAt: { lte: new Date(now - days * 86400000) }, verse: scope(c) },
    orderBy: { lastAt: 'asc' },
    select: { verseId: true },
    take: 12,
  });
  return eligible.length ? eligible[randomInt(eligible.length)].verseId : null;
}

async function reserve(userId, afterAcquisition = false) {
  return db.$transaction(async (tx) => {
    const [p] =
      await tx.$queryRaw`SELECT * FROM "ConsolePreference" WHERE "userId"=${userId} FOR UPDATE`;
    if (!p?.enabled || p.kind !== 'bible') return { disabled: true };
    const c = settings(await tx.bibleControl.findUniqueOrThrow({ where: { id: 1 } }));
    const now = Date.now();
    const find = (id) =>
      tx.bibleVerse.findFirst({ where: { id, ...scope(c) }, include: { translation: true } });
    if (p.until > new Date(now)) {
      const verse = p.currentId ? await find(p.currentId) : null;
      if (verse || !p.currentId)
        return {
          verse,
          token: p.confirmed ? null : p.token,
          until: p.until,
          abbreviated: p.abbreviated,
        };
    }
    const id = await selectLocal(tx, userId, c, p.days, now);
    if (!afterAcquisition)
      await tx.bibleControl.update({
        where: { id: 1 },
        data: { [id ? 'localHits' : 'misses']: { increment: 1 } },
      });
    if (!id && !afterAcquisition && c.automatic) return { missing: true };
    const token = id ? randomUUID() : null,
      until = new Date(now + p.minutes * 60000);
    const verse = id ? await find(id) : null;
    await tx.consolePreference.update({
      where: { userId },
      data: { currentId: id, until, token, confirmed: false },
    });
    return {
      verse,
      token,
      until,
      abbreviated: p.abbreviated,
      expand: !afterAcquisition && id && c.automatic && c.expand ? c : null,
    };
  });
}
async function next(userId) {
  const result = await reserve(userId);
  if (result.missing) {
    await acquire().catch(() => null);
    const retry = await reserve(userId, true);
    delete retry.expand;
    return retry;
  }
  if (result.expand) {
    const c = result.expand;
    // One extra request on real demand only, when at most two unseen items remain.
    db.bibleVerse
      .findMany({
        where: { ...scope(c), history: { none: { userId } } },
        select: { id: true },
        take: 3,
      })
      .then((items) => items.length < 3 && acquire())
      .catch(() => {});
  }
  delete result.expand;
  return result;
}
async function confirm(userId, token) {
  return db.$transaction(async (tx) => {
    const now = new Date();
    const { count } = await tx.consolePreference.updateMany({
      where: {
        userId,
        enabled: true,
        kind: 'bible',
        token,
        confirmed: false,
        until: { gt: now },
        current: { enabled: true },
      },
      data: { confirmed: true },
    });
    if (!count) return false;
    const { currentId: verseId } = await tx.consolePreference.findUniqueOrThrow({
      where: { userId },
    });
    await tx.bibleHistory.upsert({
      where: { userId_verseId: { userId, verseId } },
      create: { userId, verseId },
      update: { lastAt: now, count: { increment: 1 } },
    });
    return true;
  });
}
module.exports = { preferences, scope, counts, selectLocal, next, confirm };
