// Offsets UTF-16 no documento original. Tokens ambíguos continuam literais.
export function safeUrl(value) {
  try {
    if (!/^https?:\/\//i.test(value) || /[\s<>]/.test(value)) return false;
    let depth = 0;
    for (const c of value) {
      if (c === '(') depth++;
      if (c === ')' && --depth < 0) return false;
    }
    if (depth || value.includes('\\')) return false;
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol);
  } catch {
    return false;
  }
}

export function linkAt(text, from) {
  const image = text[from] === '!';
  const start = from + (image ? 2 : 1);
  let mid = start;
  while (mid < text.length && !/[\n[\]]/.test(text[mid])) mid++;
  if (mid === start || !text.startsWith('](', mid)) return null;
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
        kind:
          image ||
          (text.slice(start, mid) === 'sair' && url === 'images/sign-out.png' && text[i + 1] === ')')
            ? 'image'
            : 'link',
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

// Resolve somente delimitadores de texto. Código, URLs e destinos de links
// são consumidos antes de procurar o próximo asterisco.
function emphasis(tokens, stack, text, at, width, ordered) {
  const kind = width === 2 ? 'bold' : 'italic';
  const open = stack.at(-1);
  const before = text[at - 1],
    after = text[at + width];
  const spaced = width === 2 && before && !/\s/.test(before);
  if (open?.kind === kind && at > open.start && before !== '\n' && (!/\s/.test(before) || open.spaced)) {
    stack.pop();
    if (!ordered || width === 2 || open.combined) {
      const token = { kind, from: open.from, start: open.start, end: at, to: at + width };
      if (open.combined && stack.at(-1)?.combined) stack.at(-1).pendingToken = token;
      else {
        if (open.pendingToken) tokens.push(open.pendingToken);
        tokens.push(token);
      }
    }
    return true;
  }
  if (after && (!/\s/.test(after) || (spaced && after === ' '))) {
    // Uma nova abertura inequívoca invalida uma anterior sem fechamento.
    const pending = stack.findIndex((t) => t.kind === kind);
    if (pending >= 0) stack.splice(pending);
    stack.push({ kind, from: at, start: at + width, spaced: after === ' ' });
  }
  return false;
}

function scanLine(text, from, stop, tokens, stack) {
  const line = text.slice(from, stop);
  if (!line.trim()) {
    stack.length = 0;
    return;
  }
  const marker = line.match(/^([ \t]*)(\d+\.|[-*•])[ \t]+/);
  const ordered = marker?.[2].endsWith('.');
  let i = from;
  if (/^### [ \t]*\S/.test(line)) {
    stack.length = 0;
    tokens.push({ kind: 'heading', from, start: from + 4, end: stop, to: stop });
    i += 4;
  }
  if (marker) {
    const start = i + marker[1].length;
    if (ordered) tokens.push({ kind: 'ordered', from: start, to: stop, start, end: stop });
    else tokens.push({ kind: 'bullet', from: start, to: start + 1, start, end: start + 1 });
    i += marker[0].length;
  }
  while (i < stop) {
    const c = text[i];
    if (c === '\\') {
      i += text.startsWith('![', i + 1) ? 3 : 2;
      continue;
    }
    if (c === '`') {
      let end = i + 1;
      while (end < stop && text[end] !== '`') end += text[end] === '\\' ? 2 : 1;
      if (end < stop && end > i + 1) {
        tokens.push({ kind: 'code', from: i, start: i + 1, end, to: end + 1 });
        i = end + 1;
      } else i++;
      continue;
    }
    if (c === '[' || (c === '!' && text[i + 1] === '[')) {
      const link = linkAt(text, i);
      if (link) {
        tokens.push(link);
        i = link.to;
        continue;
      }
    }
    if (c === 'h' && (text.startsWith('https://', i) || text.startsWith('http://', i))) {
      while (i < stop && !/\s/.test(text[i])) i++;
      continue;
    }
    if (c !== '*') {
      i++;
      continue;
    }
    const at = i;
    while (text[i] === '*') i++;
    const width = i - at;
    if (width <= 2) {
      if (stack.at(-1)?.combined && stack.length === 2 && width === 2) {
        stack[0].kind = 'italic';
        stack[0].start = stack[0].from + 1;
        stack[1].kind = 'bold';
        stack[1].from = stack[0].start;
      }
      emphasis(tokens, stack, text, at, width, ordered);
    } else if (width === 3 && stack.length === 2 && !/\s/.test(text[at - 1])) {
      // Fechar os dois níveis em ordem inversa.
      const inner = stack.at(-1).kind === 'bold' ? 2 : 1;
      if (emphasis(tokens, stack, text, at, inner, ordered))
        emphasis(tokens, stack, text, at + inner, 3 - inner, ordered);
    } else if (width === 3 && !stack.length && i < stop && !/\s/.test(text[i])) {
      stack.push(
        { kind: 'bold', from: at, start: at + 2, combined: true },
        { kind: 'italic', from: at + 2, start: i, combined: true },
      );
    } else if (width === 4 && stack.at(-1)?.kind === 'bold') {
      if (emphasis(tokens, stack, text, at, 2, ordered))
        emphasis(tokens, stack, text, at + 2, 2, ordered);
    }
  }
}

export function parseFormatting(text) {
  const tokens = [],
    stack = [];
  let fenced = false;
  for (let from = 0; from < text.length; ) {
    const newline = text.indexOf('\n', from);
    const stop = newline < 0 ? text.length : newline;
    if (text.startsWith('```', from)) {
      fenced = !fenced;
      stack.length = 0;
    } else if (!fenced) scanLine(text, from, stop, tokens, stack);
    from = stop + 1;
  }
  return tokens.sort((a, b) => a.from - b.from || b.to - a.to);
}
