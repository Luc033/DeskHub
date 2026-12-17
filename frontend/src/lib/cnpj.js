// CNPJ alfanumérico (Receita Federal, vigência jul/2026): as 12 primeiras
// posições aceitam letras (A-Z) e números (0-9); os 2 dígitos verificadores
// (DV) continuam numéricos. O formato 100% numérico legado segue válido.
const CNPJ_FORMAT_REGEX = /^[0-9A-Z]{12}[0-9]{2}$/;
// Pesos do módulo 11 para o 1º e o 2º dígito verificador.
const CNPJ_WEIGHTS_DV1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const CNPJ_WEIGHTS_DV2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

// Remove máscara/espaços e padroniza em maiúsculas (CNPJ é identificador textual).
export const normalizeCNPJ = (value) => (value || '').toUpperCase().replace(/[^0-9A-Z]/g, '');

// Valor de cálculo do caractere = código ASCII - 48.
// Assim, "0"-"9" (ASCII 48-57) viram 0-9 e "A"-"Z" (ASCII 65-90) viram 17-42.
const cnpjCharValue = (char) => char.charCodeAt(0) - 48;

// Calcula um dígito verificador via módulo 11 sobre a base informada.
const calcCNPJDigit = (base, weights) => {
  const soma = base.split('').reduce((acc, char, i) => acc + cnpjCharValue(char) * weights[i], 0);
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
};

export const isValidCNPJ = (cnpj) => {
  if (!cnpj) return true;
  const normalized = normalizeCNPJ(cnpj);
  if (!CNPJ_FORMAT_REGEX.test(normalized)) return false;
  // Rejeita sequências de caracteres repetidos (ex.: 00000000000000).
  if (/^(.)\1+$/.test(normalized)) return false;

  const base = normalized.substring(0, 12);
  const dv1 = calcCNPJDigit(base, CNPJ_WEIGHTS_DV1);
  const dv2 = calcCNPJDigit(`${base}${dv1}`, CNPJ_WEIGHTS_DV2);
  return normalized.substring(12) === `${dv1}${dv2}`;
};

// Manter dígitos excedentes e DVs temporariamente deslocados até o fim da edição.
export function maskCNPJ(value) {
  const separators = { 2: '.', 5: '.', 8: '/', 12: '-' };
  return Array.from(normalizeCNPJ(value), (char, i) => (separators[i] ?? '') + char).join('');
}

export function editCNPJ(previous, input, position, type) {
  let raw = normalizeCNPJ(input);
  let offset = normalizeCNPJ(input.slice(0, position)).length;
  if (
    previous.start === previous.end &&
    raw === normalizeCNPJ(previous.value) &&
    input.length < previous.value.length &&
    type?.startsWith('delete')
  ) {
    if (type === 'deleteContentBackward') offset = Math.max(0, offset - 1);
    raw = raw.slice(0, offset) + raw.slice(offset + 1);
  }
  const cursor = maskCNPJ(raw.slice(0, offset)).length;
  return { value: maskCNPJ(raw), start: cursor, end: cursor };
}
