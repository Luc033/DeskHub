// Offsets UTF-16 no documento original. Tokens ambíguos continuam literais.
export function safeUrl(value) {
  try {
    if (!/^https?:\/\//i.test(value) || /[\s<>]/.test(value)) return false;
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol);
  } catch {
    return false;
  }
}

function linkAt(text, from) {
  const image = text[from] === '!';
  const start = from + (image ? 2 : 1);
  const mid = text.indexOf('](', start);
  if (mid <= start || /[\n[\]]/.test(text.slice(start, mid))) return null;
  let depth = 1;
  for (let i = mid + 2; i < text.length; i++) {
    if (text[i] === '\n') break;
    if (text[i] === '\\') {
      i++;
      continue;
    }
    if (text[i] === '(') depth++;
    if (text[i] === ')' && --depth === 0) {
      const url = text.slice(mid + 2, i);
      if (!url) return null;
      return {
        kind: image ? 'image' : 'link',
        from,
        to: i + 1,
        start,
        end: mid,
        title: text.slice(start, mid),
        url,
      };
    }
  }
  return null;
}

export function parseFormatting(text) {
  const tokens = [];
  let orderedEnd = -1;
  for (let i = 0; i < text.length; ) {
    if (i === 0 || text[i - 1] === '\n') {
      const end = text.indexOf('\n', i);
      const stop = end < 0 ? text.length : end;
      const marker = text.slice(i, stop).match(/^(\s*)(\d+\.|[-*])[ \t]+/);
      if (marker) {
        const start = i + marker[1].length;
        if (marker[2].endsWith('.')) {
          orderedEnd = stop;
          tokens.push({ kind: 'ordered', from: start, to: stop, start, end: stop });
        } else tokens.push({ kind: 'bullet', from: start, to: start + 1, start, end: start + 1 });
        i += marker[0].length;
        continue;
      }
    }
    const c = text[i];
    if (c === '\\') {
      i += 2;
      continue;
    }
    if (c === '[' || (c === '!' && text[i + 1] === '[')) {
      const token = linkAt(text, i);
      if (token) {
        tokens.push(token);
        i = token.to;
        continue;
      }
    }
    if (c !== '*' && c !== '`') {
      i++;
      continue;
    }
    const size = c === '*' && text[i + 1] === '*' ? 2 : 1;
    if (text[i + size] === c) {
      while (text[i] === c) i++;
      continue;
    }
    const start = i + size;
    const end = text.indexOf(c.repeat(size), start);
    if (end <= start || text[end - 1] === '\\') {
      i = start;
      continue;
    }
    const body = text.slice(start, end);
    const kind = c === '`' ? 'code' : size === 2 ? 'bold' : 'italic';
    if (
      (kind !== 'italic' && body.includes('\n')) ||
      (kind !== 'code' && (body.includes('*') || body.includes('`') || body.includes(']('))) ||
      (kind === 'italic' && (/^\s|\s$|\n\s*\n|\n\d+\. /.test(body) || text[end + 1] === '*'))
    ) {
      i = start;
      continue;
    }
    if (i >= orderedEnd || kind === 'bold') tokens.push({ kind, from: i, to: end + size, start, end });
    i = end + size;
  }
  return tokens;
}
