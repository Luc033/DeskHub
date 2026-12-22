const assert = require('node:assert/strict');
const url = new URL(process.env.DATABASE_URL);
assert.equal(url.hostname, '127.0.0.1');
assert.equal(url.pathname, '/bench390_test');
const db = require('../src/lib/prisma');
const { defaults, translations } = require('../src/services/bible/providers');
const { selectLocal } = require('../src/services/bible/selection');
async function run() {
  await db.user.create({
    data: { id: 'bench', email: 'bench@example.invalid', name: 'QA', password: '!' },
  });
  await db.bibleTranslation.create({ data: translations.blivre });
  let prev = 0;
  for (const n of [0, 100, 1000, 10000, 50000]) {
    if (n)
      await db.$executeRaw`INSERT INTO "BibleVerse" ("translationId","bookId","bookName",chapter,verse,text,provider)
    SELECT 'blivre','TST','Teste',i,1,'Dados sintéticos '||i,'QA' FROM generate_series(${prev}::int+1,${n}::int) i`;
    prev = n;
    await db.$executeRaw`ANALYZE "BibleVerse"`;
    const cpu = process.cpuUsage(),
      ms = [];
    for (let i = 0; i < 30; i++) {
      const start = performance.now();
      await selectLocal(db, 'bench', defaults, 14, Date.now());
      ms.push(performance.now() - start);
    }
    ms.sort((a, b) => a - b);
    console.log({
      n,
      median: ms[15].toFixed(2),
      p95: ms[28].toFixed(2),
      rssMiB: Math.round(process.memoryUsage().rss / 1048576),
      cpu: process.cpuUsage(cpu),
    });
  }
  console.log(
    await db.$queryRaw`EXPLAIN ANALYZE SELECT id FROM "BibleVerse" v WHERE "translationId"='blivre' AND enabled AND id>=25000 AND NOT EXISTS (SELECT 1 FROM "BibleHistory" h WHERE h."verseId"=v.id AND "userId"='bench') ORDER BY id LIMIT 1`,
  );
}
run().finally(() => db.$disconnect());
