export const fold = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim();
const words = (text) => fold(text).match(/[\p{L}\p{N}]+/gu) || [];
function near(a, b) {
  if (a.length < 5 || Math.abs(a.length - b.length) > 1 || /\d/.test(a + b)) return false;
  if (a.length < b.length) [a, b] = [b, a];
  let i = 0;
  while (i < b.length && a[i] === b[i]) i++;
  return (
    a.slice(i + 1) === b.slice(a.length === b.length ? i + 1 : i) ||
    (a[i] === b[i + 1] && b[i] === a[i + 1] && a.slice(i + 2) === b.slice(i + 2))
  );
}
export function searchHub(items, query) {
  const q = fold(query),
    terms = words(q);
  if (!q) return items;
  function score(row) {
    const cmd = fold(row.command),
      title = fold(row.title),
      body = fold(row.text);
    if (cmd === q) return 100;
    if (title === q) return 95;
    if (!terms.length) return body.includes(q) ? 10 : 0;
    const names = words(cmd + ' ' + title),
      all = names.concat(words(body));
    let total = 0;
    for (const t of terms) {
      if (names.includes(t)) total += 60;
      else if (all.includes(t)) total += 40;
      else if (/\d/.test(t)) return 0;
      else if (t.length >= 3 && names.some((w) => w.startsWith(t))) total += 30;
      else if (t.length >= 4 && all.some((w) => w.includes(t))) total += 20;
      else if (all.some((w) => near(t, w))) total += 10;
      else return 0;
    }
    return total / terms.length;
  }
  return items
    .map((row) => ({ row, score: score(row) }))
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.row);
}
