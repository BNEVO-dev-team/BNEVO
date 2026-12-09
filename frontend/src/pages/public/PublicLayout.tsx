import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ChevronLeft } from 'lucide-react';
import { cx } from '../../ui/kit';
import { asset } from '../../utils/asset';

/** Mise en page des écrans publics, pensée pour le mobile (wireframes 1 à 4). */
export const PublicLayout = ({
  children,
  right,
  title,
  subtitle,
  onBack,
  progress,
  footer,
  logo = true,
}: {
  children: ReactNode;
  right?: ReactNode;
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  progress?: [number, number];
  footer?: ReactNode;
  logo?: boolean;
}) => (
  <div className="flex min-h-screen flex-col bg-white">
    {(logo || title) && (
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex min-h-16 max-w-xl items-center gap-3 px-4 py-3">
          {onBack && (
            <button type="button" onClick={onBack} className="-ml-2 rounded-xl p-2 hover:bg-slate-100" aria-label="Retour">
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}
          {title ? (
            <div className="min-w-0 flex-1">
              <p className="font-display text-xl font-bold leading-tight">{title}</p>
              {subtitle && <p className="truncate text-sm text-slate-600">{subtitle}</p>}
            </div>
          ) : (
            <Link to="/" className="flex-1">
              <img src={asset('images/LOGO_SOMBRE.png')} alt="BNEVO" className="h-8 w-auto" />
            </Link>
          )}
          {right}
        </div>
        {progress && (
          <div className="mx-auto flex max-w-xl gap-2 px-4 pb-3" aria-label={`Étape ${progress[0]} sur ${progress[1]}`}>
            {Array.from({ length: progress[1] }, (_, i) => (
              <span key={i} className={cx('h-1.5 flex-1 rounded-full', i < progress[0] ? 'bg-brand' : 'bg-slate-200')} />
            ))}
          </div>
        )}
      </header>
    )}
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-6">{children}</main>
    {footer && (
      <div className="sticky bottom-0 border-t border-slate-200 bg-white pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
        <div className="mx-auto max-w-xl px-4">{footer}</div>
      </div>
    )}
  </div>
);
