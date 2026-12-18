const { normalizeCNPJ, valid } = require('../lib/cnpj/validate');
function setting(name, fallback, max) {
  const value = Number(process.env['CNPJ_' + name] ?? fallback);
  if (!Number.isSafeInteger(value) || value < 1 || value > max)
    throw Error('Configuração CNPJ inválida: ' + name);
  return value;
}
const config = {
  minute: setting('PER_MINUTE', 10, 60),
  day: setting('PER_DAY', 200, 2000),
  interval: setting('INTERVAL_MS', 3000, 60000),
  timeout: setting('TIMEOUT_MS', 8000, 30000),
  ttl: setting('CACHE_DAYS', 30, 365) * 86400000,
  negative: setting('NEGATIVE_MINUTES', 10, 1440) * 60000,
};
function retryAfter(header, now) {
  if (!header) return 0;
  const t = /^\d+$/.test(header) ? now + Number(header) * 1000 : Date.parse(header);
  return t > now && Number.isFinite(+new Date(t)) ? t : 0;
}
function clean(raw, cnpj) {
  if (!raw || !valid(raw.cnpj) || normalizeCNPJ(raw.cnpj) !== cnpj) throw Error();
  let count = 0;
  function visit(value, depth, key) {
    if (++count > 12000 || depth > 7) throw Error();
    if (Array.isArray(value)) return value.map((v) => visit(v, depth + 1, key));
    if (value && typeof value === 'object') {
      const data = {};
      for (const [k, v] of Object.entries(value)) {
        if (
          !/^[a-zA-Z][a-zA-Z0-9_]{0,79}$/.test(k) ||
          /token|password|secret|senha|auth|cookie|credential|chave|api_?key|prototype|constructor|nascimento|passaporte|^rg$|foto|biometr/i.test(
            k,
          )
        )
          continue;
        data[k] = visit(v, depth + 1, k);
      }
      return data;
    }
    if (
      (typeof value === 'string' && value.length > 8192) ||
      (typeof value === 'number' && !Number.isFinite(value))
    )
      throw Error();
    if (
      value != null &&
      /(cpf|documento|identidade)/i.test(key) &&
      (!String(value).includes('*') || String(value).replace(/[^0-9]/g, '').length > 6)
    )
      return '***';
    if (typeof value === 'number' && /^\d{11}$/.test(String(value)) && !/telefone|fax|capital/.test(key))
      return '***';
    if (typeof value === 'string' && !/telefone|fax|cnpj|cep/.test(key))
      return value.replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '***');
    return value;
  }
  const data = visit(raw, 0, '');
  for (const field of ['nome_fantasia', 'descricao_situacao_cadastral', 'razao_social']) {
    if (data[field] != null && typeof data[field] !== 'string') throw Error();
  }
  for (const field of ['qsa', 'cnaes_secundarios', 'regime_tributario']) {
    if (data[field] != null && !Array.isArray(data[field])) throw Error();
  }

  if (data.razao_social) data.razao_social = data.razao_social.trim();
  const useful = (v) =>
    v != null && (typeof v === 'object' ? Object.values(v).some(useful) : String(v).trim() !== '');
  if (
    !Object.entries(data).some(
      ([key, v]) =>
        /^(razao_social|porte|nome_fantasia|capital_social|qsa|cnae|descricao_situacao|situacao_cadastral|natureza_juridica|municipio|logradouro|data_inicio|opcao_pelo|regime_tributario)/.test(
          key,
        ) && useful(v),
    )
  )
    throw Error();
  return data;
}
async function request(cnpj, send = fetch, timeout = config.timeout) {
  if (!valid(cnpj) || normalizeCNPJ(cnpj) !== cnpj) return { status: 400 };
  try {
    const response = await send('https://brasilapi.com.br/api/cnpj/v1/' + encodeURIComponent(cnpj), {
      redirect: 'error',
      signal: AbortSignal.timeout(timeout),
      headers: { 'User-Agent': 'DeskHub/3.3.4', Accept: 'application/json' },
    });
    if (
      response.status !== 200 ||
      !/^application\/json\b/i.test(response.headers.get('content-type') || '') ||
      Number(response.headers.get('content-length')) > 524288
    ) {
      await response.body?.cancel();
      return {
        status: [400, 404, 403, 429].includes(response.status) ? response.status : 503,
        after: response.headers.get('retry-after'),
      };
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > 524288) throw Error();
      chunks.push(chunk);
    }
    const raw = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
    return { status: 200, payload: clean(raw, cnpj) };
  } catch (e) {
    return { status: e.name === 'TimeoutError' ? 504 : 503 };
  }
}
module.exports = { config, clean, request, retryAfter };
