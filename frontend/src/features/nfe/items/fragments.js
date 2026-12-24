// The document has already been parsed by the service. Preserve the original
// whitespace, namespace prefixes and entities for copy and inspection.
export function fragments(source = '') {
  const result = [];
  const stack = [];
  let start = -1;
  const tokens = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<(\/?)([\w:.-]+)(?:[^>"']|"[^"]*"|'[^']*')*>/g;
  for (const token of source.matchAll(tokens)) {
    if (!token[2]) continue;
    const name = token[2].split(':').at(-1);
    if (!token[1]) {
      if (name === 'det' && stack.at(-1) === 'infNFe') start = token.index;
      stack.push(name);
      if (!token[0].endsWith('/>')) continue;
    }
    stack.pop();
    if (name === 'det' && stack.at(-1) === 'infNFe' && start >= 0) {
      result.push(source.slice(start, token.index + token[0].length));
      start = -1;
    }
  }
  return result;
}
