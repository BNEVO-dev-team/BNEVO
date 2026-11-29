/** Cascade de remplacement (RG-01 à RG-09) : vagues de sollicitations, escalade, réponses. */
import type { Affectation, AppState, DemandeRemplacement, Id } from '../types';
import { TEMPS, nomCourt, toIso, uid } from '../format';
import { CASCADE, byId, canauxPour, chevauche, delaiVagueMin, suggestions } from '../rules';
import { audit, creerJeton, evenementDuCreneau, libelleCreneau, lienCreneauOrg, notifier, notifierResponsables } from './commun';

export const demarrerCascade = (s: AppState, now: number, desistee: Affectation) => {
  const demande: DemandeRemplacement = {
    id: uid('rem'),
    creneauId: desistee.creneauId,
    affectationDesisteeId: desistee.id,
    creeLe: toIso(now),
    vague: 0,
    vagueDebut: toIso(now),
    statut: 'en_cours',
    sollicitations: [],
  };
  s.remplacements.push(demande);
  lancerVague(s, now, demande);
  return demande;
};

export const lancerVague = (s: AppState, now: number, d: DemandeRemplacement) => {
  const c = byId(s.creneaux, d.creneauId)!;
  const ev = evenementDuCreneau(s, c);
  const dejaSollicites = d.sollicitations.map((x) => x.benevoleId);
  const desiste = byId(s.affectations, d.affectationDesisteeId)?.benevoleId;
  const candidats = suggestions(s, c, now, [...dejaSollicites, ...(desiste ? [desiste] : [])]).slice(0, CASCADE.tailleVague);
  if (!candidats.length || d.vague >= CASCADE.maxVagues) {
    escalader(s, d);
    return;
  }
  d.vague += 1;
  d.vagueDebut = toIso(now);
  const canaux = [...canauxPour(c, now)];
  const expire = toIso(now + delaiVagueMin(c, now) * TEMPS.MINUTE);
  for (const { user } of candidats) {
    d.sollicitations.push({ id: uid('sol'), benevoleId: user.id, vague: d.vague, canaux, envoyeeLe: toIso(now), statut: 'envoyee' });
    const token = creerJeton(s, 'remplacement', user.id, expire, { demandeId: d.id });
    notifier(s, user.id, 'Un poste se libère', `${ev.titre} · ${libelleCreneau(s, c)}. Répondez vite !`, 'action', `/a/${token}`);
  }
  if (canaux.includes('sms')) {
    const org = byId(s.organisations, ev.orgId);
    if (org) org.abonnement.smsUtilisesMois += candidats.length;
  }
  audit(s, ev.orgId, 'systeme', `Remplacement · vague ${d.vague}`, libelleCreneau(s, c), undefined, `${candidats.length} sollicités`);
};

/** Passe la main aux responsables : plus aucune sollicitation automatique. */
export const escalader = (s: AppState, d: DemandeRemplacement) => {
  const c = byId(s.creneaux, d.creneauId)!;
  const ev = evenementDuCreneau(s, c);
  d.statut = 'escaladee';
  d.sollicitations.forEach((x) => {
    if (x.statut === 'envoyee') x.statut = 'expiree';
  });
  notifierResponsables(
    s,
    { orgId: ev.orgId, poleId: c.poleId },
    'Remplacement à faire à la main',
    `${libelleCreneau(s, c)} · aucune réponse après ${d.vague} vague(s).`,
    'alerte',
    lienCreneauOrg(c),
  );
  audit(s, ev.orgId, 'systeme', 'Remplacement · escalade', libelleCreneau(s, c));
};

export type ReponseRemplacement = 'affecte' | 'refuse' | 'deja_pourvu' | 'expire' | 'conflit';

/** RG-05 : le premier qui accepte obtient le poste. */
export const repondreSollicitation = (
  s: AppState,
  now: number,
  demandeId: Id,
  userId: Id,
  accepte: boolean,
): ReponseRemplacement => {
  const d = byId(s.remplacements, demandeId);
  if (!d) return 'expire';
  const so = d.sollicitations.find((x) => x.benevoleId === userId && x.statut === 'envoyee');
  if (d.statut === 'pourvue') return 'deja_pourvu';
  if (!so || d.statut !== 'en_cours') return 'expire';
  const c = byId(s.creneaux, d.creneauId)!;
  so.reponduLe = toIso(now);
  if (!accepte) {
    so.statut = 'refusee';
    return 'refuse';
  }
  const u = byId(s.users, userId)!;
  if (chevauche(s, userId, c)) {
    so.statut = 'refusee';
    return 'conflit';
  }
  so.statut = 'acceptee';
  d.statut = 'pourvue';
  d.pourvueLe = toIso(now);
  d.remplacantId = userId;
  d.sollicitations.forEach((x) => {
    if (x.statut === 'envoyee') {
      x.statut = 'pourvu_autre';
      notifier(s, x.benevoleId, 'Poste pourvu, merci !', `Le poste ${libelleCreneau(s, c)} a trouvé preneur.`, 'info');
    }
  });
  const desistee = byId(s.affectations, d.affectationDesisteeId);
  if (desistee) desistee.statut = 'remplacee';
  s.affectations.push({
    id: uid('aff'),
    creneauId: c.id,
    benevoleId: userId,
    statut: 'confirmee',
    source: 'remplacement',
    creeLe: toIso(now),
    confirmeeLe: toIso(now),
  });
  const ev = evenementDuCreneau(s, c);
  notifierResponsables(s, { orgId: ev.orgId, poleId: c.poleId }, 'Remplacement réussi', `${nomCourt(u)} remplace sur ${libelleCreneau(s, c)}.`, 'succes', lienCreneauOrg(c));
  audit(s, ev.orgId, userId, 'Remplacement accepté', libelleCreneau(s, c), undefined, nomCourt(u));
  return 'affecte';
};
