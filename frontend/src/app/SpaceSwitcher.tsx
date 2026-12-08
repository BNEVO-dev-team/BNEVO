import { Link, useNavigate } from 'react-router';
import { LogOut } from 'lucide-react';
import type { Role } from '../domain/types';
import { LIBELLE_ROLE, byId } from '../domain/rules';
import { nomCourt } from '../domain/format';
import { useStore } from './store';
import { useDeconnexion } from './useDeconnexion';
import { ACCUEIL_ROLE } from './navigation';
import { Avatar, cx } from '../ui/kit';

const DETAIL_ROLE: Record<Role, string> = {
  organisateur: 'Tous les pôles et événements',
  chef_pole: 'Jour J, pointage et alertes',
  benevole: 'Mes créneaux et mon planning',
  observateur: 'Lecture seule',
};

/** Fenêtre du profil : changer d'espace (rôle), accéder au compte, se déconnecter. */
export const SpaceSwitcher = ({ onClose }: { onClose: () => void }) => {
  const { state, me, membership, changerEspace } = useStore();
  const navigate = useNavigate();
  const deconnecter = useDeconnexion();
  if (!me) return null;
  const mine = state.memberships.filter((m) => m.userId === me.id);
  const org = membership ? byId(state.organisations, membership.orgId) : undefined;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Changer d'espace" className="w-full max-w-md rounded-t-3xl bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl">
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-200 sm:hidden" />
        <div className="flex items-center gap-3">
          <Avatar prenom={me.prenom} nom={me.nom} url={me.avatarUrl} size={52} />
          <div>
            <p className="font-display text-lg font-bold">{nomCourt(me)}</p>
            <p className="text-sm text-slate-600">{org?.nom}</p>
          </div>
        </div>
        {mine.length > 1 && (
          <>
            <p className="section-title mb-2 mt-6">Changer d'espace</p>
            <div className="space-y-2">
              {mine.map((m) => {
                const actuel = m.id === membership?.id;
                const pole = byId(state.poles, m.poleId);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      changerEspace(m.id);
                      onClose();
                      navigate(ACCUEIL_ROLE[m.role]);
                    }}
                    className={cx(
                      'flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left',
                      actuel ? 'border-brand bg-brand-soft' : 'border-slate-200 hover:border-slate-300',
                    )}
                  >
                    <span className={cx('h-5 w-5 rounded-full border-2', actuel ? 'border-brand bg-brand ring-2 ring-inset ring-white' : 'border-slate-400')} />
                    <span className="flex-1">
                      <span className="block font-display font-bold">
                        {LIBELLE_ROLE[m.role]}
                        {pole && ` · ${pole.nom}`}
                      </span>
                      <span className="block text-sm text-slate-600">{DETAIL_ROLE[m.role]}</span>
                    </span>
                    {actuel && <span className="font-display text-xs font-black text-brand-dark">ACTUEL</span>}
                  </button>
                );
              })}
            </div>
          </>
        )}
        <div className="mt-6 divide-y divide-slate-100 border-t border-slate-100">
          <Link to="/compte" onClick={onClose} className="block py-3 font-display font-bold">
            Mon compte et mes appareils
          </Link>
          <button type="button" onClick={deconnecter} className="flex w-full items-center gap-2 py-3 text-left font-display font-bold text-red-700">
            <LogOut className="h-4 w-4" /> Se déconnecter
          </button>
        </div>
      </div>
    </div>
  );
};
