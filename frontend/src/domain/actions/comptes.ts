/** Comptes bénévoles : création, RGPD (export, suppression) et connexion sans mot de passe (EF-03). */
import type { AppState, Id, User } from '../types';
import { TEMPS, randomToken, toIso, toMs, uid } from '../format';
import { byId, occupe } from '../rules';

export const creerBenevole = (
  s: AppState,
  data: { prenom: string; nom: string; mobile?: string; email?: string; majeur: boolean },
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

export const exporterDonnees = (s: AppState, userId: Id) => ({
  profil: byId(s.users, userId)!,
  appartenances: s.memberships.filter((m) => m.userId === userId),
  affectations: s.affectations.filter((a) => a.benevoleId === userId),
  notifications: s.notifications.filter((n) => n.userId === userId),
  messages: s.messages.filter((m) => m.auteurId === userId),
  satisfaction: s.satisfaction.filter((r) => r.userId === userId),
});

/** Durée de validité d'un lien de connexion. */
const VALIDITE_LIEN_MIN = 15;

export const demanderLienConnexion = (s: AppState, now: number, identifiant: string) => {
  const id = identifiant.trim().toLowerCase().replace(/\s/g, '');
  const u = s.users.find(
    (x) => !x.supprime && (x.email?.toLowerCase() === id || x.mobile?.replace(/\s/g, '') === id),
  );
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
