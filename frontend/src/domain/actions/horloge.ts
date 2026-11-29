/** Simule les traitements planifiés du serveur : statuts d'événements, rappels, « à risque », vagues. */
import type { AppState, Id } from '../types';
import { TEMPS, toMs as t } from '../format';
import { CASCADE, RAPPELS, byId, finDeVague } from '../rules';
import { creerJeton, evenementDuCreneau, libelleCreneau, lienCreneauOrg, notifier, responsables } from './commun';
import { escalader, lancerVague } from './remplacement';

/** Publié → en cours → clos selon l'heure. */
const majStatutsEvenements = (s: AppState, now: number) => {
  let change = false;
  for (const e of s.evenements) {
    if (e.statut === 'publie' && t(e.debut) <= now && t(e.fin) > now) {
      e.statut = 'en_cours';
      change = true;
    } else if ((e.statut === 'publie' || e.statut === 'en_cours') && t(e.fin) <= now) {
      e.statut = 'clos';
      change = true;
    }
  }
  return change;
};

/** Rappel de confirmation J-2 (EF-17) puis passage « à risque » à H-2. */
const relancerNonConfirmes = (s: AppState, now: number) => {
  let change = false;
  for (const a of s.affectations) {
    const c = byId(s.creneaux, a.creneauId);
    if (!c || a.statut !== 'inscrite') continue;
    const avant = t(c.debut) - now;
    if (avant <= 0) continue;
    if (avant <= RAPPELS.confirmationH * TEMPS.HOUR && !s.jetons.some((j) => j.type === 'confirmation' && j.affectationId === a.id)) {
      const token = creerJeton(s, 'confirmation', a.benevoleId, c.debut, { affectationId: a.id });
      notifier(s, a.benevoleId, 'Confirmez votre présence', `${evenementDuCreneau(s, c).titre} · ${libelleCreneau(s, c)}`, 'action', `/a/${token}`);
      change = true;
    }
    if (avant <= RAPPELS.aRisqueH * TEMPS.HOUR) {
      a.statut = 'a_risque';
      change = true;
    }
  }
  return change;
};

/** Une seule alerte « à risque » par créneau, regroupant les non-confirmés (décision 9.3). */
const alerterCreneauxARisque = (s: AppState) => {
  let change = false;
  const parCreneau = new Map<Id, number>();
  s.affectations
    .filter((a) => a.statut === 'a_risque')
    .forEach((a) => parCreneau.set(a.creneauId, (parCreneau.get(a.creneauId) ?? 0) + 1));
  for (const [creneauId, nb] of parCreneau) {
    const c = byId(s.creneaux, creneauId)!;
    const lien = lienCreneauOrg(c);
    const titre = `Créneau à risque · ${nb} non confirmé${nb > 1 ? 's' : ''}`;
    for (const id of responsables(s, evenementDuCreneau(s, c).orgId, c.poleId)) {
      if (!s.notifications.some((n) => n.userId === id && n.lien === lien && n.titre === titre)) {
        notifier(s, id, titre, `${libelleCreneau(s, c)} · relancez ou appelez les bénévoles concernés.`, 'alerte', lien);
        change = true;
      }
    }
  }
  return change;
};

/** Fait avancer les cascades : abandon (RG-08), escalade à H-1 (RG-07), vague suivante. */
const avancerRemplacements = (s: AppState, now: number) => {
  let change = false;
  for (const d of s.remplacements) {
    if (d.statut !== 'en_cours') continue;
    const c = byId(s.creneaux, d.creneauId);
    if (!c) continue;
    if (t(c.debut) <= now) {
      d.statut = 'abandonnee';
    } else if (t(c.debut) - now <= CASCADE.escaladeH * TEMPS.HOUR) {
      escalader(s, d);
    } else if (now >= finDeVague(d, c)) {
      d.sollicitations.forEach((x) => {
        if (x.statut === 'envoyee' && x.vague === d.vague) x.statut = 'expiree';
      });
      lancerVague(s, now, d);
    } else {
      continue;
    }
    change = true;
  }
  return change;
};

/** Renvoie true si l'état a changé. Chaque étape s'exécute, même si une précédente a modifié l'état. */
export const tick = (s: AppState, now: number): boolean =>
  [
    majStatutsEvenements(s, now),
    relancerNonConfirmes(s, now),
    alerterCreneauxARisque(s),
    avancerRemplacements(s, now),
  ].some(Boolean);
