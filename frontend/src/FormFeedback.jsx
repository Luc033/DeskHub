import { useState } from 'react';
import { Eye, EyeOff, CheckCircle, Info, TriangleAlert, CircleAlert } from 'lucide-react';
const tones = {
  success: [CheckCircle, 'text-emerald-700 bg-emerald-500/10 dark:text-emerald-300'],
  info: [Info, 'text-sky-700 bg-sky-500/10 dark:text-sky-300'],
  warning: [TriangleAlert, 'text-amber-800 bg-amber-500/10 dark:text-amber-300'],
  error: [CircleAlert, 'text-red-700 bg-red-500/10 dark:text-red-300'],
};
export function InlineAlert({ tone = 'error', children }) {
  const [Icon, color] = tones[tone];
  return children ? (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={
        color +
        ' mb-4 p-3 border border-current/20 rounded-xl flex items-start gap-2 text-sm break-words'
      }
    >
      <Icon className="shrink-0" size={18} />
      <span>{children}</span>
    </div>
  ) : null;
}
export function PasswordInput({ value, onChange, ...props }) {
  const [visible, set] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  const label = visible ? 'Ocultar senha' : 'Mostrar senha';
  if (!value && visible) set(false);
  return (
    <div className="relative">
      <input
        {...props}
        style={{ paddingRight: 44 }}
        value={value}
        type={visible ? 'text' : 'password'}
        onChange={onChange}
      />
      <button
        type="button"
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-500 hover:bg-slate-400/10 focus-visible:outline-2 dark:text-slate-300"
        title={label}
        aria-label={label}
        aria-pressed={visible}
        disabled={!value}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => set(!visible)}
      >
        <Icon size={17} />
      </button>
    </div>
  );
}
