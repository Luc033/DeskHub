// Ambos os Dockerfiles têm contextos independentes. Gerar e verificar o módulo CommonJS.
const fs = require('node:fs'),
  path = require('node:path');
const dir = path.join(__dirname, '../frontend/src/features');
const read = (file) => fs.readFileSync(path.join(dir, file), 'utf8').replace(/\r\n/g, '\n');
const parser = read('attendances/editor/formattingParser.js');
const code = [
  '// Gerado por node scripts/emoji-manifest.cjs. Não editar diretamente.',
  'const defaults = ' + read('emojis/defaults.json'),
  'const groups = ' + read('emojis/groups.json'),
  parser.slice(
    parser.indexOf('function linkAt('),
    parser.indexOf('// Resolve somente'),
  ),
  read('emojis/destination.js')
    .slice(read('emojis/destination.js').indexOf('export function'))
    .replace('export ', ''),
  'module.exports = {defaults,groups,destination};\n',
].join('\n');
const out = path.join(__dirname, '../backend/src/emojis/generated.js');
if (process.argv.includes('--check'))
  require('node:assert/strict').equal(fs.readFileSync(out, 'utf8').replace(/\r\n/g, '\n'), code);
else fs.writeFileSync(out, code);
