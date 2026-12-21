import './loading.css';

const sizes = { xs: 14, sm: 18, md: 28, lg: 44 };

export function LoadingIndicator({ size = 'sm', tone = 'teal', label = 'Carregando', block = false }) {
  const px = sizes[size];
  return (
    <span className={'dh-loading' + (block ? ' dh-loading-block' : '')} data-tone={tone}
      role={label ? 'status' : undefined} aria-hidden={label ? undefined : true}>
      <svg width={px} height={px} viewBox="0 0 40 40" fill="none" stroke="currentColor"
        strokeWidth="3.6" strokeLinecap="round" aria-hidden="true" focusable="false">
        <circle cx="20" cy="20" r="16" opacity=".12" />
        <path className="dh-orbit" d="M4 20a16 16 0 0 1 28-10.58" />
        <path className="dh-orbit dh-orbit-inner" d="M30 20a10 10 0 0 1-17.07 7.07" />
        <circle className="dh-beat" cx="20" cy="20" r="3" fill="currentColor" stroke="none" />
      </svg>
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}

export function Skeleton({ variant = 'card', className = '' }) {
  return (
    <span className={'dh-placeholder ' + className} data-shape={variant} aria-hidden="true">
      <span /><span /><span /><span />
    </span>
  );
}

export function SkeletonList({ label, count = 3, variant, className = 'grid gap-3' }) {
  return (
    <div role={label ? 'status' : undefined} className={className}>
      <span className="sr-only">{label}</span>
      <div className="contents" aria-busy="true">
        {Array.from({ length: count }, (_, i) => <Skeleton variant={variant} key={i} />)}
      </div>
    </div>
  );
}

export function ListFeedback({ list, label, variant = 'card' }) {
  if (list.state === 'failed') return (
    <div role="alert" className="py-3 text-sm text-red-700 dark:text-red-300">
      Não foi possível consultar {label}.{' '}
      <button type="button" className="underline" onClick={list.reload}>Tentar novamente</button>
    </div>
  );
  if (list.state !== 'loading') return null;
  const description = 'Carregando ' + label;
  if (list.items.length) return <LoadingIndicator label={description} />;
  return <SkeletonList label={description} variant={variant}
    className={variant === 'row' ? 'grid gap-2' : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5'} />;
}
