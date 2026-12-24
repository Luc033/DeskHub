const { randomUUID } = require('node:crypto');
const { randomInt } = require('node:crypto');
const db = require('../../lib/prisma');
const { consult, translations, defaults } = require('./providers');
const where = { id: 1 };
const today = () => new Date().toISOString().slice(0, 10);
const settings = (row) => ({ ...defaults, ...row.config, gap: Math.max(60, row.config?.gap || 0) });
const dayMs = 86400000;
function quota(row, name, now = Date.now()) {
  const c = settings(row);
  const state = row.stats[name] || {};
  const recent = (v) => (v.requests || []).filter((t) => t > now - dayMs);
  const requests = recent(state);
  const all = Object.values(row.stats)
    .flatMap(recent)
    .sort((a, b) => a - b);
  const used = Math.max(
    all.length,
    row.day === new Date(now).toISOString().slice(0, 10) ? row.calls : 0,
  );
  const blocked = Object.values(row.stats)
    .filter((v) => v.limited || v.result === 'limited')
    .reduce((t, v) => Math.max(t, v.until), 0);
  const budget = used >= c.daily || requests.length >= 60;
  const next = Math.max(
    blocked,
    state.until || 0,
    Math.max(state.at || 0, requests.at(-1) || 0, !all.length ? +row.lastCall || 0 : 0) +
      c.gap * 1000,
    requests.length >= 60 ? requests[0] + dayMs : 0,
    all.length >= c.daily ? all[all.length - c.daily] + dayMs : 0,
    row.calls >= c.daily && row.day === new Date(now).toISOString().slice(0, 10)
      ? Math.floor(now / dayMs) * dayMs + dayMs
      : 0,
  );
  return {
    requests,
    used,
    remaining: Math.max(0, Math.min(60 - requests.length, c.daily - used)),
    next,
    reason:
      blocked > now
        ? 'limited'
        : state.until > now
          ? 'suspended'
          : budget
            ? 'budget'
            : next > now
              ? 'wait'
              : null,
  };
}
let running;

async function store(tx, verse) {
  const translation = translations[verse.translationId];
  const saved = await tx.bibleTranslation.upsert({
    where: { id: translation.id },
    create: translation,
    update: {},
  });
  if (Object.keys(translation).some((key) => translation[key] !== saved[key])) return 'license';
  const { translationId, bookId, chapter, verse: number } = verse;
  const inserted = await tx.bibleVerse.createMany({ data: [verse], skipDuplicates: true });
  if (inserted.count) return 'added';
  const previous = await tx.bibleVerse.findUniqueOrThrow({
    where: {
      translationId_bookId_chapter_verse: { translationId, bookId, chapter, verse: number },
    },
  });
  return previous.text === verse.text ? 'duplicate' : 'divergent';
}

function record(old = {}, result, elapsed, retry = 0, now = Date.now()) {
  const ok = ['added', 'duplicate'].includes(result);
  const failures = ok ? 0 : (old.failures || 0) + 1;
  const delay = ok
    ? 0
    : Math.max(
        Number.isFinite(retry) ? retry : 0,
        result === 'limited' || old.limited
          ? Math.max(
              Number.isFinite(retry) ? retry : 0,
              900000 * Math.min(8, 2 ** (old.backoffs || 0)),
            ) + randomInt(10001)
          : 0,
        failures >= 3 ? Math.min(3600000, 300000 * 2 ** Math.min(4, failures - 3)) : 0,
      );
  return {
    requests: old.requests || [],
    limited: !ok && (result === 'limited' || !!old.limited),
    backoffs: ok ? 0 : (old.backoffs || 0) + Number(result === 'limited'),
    result,
    at: now,
    failures,
    until: delay ? now + delay : 0,
    calls: (old.calls || 0) + 1,
    added: (old.added || 0) + Number(result === 'added'),
    duplicates: (old.duplicates || 0) + Number(result === 'duplicate'),
    errors: (old.errors || 0) + Number(!ok),
    lastSuccess: result === 'added' ? now : old.lastSuccess || null,
    times: [...(old.times || []).slice(-99), elapsed],
  };
}

function diagnostic(row) {
  const stats = {};
  for (const provider of ['bible', 'midvash']) {
    const { times = [], ...state } = row.stats[provider] || {};
    const { requests, ...limit } = quota(row, provider);
    const sorted = [...times].sort((a, b) => a - b);
    stats[provider] = {
      calls: 0,
      added: 0,
      duplicates: 0,
      errors: 0,
      ...state,
      ...limit,
      requests: requests.length,
      suspended: state.until > Date.now(),
      average: Math.round(times.reduce((a, b) => a + b, 0) / Math.max(1, times.length)),
      p95: sorted[Math.ceil(times.length * 0.95) - 1],
    };
  }
  const { localHits, misses } = row;
  return {
    stats,
    localHits,
    misses,
    ratio: Math.round((100 * localHits) / Math.max(1, localHits + misses)),
    calls: row.day === today() ? row.calls : 0,
    busy: row.leaseUntil > new Date(),
  };
}

// The lease survives multiple Node processes. No transaction spans an HTTP request.
async function cycle(manual, fetchOne) {
  const lease = randomUUID(),
    end = Date.now() + 12000;
  let row = await db.bibleControl.findUniqueOrThrow({ where });
  const c = settings(row);
  if ((!manual && !c.automatic) || c.primary === 'none') return 'off';
  const locked = await db.bibleControl.updateMany({
    where: {
      ...where,
      revision: row.revision,
      OR: [{ lease: null }, { leaseUntil: { lt: new Date() } }],
    },
    data: { lease, leaseUntil: new Date(end + 3000) },
  });
  if (!locked.count) return 'busy';
  let result = 'suspended';
  try {
    row = await db.bibleControl.findUniqueOrThrow({ where });
    for (const name of [c.primary, c.secondary].slice(0, c.attempts)) {
      if (name === 'none') continue;
      const { reason, requests } = quota(row, name);
      if (reason) {
        if (reason === 'limited') return 'suspended';
        if (reason === 'suspended' || (reason === 'budget' && requests.length >= 60)) {
          result = reason;
          continue;
        }
        return reason;
      }
      const day = today(),
        calls = row.day === day ? row.calls : 0;
      if (calls >= c.daily) return 'budget';
      const start = Date.now();
      if (start >= end) break;
      const reserved = await db.bibleControl.updateMany({
        where: { ...where, lease, revision: row.revision },
        data: {
          calls: calls + 1,
          day,
          lastCall: new Date(start),
          stats: { ...row.stats, [name]: { ...row.stats[name], requests: [...requests, start] } },
        },
      });
      if (!reserved.count) return 'changed';
      let verse, retry;
      try {
        const signal = AbortSignal.timeout(Math.min(c.timeout * 1000, end - start));
        verse = await fetchOne(name, c, signal);
        signal.throwIfAborted();
      } catch (error) {
        verse = null;
        retry = error.retry;
        result =
          error.status === 429
            ? 'limited'
            : ['license', 'incompatible'].includes(error.code)
              ? error.code
              : [401, 403].includes(error.status)
                ? 'auth'
                : error.code === 'invalid'
                  ? 'invalid'
                  : 'failed';
      }
      row = await db.$transaction(async (tx) => {
        if (verse) result = await store(tx, verse);
        const stats = {
          ...row.stats,
          [name]: record(
            { ...row.stats[name], requests: [...requests, start] },
            result,
            Date.now() - start,
            retry,
          ),
        };
        return tx.bibleControl.update({ where: { ...where, lease }, data: { stats } });
      });
      if (result !== 'failed') break;
    }
    return result;
  } finally {
    await db.bibleControl.updateMany({
      where: { ...where, lease },
      data: { lease: null, leaseUntil: null },
    });
  }
}
function acquire(manual = false, fetchOne = consult) {
  if (!running)
    running = cycle(manual, fetchOne).finally(() => {
      running = null;
    });
  return running;
}
module.exports = { quota, settings, diagnostic, acquire, record, store };
