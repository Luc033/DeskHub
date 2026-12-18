import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCatalog,
  fallback,
  matches,
} from '../src/features/emojis/catalog.js';
import {
  symbols,
  iconRegistry,
} from '../src/features/attendances/editor/images/iconRegistry.js';
import groups from '../src/features/emojis/groups.json' with { type: 'json' };
test('biblioteca local e manifesto sem lacunas', () => {
  const keys = Object.values(groups).flatMap((g) => Object.keys(g));
  assert.equal(new Set(keys.map((k) => symbols[k])).size, 47);
  assert.ok(keys.every((k) => symbols[k]));
  assert.equal(iconRegistry.size, 20);
  for (const item of fallback.items) {
    const original = iconRegistry.get(item.destination);
    assert.ok(original.icon);
    assert.equal(original.icon, symbols[item.previewIcon]);
    assert.equal(
      item.value,
      '![' + original.label + '](' + item.destination + ')',
    );
  }
  assert.ok(fallback.items.some((i) => matches(i, 'atencao')));
  assert.ok(fallback.items.some((i) => matches(i, 'engrenagem')));
});
test('variantes ficam disponíveis, duplicata exata e arquivos não são sugeridos', () => {
  const item = { name: 'Ícone', value: '🙂', id: 'a' };
  const c = buildCatalog({
    items: [
      item,
      { ...item, id: 'b' },
      { ...item, id: 'c', command: 'c' },
      { ...item, id: 'd', archivedAt: true },
      { ...item, id: 'e', represented: true },
    ],
    visuals: [],
  });
  assert.equal(c.items.length, 5);
  assert.deepEqual(
    c.active.map((i) => i.id),
    ['a', 'c'],
  );
});
