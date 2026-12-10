/**
 * Modèle de données front, aligné sur le cahier des charges v2
 * (Organisation → Pôles → Événements → Créneaux, Affectations avec cycle de vie).
 *
 * Simplification V1 : un créneau porte un seul poste (`poste`). Plusieurs postes
 * au même horaire = plusieurs créneaux. À revoir avec le contrat de l'API Symfony.
 * Toutes les dates sont des chaînes ISO 8601.
 */

import type { MotDePasse } from './motDePasse';

export type Id = string;

// ---------------------------------------------------------------- Organisation

export type Palier = 'decouverte' | 'essentiel' | 'premium';

export interface Abonnement {
  palier: Palier;
  maxBenevolesActifs: number;
  smsQuotaMensuel: number;
  smsUtilisesMois: number;
}

export interface Organisation {
  id: Id;
  nom: string;
  type: 'association' | 'collectivite' | 'collectif' | 'autre';
  logoUrl?: string;
  rna?: string;
  siren?: string;
  /** Notice d'information RGPD affichée à l'inscription (EF-33). */
  notice: string;
  /** Durée avant anonymisation, en mois (EF-35, 36 par défaut). */
  dureeConservationMois: number;
  abonnement: Abonnement;
  creeLe: string;
}

export interface Pole {
  id: Id;
  orgId: Id;
  nom: string;
}

/** Référentiel de compétences par organisation (EF-06). */
export interface Competence {
  id: Id;
  orgId: Id;
  nom: string;
  justificatifRequis: boolean;
  /** La compétence expire (secourisme, permis…). */
  avecExpiration: boolean;
}

// ------------------------------------------------------------- Utilisateurs

export type Role = 'organisateur' | 'chef_pole' | 'benevole' | 'observateur';

/** Appartenance d'un utilisateur à une organisation, avec son rôle (et son pôle). */
export interface Membership {
  id: Id;
  userId: Id;
  orgId: Id;
  role: Role;
  poleId?: Id;
}

export type StatutValidation = 'declaree' | 'en_attente' | 'validee' | 'refusee';

export interface CompetenceBenevole {
  competenceId: Id;
  statut: StatutValidation;
  justificatifNom?: string;
  justificatifUrl?: string;
  expireLe?: string;
}

export interface PlageRecurrente {
  id: Id;
  /** 0 = dimanche … 6 = samedi */
  jour: number;
  debut: string; // "09:00"
  fin: string; // "18:00"
}

export interface ExceptionDispo {
  id: Id;
  date: string; // "2026-12-24"
  note?: string;
}

export interface Disponibilites {
  recurrentes: PlageRecurrente[];
  /** Jours où la personne n'est PAS disponible malgré ses plages récurrentes. */
  exceptions: ExceptionDispo[];
  /** Disponibilités déclarées pour un événement en mode « sur proposition ». */
  parEvenement: Record<Id, string[]>;
}

export interface User {
  id: Id;
  prenom: string;
  nom: string;
  email?: string;
  mobile?: string;
  mobileVerifie: boolean;
  /** Pas de date de naissance collectée (EF-05). */
  majeur: boolean;
  avatarUrl?: string;
  competences: CompetenceBenevole[];
  disponibilites: Disponibilites;
  autorisationParentale?: { statut: StatutValidation; fichierNom?: string; fichierUrl?: string; deposeeLe?: string };
  /** Double authentification (obligatoire pour les organisateurs, EF-04). */
  deuxFacteurs: boolean;
  /** Empreinte salée, jamais le mot de passe en clair. Absente : connexion par lien uniquement. */
  motDePasse?: MotDePasse;
  creeLe: string;
  derniereParticipation?: string;
  supprime?: boolean;
}

// ------------------------------------------------------------- Événements

export type StatutEvenement = 'brouillon' | 'publie' | 'en_cours' | 'clos' | 'annule';
export type ModeInscription = 'libre' | 'proposition';

export interface DocumentJoint {
  id: Id;
  nom: string;
  taille: number;
  url?: string;
}

export interface PointAction {
  id: Id;
  nom: string;
  lat: number;
  lng: number;
}

export interface Evenement {
  id: Id;
  orgId: Id;
  titre: string;
  description: string;
  lieu: string;
  debut: string;
  fin: string;
  statut: StatutEvenement;
  modeInscription: ModeInscription;
  avantages: string[];
  documents: DocumentJoint[];
  points: PointAction[];
  visuelUrl?: string;
  creeLe: string;
}

export interface Creneau {
  id: Id;
  evenementId: Id;
  poleId: Id;
  /** Intitulé du poste, ex. « Service et caisse ». */
  poste: string;
  description?: string;
  debut: string;
  fin: string;
  effectifMin: number;
  effectifMax: number;
  competencesRequises: Id[];
  reserveMajeurs: boolean;
  pointId?: Id;
}

// ------------------------------------------------------------- Affectations

/**
 * Cycle de vie (cahier des charges) : proposée → confirmée → à risque → désistée →
 * remplacée → présente → absente non prévenue.
 * Ajouts front : `inscrite` (inscription libre pas encore confirmée),
 * `liste_attente`, `en_attente` (validation organisateur ou autorisation parentale).
 */
export type StatutAffectation =
  | 'proposee'
  | 'inscrite'
  | 'confirmee'
  | 'a_risque'
  | 'desistee'
  | 'remplacee'
  | 'presente'
  | 'absente'
  | 'liste_attente'
  | 'en_attente';

export type MotifDesistement =
  | 'personnel'
  | 'sante'
  | 'transport'
  | 'professionnel'
  | 'autre';

export interface Affectation {
  id: Id;
  creneauId: Id;
  benevoleId: Id;
  statut: StatutAffectation;
  source: 'inscription' | 'proposition' | 'remplacement' | 'manuel';
  creeLe: string;
  confirmeeLe?: string;
  desisteeLe?: string;
  motif?: MotifDesistement;
  motifNote?: string;
  arriveeLe?: string;
  departLe?: string;
  /** Justification d'une absence non prévenue (EF-22). */
  justificationAbsence?: string;
}

// ------------------------------------------------------------- Remplacement

export type StatutSollicitation = 'envoyee' | 'acceptee' | 'refusee' | 'expiree' | 'pourvu_autre';
export type Canal = 'notification' | 'email' | 'sms';

export interface Sollicitation {
  id: Id;
  benevoleId: Id;
  vague: number;
  canaux: Canal[];
  envoyeeLe: string;
  statut: StatutSollicitation;
  reponduLe?: string;
}

export type StatutRemplacement = 'en_cours' | 'pourvue' | 'escaladee' | 'abandonnee';

export interface DemandeRemplacement {
  id: Id;
  creneauId: Id;
  affectationDesisteeId: Id;
  creeLe: string;
  vague: number;
  vagueDebut: string;
  statut: StatutRemplacement;
  sollicitations: Sollicitation[];
  pourvueLe?: string;
  remplacantId?: Id;
}

// ------------------------------------------------------------- Divers

export interface LienInvitation {
  id: Id;
  orgId: Id;
  evenementId?: Id;
  code: string;
  libelle: string;
  creeLe: string;
  expireLe: string;
  maxUtilisations?: number;
  utilisations: number;
  revoque: boolean;
  /** Validation des inscriptions par l'organisateur (désactivée par défaut). */
  validationRequise: boolean;
}

export type TypeNotification = 'info' | 'succes' | 'alerte' | 'action';

export interface Notification {
  id: Id;
  userId: Id;
  titre: string;
  message: string;
  date: string;
  lu: boolean;
  type: TypeNotification;
  lien?: string;
}

/** Jeton d'action à usage unique (page d'action ouverte depuis notification, email ou SMS). */
export interface JetonAction {
  token: string;
  type: 'confirmation' | 'remplacement';
  userId: Id;
  affectationId?: Id;
  demandeId?: Id;
  expireLe: string;
  utiliseLe?: string;
}

export interface LienConnexion {
  token: string;
  userId: Id;
  expireLe: string;
  utiliseLe?: string;
}

export interface AuditEntry {
  id: Id;
  orgId: Id;
  date: string;
  auteurId: Id | 'systeme';
  action: string;
  cible: string;
  avant?: string;
  apres?: string;
}

export interface Message {
  id: Id;
  evenementId: Id;
  poleId?: Id;
  auteurId: Id;
  texte: string;
  photoUrl?: string;
  date: string;
  masque?: boolean;
}

export interface ReponseSatisfaction {
  id: Id;
  evenementId: Id;
  userId: Id;
  note: number; // 1..5
  revenir: 'oui' | 'peut_etre' | 'non';
  commentaire?: string;
  date: string;
}

export interface Appareil {
  id: Id;
  userId: Id;
  libelle: string;
  derniereActivite: string;
  courant?: boolean;
}

export interface Session {
  userId: Id;
  membershipId: Id;
  appareilId: Id;
  deuxFacteursOk: boolean;
  expireLe: string;
}

export interface AppState {
  version: number;
  organisations: Organisation[];
  poles: Pole[];
  competences: Competence[];
  users: User[];
  memberships: Membership[];
  evenements: Evenement[];
  creneaux: Creneau[];
  affectations: Affectation[];
  remplacements: DemandeRemplacement[];
  invitations: LienInvitation[];
  notifications: Notification[];
  jetons: JetonAction[];
  liensConnexion: LienConnexion[];
  audit: AuditEntry[];
  messages: Message[];
  satisfaction: ReponseSatisfaction[];
  appareils: Appareil[];
}
