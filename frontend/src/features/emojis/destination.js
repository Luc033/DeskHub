import { linkAt } from '../attendances/editor/formattingParser.js';
export function destination(text) {
  const code = text.trim();
  if (!code.startsWith('![') && !code.startsWith('[sair](')) return null;
  const token = linkAt(code, 0);
  if (!token || token.kind !== 'image') return null;
  const tail = code.slice(token.to);
  return !tail ||
    (token.title === 'sair' &&
      token.url === 'images/sign-out.png' &&
      /^\)+$/.test(tail))
    ? token.url
    : null;
}
