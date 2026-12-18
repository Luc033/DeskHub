const bcrypt = require('bcryptjs');
const valid = (value, min = 8) => typeof value === 'string' && value.length >= min &&
  Buffer.byteLength(value) <= 72 && !value.includes('\0');
module.exports = { valid, hash: value => {
  if (!valid(value)) throw new Error('Senha inválida');
  return bcrypt.hash(value, 12);
} };
