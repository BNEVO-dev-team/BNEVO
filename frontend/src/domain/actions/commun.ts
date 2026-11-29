/**
 * Briques partagées par les mutations : journal d'audit, notifications,
 * jetons d'action et accès au contexte d'une affectation.
 */
import type { AppState, Creneau, Id, TypeNotification } from '../types';
import { fmtCreneau, randomToken, uid } from '../format';
import { byId } from '../rules';

export const evenementDuCreneau = (s: AppState, c: Creneau) => byId(s.evenements, c.evenementId)!;

/** Affectation avec son créneau, son événement et son bénévole. */
export const contexteAffectation = (s: AppState, affectationId: Id) => {
  const a = byId(s.affectations, affectationId)!;
  const c = byId(s.creneaux, a.creneauId)!;
  return { a, c, ev: evenementDuCreneau(s, c), u: byId(s.users, a.benevoleId)! };
};

/** « Buvette · sam. 12 déc. · 9 h – 12 h » */
export const libelleCreneau = (s: AppState, c: Creneau) => {
  const pole = byId(s.poles, c.poleId);
  return `${pole?.nom ?? 'Pôle'} · ${fmtCreneau(c.debut, c.fin)}`;
};

export const audit = (
  s: AppState,
  orgId: Id,
  auteurId: Id | 'systeme',
  action: string,
  cible: string,
  avant?: string,
  apres?: string,
) => {
  s.audit.unshift({ id: uid('aud'), orgId, date: new Date().toISOString(), auteurId, action, cible, avant, apres });
};

export const notifier = (
  s: AppState,
  userId: Id,
  titre: string,
  message: string,
  type: TypeNotification = 'info',
  lien?: string,
) => {
  s.notifications.unshift({ id: uid('not'), userId, titre, message, date: new Date().toISOString(), lu: false, type, lien });
};

/** Organisateurs de l'association et, si un pôle est donné, chefs de ce pôle. */
export const responsables = (s: AppState, orgId: Id, poleId?: Id) =>
  s.memberships
    .filter(
      (m) => m.orgId === orgId && (m.role === 'organisateur' || (m.role === 'chef_pole' && (!poleId || m.poleId === poleId))),
    )
    .map((m) => m.userId)
    .filter((v, i, arr) => arr.indexOf(v) === i);

/** Envoie la même notification à tous les responsables concernés. */
export const notifierResponsables = (
  s: AppState,
  cible: { orgId: Id; poleId?: Id },
  titre: string,
  message: string,
  type: TypeNotification,
  lien?: string,
) => responsables(s, cible.orgId, cible.poleId).forEach((id) => notifier(s, id, titre, message, type, lien));

export const creerJeton = (
  s: AppState,
  type: 'confirmation' | 'remplacement',
  userId: Id,
  expireLe: string,
  ref: { affectationId?: Id; demandeId?: Id },
) => {
  const token = randomToken();
  s.jetons.push({ token, type, userId, expireLe, ...ref });
  return token;
};

export const lienCreneauOrg = (c: Creneau) => `/org/creneaux/${c.id}`;
