const { parentPort, workerData } = require('node:worker_threads');
const { read, write } = require('./formats');
const { format, file, content, options } = workerData;
async function run() {
  if (file) return read(format, Buffer.from(file, 'base64'));
  if (options?.separate && ['pdf', 'md', 'docx', 'txt', 'html'].includes(format)) {
    const { zipSync } = require('fflate');
    const files = {};
    let total = 0;
    if (content.items.length > 100) throw new Error('limit');
    for (const [index, row] of content.items.entries()) {
      const bytes = await write(format, content, options, index);
      total += bytes.length;
      if (total > 12000000) throw new Error('size');
      files[row.kind + '-' + (index + 1) + '.' + format] = bytes;
    }
    return Buffer.from(zipSync(files)).toString('base64');
  }
  const bytes = await write(format, content, options);
  if (bytes.length > 12000000) throw new Error('size');
  return bytes.toString('base64');
}
run().then(
  (data) => parentPort.postMessage({ data }),
  (error) => parentPort.postMessage({ error: true, issues: error.issues }),
);
