import { Link } from 'react-router';
import { AlertTriangle, CheckCircle2, Info, WifiOff, X } from 'lucide-react';
import type { StatutAffectation, StatutEvenement } from '../domain/types';
import { CASCADE, LIBELLE_STATUT, byId, type AlerteCreneau } from '../domain/rules';
import { fmtCreneau, fmtEcheance, fmtHeure, nomCourt } from '../domain/format';
import { useStore } from '../app/store';
import { Badge, TONE_BORDER, cx, type Tone } from '../ui/kit';

export const TONE_STATUT: Record<StatutAffectation, Tone> = {
  proposee: 'blue',
  inscrite: 'slate',
  confirmee: 'green',
  a_risque: 'red',
  desistee: 'slate',
  remplacee: 'slate',
  presente: 'green',
  absente: 'red',
  liste_attente: 'amber',
  en_attente: 'amber',
};

export const StatutBadge = ({ statut }: { statut: StatutAffectation }) => (
  <Badge tone={TONE_STATUT[statut]}>{LIBELLE_STATUT[statut]}</Badge>
);

const EV: Record<StatutEvenement, { label: string; tone: Tone }> = {
  brouillon: { label: 'Brouillon', tone: 'slate' },
  publie: { label: 'Publié', tone: 'green' },
  en_cours: { label: 'En cours', tone: 'blue' },
  clos: { label: 'Clos', tone: 'slate' },
  annule: { label: 'Annulé', tone: 'red' },
};
export const StatutEvenementBadge = ({ statut }: { statut: StatutEvenement }) => <Badge tone={EV[statut].tone}>{EV[statut].label}</Badge>;
export const LIBELLE_STATUT_EVENEMENT = Object.fromEntries(Object.entries(EV).map(([k, v]) => [k, v.label])) as Record<StatutEvenement, string>;

/** Carte « À traiter » des wireframes (à risque, sous-effectif, remplacement). */
export const AlerteCard = ({ alerte, to }: { alerte: AlerteCreneau; to: string }) => {
  const { state, now } = useStore();
  const c = alerte.creneau;
  const pole = byId(state.poles, c.poleId);
  const ev = byId(state.evenements, c.evenementId);
  let tone: Tone = 'red';
  let badge = '';
  let detail = `${ev?.titre ?? ''} · ${fmtEcheance(c.debut, c.fin, now)}`;
  if (alerte.type === 'a_risque') {
    badge = `À risque · ${alerte.nb} non confirmé${alerte.nb > 1 ? 's' : ''}`;
  } else if (alerte.type === 'sous_effectif') {
    tone = 'amber';
    badge = `Sous-effectif · ${alerte.occupes} / ${c.effectifMin} min.`;
  } else {
    const d = alerte.demande;
    const desiste = byId(state.users, byId(state.affectations, d.affectationDesisteeId)?.benevoleId);
    if (d.statut === 'escaladee') {
      badge = 'Remplacement à faire à la main';
      detail = `Désistement de ${desiste?.prenom ?? '…'} · aucune réponse après ${d.vague} vague(s)`;
    } else {
      tone = 'green';
      badge = `Remplacement · vague ${d.vague} / ${CASCADE.maxVagues}`;
      detail = `Désistement de ${desiste ? nomCourt(desiste) : '…'} · ${d.sollicitations.filter((x) => x.vague === d.vague).length} sollicité(s)`;
    }
  }
  return (
    <Link
      to={to}
      className={cx('block rounded-3xl border-2 bg-white p-5 transition hover:shadow-md', TONE_BORDER[tone])}
    >
      <Badge tone={tone}>{badge}</Badge>
      <p className="mt-3 font-display text-lg font-bold">
        {pole?.nom} · {fmtCreneau(c.debut, c.fin)}
      </p>
      <p className="mt-1 text-sm text-slate-600">{detail}</p>
    </Link>
  );
};

export const ToastContainer = () => {
  const { toasts, dismissToast } = useStore();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cx(
            'pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl px-4 py-3 text-sm font-medium shadow-lg',
            t.type === 'succes' ? 'bg-ink text-white' : t.type === 'alerte' ? 'bg-red-700 text-white' : 'bg-white text-ink ring-1 ring-slate-200',
          )}
        >
          {t.type === 'succes' ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-300" /> : t.type === 'alerte' ? <AlertTriangle className="h-5 w-5 shrink-0" /> : <Info className="h-5 w-5 shrink-0 text-brand" />}
          <span className="flex-1">{t.message}</span>
          <button type="button" onClick={() => dismissToast(t.id)} aria-label="Fermer" className="opacity-70 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
};

/** EF-23 : indicateur de connexion faible / hors ligne. */
export const OfflineBanner = () => {
  const { online, now } = useStore();
  if (online) return null;
  return (
    <div className="flex items-center gap-2 bg-amber-100 px-4 py-2 text-sm font-bold text-amber-900" role="status">
      <WifiOff className="h-4 w-4" />
      Hors connexion · données de {fmtHeure(new Date(now).toISOString())}, lecture seule
    </div>
  );
};
