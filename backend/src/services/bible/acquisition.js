const { randomUUID } = require('node:crypto');
const { setTimeout: pause } = require('node:timers/promises');
const db = require('../../lib/prisma');
const { consult, translations, defaults } = require('./providers');
const where = { id: 1 };
const today = () => new Date().toISOString().slice(0, 10);
const settings = (row) => ({ ...defaults, ...row.config });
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
        result === 'limited' ? 300000 : 0,
        failures >= 3 ? Math.min(3600000, 300000 * 2 ** Math.min(4, failures - 3)) : 0,
      );
  return {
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
  for (const [provider, { times, ...state }] of Object.entries(row.stats)) {
    const sorted = [...times].sort((a, b) => a - b);
    stats[provider] = {
      ...state,
      suspended: state.until > Date.now(),
      average: Math.round(times.reduce((a, b) => a + b, 0) / times.length),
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
      if (name === 'none' || row.stats[name]?.until > Date.now()) continue;
      const delay = +row.lastCall + c.gap * 1000 - Date.now();
      if (delay > 0) {
        if (result === 'suspended' || Date.now() + delay + 250 > end)
          return result === 'suspended' ? 'wait' : result;
        await pause(delay);
      }
      const day = today(),
        calls = row.day === day ? row.calls : 0;
      if (calls >= c.daily) return 'budget';
      const start = Date.now();
      if (start >= end) break;
      const reserved = await db.bibleControl.updateMany({
        where: { ...where, lease, revision: row.revision },
        data: { calls: calls + 1, day, lastCall: new Date(start) },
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
              : 'failed';
      }
      row = await db.$transaction(async (tx) => {
        if (verse) result = await store(tx, verse);
        const stats = {
          ...row.stats,
          [name]: record(row.stats[name], result, Date.now() - start, retry),
        };
        return tx.bibleControl.update({ where: { ...where, lease }, data: { stats } });
      });
      if (['added', 'duplicate', 'divergent'].includes(result)) break;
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
module.exports = { settings, diagnostic, acquire, record, store };
