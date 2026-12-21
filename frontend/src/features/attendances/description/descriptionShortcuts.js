export const groups = { none: 'Numérico', shift: 'Shift', ctrl_shift: 'Ctrl + Shift' };
export const types = { both: 'Ambos', phone: 'Ligações', ticket: 'Tickets' };
export const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
export const keyLabel = (group, digit) =>
  'Alt + D → ' + (group === 'none' ? '' : groups[group] + ' + ') + 'Num ' + digit;
export const available = (rows, type) =>
  rows.filter((r) => r.active && (r.type === 'both' || r.type === type));
export const ordered = (rows, group) =>
  rows
    .filter((r) => r.modifier === group)
    .sort((a, b) => digits.indexOf(a.digit) - digits.indexOf(b.digit));
export const occupied = (rows, group, digit) =>
  rows.some((r) => r.modifier === group && r.digit === digit);
export function firstFree(rows) {
  for (const modifier of Object.keys(groups)) {
    const digit = digits.find((n) => !occupied(rows, modifier, n));
    if (digit !== undefined) return { modifier, digit };
  }
}
