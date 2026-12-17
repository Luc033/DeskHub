// CNPJ alfanumérico (Receita Federal, vigência jul/2026): as 12 primeiras
// posições aceitam letras (A-Z) e números (0-9); os 2 dígitos verificadores
// (DV) continuam numéricos. O formato 100% numérico legado segue válido.
const CNPJ_FORMAT_REGEX = /^[0-9A-Z]{12}[0-9]{2}$/;
// Pesos do módulo 11 para o 1º e o 2º dígito verificador.
const CNPJ_WEIGHTS_DV1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const CNPJ_WEIGHTS_DV2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

// Remove máscara/espaços e padroniza em maiúsculas (CNPJ é identificador textual).
const normalizeCNPJ = (value) => (value || '').toUpperCase().replace(/[^0-9A-Z]/g, '');

// Valor de cálculo do caractere = código ASCII - 48.
// Assim, "0"-"9" (ASCII 48-57) viram 0-9 e "A"-"Z" (ASCII 65-90) viram 17-42.
const cnpjCharValue = (char) => char.charCodeAt(0) - 48;

// Calcula um dígito verificador via módulo 11 sobre a base informada.
const calcCNPJDigit = (base, weights) => {
  const soma = base.split('').reduce((acc, char, i) => acc + cnpjCharValue(char) * weights[i], 0);
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
};

const isValidCNPJ = (cnpj) => {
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

function valid(value) {
  return typeof value === 'string' && /^[a-z0-9./ -]{14,24}$/i.test(value) && isValidCNPJ(value);
}
const uuid = (value) =>
  typeof value === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
module.exports = { normalizeCNPJ, valid, uuid };
