// Keep the staged ZIP contract. Stream one entry at a time without recompressing XML.
export async function pack(files, sources) {
  if (files.length === 1 && /\.zip$/i.test(files[0].name)) return { file: files[0], entries: sources };
  if (files.some((f) => !f.name.toLowerCase().endsWith('.xml')))
    throw new Error('Selecione apenas arquivos XML ou um único ZIP.');
  if (files.length > 2000) throw new Error('Selecione até 2.000 XMLs por lote.');
  const limit = 50 * 1024 * 1024;
  if (files.reduce((n, f) => n + f.size, 0) > limit)
    throw new Error('Seleção acima de 50 MiB. Compacte os XMLs em um ZIP ou divida o lote.');
  const { Zip, ZipPassThrough } = await import('fflate');
  const parts = [];
  let failure;
  const zip = new Zip((error, bytes) => {
    if (error) failure = error;
    else parts.push(bytes);
  });
  const used = new Set();
  const entries = [];
  for (const [index, file] of files.entries()) {
    const base = file.name.replace(/[\\/:]/g, '_');
    let name = base;
    for (let i = 2; used.has(name); i++) name = i + '-' + base;
    used.add(name);
    entries.push({ name, size: sources[index].size });
    const entry = new ZipPassThrough(name);
    zip.add(entry);
    entry.push(new Uint8Array(await file.arrayBuffer()), true);
    if (failure) throw failure;
  }
  zip.end();
  if (failure) throw failure;
  const file = new File(parts, 'documentos.zip', { type: 'application/zip' });
  if (file.size > limit)
    throw new Error('O lote ultrapassa 50 MiB. Divida os arquivos ou selecione um ZIP compactado.');
  return { file, entries };
}
