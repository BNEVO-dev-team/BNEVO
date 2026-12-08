/** Création, modification, changement de statut et duplication d'événements. */
import type { AppState, Creneau, Evenement, Id } from '../types';
import { TEMPS, toIso, toMs, uid } from '../format';
import { byId, creneauxDeLEvenement, occupe } from '../rules';
import { audit, notifier } from './commun';

export const enregistrerEvenement = (s: AppState, acteurId: Id, ev: Evenement, creneaux: Creneau[]) => {
  const existant = byId(s.evenements, ev.id);
  if (existant) {
    Object.assign(existant, ev);
    audit(s, ev.orgId, acteurId, 'Modification événement', ev.titre);
  } else {
    s.evenements.push(ev);
    audit(s, ev.orgId, acteurId, 'Création événement', ev.titre, undefined, ev.statut);
  }
  const ids = new Set(creneaux.map((c) => c.id));
  const supprimes = new Set(s.creneaux.filter((c) => c.evenementId === ev.id && !ids.has(c.id)).map((c) => c.id));
  s.creneaux = s.creneaux.filter((c) => c.evenementId !== ev.id).concat(creneaux);
  if (supprimes.size) s.affectations = s.affectations.filter((a) => !supprimes.has(a.creneauId));
};

export const changerStatutEvenement = (s: AppState, acteurId: Id, id: Id, statut: Evenement['statut']) => {
  const ev = byId(s.evenements, id)!;
  const avant = ev.statut;
  ev.statut = statut;
  audit(s, ev.orgId, acteurId, 'Statut événement', ev.titre, avant, statut);
  if (statut === 'annule') {
    const cr = new Set(creneauxDeLEvenement(s, id).map((c) => c.id));
    const notifies = new Set(s.affectations.filter((a) => cr.has(a.creneauId) && occupe(a)).map((a) => a.benevoleId));
    notifies.forEach((u) => notifier(s, u, 'Événement annulé', `${ev.titre} est annulé. Merci pour votre engagement.`, 'alerte'));
  }
};

/** EF-11 : duplication d'un événement, décalé de `jours`. Les affectations ne sont pas copiées. */
export const dupliquerEvenement = (s: AppState, acteurId: Id, id: Id, jours: number) => {
  const src = byId(s.evenements, id)!;
  const shift = (v: string) => toIso(toMs(v) + jours * TEMPS.DAY);
  const copie: Evenement = {
    ...structuredClone(src),
    id: uid('evt'),
    titre: `${src.titre} (copie)`,
    debut: shift(src.debut),
    fin: shift(src.fin),
    statut: 'brouillon',
    creeLe: new Date().toISOString(),
  };
  s.evenements.push(copie);
  creneauxDeLEvenement(s, id).forEach((c) =>
    s.creneaux.push({ ...structuredClone(c), id: uid('cre'), evenementId: copie.id, debut: shift(c.debut), fin: shift(c.fin) }),
  );
  audit(s, src.orgId, acteurId, 'Duplication événement', src.titre, undefined, copie.titre);
  return copie;
};
