const fields = ['name', 'description', 'type', 'modifier', 'digit', 'active'];
const text = (s, limit) =>
  typeof s === 'string' && s.trim() && s.length <= limit && !/[\x00-\x1f\x7f]/.test(s);
function validate(body) {
  if (!body || Object.keys(body).some((k) => !fields.includes(k))) return null;
  const { name, description, type = 'both', modifier = 'none', digit, active = true } = body;
  if (
    !text(name, 80) ||
    !text(description, 500) ||
    !['phone', 'ticket', 'both'].includes(type) ||
    !['none', 'shift', 'ctrl_shift'].includes(modifier) ||
    typeof active !== 'boolean' ||
    !Number.isInteger(digit) ||
    digit < 0 ||
    digit > 9
  )
    return null;
  return { name: name.trim(), description, type, modifier, digit, active };
}

module.exports = validate;
