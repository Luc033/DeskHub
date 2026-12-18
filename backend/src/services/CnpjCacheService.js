const { randomUUID } = require('node:crypto');
const { request, config, retryAfter } = require('./BrasilApiService');
const prisma = require('../lib/prisma');
const day = 86400000;
const paused = (at) => ({ status: 429, code: 'PAUSED', retryAt: new Date(at) });
const summary = (s, source) => ({
  status: 200,
  code: s.payload.razao_social ? 'OK' : 'PARTIAL',
  snapshotId: s.id,
  cnpj: s.cnpj,
  companyName: s.payload.razao_social || null,
  fetchedAt: s.fetchedAt,
  source,
});
function nextSlot(g, now, limits) {
  const attempts = g.attempts.filter((t) => t > now - day);
  const next = Math.max(
    +g.pausedUntil || 0,
    +g.leaseUntil || 0,
    (attempts.at(-1) ?? -Infinity) + limits.interval,
    (attempts.at(-limits.minute) ?? -Infinity) + 60000,
    (attempts.at(-limits.day) ?? -Infinity) + day,
  );
  return { attempts, next };
}
function protection(g, result, now, jitter) {
  if ([200, 400, 404].includes(result.status))
    return { failures: 0, level: 0, pausedUntil: null, failedAt: null };
  const failures = (now - g.failedAt < 300000 ? g.failures : 0) + 1;
  if (![403, 429].includes(result.status) && failures < 3 && !g.level)
    return { failures, failedAt: new Date(now) };
  const delay = [1, 2, 5, 15][Math.min(g.level, 3)] * 60000 + jitter;
  return {
    failures,
    failedAt: new Date(now),
    level: Math.min(g.level + 1, 4),
    pausedUntil: new Date(Math.max(now + delay, retryAfter(result.after, now))),
  };
}
function service({
  db = prisma,
  provider = request,
  clock,
  limits = config,
  random = Math.random,
} = {}) {
  const flights = new Map();
  // O relógio e a fila de reservas são comuns a todas as réplicas.
  function locked(action) {
    return db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "CnpjGovernor" WHERE id=1 FOR UPDATE`;
      const governor = await tx.cnpjGovernor.findUniqueOrThrow({ where: { id: 1 } });
      const now = clock
        ? clock()
        : Number(
            (
              await tx.$queryRaw`SELECT floor(extract(epoch FROM clock_timestamp())*1000)::bigint AS ms`
            )[0].ms,
          );
      return action(tx, governor, now);
    });
  }
  async function lookup(userId, cnpj) {
    const owner = { userId, cnpj },
      where = { userId_cnpj: owner };
    const lease = randomUUID();
    const prior = await locked(async (tx, g, now) => {
      const cached = await tx.cnpjSnapshot.findFirst({
        where: { ...owner, fetchedAt: { gt: new Date(now - limits.ttl) } },
        orderBy: { fetchedAt: 'desc' },
      });
      if (cached) return summary(cached, 'cache');
      const miss = await tx.cnpjMiss.findUnique({ where });
      if (miss?.retryAt > now) return { status: 404, code: 'NOT_FOUND', retryAt: miss.retryAt };
      const { attempts, next } = nextSlot(g, now, limits);
      if (next > now) return paused(next);
      await tx.cnpjGovernor.update({
        where: { id: 1 },
        data: { attempts: [...attempts, now], lease, leaseUntil: new Date(now + limits.timeout + 5000) },
      });
      return null;
    });
    if (prior) return prior;
    // Não manter conexões/transações do banco durante o acesso externo.
    let result;
    try {
      result = await provider(cnpj);
    } catch {
      result = { status: 503 };
    }
    return locked(async (tx, g, now) => {
      if (g.lease !== lease) return { status: 503, code: 'STALE_LEASE' };
      const state = protection(g, result, now, Math.floor(random() * 1000));
      await tx.cnpjGovernor.update({
        where: { id: 1 },
        data: { lease: null, leaseUntil: null, ...state },
      });
      if (result.status === 200) {
        const snap = await tx.cnpjSnapshot.create({
          data: { ...owner, payload: result.payload, fetchedAt: new Date(now) },
        });
        await tx.cnpjMiss.deleteMany({ where: owner });
        return summary(snap, 'provider');
      }
      if (result.status === 404) {
        const retryAt = new Date(now + limits.negative);
        await tx.cnpjMiss.upsert({ where, create: { ...owner, retryAt }, update: { retryAt } });
        return { status: 404, code: 'NOT_FOUND', retryAt };
      }
      return {
        status: result.status,
        code:
          { 400: 'REFUSED', 403: 'BLOCKED', 429: 'PROVIDER_LIMIT', 504: 'TIMEOUT' }[result.status] ||
          'UNAVAILABLE',
        retryAt: state.pausedUntil,
      };
    });
  }
  return (userId, cnpj) => {
    const key = userId + ':' + cnpj;
    if (!flights.has(key))
      flights.set(
        key,
        lookup(userId, cnpj).finally(() => flights.delete(key)),
      );
    return flights.get(key);
  };
}
async function prune(db = prisma, now = Date.now(), userId) {
  await db.cnpjMiss.deleteMany({ where: { userId, retryAt: { lte: new Date(now) } } });
  return db.cnpjSnapshot.deleteMany({
    where: {
      userId,
      fetchedAt: { lt: new Date(now - config.ttl - 30 * day) },
      attendances: { none: {} },
    },
  });
}
module.exports = { service, nextSlot, protection, prune };
