const prisma = require('./prisma');
const { checkSpans, catalog, ensure } = require('./engine.mjs');

// O texto e os vínculos mudam juntos. A chave de uma mensagem/rota vem da linha autorizada.
async function bind(tx, userId, entries) {
  const where = { userId };
  const previous = await tx.automationStudio.findUnique({ where });
  const config = previous?.configuration || { version: 1, vars: [], bindings: {}, flows: [] };
  const ids = new Set(catalog(config.vars).map((v) => v.id));
  let changed = false;
  for (const [id, text, spans] of entries) {
    const old = config.bindings[id];
    if (spans === undefined && (!old || old.text === text)) continue;
    if (spans !== undefined) ensure(Array.isArray(spans));
    if (spans?.length) {
      ensure(typeof text === 'string' && checkSpans(text, spans).every((s) => ids.has(s.id)));
      config.bindings[id] = { text, spans };
    } else if (old) delete config.bindings[id];
    else continue;
    changed = true;
  }
  if (!changed) return;
  ensure(JSON.stringify(config).length <= 1000000);
  if (previous)
    await tx.automationStudio.update({
      where: { userId, revision: previous.revision },
      data: { configuration: config, revision: { increment: 1 } },
    });
  else await tx.automationStudio.create({ data: { userId, configuration: config } });
}

const normalize = (value) => (value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
async function checkCommand(tx, model, userId, id, data) {
  if (data.command == null) return;
  const key = normalize(data.command);
  // Serialize the check and write per user/catalog, without invalidating legacy duplicates.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${model}), hashtext(${userId}))`;
  const rows = await tx[model].findMany({
    where: { userId, command: { not: null } },
    select: { id: true, command: true },
  });
  const existing = rows.find((x) => x.id === id);
  if (existing && normalize(existing.command) === key) return;
  data.command = data.command.trim();
  if (!data.command) return;
  if (!/^[\p{L}\p{N}_.-]+$/u.test(data.command))
    throw new RangeError('Use letras, números, ponto, hífen ou sublinhado sem o gatilho.');
  if (rows.some((x) => x.id !== id && normalize(x.command) === key))
    throw new RangeError('Comando já usado neste catálogo. Escolha outro ou deixe em branco.');
}

async function saveContent(req, res, model, create = false) {
  const { userId } = req;
  const { title, content, command, topic, spans } = req.body;
  const data =
    model === 'link'
      ? { title, command, url: req.body.url }
      : { title, content, command, ...(model === 'message' ? { topic } : {}) };
  try {
    const row = await prisma.$transaction(async (tx) => {
      const where = { id: req.params.id, userId };
      await checkCommand(tx, model, userId, create ? null : where.id, data);
      const result = create
        ? await tx[model].create({ data: { ...data, userId } })
        : await tx[model].update({ where, data });
      if (model !== 'link') await bind(tx, userId, [[result.id, result.content, spans]]);
      return result;
    });
    return res.status(create ? 201 : 200).json(row);
  } catch (e) {
    if (e instanceof RangeError && /^(Comando já|Use letras)/.test(e.message))
      return res.status(400).json({ error: e.message });
    if (e.code === 'P2025') return res.sendStatus(404);
    return res
      .status(400)
      .json({ error: 'Não foi possível salvar. Confira o conteúdo e as variáveis.' });
  }
}
module.exports = { bind, saveContent };
