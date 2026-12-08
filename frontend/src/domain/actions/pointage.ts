/** Jour J : QR tournant et pointage des présences (EF-21, EF-22). */
import type { AppState, Id } from '../types';
import { TEMPS, nomCourt, toIso } from '../format';
import { audit, contexteAffectation, libelleCreneau, notifier } from './commun';

/** Code du QR de pointage, renouvelé toutes les 60 secondes. */
export const codeQr = (creneauId: Id, now: number) => {
  const minute = Math.floor(now / TEMPS.MINUTE);
  let h = 0;
  for (const ch of `${creneauId}:${minute}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `BNEVO-${creneauId}-${h.toString(36).toUpperCase()}`;
};

/** Accepte le code de la minute en cours et celui de la précédente. */
export const verifierQr = (creneauId: Id, code: string, now: number) =>
  code === codeQr(creneauId, now) || code === codeQr(creneauId, now - TEMPS.MINUTE);

export const pointer = (s: AppState, now: number, acteurId: Id, affectationId: Id, sens: 'arrivee' | 'depart') => {
  const { a, c, ev, u } = contexteAffectation(s, affectationId);
  const avant = a.statut;
  if (sens === 'arrivee') {
    a.statut = 'presente';
    a.arriveeLe = toIso(now);
  } else {
    a.departLe = toIso(now);
  }
  u.derniereParticipation = toIso(now);
  audit(s, ev.orgId, acteurId, sens === 'arrivee' ? 'Pointage arrivée' : 'Pointage départ', `${nomCourt(u)} · ${libelleCreneau(s, c)}`, avant, a.statut);
};

export const marquerAbsent = (s: AppState, acteurId: Id, affectationId: Id) => {
  const { a, c, ev, u } = contexteAffectation(s, affectationId);
  const avant = a.statut;
  a.statut = 'absente';
  audit(s, ev.orgId, acteurId, 'Absence non prévenue', `${nomCourt(u)} · ${libelleCreneau(s, c)}`, avant, 'absente');
  notifier(s, u.id, 'Absence constatée', `Vous avez été noté absent sur ${libelleCreneau(s, c)}. Vous pouvez la justifier.`, 'alerte', '/benevole/planning');
};

export const annulerPointage = (s: AppState, acteurId: Id, affectationId: Id) => {
  const { a, c, ev } = contexteAffectation(s, affectationId);
  const avant = a.statut;
  a.statut = 'confirmee';
  a.arriveeLe = undefined;
  a.departLe = undefined;
  audit(s, ev.orgId, acteurId, 'Pointage annulé', libelleCreneau(s, c), avant, 'confirmee');
};
