/** Inscription, proposition, confirmation et désistement d'un bénévole sur un créneau. */
import type { Affectation, AppState, Id, MotifDesistement } from '../types';
import { nomCourt, toIso, toMs, uid } from '../format';
import { byId, estDesistementTardif, occupe, statsCreneau } from '../rules';
import {
  audit,
  contexteAffectation,
  creerJeton,
  evenementDuCreneau,
  libelleCreneau,
  lienCreneauOrg,
  notifier,
  notifierResponsables,
} from './commun';
import { demarrerCascade } from './remplacement';

export interface ResultatInscription {
  affectation: Affectation;
  statut: Affectation['statut'];
}

/** Inscription libre (EF-12) : liste d'attente si complet, en attente si mineur non autorisé ou validation requise. */
export const inscrire = (
  s: AppState,
  now: number,
  userId: Id,
  creneauId: Id,
  opts: { validationRequise?: boolean; source?: Affectation['source'] } = {},
): ResultatInscription => {
  const c = byId(s.creneaux, creneauId)!;
  const u = byId(s.users, userId)!;
  const ev = evenementDuCreneau(s, c);
  const complet = statsCreneau(s, c, now).complet;
  const mineurNonAutorise = !u.majeur && u.autorisationParentale?.statut !== 'validee';
  const statut: Affectation['statut'] = complet
    ? 'liste_attente'
    : mineurNonAutorise || opts.validationRequise
      ? 'en_attente'
      : 'inscrite';
  const a: Affectation = {
    id: uid('aff'),
    creneauId,
    benevoleId: userId,
    statut,
    source: opts.source ?? 'inscription',
    creeLe: toIso(now),
  };
  s.affectations.push(a);
  if (!s.memberships.some((m) => m.userId === userId && m.orgId === ev.orgId)) {
    s.memberships.push({ id: uid('mem'), userId, orgId: ev.orgId, role: 'benevole', poleId: c.poleId });
  }
  audit(s, ev.orgId, userId, 'Inscription', `${nomCourt(u)} → ${libelleCreneau(s, c)}`, undefined, statut);
  if (statut === 'en_attente') {
    notifierResponsables(s, { orgId: ev.orgId }, 'Inscription à valider', `${nomCourt(u)} attend une validation sur ${libelleCreneau(s, c)}.`, 'action', lienCreneauOrg(c));
  }
  return { affectation: a, statut };
};

export const validerAffectation = (s: AppState, acteurId: Id, affectationId: Id) => {
  const { a, c, ev } = contexteAffectation(s, affectationId);
  a.statut = 'inscrite';
  audit(s, ev.orgId, acteurId, 'Validation inscription', libelleCreneau(s, c), 'en_attente', 'inscrite');
  notifier(s, a.benevoleId, 'Inscription validée', `Votre place est confirmée : ${libelleCreneau(s, c)}.`, 'succes', '/benevole/planning');
};

/** Mode « sur proposition » ou affectation par un responsable. */
export const proposer = (
  s: AppState,
  now: number,
  acteurId: Id,
  creneauId: Id,
  userId: Id,
  direct = false,
) => {
  const c = byId(s.creneaux, creneauId)!;
  const u = byId(s.users, userId)!;
  const ev = evenementDuCreneau(s, c);
  const a: Affectation = {
    id: uid('aff'),
    creneauId,
    benevoleId: userId,
    statut: direct ? 'confirmee' : 'proposee',
    source: direct ? 'manuel' : 'proposition',
    creeLe: toIso(now),
    confirmeeLe: direct ? toIso(now) : undefined,
  };
  s.affectations.push(a);
  audit(s, ev.orgId, acteurId, direct ? 'Affectation manuelle' : 'Proposition', `${nomCourt(u)} → ${libelleCreneau(s, c)}`, undefined, a.statut);
  if (!direct) {
    const token = creerJeton(s, 'confirmation', userId, c.debut, { affectationId: a.id });
    notifier(s, userId, 'Nouvelle proposition de créneau', `${ev.titre} · ${libelleCreneau(s, c)}`, 'action', `/a/${token}`);
  } else {
    notifier(s, userId, 'Vous avez été affecté', `${ev.titre} · ${libelleCreneau(s, c)}`, 'succes', '/benevole/planning');
  }
  return a;
};

export const confirmer = (s: AppState, now: number, affectationId: Id) => {
  const { a, c, ev } = contexteAffectation(s, affectationId);
  const avant = a.statut;
  a.statut = 'confirmee';
  a.confirmeeLe = toIso(now);
  audit(s, ev.orgId, a.benevoleId, 'Confirmation', libelleCreneau(s, c), avant, 'confirmee');
};

/** Confirmation depuis l'espace bénévole : les liens de confirmation envoyés deviennent inutilisables. */
export const confirmerEtFermerJetons = (s: AppState, now: number, affectationId: Id) => {
  confirmer(s, now, affectationId);
  s.jetons.forEach((j) => {
    if (j.affectationId === affectationId && !j.utiliseLe) j.utiliseLe = toIso(now);
  });
};

/** EF-18 : désistement en un clic, motif facultatif. Libère la place puis remplace. */
export const desister = (
  s: AppState,
  now: number,
  affectationId: Id,
  motif?: MotifDesistement,
  note?: string,
) => {
  const { a, c, ev, u } = contexteAffectation(s, affectationId);
  const avant = a.statut;
  const occupait = occupe(a);
  a.statut = 'desistee';
  a.desisteeLe = toIso(now);
  a.motif = motif;
  a.motifNote = note;
  audit(s, ev.orgId, u.id, 'Désistement', `${nomCourt(u)} · ${libelleCreneau(s, c)}`, avant, 'desistee');
  if (!occupait || toMs(c.debut) <= now) return;
  notifierResponsables(
    s,
    { orgId: ev.orgId, poleId: c.poleId },
    `Désistement${estDesistementTardif(c, now) ? ' tardif' : ''} de ${nomCourt(u)}`,
    `${libelleCreneau(s, c)} · remplacement automatique lancé.`,
    'alerte',
    lienCreneauOrg(c),
  );
  // Liste d'attente prioritaire, sinon cascade de remplacement (EF-19).
  const attente = s.affectations
    .filter((x) => x.creneauId === c.id && x.statut === 'liste_attente')
    .sort((x, y) => toMs(x.creeLe) - toMs(y.creeLe))[0];
  if (attente) {
    attente.statut = 'inscrite';
    notifier(s, attente.benevoleId, 'Une place s’est libérée', `Vous passez de la liste d'attente à inscrit : ${libelleCreneau(s, c)}.`, 'succes', '/benevole/planning');
    a.statut = 'remplacee';
    return;
  }
  demarrerCascade(s, now, a);
};
