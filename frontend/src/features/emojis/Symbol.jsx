import { LoadingIndicator } from '../../shared/components/LoadingIndicator';
import SolidIcon from '../attendances/editor/images/SolidIcon';
import { symbols } from '../attendances/editor/images/iconRegistry';
import { useCatalog } from './catalog';
export function Notice() {
  const { loading, error, reload } = useCatalog();
  if (loading) return <LoadingIndicator label="Carregando emojis" />;
  return error ? (
    <p role="alert" className="p-2 text-sm">
      {error}{' '}
      <button type="button" className="underline" onClick={reload}>
        Tentar novamente
      </button>
    </p>
  ) : null;
}
export default function Symbol({ item, size = 22 }) {
  const c = item.previewColor;
  if (!item.destination && item.value)
    return (
      <span className="inline-block max-w-12 truncate align-middle">
        {item.value}
      </span>
    );
  return (
    <span
      className={'em-symbol dh-icon-' + (c?.startsWith('#') ? 'custom' : c)}
      style={{ '--em-color': c }}
    >
      <SolidIcon icon={symbols[item.previewIcon]} size={size} />
    </span>
  );
}
