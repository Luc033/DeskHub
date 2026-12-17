export function descriptionText(description, ticket) {
  const number = String(ticket ?? '').replace(/^[#\s]+/,'').trim();
  const prefix = 'Auxílio referente ' + (description ?? '');
  return number ? prefix + ' | referente ticket #' + number : prefix;
}

export async function writeText(text) {
  if (navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch { /* Tentar o método compatível com navegadores antigos. */ }
  }
  const previous = document.activeElement;
  const input = document.createElement('textarea');
  input.style.cssText = 'position:fixed;top:0;left:-9999px';
  input.value = text;
  document.body.appendChild(input);
  try {
    input.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    input.remove();
    previous?.focus({preventScroll:true});
  }
}
