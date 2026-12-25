import test from 'node:test';
import assert from 'node:assert/strict';
import { File } from 'node:buffer';
import { unzipSync, strFromU8 } from 'fflate';
import { pack } from '../src/features/nfe/batch/pack.js';

function prepare(files) {
  return pack(files, files.map(({ name, size }) => ({ name, size })));
}

test('o ZIP já existente segue intacto', async () => {
  const original = new File(['sintético'], 'Notas.ZIP');
  assert.equal((await prepare([original])).file, original);
});

test('nomes iguais mantêm ambos os XMLs e os tamanhos corretos', async () => {
  const files = ['<nota/>', '<outra/>'].map((value) => new File([value], 'ação.xml'));
  const { file, entries } = await prepare(files);
  const result = unzipSync(new Uint8Array(await file.arrayBuffer()));
  assert.deepEqual(Object.keys(result), ['ação.xml', '2-ação.xml']);
  for (const [index, { name, size }] of entries.entries()) {
    assert.equal(strFromU8(result[name]), await files[index].text());
    assert.equal(result[name].length, size);
  }
});

test('seleções mistas, extensões inválidas e limites falham antes da leitura', async () => {
  const xml = { name: 'n.xml', size: 1 };
  await assert.rejects(prepare([xml, { name: 'n.zip' }]), /único ZIP/);
  await assert.rejects(prepare([{ name: 'n.txt' }]), /apenas arquivos XML/);
  await assert.rejects(prepare(Array(2001).fill(xml)), /2.000/);
  await assert.rejects(prepare([{ ...xml, size: 51 * 1024 ** 2 }]), /50 MiB/);
});

test('dois mil documentos independentes chegam ao fim do pacote', async () => {
  const files = Array.from({ length: 2000 }, (_, i) => new File(['<n/>'], i + '.xml'));
  const { file } = await prepare(files);
  const result = unzipSync(new Uint8Array(await file.arrayBuffer()));
  assert.equal(Object.keys(result).length, files.length);
  assert.equal(strFromU8(result['1999.xml']), '<n/>');
});
