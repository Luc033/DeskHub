const https = require('node:https');
const dns = require('node:dns');
const { randomInt } = require('node:crypto');
const { z } = require('zod');

const translations = {
  blivre: {
    id: 'blivre',
    name: 'Bíblia Livre',
    edition: 'Textus Receptus, fevereiro de 2018',
    language: 'pt-BR',
    license: 'CC BY 3.0 BR · https://creativecommons.org/licenses/by/3.0/br/',
    attribution:
      'Bíblia Livre (BLIVRE) © Diego Santos, Mario Sérgio e Marco Teles · https://sites.google.com/site/biblialivre/',
  },
  bpm: {
    id: 'bpm',
    name: 'Bíblia Portuguesa Mundial',
    edition: 'BPM · eBible.org',
    language: 'pt-BR',
    license: 'Domínio público',
    attribution: 'Bíblia Portuguesa Mundial (BPM) · eBible.org',
  },
};
const ids =
  'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(
    ' ',
  );
const names =
  'Gênesis|Êxodo|Levítico|Números|Deuteronômio|Josué|Juízes|Rute|1 Samuel|2 Samuel|1 Reis|2 Reis|1 Crônicas|2 Crônicas|Esdras|Neemias|Ester|Jó|Salmos|Provérbios|Eclesiastes|Cânticos|Isaías|Jeremias|Lamentações|Ezequiel|Daniel|Oseias|Joel|Amós|Obadias|Jonas|Miqueias|Naum|Habacuque|Sofonias|Ageu|Zacarias|Malaquias|Mateus|Marcos|Lucas|João|Atos|Romanos|1 Coríntios|2 Coríntios|Gálatas|Efésios|Filipenses|Colossenses|1 Tessalonicenses|2 Tessalonicenses|1 Timóteo|2 Timóteo|Tito|Filemom|Hebreus|Tiago|1 Pedro|2 Pedro|1 João|2 João|3 João|Judas|Apocalipse'.split(
    '|',
  );
const chapters = [
  50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 150, 31, 12, 8, 66, 52, 5,
  48, 12, 14, 3, 9, 1, 4, 7, 3, 3, 3, 2, 14, 4, 28, 16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6,
  4, 3, 1, 13, 5, 5, 3, 5, 1, 1, 1, 22,
];
const books = Object.fromEntries(ids.map((id, i) => [id, names[i]]));
const scopes = {
  ...Object.fromEntries(ids.map((id) => [id, [id]])),
  all: ids,
  ot: ids.slice(0, 39),
  nt: ids.slice(39),
  gospels: ids.slice(39, 43),
  psalms: ['PSA'],
  proverbs: ['PRO'],
  selected: ['PSA', 'PRO', ...ids.slice(39, 43)],
};
const defaults = {
  translation: 'blivre',
  scope: 'all',
  primary: 'bible',
  secondary: 'none',
  automatic: false,
  expand: false,
  daily: 100,
  timeout: 5,
  gap: 60,
  attempts: 2,
};
const provider = z.enum(['bible', 'midvash', 'none']);
const configSchema = z
  .strictObject({
    translation: z.enum(['blivre', 'bpm']),
    scope: z.enum(Object.keys(scopes)),
    primary: provider,
    secondary: provider,
    automatic: z.boolean(),
    expand: z.boolean(),
    daily: z.int().min(1).max(100),
    timeout: z.int().min(1).max(5),
    gap: z.int().min(60).max(3600),
    attempts: z.int().min(1).max(2),
  })
  .refine(
    (c) =>
      (c.primary !== 'none' || (!c.automatic && c.secondary === 'none')) &&
      (c.secondary === 'none' || (c.primary !== c.secondary && c.attempts === 2)) &&
      ((c.translation === 'bpm' && !ids.includes(c.scope)) || ![c.primary, c.secondary].includes('midvash')),
  );

function invalid(code = 'invalid') {
  throw Object.assign(new Error('Resposta recusada'), { code });
}
const adapters = {
  bible: {
    target(c) {
      const scope =
        c.scope === 'all'
          ? ''
          : '/' +
            (c.scope === 'nt' || c.scope === 'ot'
              ? c.scope.toUpperCase()
              : scopes[c.scope].join(','));
      return { url: 'https://bible-api.com/data/' + c.translation + '/random' + scope };
    },
    read({ translation: t, random_verse: v }, c) {
      if (t?.identifier !== c.translation || t.language_code !== 'por') invalid('incompatible');
      if (c.translation === 'blivre') {
        if (t.name !== 'Bíblia Livre (Textus Receptus, February 2018)') invalid('incompatible');
        if (t.license !== 'CC BY 3.0 BR (https://creativecommons.org/licenses/by/3.0/br/)')
          invalid('license');
      } else if (t.name !== translations.bpm.name || t.license !== 'Public Domain')
        invalid('license');
      return { ...v, bookId: v?.book_id };
    },
  },
  midvash: {
    target(c) {
      if (c.translation !== 'bpm') invalid('license');
      // Consultas pontuais por referência, sem percorrer capítulos em sequência.
      const slugs = {
        PSA: 'psalms',
        PRO: 'proverbs',
        MAT: 'matthew',
        MRK: 'mark',
        LUK: 'luke',
        JHN: 'john',
        GEN: 'genesis',
        ROM: 'romans',
        EXO: 'exodus',
        ACT: 'acts',
      };
      if (ids.includes(c.scope)) invalid('incompatible');
      const allowed = scopes[c.scope].filter((k) => slugs[k]);
      const bookId = allowed[randomInt(allowed.length)],
        chapter = randomInt(1, chapters[ids.indexOf(bookId)] + 1);
      const verse = randomInt(1, bookId === 'PSA' && chapter === 117 ? 3 : 7);
      return {
        bookId,
        chapter,
        verse,
        url: 'https://api.midvash.com/v1/bpm/' + slugs[bookId] + '/' + chapter + '/' + verse,
        slug: slugs[bookId],
      };
    },
    read({ data: v, meta }, c, r) {
      if (
        c.translation !== 'bpm' ||
        v?.version !== 'bpm' ||
        meta?.shortName !== 'BPM' ||
        v.book !== r.slug ||
        v.chapter !== r.chapter ||
        v.verse !== r.verse ||
        v.verseEnd !== r.verse ||
        meta.total !== 1
      )
        invalid('incompatible');
      if (
        meta.copyright !==
        'Bíblia Portuguesa Mundial (BPM)\nDomínio público.\nTradução livre para o mundo, disponibilizada pelo eBible.org, e pode ser usada livremente.'
      )
        invalid('license');
      return { ...v, bookId: r.bookId };
    },
  },
};

function normalize(provider, payload, c, target) {
  const { bookId, chapter, verse, text } = adapters[provider].read(payload, c, target);
  if (
    !scopes[c.scope].includes(bookId) ||
    !Number.isInteger(chapter) ||
    chapter < 1 ||
    chapter > chapters[ids.indexOf(bookId)] ||
    !Number.isInteger(verse) ||
    verse < 1 ||
    verse > 176 ||
    typeof text !== 'string' ||
    !text.trim() ||
    text.length > 4096 ||
    /[<>\p{Cc}]/u.test(text.replace(/[\r\n\t]/g, ''))
  )
    invalid();
  return {
    translationId: c.translation,
    provider,
    bookId,
    bookName: books[bookId],
    chapter,
    verse,
    text,
  };
}

function lookup(host, options, done) {
  dns.lookup(host, { family: 4 }, (error, ip) => {
    if (
      error ||
      !ip ||
      /^(?:0|10|127|169\.254|172\.(?:1[6-9]|2\d|3[01])|192\.(?:0|168)|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])|198\.(?:18|19)|22[4-9]|23\d|24\d|25\d)\./.test(
        ip,
      )
    )
      return done(new Error('Destino recusado'));
    done(null, ip, 4);
  });
}
function download(url, signal, get = https.get) {
  return new Promise((resolve, reject) => {
    const request = get(
      url,
      { lookup, family: 4, agent: false, signal, headers: { Accept: 'application/json' } },
      (res) => {
        res.on('error', reject);
        const status = res.statusCode;
        if (
          status !== 200 ||
          !/^application\/json(?:;|$)/i.test(res.headers['content-type'] || '')
        ) {
          const value = res.headers['retry-after'];
          const retry = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now();
          reject(Object.assign(new Error('Consulta recusada'), { status, retry }));
          res.destroy();
          return;
        }
        let size = 0;
        const chunks = [];
        res.on('data', (part) => {
          size += part.length;
          if (size > 16384) {
            res.destroy(new Error('Resposta excessiva'));
            return;
          }
          chunks.push(part);
        });
        res.on('end', () => {
          try {
            resolve(
              JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))),
            );
          } catch {
            reject(new Error('JSON inválido'));
          }
        });
      },
    );
    request.on('error', reject);
  });
}
async function consult(name, c, signal, get = download) {
  const target = adapters[name].target(c);
  const payload = await get(target.url, signal);
  signal.throwIfAborted();
  return normalize(name, payload, c, target);
}
module.exports = {
  books,
  scopes,
  translations,
  configSchema,
  defaults,
  consult,
  normalize,
  download,
};
