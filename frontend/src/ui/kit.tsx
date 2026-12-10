import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Eye, EyeOff, X } from 'lucide-react';
import { initiales } from '../domain/format';

const cx = (...c: (string | false | undefined | null)[]) => c.filter(Boolean).join(' ');
export { cx };

// ------------------------------------------------------------- Boutons

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';
type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-dark disabled:bg-slate-300',
  secondary: 'border border-slate-300 bg-white text-ink hover:bg-slate-50 disabled:text-slate-400',
  ghost: 'text-brand-dark hover:bg-brand-soft disabled:text-slate-400',
  danger: 'border border-red-200 bg-white text-red-700 hover:bg-red-50',
  soft: 'bg-brand-soft text-brand-dark hover:bg-emerald-100',
};
const SIZES: Record<Size, string> = {
  sm: 'h-9 px-3 text-sm rounded-xl',
  md: 'h-11 px-4 text-sm rounded-xl',
  lg: 'h-14 px-6 text-base rounded-2xl',
};

const btnClass = (variant: Variant, size: Size, block?: boolean, className?: string) =>
  cx(
    'inline-flex items-center justify-center gap-2 font-display font-bold transition-colors disabled:cursor-not-allowed',
    VARIANTS[variant],
    SIZES[size],
    block && 'w-full',
    className,
  );

export const Button = ({
  variant = 'primary',
  size = 'md',
  block,
  className,
  ...props
}: ComponentProps<'button'> & { variant?: Variant; size?: Size; block?: boolean }) => (
  <button type="button" className={btnClass(variant, size, block, className)} {...props} />
);

export const ButtonLink = ({
  variant = 'primary',
  size = 'md',
  block,
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size; block?: boolean }) => (
  <Link className={btnClass(variant, size, block, className)} {...props} />
);

// ------------------------------------------------------------- Surfaces

export const Card = ({ className, ...props }: ComponentProps<'div'>) => (
  <div className={cx('rounded-3xl border border-slate-200 bg-white', className)} {...props} />
);

export type Tone = 'green' | 'amber' | 'red' | 'slate' | 'blue' | 'dark';
const TONES: Record<Tone, string> = {
  green: 'bg-brand-soft text-brand-dark',
  amber: 'bg-amber-100 text-amber-900',
  red: 'bg-red-50 text-red-700',
  slate: 'bg-slate-100 text-slate-700',
  blue: 'bg-sky-50 text-sky-800',
  dark: 'bg-ink text-white',
};
export const TONE_BORDER: Record<Tone, string> = {
  green: 'border-brand/40',
  amber: 'border-amber-300',
  red: 'border-red-300',
  slate: 'border-slate-200',
  blue: 'border-sky-200',
  dark: 'border-ink',
};

export const Badge = ({ tone = 'slate', children, className }: { tone?: Tone; children: ReactNode; className?: string }) => (
  <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 font-display text-xs font-bold', TONES[tone], className)}>
    {children}
  </span>
);

export const PageHeader = ({ title, subtitle, actions, back }: { title: string; subtitle?: ReactNode; actions?: ReactNode; back?: ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div className="min-w-0">
      {back}
      <h1 className="font-display text-2xl font-black uppercase tracking-wide sm:text-3xl">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </div>
);

export const SectionTitle = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className="mb-3 mt-8 flex items-center justify-between gap-3 first:mt-0">
    <h2 className="section-title">{children}</h2>
    {action}
  </div>
);

export const EmptyState = ({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) => (
  <div className="flex flex-col items-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
    {icon && <div className="mb-3 rounded-2xl bg-brand-soft p-3 text-brand-dark">{icon}</div>}
    <p className="font-display text-base font-bold">{title}</p>
    {children && <p className="mt-1 max-w-md text-sm text-slate-600">{children}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Stat = ({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'green' | 'red' }) => (
  <Card className="p-5">
    <p className="section-title text-xs">{label}</p>
    <p className={cx('mt-2 font-display text-3xl font-black tabular-nums', tone === 'green' && 'text-brand', tone === 'red' && 'text-red-600')}>{value}</p>
    {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
  </Card>
);

export const Progress = ({ value, max, tone = 'green' }: { value: number; max: number; tone?: 'green' | 'amber' | 'red' }) => (
  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={value} aria-valuemax={max}>
    <div
      className={cx('h-full rounded-full', tone === 'green' ? 'bg-brand' : tone === 'amber' ? 'bg-amber-500' : 'bg-red-500')}
      style={{ width: `${Math.min(100, max ? (value / max) * 100 : 0)}%` }}
    />
  </div>
);

export const Avatar = ({ prenom, nom = '', url, size = 40, className }: { prenom: string; nom?: string; url?: string; size?: number; className?: string }) => (
  <span
    className={cx('inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-ink font-display font-bold text-white', className)}
    style={{ width: size, height: size, fontSize: size * 0.38 }}
    aria-hidden="true"
  >
    {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : initiales(prenom, nom)}
  </span>
);

// ------------------------------------------------------------- Formulaires

export const Field = ({ label, hint, error, children, className }: { label: string; hint?: ReactNode; error?: string; children: (id: string) => ReactNode; className?: string }) => {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-display text-sm font-bold">
        {label}
      </label>
      {children(id)}
      {error ? <p className="mt-1 text-sm text-red-700">{error}</p> : hint ? <p className="mt-1 text-sm text-slate-500">{hint}</p> : null}
    </div>
  );
};

const inputBase =
  'w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-ink placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30 disabled:bg-slate-50';

export const Input = ({ className, ...p }: ComponentProps<'input'>) => <input className={cx(inputBase, 'h-12', className)} {...p} />;
/** Champ mot de passe avec bouton « Afficher / Masquer ». */
export const PasswordInput = ({ className, ...p }: Omit<ComponentProps<'input'>, 'type'>) => {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input type={visible ? 'text' : 'password'} className={cx(inputBase, 'h-12 pr-12', className)} {...p} />
      <button
        type="button"
        onClick={() => setVisible(!visible)}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-slate-500 hover:text-ink"
        aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
        aria-pressed={visible}
      >
        {visible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
      </button>
    </div>
  );
};
export const Select = ({ className, ...p }: ComponentProps<'select'>) => <select className={cx(inputBase, 'h-12', className)} {...p} />;
export const Textarea = ({ className, ...p }: ComponentProps<'textarea'>) => <textarea className={cx(inputBase, 'py-3', className)} {...p} />;

export const Toggle = ({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) => (
  <label className="flex cursor-pointer items-start justify-between gap-4 py-2">
    <span>
      <span className="block font-display text-sm font-bold">{label}</span>
      {hint && <span className="block text-sm text-slate-500">{hint}</span>}
    </span>
    <span className="relative mt-0.5 inline-flex shrink-0">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="h-7 w-12 rounded-full bg-slate-300 transition peer-checked:bg-brand peer-focus-visible:ring-2 peer-focus-visible:ring-brand" />
      <span className="absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
    </span>
  </label>
);

/** Choix sous forme de cartes radio (wireframes « Oui / Non », motifs, etc.) */
export const RadioCards = <T extends string>({
  value,
  onChange,
  options,
  name,
  columns = 1,
}: {
  value: T | undefined;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; hint?: ReactNode; disabled?: boolean }[];
  name: string;
  columns?: 1 | 2;
}) => (
  <div className={cx('grid gap-2', columns === 2 && 'grid-cols-2')} role="radiogroup">
    {options.map((o) => (
      <label
        key={o.value}
        className={cx(
          'flex cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 transition',
          value === o.value ? 'border-brand bg-brand-soft' : 'border-slate-200 bg-white hover:border-slate-300',
          o.disabled && 'cursor-not-allowed opacity-60',
        )}
      >
        <input
          type="radio"
          name={name}
          className="h-5 w-5 accent-[var(--color-brand)]"
          checked={value === o.value}
          disabled={o.disabled}
          onChange={() => onChange(o.value)}
        />
        <span className="min-w-0">
          <span className="block font-display font-bold">{o.label}</span>
          {o.hint && <span className="block text-sm text-slate-600">{o.hint}</span>}
        </span>
      </label>
    ))}
  </div>
);

export const Segmented = <T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[] }) => (
  <div className="inline-flex flex-wrap gap-1 rounded-2xl bg-slate-100 p-1">
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        onClick={() => onChange(o.value)}
        aria-pressed={value === o.value}
        className={cx(
          'rounded-xl px-3 py-1.5 font-display text-sm font-bold transition',
          value === o.value ? 'bg-white text-brand-dark shadow-sm' : 'text-slate-600 hover:text-ink',
        )}
      >
        {o.label}
      </button>
    ))}
  </div>
);

// ------------------------------------------------------------- Fenêtres

export const Modal = ({
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    ref.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx(
          'flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-white shadow-2xl outline-none sm:rounded-3xl',
          wide ? 'sm:max-w-3xl' : 'sm:max-w-lg',
        )}
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <h2 className="font-display text-lg font-black uppercase tracking-wide">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>
  );
};

/** Bandeau d'information ou d'alerte. */
export const Callout = ({ tone = 'slate', title, children, action }: { tone?: Tone; title?: ReactNode; children?: ReactNode; action?: ReactNode }) => (
  <div className={cx('rounded-2xl border p-4', TONES[tone], TONE_BORDER[tone])}>
    {title && <p className="font-display font-bold">{title}</p>}
    {children && <div className={cx('text-sm', title ? 'mt-1' : undefined)}>{children}</div>}
    {action && <div className="mt-3">{action}</div>}
  </div>
);

export const Table = ({ children }: { children: ReactNode }) => (
  <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white">
    <table className="w-full min-w-[640px] text-left text-sm [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-3 [&_th]:font-display [&_th]:text-xs [&_th]:font-bold [&_th]:uppercase [&_th]:tracking-wider [&_th]:text-slate-500 [&_tbody_tr]:border-t [&_tbody_tr]:border-slate-100">
      {children}
    </table>
  </div>
);
