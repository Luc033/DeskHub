class Invalid extends Error {}
const fold = (value) =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
const doc = (value) => value.replace(/[^a-z0-9]/gi, '').toUpperCase();
const ticket = (value) => value.trim().replace(/^#/, '').trim().toLowerCase();
const names = {
  cnpj: 'cnpj',
  ticket: 'ticket',
  empresa: 'companyName',
  descricao: 'descricao',
  tratativa: 'tratativa',
  anotacoes: 'notes',
  atendimento: 'number',
  interno: 'number',
  diario: 'dailyNumber',
};
const synonyms = [
  ['difal', 'diferencial de aliquota'],
  ['nf-e', 'nfe'],
  ['nfc-e', 'nfce'],
  ['nfs-e', 'nfse'],
  ['icms-st', 'icms st'],
];
const number = (v) => /^\d+$/.test(v) && Number(v) > 0 && Number(v) <= 2147483647;
function parse(query, mode) {
  const groups = [[]],
    negatives = [];
  const pattern = /(-)?(?:([\p{L}_]+):)?(?:"([^"]+)"|([^\s":]+))(?=\s|$)/uy;
  let input = query.trim(),
    count = 0;
  if (mode === 'exact' && !/[":]|(^|\s)(-|OR\b)/i.test(input) && input) input = '"' + input + '"';
  while (input) {
    pattern.lastIndex = 0;
    const part = pattern.exec(input);
    if (!part) throw new Invalid('Confira as aspas e os valores dos operadores.');
    input = input.slice(part[0].length).trimStart();
    if (++count > 20) throw new Invalid('Use até 20 termos.');
    if (part[0].toUpperCase() === 'OR') {
      if (!groups.at(-1).length) throw new Invalid('Informe um termo antes de OR.');
      groups.push([]);
      continue;
    }
    const [, negative, key, phrase, word] = part;
    const name = key && fold(key);
    if (name && !Object.hasOwn(names, name)) throw new Invalid('Operador desconhecido.');
    const field = names[name],
      value = (phrase || word).trim();
    if (
      !value ||
      value === '#' ||
      (field === 'cnpj' && !doc(value)) ||
      (field === 'ticket' && !ticket(value)) ||
      (['number', 'dailyNumber'].includes(field) && !number(value))
    )
      throw new Invalid('Confira o valor da pesquisa.');
    (negative ? negatives : groups.at(-1)).push({ field, value, quoted: !!phrase });
  }
  if (groups.length > 1 && !groups.at(-1).length) throw new Invalid('Informe um termo depois de OR.');
  return { groups, negatives };
}
module.exports = { Invalid, parse, fold, doc, ticket, number, synonyms };
