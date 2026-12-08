/** Pôles, compétences, validations (justificatifs, autorisations parentales) et liens d'invitation. */
import type { AppState, Competence, Id, LienInvitation, Pole } from '../types';
import { nomCourt, toMs, uid } from '../format';
import { byId } from '../rules';
import { audit, notifier } from './commun';

/** Ajoute l'élément ou met à jour celui qui a le même id. Renvoie true s'il existait. */
const upsert = <T extends { id: Id }>(list: T[], item: T) => {
  const ex = byId(list, item.id);
  if (ex) Object.assign(ex, item);
  else list.push(item);
  return !!ex;
};

export const enregistrerPole = (s: AppState, acteurId: Id, p: Pole) => {
  const existait = upsert(s.poles, p);
  audit(s, p.orgId, acteurId, existait ? 'Modification pôle' : 'Création pôle', p.nom);
};

export const enregistrerCompetence = (s: AppState, acteurId: Id, c: Competence) => {
  const existait = upsert(s.competences, c);
  audit(s, c.orgId, acteurId, existait ? 'Modification compétence' : 'Création compétence', c.nom);
};

export const validerCompetenceBenevole = (
  s: AppState,
  acteurId: Id,
  orgId: Id,
  userId: Id,
  competenceId: Id,
  statut: 'validee' | 'refusee',
  expireLe?: string,
) => {
  const u = byId(s.users, userId)!;
  const cb = u.competences.find((x) => x.competenceId === competenceId);
  if (!cb) return;
  const avant = cb.statut;
  cb.statut = statut;
  if (expireLe) cb.expireLe = expireLe;
  const comp = byId(s.competences, competenceId);
  audit(s, orgId, acteurId, 'Validation compétence', `${nomCourt(u)} · ${comp?.nom}`, avant, statut);
  notifier(s, userId, statut === 'validee' ? 'Compétence validée' : 'Justificatif refusé', comp?.nom ?? '', statut === 'validee' ? 'succes' : 'alerte', '/benevole/profil');
};

/** Une autorisation validée confirme les inscriptions du mineur restées en attente. */
export const validerAutorisation = (s: AppState, acteurId: Id, orgId: Id, userId: Id, statut: 'validee' | 'refusee') => {
  const u = byId(s.users, userId)!;
  if (!u.autorisationParentale) return;
  u.autorisationParentale.statut = statut;
  audit(s, orgId, acteurId, 'Autorisation parentale', nomCourt(u), 'en_attente', statut);
  if (statut === 'validee') {
    s.affectations
      .filter((a) => a.benevoleId === userId && a.statut === 'en_attente')
      .forEach((a) => {
        a.statut = 'inscrite';
      });
    notifier(s, userId, 'Ta place est confirmée', 'L’autorisation parentale a été validée.', 'succes', '/benevole/planning');
  }
};

export const creerInvitation = (s: AppState, acteurId: Id, lien: Omit<LienInvitation, 'id' | 'utilisations' | 'revoque' | 'creeLe'>) => {
  const l: LienInvitation = { ...lien, id: uid('inv'), utilisations: 0, revoque: false, creeLe: new Date().toISOString() };
  s.invitations.unshift(l);
  audit(s, lien.orgId, acteurId, "Création lien d'invitation", lien.libelle);
  return l;
};

export const etatInvitation = (l: LienInvitation | undefined, now: number) => {
  if (!l) return 'introuvable' as const;
  if (l.revoque) return 'revoque' as const;
  if (toMs(l.expireLe) <= now) return 'expire' as const;
  if (l.maxUtilisations && l.utilisations >= l.maxUtilisations) return 'plafond' as const;
  return 'valide' as const;
};
