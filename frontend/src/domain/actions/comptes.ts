/** Comptes : création, RGPD (export, suppression), connexion par mot de passe ou par lien (EF-03). */
import type { AppState, Id, User } from '../types';
import { TEMPS, randomToken, toIso, toMs, uid } from '../format';
import { byId, occupe } from '../rules';
import { erreurMotDePasse, hacherMotDePasse, verifierMotDePasse } from '../motDePasse';

export const creerBenevole = (
  s: AppState,
  data: { prenom: string; nom: string; mobile?: string; email?: string; majeur: boolean; motDePasse?: string },
): User => {
  const u: User = {
    id: uid('usr'),
    prenom: data.prenom.trim(),
    nom: data.nom.trim(),
    mobile: data.mobile?.trim() || undefined,
    email: data.email?.trim() || undefined,
    mobileVerifie: false,
    majeur: data.majeur,
    competences: [],
    disponibilites: { recurrentes: [], exceptions: [], parEvenement: {} },
    deuxFacteurs: false,
    // Sans mot de passe (import, chef de pôle invité) : première connexion par lien, puis définition dans « Mon compte ».
    motDePasse: data.motDePasse ? hacherMotDePasse(data.motDePasse) : undefined,
    creeLe: new Date().toISOString(),
  };
  s.users.push(u);
  return u;
};

/** EF-34 : suppression du compte = anonymisation, l'historique reste pour les statistiques. */
export const supprimerCompte = (s: AppState, userId: Id) => {
  const u = byId(s.users, userId)!;
  Object.assign(u, {
    prenom: 'Bénévole',
    nom: 'supprimé',
    email: undefined,
    mobile: undefined,
    avatarUrl: undefined,
    motDePasse: undefined,
    competences: [],
    autorisationParentale: undefined,
    supprime: true,
  });
  s.affectations.forEach((a) => {
    if (a.benevoleId === userId && occupe(a)) a.statut = 'desistee';
  });
  s.memberships = s.memberships.filter((m) => m.userId !== userId);
  s.appareils = s.appareils.filter((a) => a.userId !== userId);
};

export const exporterDonnees = (s: AppState, userId: Id) => {
  // L'empreinte du mot de passe ne fait pas partie de l'export.
  const { motDePasse: _empreinte, ...profil } = byId(s.users, userId)!;
  return {
    profil,
    appartenances: s.memberships.filter((m) => m.userId === userId),
    affectations: s.affectations.filter((a) => a.benevoleId === userId),
    notifications: s.notifications.filter((n) => n.userId === userId),
    messages: s.messages.filter((m) => m.auteurId === userId),
    satisfaction: s.satisfaction.filter((r) => r.userId === userId),
  };
};

/** Durée de validité d'un lien de connexion. */
const VALIDITE_LIEN_MIN = 15;

/** Compte actif correspondant à un email ou à un numéro de mobile (espaces ignorés). */
export const trouverParIdentifiant = (s: AppState, identifiant: string) => {
  const id = identifiant.trim().toLowerCase().replace(/\s/g, '');
  return s.users.find((x) => !x.supprime && (x.email?.toLowerCase() === id || x.mobile?.replace(/\s/g, '') === id));
};

/**
 * Connexion par identifiant et mot de passe. Renvoie l'utilisateur, ou undefined sans
 * préciser si c'est l'identifiant ou le mot de passe qui est faux.
 */
export const verifierIdentifiants = (s: AppState, identifiant: string, motDePasse: string) => {
  const u = trouverParIdentifiant(s, identifiant);
  return u && verifierMotDePasse(u.motDePasse, motDePasse) ? u : undefined;
};

/** Définit ou change le mot de passe. L'ancien est exigé s'il existe. */
export const changerMotDePasse = (
  s: AppState,
  userId: Id,
  data: { actuel?: string; nouveau: string; confirmation: string },
): { erreur: string } | { ok: true } => {
  const u = byId(s.users, userId);
  if (!u) return { erreur: 'Compte introuvable.' };
  if (u.motDePasse && !verifierMotDePasse(u.motDePasse, data.actuel ?? '')) return { erreur: 'Mot de passe actuel incorrect.' };
  const erreur = erreurMotDePasse(data.nouveau, data.confirmation);
  if (erreur) return { erreur };
  u.motDePasse = hacherMotDePasse(data.nouveau);
  return { ok: true };
};

export const demanderLienConnexion = (s: AppState, now: number, identifiant: string) => {
  const u = trouverParIdentifiant(s, identifiant);
  if (!u) return undefined;
  const token = randomToken();
  s.liensConnexion.push({ token, userId: u.id, expireLe: toIso(now + VALIDITE_LIEN_MIN * TEMPS.MINUTE) });
  return token;
};

export const consommerLienConnexion = (s: AppState, now: number, token: string) => {
  const l = s.liensConnexion.find((x) => x.token === token);
  if (!l) return { erreur: 'introuvable' as const };
  if (l.utiliseLe) return { erreur: 'utilise' as const };
  if (toMs(l.expireLe) <= now) return { erreur: 'expire' as const };
  l.utiliseLe = toIso(now);
  return { userId: l.userId };
};
