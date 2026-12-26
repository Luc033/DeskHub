export function descriptionText(description, ticket) {
  const number = String(ticket ?? '')
    .replace(/^[#\s]+/, '')
    .trim();
  const prefix = 'Auxílio referente ' + (description ?? '');
  return number ? prefix + ' | referente ticket #' + number : prefix;
}

export async function writeText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* Tentar o método compatível com navegadores antigos. */
    }
  }
  // Não transferir o foco para um textarea auxiliar durante uma edição.
  let supplied = false;
  const copy = (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.clipboardData) return;
    event.clipboardData.setData('text/plain', text);
    supplied = true;
  };
  document.addEventListener('copy', copy, true);
  try {
    return document.execCommand('copy') && supplied;
  } catch {
    return false;
  } finally {
    document.removeEventListener('copy', copy, true);
  }
}
