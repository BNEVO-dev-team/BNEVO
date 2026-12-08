/**
 * Règles métier en lecture seule (sélecteurs). Aucune écriture ici.
 * Références : EF-13 (contrôles bloquants), EF-15 (suggestions), EF-16 (sous-effectif),
 * EF-17 (à risque), RG-01 à RG-09 (cascade de remplacement).
 */
import type {
  Affectation,
  AppState,
  Creneau,
  DemandeRemplacement,
  Evenement,
  Id,
  Membership,
  Role,
  StatutAffectation,
  User,
} from './types';
import { TEMPS, cleJour, dureeHeures, toMs as t } from './format';

// ------------------------------------------------------------- Constantes

export const CASCADE = {
  /** RG-04 : 5 personnes par vague (réglable de 1 à 20). */
  tailleVague: 5,
  /** RG-04 : 30 min de délai, 10 min si le créneau commence dans moins de 3 h. */
  delaiMin: 30,
  delaiCourtMin: 10,
  seuilCourtH: 3,
  maxVagues: 3,
  /** RG-07 : escalade à H-1. */
  escaladeH: 1,
};

/** EF-17 : rappels de confirmation à J-2 et H-4, « à risque » à H-2. */
export const RAPPELS = { confirmationH: 48, aRisqueH: 2 };

/** EF-18 : un désistement à moins de 2 h du début est tardif. */
export const DESISTEMENT_TARDIF_H = 2;

/** EF-16 : alertes de sous-effectif à J-7, J-2 et H-4. */
export const SOUS_EFFECTIF_FENETRE_H = 7 * 24;

/** Statuts qui occupent une place sur le créneau. */
export const STATUTS_OCCUPANTS: StatutAffectation[] = [
  'proposee',
  'inscrite',
  'confirmee',
  'a_risque',
  'presente',
  'en_attente',
];

export const LIBELLE_STATUT: Record<StatutAffectation, string> = {
  proposee: 'Proposé',
  inscrite: 'Inscrit',
  confirmee: 'Confirmé',
  a_risque: 'À risque',
  desistee: 'Désisté',
  remplacee: 'Remplacé',
  presente: 'Présent',
  absente: 'Absent non prévenu',
  liste_attente: "Liste d'attente",
  en_attente: 'En attente de validation',
};

export const LIBELLE_ROLE: Record<Role, string> = {
  organisateur: 'Organisateur',
  chef_pole: 'Chef de pôle',
  benevole: 'Bénévole',
  observateur: 'Observateur',
};

export const MOTIFS = [
  { id: 'personnel', label: 'Contretemps personnel ou familial' },
  { id: 'sante', label: 'Raison de santé' },
  { id: 'transport', label: 'Problème de transport' },
  { id: 'professionnel', label: 'Impératif professionnel' },
  { id: 'autre', label: 'Autre' },
] as const;

// ------------------------------------------------------------- Accès simples

export const byId = <T extends { id: Id }>(list: T[], id: Id | undefined) =>
  id ? list.find((x) => x.id === id) : undefined;

export const userOf = (s: AppState, id: Id | undefined) => byId(s.users, id);

export const affectationsDuCreneau = (s: AppState, creneauId: Id) =>
  s.affectations.filter((a) => a.creneauId === creneauId);

export const creneauxDeLEvenement = (s: AppState, evenementId: Id) =>
  s.creneaux
    .filter((c) => c.evenementId === evenementId)
    .sort((a, b) => t(a.debut) - t(b.debut));

export const occupe = (a: Affectation) => STATUTS_OCCUPANTS.includes(a.statut);

/** Le bénévole suit encore ce créneau : il y occupe une place ou attend qu'une se libère. */
export const suitLeCreneau = (a: Affectation) => occupe(a) || a.statut === 'liste_attente';

/** RGPD : le chef de pôle ne voit le téléphone que de J-1 à 2 h après la fin de l'événement. */
export const fenetreEvenement = (ev: Evenement, now: number) =>
  now >= t(ev.debut) - TEMPS.DAY && now <= t(ev.fin) + 2 * TEMPS.HOUR;

export const estDesistementTardif =(c: Creneau, now: number) => t(c.debut) - now < DESISTEMENT_TARDIF_H * TEMPS.HOUR;

export const membresBenevoles = (s: AppState, orgId: Id) => {
  const ids = new Set(
    s.memberships.filter((m) => m.orgId === orgId && m.role === 'benevole').map((m) => m.userId),
  );
  return s.users.filter((u) => ids.has(u.id) && !u.supprime);
};

export const membershipsDe = (s: AppState, userId: Id) => s.memberships.filter((m) => m.userId === userId);

export const poleDuBenevole = (s: AppState, userId: Id, orgId: Id) =>
  s.memberships.find((m) => m.userId === userId && m.orgId === orgId && m.role === 'benevole')?.poleId;

// ------------------------------------------------------------- Statistiques de créneau

export interface StatsCreneau {
  occupes: number;
  confirmes: number;
  aRisque: Affectation[];
  presents: number;
  attente: number;
  placesRestantes: number;
  complet: boolean;
  sousEffectif: boolean;
}

export const statsCreneau = (s: AppState, c: Creneau, now: number): StatsCreneau => {
  const list = affectationsDuCreneau(s, c.id);
  const occupes = list.filter(occupe).length;
  const debut = t(c.debut);
  return {
    occupes,
    confirmes: list.filter((a) => a.statut === 'confirmee' || a.statut === 'presente').length,
    aRisque: list.filter((a) => a.statut === 'a_risque'),
    presents: list.filter((a) => a.statut === 'presente').length,
    attente: list.filter((a) => a.statut === 'liste_attente').length,
    placesRestantes: Math.max(0, c.effectifMax - occupes),
    complet: occupes >= c.effectifMax,
    sousEffectif: occupes < c.effectifMin && debut > now && debut - now <= SOUS_EFFECTIF_FENETRE_H * TEMPS.HOUR,
  };
};

export const statsEvenement = (s: AppState, e: Evenement) => {
  const creneaux = creneauxDeLEvenement(s, e.id);
  const postes = creneaux.reduce((n, c) => n + c.effectifMax, 0);
  const pourvus = creneaux.reduce(
    (n, c) => n + affectationsDuCreneau(s, c.id).filter(occupe).length,
    0,
  );
  return { creneaux: creneaux.length, postes, pourvus };
};

// ------------------------------------------------------------- À traiter (tableau de bord)

export type AlerteCreneau =
  | { type: 'a_risque'; creneau: Creneau; nb: number }
  | { type: 'sous_effectif'; creneau: Creneau; occupes: number }
  | { type: 'remplacement'; creneau: Creneau; demande: DemandeRemplacement };

/** Créneaux à traiter, triés par urgence. Filtrable par pôle (chef de pôle). */
export const alertesATraiter = (s: AppState, orgId: Id, now: number, poleId?: Id): AlerteCreneau[] => {
  const evIds = new Set(
    s.evenements.filter((e) => e.orgId === orgId && e.statut !== 'annule' && e.statut !== 'brouillon').map((e) => e.id),
  );
  const creneaux = s.creneaux.filter(
    (c) => evIds.has(c.evenementId) && t(c.fin) > now && (!poleId || c.poleId === poleId),
  );
  const out: AlerteCreneau[] = [];
  for (const c of creneaux) {
    const st = statsCreneau(s, c, now);
    if (st.aRisque.length) out.push({ type: 'a_risque', creneau: c, nb: st.aRisque.length });
    const demande = s.remplacements.find(
      (r) => r.creneauId === c.id && (r.statut === 'en_cours' || r.statut === 'escaladee'),
    );
    if (demande) out.push({ type: 'remplacement', creneau: c, demande });
    else if (st.sousEffectif) out.push({ type: 'sous_effectif', creneau: c, occupes: st.occupes });
  }
  const rang = { a_risque: 0, remplacement: 1, sous_effectif: 2 } as const;
  return out.sort((a, b) => t(a.creneau.debut) - t(b.creneau.debut) || rang[a.type] - rang[b.type]);
};

// ------------------------------------------------------------- Éligibilité (EF-13, RG-02)

export type RaisonIneligibilite =
  | 'complet'
  | 'deja_inscrit'
  | 'chevauchement'
  | 'majeur'
  | 'competence'
  | 'indisponible'
  | 'deja_desiste'
  | 'commence';

export const LIBELLE_RAISON: Record<RaisonIneligibilite, string> = {
  complet: 'Créneau complet',
  deja_inscrit: 'Déjà inscrit sur ce créneau',
  chevauchement: 'Chevauche un autre de vos créneaux',
  majeur: 'Réservé aux majeurs',
  competence: 'Compétence requise non validée',
  indisponible: 'Hors de vos disponibilités',
  deja_desiste: 'Désisté de ce créneau',
  commence: 'Créneau déjà commencé',
};

export const chevauche = (s: AppState, userId: Id, c: Creneau) =>
  s.affectations.some((a) => {
    if (a.benevoleId !== userId || !occupe(a) || a.creneauId === c.id) return false;
    const autre = byId(s.creneaux, a.creneauId);
    return !!autre && t(autre.debut) < t(c.fin) && t(c.debut) < t(autre.fin);
  });

export const competenceValidee = (u: User, competenceId: Id, now: number) =>
  u.competences.some(
    (cb) =>
      cb.competenceId === competenceId &&
      cb.statut === 'validee' &&
      (!cb.expireLe || t(cb.expireLe) > now),
  );

/** EF-07 : disponible si aucune plage déclarée (inconnu) ou si une plage couvre tout le créneau. */
export const estDisponible = (u: User, c: Creneau) => {
  if (u.disponibilites.exceptions.some((x) => x.date === cleJour(c.debut))) return false;
  if (!u.disponibilites.recurrentes.length) return true;
  const debut = new Date(c.debut);
  const fin = new Date(c.fin);
  const hm = (x: Date) => `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`;
  return u.disponibilites.recurrentes.some(
    (p) => p.jour === debut.getDay() && p.debut <= hm(debut) && (fin.getDate() !== debut.getDate() || p.fin >= hm(fin)),
  );
};

export const raisonsIneligibilite = (
  s: AppState,
  u: User,
  c: Creneau,
  now: number,
  opts: { ignorerComplet?: boolean; ignorerDispo?: boolean } = {},
): RaisonIneligibilite[] => {
  const r: RaisonIneligibilite[] = [];
  const mine = affectationsDuCreneau(s, c.id).filter((a) => a.benevoleId === u.id);
  if (t(c.debut) <= now) r.push('commence');
  if (mine.some(occupe)) r.push('deja_inscrit');
  if (mine.some((a) => a.statut === 'desistee' || a.statut === 'remplacee')) r.push('deja_desiste');
  if (!opts.ignorerComplet && statsCreneau(s, c, now).complet) r.push('complet');
  if (c.reserveMajeurs && !u.majeur) r.push('majeur');
  if (c.competencesRequises.some((id) => !competenceValidee(u, id, now))) r.push('competence');
  if (chevauche(s, u.id, c)) r.push('chevauchement');
  if (!opts.ignorerDispo && !estDisponible(u, c)) r.push('indisponible');
  return r;
};

/** Raisons bloquantes pour une inscription par le bénévole lui-même. */
export const bloquantsInscription = (s: AppState, u: User, c: Creneau, now: number) =>
  raisonsIneligibilite(s, u, c, now, { ignorerDispo: true }).filter((r) => r !== 'complet');

// ------------------------------------------------------------- Suggestions (EF-15, RG-03)

export interface Suggestion {
  user: User;
  memePole: boolean;
  creneauxSurEvenement: number;
}

export const suggestions = (s: AppState, c: Creneau, now: number, exclure: Id[] = []): Suggestion[] => {
  const ev = byId(s.evenements, c.evenementId);
  if (!ev) return [];
  const creneauxEv = new Set(creneauxDeLEvenement(s, ev.id).map((x) => x.id));
  return membresBenevoles(s, ev.orgId)
    .filter((u) => !exclure.includes(u.id))
    .filter((u) => raisonsIneligibilite(s, u, c, now, { ignorerComplet: true }).length === 0)
    .map((u) => ({
      user: u,
      memePole: poleDuBenevole(s, u.id, ev.orgId) === c.poleId,
      creneauxSurEvenement: s.affectations.filter(
        (a) => a.benevoleId === u.id && creneauxEv.has(a.creneauId) && occupe(a),
      ).length,
    }))
    .sort(
      (a, b) =>
        Number(b.memePole) - Number(a.memePole) ||
        a.creneauxSurEvenement - b.creneauxSurEvenement ||
        a.user.prenom.localeCompare(b.user.prenom),
    );
};

export const delaiVagueMin = (c: Creneau, now: number) =>
  t(c.debut) - now < CASCADE.seuilCourtH * TEMPS.HOUR ? CASCADE.delaiCourtMin : CASCADE.delaiMin;

export const finDeVague = (d: DemandeRemplacement, c: Creneau) =>
  t(d.vagueDebut) + delaiVagueMin(c, t(d.vagueDebut)) * TEMPS.MINUTE;

/** RG-06 : SMS ajouté à moins de 3 h ; pas de sollicitation 22 h – 7 h sauf créneau avant 10 h. */
export const canauxPour = (c: Creneau, now: number) =>
  t(c.debut) - now < CASCADE.seuilCourtH * TEMPS.HOUR
    ? (['notification', 'email', 'sms'] as const)
    : (['notification', 'email'] as const);

export const heureCalme = (c: Creneau, now: number) => {
  const h = new Date(now).getHours();
  const calme = h >= 22 || h < 7;
  return calme && new Date(c.debut).getHours() >= 10;
};

// ------------------------------------------------------------- Bénévole

export const affectationsDe = (s: AppState, userId: Id) =>
  s.affectations
    .filter((a) => a.benevoleId === userId)
    .map((a) => ({ a, c: byId(s.creneaux, a.creneauId)! }))
    .filter((x) => x.c)
    .sort((x, y) => t(x.c.debut) - t(y.c.debut));

export const heuresRealisees = (s: AppState, userId: Id, depuis?: number, jusqua?: number) =>
  affectationsDe(s, userId)
    .filter(({ a, c }) => a.statut === 'presente' && (!depuis || t(c.debut) >= depuis) && (!jusqua || t(c.debut) <= jusqua))
    .reduce((h, { a, c }) => h + dureeHeures(a.arriveeLe ?? c.debut, a.departLe ?? c.fin), 0);

/** Sollicitations de remplacement en attente de réponse pour un bénévole. */
export const propositionsEnAttente = (s: AppState, userId: Id) =>
  s.remplacements.flatMap((d) =>
    d.statut === 'en_cours'
      ? d.sollicitations
          .filter((so) => so.benevoleId === userId && so.statut === 'envoyee')
          .map((so) => ({ demande: d, sollicitation: so, creneau: byId(s.creneaux, d.creneauId)! }))
      : [],
  );

export const membershipCourant = (s: AppState, id: Id | undefined): Membership | undefined =>
  byId(s.memberships, id);

/** EF-31 : bénévoles actifs = au moins une affectation sur 12 mois. */
export const benevolesActifs = (s: AppState, orgId: Id, now: number) => {
  const evIds = new Set(s.evenements.filter((e) => e.orgId === orgId).map((e) => e.id));
  const ids = new Set(
    s.affectations
      .filter((a) => {
        const c = byId(s.creneaux, a.creneauId);
        return c && evIds.has(c.evenementId) && t(c.debut) > now - 365 * TEMPS.DAY;
      })
      .map((a) => a.benevoleId),
  );
  return ids.size;
};

// ------------------------------------------------------------- Impact (EF-28)

export const impact = (s: AppState, orgId: Id, now: number) => {
  const evIds = new Set(s.evenements.filter((e) => e.orgId === orgId).map((e) => e.id));
  const passes = s.creneaux.filter((c) => evIds.has(c.evenementId) && t(c.fin) < now);
  const passesIds = new Set(passes.map((c) => c.id));
  const aff = s.affectations.filter((a) => passesIds.has(a.creneauId));
  const presents = aff.filter((a) => a.statut === 'presente').length;
  const absents = aff.filter((a) => a.statut === 'absente').length;
  const affectesH0 = presents + absents + aff.filter((a) => a.statut === 'confirmee').length;
  const demandes = s.remplacements.filter((r) => s.creneaux.some((c) => c.id === r.creneauId && evIds.has(c.evenementId)));
  const pourvues = demandes.filter((r) => r.statut === 'pourvue');
  const delais = pourvues
    .map((r) => (r.pourvueLe ? t(r.pourvueLe) - t(r.creeLe) : 0))
    .sort((a, b) => a - b);
  const mediane = delais.length ? delais[Math.floor(delais.length / 2)] : 0;
  const heures = aff
    .filter((a) => a.statut === 'presente')
    .reduce((h, a) => {
      const c = byId(s.creneaux, a.creneauId)!;
      return h + dureeHeures(a.arriveeLe ?? c.debut, a.departLe ?? c.fin);
    }, 0);
  const notes = s.satisfaction.filter((r) => evIds.has(r.evenementId));
  return {
    tauxPresence: affectesH0 ? presents / affectesH0 : 0,
    tauxAbsence: affectesH0 ? absents / affectesH0 : 0,
    delaiMedianMs: mediane,
    partRemplaces: demandes.length ? pourvues.length / demandes.length : 0,
    heures,
    satisfaction: notes.length ? notes.reduce((n, r) => n + r.note, 0) / notes.length : 0,
    nbReponses: notes.length,
    nbDemandes: demandes.length,
  };
};
