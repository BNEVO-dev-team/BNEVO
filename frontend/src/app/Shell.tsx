/** Mise en page des espaces connectés : barre latérale desktop, en-tête, onglets mobiles. */
import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { Bell, Bot, ChevronDown, LogOut, MoreHorizontal, Search } from 'lucide-react';
import type { Organisation } from '../domain/types';
import { LIBELLE_ROLE, benevolesActifs, byId } from '../domain/rules';
import { initialesOrg } from '../domain/format';
import { useStore } from './store';
import { useDeconnexion } from './useDeconnexion';
import { ACCUEIL_ROLE, NAV, type NavItem } from './navigation';
import { SpaceSwitcher } from './SpaceSwitcher';
import { Avatar, Progress, cx } from '../ui/kit';
import { OfflineBanner } from '../components/domain';
import { asset } from '../utils/asset';
import { AssistantBouton, AssistantPanel } from '../components/Assistant';

const SideLink = ({ item }: { item: NavItem }) => (
  <NavLink
    to={item.to}
    end={item.end}
    className={({ isActive }) =>
      cx(
        'flex items-center gap-3 rounded-2xl px-4 py-2.5 font-display font-bold transition',
        isActive ? 'bg-brand-soft text-brand-dark' : 'text-slate-700 hover:bg-slate-100',
      )
    }
  >
    <item.icon className="h-5 w-5" />
    {item.label}
  </NavLink>
);

export const NotifButton = ({ dark }: { dark?: boolean }) => {
  const { state, me } = useStore();
  const n = me ? state.notifications.filter((x) => x.userId === me.id && !x.lu).length : 0;
  return (
    <Link
      to="/notifications"
      className={cx('relative rounded-2xl p-2.5', dark ? 'bg-white/10 text-white' : 'border border-slate-200 bg-white text-ink')}
      aria-label={`Notifications${n ? ` (${n} non lues)` : ''}`}
    >
      <Bell className="h-5 w-5" />
      {n > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">{n}</span>
      )}
    </Link>
  );
};

const LogoutButton = () => {
  const deconnecter = useDeconnexion();
  return (
    <button
      type="button"
      onClick={deconnecter}
      className="rounded-2xl border border-slate-200 bg-white p-2.5 text-red-700 hover:border-red-200 hover:bg-red-50"
      aria-label="Se déconnecter"
      title="Se déconnecter"
    >
      <LogOut className="h-5 w-5" />
    </button>
  );
};

/** Quotas de l'abonnement, visibles par l'organisateur. */
const QuotasAbonnement = ({ org }: { org: Organisation }) => {
  const { state, now } = useStore();
  const actifs = benevolesActifs(state, org.id, now);
  const { maxBenevolesActifs, smsUtilisesMois, smsQuotaMensuel } = org.abonnement;
  return (
    <Link to="/org/parametres/abonnement" className="mt-4 block space-y-3 rounded-2xl bg-brand-soft p-4 text-sm">
      <div>
        <div className="mb-1 flex justify-between">
          <span>Bénévoles actifs</span>
          <b>
            {actifs} / {maxBenevolesActifs}
          </b>
        </div>
        <Progress value={actifs} max={maxBenevolesActifs} />
      </div>
      <div>
        <div className="mb-1 flex justify-between">
          <span>SMS ce mois</span>
          <b>
            {smsUtilisesMois} / {smsQuotaMensuel}
          </b>
        </div>
        <Progress value={smsUtilisesMois} max={smsQuotaMensuel} tone={smsUtilisesMois > smsQuotaMensuel * 0.9 ? 'red' : 'green'} />
      </div>
    </Link>
  );
};

export const AppShell = () => {
  const { me, membership, org, state } = useStore();
  const [switcher, setSwitcher] = useState(false);
  const [plus, setPlus] = useState(false);
  const [assistant, setAssistant] = useState(false);
  if (!me || !membership || !org) return <Outlet />;
  const nav = NAV[membership.role];
  const pole = byId(state.poles, membership.poleId);
  const sousTitre = membership.role === 'chef_pole' ? `Chef de pôle · ${pole?.nom}` : LIBELLE_ROLE[membership.role];
  const accueil = ACCUEIL_ROLE[membership.role];

  return (
    <div className="min-h-screen lg:flex">
      {/* Barre latérale desktop */}
      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col border-r border-slate-200 bg-white p-5 lg:flex">
        <Link to={accueil} className="mb-6 block px-2">
          <img src={asset('images/LOGO_SOMBRE.png')} alt="BNEVO" className="h-9 w-auto" />
        </Link>
        <button type="button" onClick={() => setSwitcher(true)} className="mb-5 flex items-center gap-3 rounded-2xl border border-slate-200 p-3 text-left hover:bg-slate-50">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft font-display font-black text-brand-dark">{initialesOrg(org.nom)}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display font-bold">{org.nom}</span>
            <span className="block truncate text-sm text-slate-500">{sousTitre}</span>
          </span>
          <ChevronDown className="h-4 w-4 text-slate-500" />
        </button>
        <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Navigation principale">
          {nav.principal.map((i) => (
            <SideLink key={i.to} item={i} />
          ))}
          {nav.parametres && (
            <>
              <p className="section-title px-4 pb-1 pt-5 text-xs">Paramètres</p>
              {nav.parametres.map((i) => (
                <NavLink
                  key={i.to}
                  to={i.to}
                  className={({ isActive }) => cx('block rounded-xl px-4 py-2 text-sm', isActive ? 'bg-brand-soft font-bold text-brand-dark' : 'text-slate-700 hover:bg-slate-100')}
                >
                  {i.label}
                </NavLink>
              ))}
            </>
          )}
        </nav>
        {membership.role === 'organisateur' && <QuotasAbonnement org={org} />}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* En-tête */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <Link to={accueil} className="flex min-w-0 items-center gap-3 lg:hidden">
              <img src={asset('images/ICONE.png')} alt="" className="h-9 w-9 rounded-xl" />
              <span className="min-w-0">
                <span className="block truncate font-display font-bold leading-tight">{org.nom}</span>
                <span className="block truncate text-xs text-slate-500">{sousTitre}</span>
              </span>
            </Link>
            <div className="hidden flex-1 lg:block">
              {membership.role === 'organisateur' && (
                <Link to="/org/benevoles" className="flex h-11 max-w-md items-center gap-2 rounded-2xl border border-slate-200 px-4 text-slate-400">
                  <Search className="h-4 w-4" /> Rechercher un bénévole, un événement…
                </Link>
              )}
            </div>
            <div className="ml-auto flex items-center gap-2">
              <NotifButton />
              <button type="button" onClick={() => setSwitcher(true)} className="rounded-full" aria-label="Mon compte et changer d'espace">
                <Avatar prenom={me.prenom} nom={me.nom} url={me.avatarUrl} size={42} />
              </button>
              <LogoutButton />
            </div>
          </div>
          <OfflineBanner />
        </header>

        {/* Fermé, l'assistant garde une marge à droite (ordinateur) : son bouton ne recouvre jamais le contenu. */}
        <main className={cx('mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:pb-12', !assistant && 'reserve-assistant')}>
          <Outlet />
        </main>
      </div>

      {/* Assistant : colonne à droite sur ordinateur, plein écran sur mobile */}
      {assistant ? (
        <AssistantPanel key={membership.id} onClose={() => setAssistant(false)} />
      ) : (
        <AssistantBouton onClick={() => setAssistant(true)} className="fixed bottom-6 right-6 z-20 hidden lg:flex" />
      )}

      {/* Onglets mobiles */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Navigation">
        <div className="flex">
          <div className="mx-auto flex min-w-0 max-w-xl flex-1">
            {nav.mobile.map((i) => (
              <NavLink key={i.to} to={i.to} end={i.end} className="flex min-w-0 flex-1 flex-col items-center gap-1 py-2">
                {({ isActive }) => (
                  <>
                    <span className={cx('rounded-2xl px-4 py-1', isActive ? 'bg-brand-soft text-brand-dark' : 'text-slate-600')}>
                      <i.icon className="h-5 w-5" />
                    </span>
                    <span className={cx('max-w-full truncate px-0.5 font-display text-[11px] font-bold tracking-tight min-[400px]:text-xs min-[400px]:tracking-normal', isActive ? 'text-brand-dark' : 'text-slate-600')}>{i.label}</span>
                  </>
                )}
              </NavLink>
            ))}
            {membership.role === 'organisateur' && (
              <button type="button" onClick={() => setPlus(true)} className="flex min-w-0 flex-1 flex-col items-center gap-1 py-2 text-slate-600">
                <span className="px-4 py-1">
                  <MoreHorizontal className="h-5 w-5" />
                </span>
                <span className="font-display text-xs font-bold">Plus</span>
              </button>
            )}
          </div>
          {/*
            Assistant : hors du groupe centré, collé au bord droit de la barre (en bas à droite de l'écran).
            Largeur fixe et compacte pour laisser la place aux libellés des onglets.
          */}
          <button
            type="button"
            onClick={() => setAssistant(true)}
            className="flex w-14 shrink-0 flex-col items-center gap-1 py-2 text-brand-dark"
            aria-label="Ouvrir l'assistant"
          >
            <span className="rounded-2xl bg-brand px-3 py-1 text-white">
              <Bot className="h-5 w-5" />
            </span>
            <span className="font-display text-xs font-bold">Aide</span>
          </button>
        </div>
      </nav>

      {plus && (
        <div className="fixed inset-0 z-50 flex items-end bg-ink/50 lg:hidden" onMouseDown={(e) => e.target === e.currentTarget && setPlus(false)}>
          <div className="w-full rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]" role="dialog" aria-modal="true" aria-label="Plus">
            <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-200" />
            <div className="space-y-1" onClick={() => setPlus(false)}>
              {[...nav.principal.slice(4), ...(nav.parametres ?? [])].map((i) => (
                <SideLink key={i.to} item={i} />
              ))}
            </div>
          </div>
        </div>
      )}
      {switcher && <SpaceSwitcher onClose={() => setSwitcher(false)} />}
    </div>
  );
};
