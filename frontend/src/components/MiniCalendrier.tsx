import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Creneau } from '../domain/types';
import { cleJour } from '../domain/format';
import { cx } from '../ui/kit';

/** Calendrier compact du mois : un point par jour qui a des créneaux. */
export const MiniCalendrier = ({ creneaux, lien }: { creneaux: Creneau[]; lien: (jour: string) => string }) => {
  const navigate = useNavigate();
  const [mois, setMois] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const jours = new Set(creneaux.map((c) => cleJour(c.debut)));
  const premier = (mois.getDay() + 6) % 7; // lundi = 0
  const nb = new Date(mois.getFullYear(), mois.getMonth() + 1, 0).getDate();
  const aujourdhui = cleJour(new Date().toISOString());
  const label = mois.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="section-title">{label}</h2>
        <div className="flex gap-1">
          <button type="button" className="rounded-lg p-1.5 hover:bg-slate-100" aria-label="Mois précédent" onClick={() => setMois(new Date(mois.getFullYear(), mois.getMonth() - 1, 1))}>
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button type="button" className="rounded-lg p-1.5 hover:bg-slate-100" aria-label="Mois suivant" onClick={() => setMois(new Date(mois.getFullYear(), mois.getMonth() + 1, 1))}>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-slate-500">
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((j, i) => (
          <span key={i}>{j}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: premier }, (_, i) => (
          <span key={`v${i}`} />
        ))}
        {Array.from({ length: nb }, (_, i) => {
          const d = new Date(mois.getFullYear(), mois.getMonth(), i + 1, 12);
          const cle = cleJour(d.toISOString());
          const actif = jours.has(cle);
          return (
            <button
              key={cle}
              type="button"
              disabled={!actif}
              onClick={() => navigate(lien(cle))}
              aria-label={`${i + 1}${actif ? ', créneaux prévus' : ''}`}
              className={cx(
                'relative flex aspect-square items-center justify-center rounded-xl text-sm font-bold',
                actif ? 'bg-brand text-white hover:bg-brand-dark' : 'bg-brand-soft/60 text-slate-500',
                cle === aujourdhui && 'ring-2 ring-ink',
              )}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
};
