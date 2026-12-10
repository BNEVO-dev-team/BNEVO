/**
 * Assistant d'aide (chatbot) : réponses calculées à partir des données de l'application,
 * filtrées selon la place de la personne dans l'organisation.
 *
 * - bénévole : uniquement ses propres créneaux, compétences, heures ;
 * - chef de pôle : son pôle (alertes, Jour J, équipe), sans coordonnées personnelles ;
 * - organisateur : toute l'organisation (alertes, remplissage, abonnement, impact) ;
 * - observateur : les événements publiés, en lecture seule.
 *
 * Un sujet d'un autre rôle n'est jamais calculé : l'assistant répond qu'il est réservé.
 * Pas d'IA ni d'appel réseau : mots-clés → sujet → réponse. À l'intégration Symfony, les
 * mêmes sujets pourront interroger l'API (qui appliquera ses propres droits).
 */
import type { AppState, Membership, Organisation, Role, User } from './types';
import { TEMPS, fmtCreneau, fmtJour, toMs } from './format';
import {
  CASCADE,
  DESISTEMENT_TARDIF_H,
  LIBELLE_ROLE,
  LIBELLE_STATUT,
  affectationsDe,
  alertesATraiter,
  benevolesActifs,
  byId,
  creneauxDeLEvenement,
  heuresRealisees,
  impact,
  membresBenevoles,
  occupe,
  poleDuBenevole,
  propositionsEnAttente,
  statsCreneau,
  statsEvenement,
} from './rules';

export interface Contexte {
  s: AppState;
  now: number;
  me: User;
  membership: Membership;
  org: Organisation;
}

export interface Reponse {
  texte: string;
  points?: string[];
  liens?: { label: string; to: string }[];
}

interface Sujet {
  id: string;
  roles: Role[];
  /** Question affichée en suggestion. */
  question: string;
  /** Mots-clés sans accents, en minuscules. */
  motsCles: string[];
  repondre: (c: Contexte) => Reponse;
}

const TOUS: Role[] = ['organisateur', 'chef_pole', 'benevole', 'observateur'];
const t = toMs;
const pluriel = (n: number, mot: string, motPluriel = `${mot}s`) => `${n} ${n > 1 ? motPluriel : mot}`;

const evenementsVisibles = (c: Contexte) =>
  c.s.evenements.filter((e) => e.orgId === c.org.id && e.statut !== 'brouillon' && e.statut !== 'annule');

const titreEvenement = (c: Contexte, evenementId: string) => byId(c.s.evenements, evenementId)?.titre ?? 'Événement';

// ------------------------------------------------------------- Sujets communs

const COMMUNS: Sujet[] = [
  {
    id: 'mot_de_passe',
    roles: TOUS,
    question: 'Comment changer mon mot de passe ?',
    motsCles: ['mot de passe', 'mdp', 'password', 'identifiant', 'me connecter', 'connexion'],
    repondre: (c) => {
      const page = c.membership.role === 'benevole' ? '/benevole/profil' : '/compte';
      return {
        texte: c.me.motDePasse
          ? 'Vous pouvez changer votre mot de passe dans la section « Mot de passe ». Votre mot de passe actuel vous sera demandé.'
          : "Vous n'avez pas encore de mot de passe : vous vous connectez par lien. Créez-en un dans la section « Mot de passe ».",
        points: ['Si vous l’oubliez, la page de connexion permet de recevoir un lien par email ou SMS.'],
        liens: [{ label: c.membership.role === 'benevole' ? 'Mon profil' : 'Mon compte', to: page }],
      };
    },
  },
  {
    id: 'notifications',
    roles: TOUS,
    question: 'Ai-je des notifications non lues ?',
    motsCles: ['notification', 'notif', 'non lu'],
    repondre: (c) => {
      const n = c.s.notifications.filter((x) => x.userId === c.me.id && !x.lu).length;
      return {
        texte: n ? `Vous avez ${pluriel(n, 'notification non lue', 'notifications non lues')}.` : 'Aucune notification non lue.',
        liens: [{ label: 'Notifications', to: '/notifications' }],
      };
    },
  },
  {
    id: 'espace',
    roles: TOUS,
    question: "Comment changer d'espace ?",
    motsCles: ['espace', 'changer de role', 'autre role', 'autre association', 'basculer'],
    repondre: (c) => {
      const mine = c.s.memberships.filter((m) => m.userId === c.me.id);
      return {
        texte:
          mine.length > 1
            ? `Vous avez ${pluriel(mine.length, 'espace')}. Touchez votre photo en haut à droite pour passer de l'un à l'autre.`
            : `Vous n'avez qu'un espace : ${LIBELLE_ROLE[c.membership.role]} chez ${c.org.nom}.`,
        points: mine.length > 1 ? mine.map((m) => `${LIBELLE_ROLE[m.role]}${m.poleId ? ` · ${byId(c.s.poles, m.poleId)?.nom}` : ''}`) : undefined,
      };
    },
  },
];

// ------------------------------------------------------------- Bénévole

const BENEVOLE: Sujet[] = [
  {
    id: 'mes_creneaux',
    roles: ['benevole'],
    question: 'Quels sont mes prochains créneaux ?',
    motsCles: ['mes creneaux', 'mon planning', 'prochain', 'quand', 'inscrit', 'mission', 'affecte', 'planning'],
    repondre: (c) => {
      const avenir = affectationsDe(c.s, c.me.id).filter(({ a, c: cr }) => occupe(a) && t(cr.fin) > c.now);
      if (!avenir.length)
        return { texte: "Vous n'avez aucun créneau à venir.", liens: [{ label: 'Trouver un créneau', to: '/benevole/creneaux' }] };
      return {
        texte: `Vous avez ${pluriel(avenir.length, 'créneau', 'créneaux')} à venir :`,
        points: avenir
          .slice(0, 4)
          .map(({ a, c: cr }) => `${titreEvenement(c, cr.evenementId)} · ${cr.poste} · ${fmtCreneau(cr.debut, cr.fin)} (${LIBELLE_STATUT[a.statut]})`),
        liens: [{ label: 'Mon planning', to: '/benevole/planning' }],
      };
    },
  },
  {
    id: 'trouver',
    roles: ['benevole'],
    question: 'Y a-t-il des créneaux disponibles ?',
    motsCles: ['trouver', 'disponible', 'libre', 'place', 'inscrire', 'participer', 'aider', 'nouveau creneau'],
    repondre: (c) => {
      const ouverts = evenementsVisibles(c)
        .flatMap((e) => creneauxDeLEvenement(c.s, e.id))
        .filter((cr) => t(cr.debut) > c.now && !statsCreneau(c.s, cr, c.now).complet);
      return {
        texte: ouverts.length
          ? `${pluriel(ouverts.length, 'créneau a', 'créneaux ont')} encore des places chez ${c.org.nom}.`
          : 'Tous les créneaux sont complets pour le moment. Vous pouvez vous inscrire en liste d’attente.',
        liens: [{ label: 'Voir les créneaux', to: '/benevole/creneaux' }],
      };
    },
  },
  {
    id: 'desister',
    roles: ['benevole'],
    question: 'Comment me désister ?',
    motsCles: ['desist', 'annuler', 'plus venir', 'ne peux pas', 'empeche', 'malade', 'retard'],
    repondre: () => ({
      texte: 'Ouvrez le créneau depuis « Mon planning », puis « Je ne peux plus venir » et choisissez un motif.',
      points: [
        'Un remplaçant est cherché automatiquement dès votre désistement.',
        `À moins de ${DESISTEMENT_TARDIF_H} h du début, le désistement est tardif : prévenez aussi votre chef de pôle.`,
      ],
      liens: [{ label: 'Mon planning', to: '/benevole/planning' }],
    }),
  },
  {
    id: 'pointer',
    roles: ['benevole'],
    question: 'Comment pointer mon arrivée ?',
    motsCles: ['pointer', 'pointage', 'qr', 'scan', 'arrivee', 'badge', 'emargement'],
    repondre: () => ({
      texte: 'À votre arrivée, ouvrez « Pointer » et scannez le QR code affiché au point d’accueil de votre poste. Faites de même en partant.',
      liens: [{ label: 'Pointer', to: '/benevole/scan' }],
    }),
  },
  {
    id: 'remplacements_proposes',
    roles: ['benevole'],
    question: 'Ai-je des propositions de remplacement ?',
    motsCles: ['remplacement', 'remplacer', 'proposition', 'sollicit'],
    repondre: (c) => {
      const props = propositionsEnAttente(c.s, c.me.id);
      return {
        texte: props.length
          ? `${pluriel(props.length, 'proposition attend', 'propositions attendent')} votre réponse :`
          : 'Aucune proposition de remplacement en attente.',
        points: props.map(({ creneau }) => `${titreEvenement(c, creneau.evenementId)} · ${creneau.poste} · ${fmtCreneau(creneau.debut, creneau.fin)}`),
        liens: [{ label: 'Accueil', to: '/benevole' }],
      };
    },
  },
  {
    id: 'heures',
    roles: ['benevole'],
    question: "Combien d'heures ai-je faites ?",
    motsCles: ['heure', 'attestation', 'bilan', 'realise', 'benevolat'],
    repondre: (c) => {
      const h = heuresRealisees(c.s, c.me.id);
      return {
        texte: h ? `Vous avez réalisé ${Math.round(h * 10) / 10} h de bénévolat pointées. Merci !` : 'Aucune heure pointée pour le moment.',
        points: ['Vous pouvez demander une attestation à l’organisateur de votre association.'],
        liens: [{ label: 'Mon profil', to: '/benevole/profil' }],
      };
    },
  },
  {
    id: 'competences',
    roles: ['benevole'],
    question: 'Où en sont mes compétences ?',
    motsCles: ['competence', 'justificatif', 'diplome', 'psc1', 'permis', 'secourisme'],
    repondre: (c) => {
      const mes = c.me.competences.filter((x) => c.s.competences.some((cp) => cp.id === x.competenceId && cp.orgId === c.org.id));
      const valides = mes.filter((x) => x.statut === 'validee' && (!x.expireLe || t(x.expireLe) > c.now)).length;
      const attente = mes.filter((x) => x.statut === 'en_attente').length;
      return {
        texte: mes.length ? `${pluriel(valides, 'compétence validée', 'compétences validées')}, ${attente} en attente de validation.` : 'Vous n’avez déclaré aucune compétence.',
        points: ['Certains postes exigent une compétence validée (secourisme, permis…).'],
        liens: [{ label: 'Mes compétences', to: '/benevole/profil' }],
      };
    },
  },
  {
    id: 'contact_chef',
    roles: ['benevole'],
    question: 'Qui est mon chef de pôle ?',
    motsCles: ['chef', 'responsable', 'contacter', 'joindre', 'referent'],
    repondre: (c) => {
      const poleId = poleDuBenevole(c.s, c.me.id, c.org.id);
      const chefs = c.s.memberships
        .filter((m) => m.orgId === c.org.id && m.role === 'chef_pole' && (!poleId || m.poleId === poleId))
        .map((m) => `${byId(c.s.users, m.userId)?.prenom} · ${byId(c.s.poles, m.poleId)?.nom}`);
      return {
        texte: chefs.length ? (poleId ? 'Votre chef de pôle :' : 'Les chefs de pôle de l’association :') : 'Aucun chef de pôle n’est désigné.',
        points: [...chefs, 'Pour les échanger, utilisez la messagerie de l’événement.'],
      };
    },
  },
];

// ------------------------------------------------------------- Chef de pôle

const CHEF_POLE: Sujet[] = [
  {
    id: 'alertes_pole',
    roles: ['chef_pole'],
    question: 'Quelles sont les alertes de mon pôle ?',
    motsCles: ['alerte', 'risque', 'sous effectif', 'manque', 'urgence', 'a traiter', 'probleme'],
    repondre: (c) => {
      const alertes = alertesATraiter(c.s, c.org.id, c.now, c.membership.poleId);
      const libelle = { a_risque: 'à risque', sous_effectif: 'sous-effectif', remplacement: 'remplacement en cours' } as const;
      return {
        texte: alertes.length ? `${pluriel(alertes.length, 'alerte', 'alertes')} sur votre pôle :` : 'Aucune alerte sur votre pôle. 👍',
        points: alertes.slice(0, 5).map((a) => `${a.creneau.poste} · ${fmtCreneau(a.creneau.debut, a.creneau.fin)} : ${libelle[a.type]}`),
        liens: [{ label: 'Alertes', to: '/pole/alertes' }],
      };
    },
  },
  {
    id: 'jour_j',
    roles: ['chef_pole'],
    question: "Qui est présent aujourd'hui ?",
    motsCles: ['jour j', 'aujourd', 'present', 'presence', 'appel', 'arrive', 'pointage'],
    repondre: (c) => {
      const debutJour = new Date(c.now).setHours(0, 0, 0, 0);
      const finJour = debutJour + TEMPS.DAY;
      const duJour = c.s.creneaux.filter((cr) => cr.poleId === c.membership.poleId && t(cr.debut) < finJour && t(cr.fin) > debutJour);
      if (!duJour.length) return { texte: "Aucun créneau de votre pôle aujourd'hui.", liens: [{ label: 'Mon pôle', to: '/pole/equipe' }] };
      return {
        texte: "Présences sur les créneaux d'aujourd'hui :",
        points: duJour.map((cr) => {
          const st = statsCreneau(c.s, cr, c.now);
          return `${cr.poste} · ${fmtCreneau(cr.debut, cr.fin)} : ${st.presents}/${st.occupes} présents`;
        }),
        liens: [{ label: 'Jour J', to: '/pole' }],
      };
    },
  },
  {
    id: 'equipe',
    roles: ['chef_pole'],
    question: 'Comment joindre mon équipe ?',
    motsCles: ['equipe', 'benevoles', 'mon pole', 'membre', 'telephone', 'numero', 'contacter', 'joindre'],
    repondre: (c) => {
      const n = c.s.memberships.filter((m) => m.orgId === c.org.id && m.role === 'benevole' && m.poleId === c.membership.poleId).length;
      return {
        texte: `Votre pôle ${byId(c.s.poles, c.membership.poleId)?.nom ?? ''} compte ${pluriel(n, 'bénévole')}.`,
        points: [
          'Les numéros de téléphone ne sont visibles que de la veille de l’événement jusqu’à 2 h après sa fin (RGPD).',
          'En dehors de cette fenêtre, utilisez la messagerie du pôle.',
        ],
        liens: [{ label: 'Mon pôle', to: '/pole/equipe' }],
      };
    },
  },
  {
    id: 'remplacements_pole',
    roles: ['chef_pole'],
    question: 'Comment fonctionnent les remplacements ?',
    motsCles: ['remplacement', 'remplacer', 'desist', 'cascade', 'vague'],
    repondre: (c) => {
      const enCours = c.s.remplacements.filter(
        (r) => (r.statut === 'en_cours' || r.statut === 'escaladee') && byId(c.s.creneaux, r.creneauId)?.poleId === c.membership.poleId,
      ).length;
      return {
        texte: `${pluriel(enCours, 'remplacement est', 'remplacements sont')} en cours sur votre pôle.`,
        points: [
          `À chaque désistement, l'application sollicite les bénévoles disponibles par vagues de ${CASCADE.tailleVague}.`,
          `Chaque vague dure ${CASCADE.delaiMin} min (${CASCADE.delaiCourtMin} min si le créneau commence dans moins de ${CASCADE.seuilCourtH} h).`,
          `Sans réponse à H-${CASCADE.escaladeH}, vous et l'organisateur êtes alertés.`,
        ],
        liens: [{ label: 'Alertes', to: '/pole/alertes' }],
      };
    },
  },
];

// ------------------------------------------------------------- Organisateur

const ORGANISATEUR: Sujet[] = [
  {
    id: 'a_traiter',
    roles: ['organisateur'],
    question: 'Qu’est-ce qui est à traiter ?',
    motsCles: ['a traiter', 'alerte', 'risque', 'sous effectif', 'urgence', 'manque', 'tableau de bord', 'probleme'],
    repondre: (c) => {
      const alertes = alertesATraiter(c.s, c.org.id, c.now);
      const compte = (type: string) => alertes.filter((a) => a.type === type).length;
      return {
        texte: alertes.length ? `${pluriel(alertes.length, 'créneau demande', 'créneaux demandent')} votre attention :` : 'Rien d’urgent à traiter. 👍',
        points: alertes.length
          ? [
              `${compte('a_risque')} avec des bénévoles à risque`,
              `${compte('remplacement')} avec un remplacement en cours`,
              `${compte('sous_effectif')} en sous-effectif`,
            ]
          : undefined,
        liens: [{ label: 'Tableau de bord', to: '/org' }],
      };
    },
  },
  {
    id: 'remplissage',
    roles: ['organisateur'],
    question: 'Où en est le remplissage des événements ?',
    motsCles: ['evenement', 'remplissage', 'rempli', 'prochain', 'postes', 'complet'],
    repondre: (c) => {
      const avenir = evenementsVisibles(c)
        .filter((e) => t(e.fin) > c.now)
        .sort((a, b) => t(a.debut) - t(b.debut));
      return {
        texte: avenir.length ? 'Événements à venir :' : 'Aucun événement publié à venir.',
        points: avenir.slice(0, 4).map((e) => {
          const st = statsEvenement(c.s, e);
          return `${e.titre} (${fmtJour(e.debut)}) : ${st.pourvus}/${st.postes} postes pourvus`;
        }),
        liens: [{ label: 'Événements', to: '/org/evenements' }],
      };
    },
  },
  {
    id: 'creer_evenement',
    roles: ['organisateur'],
    question: 'Comment créer un événement ?',
    motsCles: ['creer', 'creation', 'un evenement', 'nouvel evenement', 'ajouter', 'publier', 'organiser'],
    repondre: () => ({
      texte: 'Créez l’événement, ajoutez ses créneaux par pôle, puis publiez-le et partagez un lien d’invitation.',
      points: ['Un événement en brouillon n’est visible que par vous.', 'Mode « sur proposition » : vous affectez vous-même les bénévoles.'],
      liens: [
        { label: 'Nouvel événement', to: '/org/evenements/nouveau' },
        { label: "Liens d'invitation", to: '/org/invitations' },
      ],
    }),
  },
  {
    id: 'abonnement',
    roles: ['organisateur'],
    question: 'Où en sont mes quotas d’abonnement ?',
    motsCles: ['abonnement', 'quota', 'sms', 'forfait', 'palier', 'limite', 'facture'],
    repondre: (c) => {
      const { palier, maxBenevolesActifs, smsUtilisesMois, smsQuotaMensuel } = c.org.abonnement;
      return {
        texte: `Formule ${palier} :`,
        points: [
          `${benevolesActifs(c.s, c.org.id, c.now)} / ${maxBenevolesActifs} bénévoles actifs (12 derniers mois)`,
          `${smsUtilisesMois} / ${smsQuotaMensuel} SMS ce mois-ci`,
        ],
        liens: [{ label: 'Abonnement', to: '/org/parametres/abonnement' }],
      };
    },
  },
  {
    id: 'invitations',
    roles: ['organisateur'],
    question: 'Comment recruter des bénévoles ?',
    motsCles: ['invitation', 'inviter', 'recruter', 'lien', 'code', 'importer', 'import'],
    repondre: (c) => {
      const actives = c.s.invitations.filter((i) => i.orgId === c.org.id && !i.revoque && t(i.expireLe) > c.now);
      return {
        texte: `${pluriel(actives.length, 'lien d’invitation actif', 'liens d’invitation actifs')}.`,
        points: actives.slice(0, 4).map((i) => `${i.code} · ${i.libelle} (${i.utilisations} inscription${i.utilisations > 1 ? 's' : ''})`),
        liens: [
          { label: "Liens d'invitation", to: '/org/invitations' },
          { label: 'Importer une liste', to: '/org/benevoles/import' },
        ],
      };
    },
  },
  {
    id: 'validations',
    roles: ['organisateur'],
    question: 'Ai-je des justificatifs à valider ?',
    motsCles: ['valider', 'validation', 'justificatif', 'competence', 'autorisation parentale', 'mineur', 'benevole'],
    repondre: (c) => {
      const membres = membresBenevoles(c.s, c.org.id);
      const competences = membres.reduce((n, u) => n + u.competences.filter((x) => x.statut === 'en_attente').length, 0);
      const autorisations = membres.filter((u) => u.autorisationParentale?.statut === 'en_attente').length;
      return {
        texte: `${pluriel(membres.length, 'bénévole')} dans l'association.`,
        points: [`${competences} justificatif(s) de compétence à valider`, `${autorisations} autorisation(s) parentale(s) à valider`],
        liens: [{ label: 'Bénévoles', to: '/org/benevoles' }],
      };
    },
  },
  {
    id: 'impact',
    roles: ['organisateur'],
    question: 'Quel est notre impact ?',
    motsCles: ['impact', 'statistique', 'stat', 'taux', 'presence', 'satisfaction', 'heures'],
    repondre: (c) => {
      const i = impact(c.s, c.org.id, c.now);
      return {
        texte: 'Sur les créneaux passés :',
        points: [
          `${Math.round(i.tauxPresence * 100)} % de présence, ${Math.round(i.tauxAbsence * 100)} % d'absences non prévenues`,
          `${Math.round(i.heures)} h de bénévolat`,
          `${Math.round(i.partRemplaces * 100)} % des désistements remplacés`,
          i.nbReponses ? `Satisfaction : ${i.satisfaction.toFixed(1)}/5 (${i.nbReponses} réponses)` : 'Pas encore de réponse au questionnaire de satisfaction',
        ],
        liens: [{ label: 'Impact', to: '/org/impact' }],
      };
    },
  },
  {
    id: 'rgpd',
    roles: ['organisateur'],
    question: 'Combien de temps gardons-nous les données ?',
    motsCles: ['rgpd', 'donnees', 'conservation', 'anonymis', 'notice', 'audit', 'confidentialite'],
    repondre: (c) => ({
      texte: `Les données d'un bénévole sont anonymisées ${c.org.dureeConservationMois} mois après sa dernière participation.`,
      points: ['La notice d’information est affichée à chaque inscription.', 'Les actions sensibles sont tracées dans le journal d’audit.'],
      liens: [
        { label: "Notice d'information", to: '/org/parametres/notice' },
        { label: "Journal d'audit", to: '/org/parametres/audit' },
      ],
    }),
  },
];

// ------------------------------------------------------------- Observateur

const OBSERVATEUR: Sujet[] = [
  {
    id: 'evenements_obs',
    roles: ['observateur'],
    question: 'Quels sont les prochains événements ?',
    motsCles: ['evenement', 'programme', 'prochain', 'calendrier', 'date', 'quand'],
    repondre: (c) => {
      const avenir = evenementsVisibles(c)
        .filter((e) => t(e.fin) > c.now)
        .sort((a, b) => t(a.debut) - t(b.debut));
      return {
        texte: avenir.length ? `Événements publiés par ${c.org.nom} :` : 'Aucun événement publié à venir.',
        points: avenir.slice(0, 5).map((e) => `${e.titre} · ${fmtJour(e.debut)} · ${e.lieu}`),
        liens: [{ label: 'Événements', to: '/observateur' }],
      };
    },
  },
  {
    id: 'lecture_seule',
    roles: ['observateur'],
    question: 'Que puis-je faire avec cet accès ?',
    motsCles: ['modifier', 'droit', 'acces', 'pourquoi', 'peux', 'inscrire'],
    repondre: () => ({
      texte: 'Votre accès est en lecture seule : vous suivez les événements publiés et leur remplissage, sans voir les coordonnées des bénévoles.',
      points: ['Pour toute modification, contactez l’organisateur de l’association.'],
    }),
  },
];

const SUJETS: Sujet[] = [...BENEVOLE, ...CHEF_POLE, ...ORGANISATEUR, ...OBSERVATEUR, ...COMMUNS];

// ------------------------------------------------------------- Moteur

export const normaliser = (texte: string) =>
  texte
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Un mot-clé compte s'il commence un mot de la question (« qui » ne se trouve pas dans « équipe »). */
const score = (sujet: Sujet, question: string) => sujet.motsCles.filter((m) => ` ${question}`.includes(` ${m}`)).length;

const classer = (sujets: Sujet[], question: string) =>
  sujets
    .map((s) => ({ s, n: score(s, question) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n); // tri stable : à égalité, l'ordre de déclaration décide

/** Sujets disponibles pour un rôle : ceux du rôle d'abord, puis les sujets communs. */
export const sujetsDuRole = (role: Role) => SUJETS.filter((s) => s.roles.includes(role));

export const suggestions = (role: Role, n = 4) => sujetsDuRole(role).slice(0, n).map((s) => s.question);

const PLURIEL_ROLE: Record<Role, string> = {
  organisateur: 'organisateurs',
  chef_pole: 'chefs de pôle',
  benevole: 'bénévoles',
  observateur: 'observateurs',
};

/**
 * Sujet reconnu pour une question. `reserve` liste les rôles qui y ont droit quand
 * le sujet n'existe que pour d'autres rôles que celui de l'espace courant.
 */
export const identifier = (role: Role, saisie: string): { sujet?: Sujet; reserve?: Role[] } => {
  const question = normaliser(saisie);
  // Les sujets du rôle passent toujours avant ceux des autres rôles.
  const sujet = classer(sujetsDuRole(role), question)[0]?.s;
  if (sujet) return { sujet };
  const ailleurs = classer(SUJETS, question);
  if (!ailleurs.length) return {};
  const max = ailleurs[0].n;
  const reserve = [...new Set(ailleurs.filter((x) => x.n === max).flatMap((x) => x.s.roles))];
  return { reserve };
};

export const accueil = (c: Contexte): Reponse => ({
  texte: `Bonjour ${c.me.prenom} ! Je suis l'assistant BNEVO. En tant que ${LIBELLE_ROLE[c.membership.role].toLowerCase()} chez ${c.org.nom}, je peux vous aider sur ces sujets :`,
  points: suggestions(c.membership.role, 6),
});

export const repondre = (c: Contexte, saisie: string): Reponse => {
  const question = normaliser(saisie);
  const role = c.membership.role;
  if (!question) return accueil(c);
  if (/^(bonjour|salut|hello|coucou|bonsoir)( |$)/.test(question) && question.split(' ').length <= 2) return accueil(c);
  if (/^merci/.test(question)) return { texte: 'Avec plaisir ! Autre chose ?' };

  const { sujet, reserve } = identifier(role, saisie);
  if (sujet) return sujet.repondre(c);

  if (reserve) {
    // La personne a peut-être ce rôle dans un autre espace : on le lui indique, sans calculer la réponse ici.
    const autreEspace = c.s.memberships.find((m) => m.userId === c.me.id && m.orgId === c.org.id && reserve.includes(m.role));
    const reservee = `Cette information est réservée aux ${reserve.map((r) => PLURIEL_ROLE[r]).join(' et aux ')}.`;
    return autreEspace
      ? {
          texte: `${reservee} Vous avez aussi un espace ${LIBELLE_ROLE[autreEspace.role].toLowerCase()} : changez d'espace (photo en haut à droite) pour l'obtenir.`,
        }
      : {
          texte: `${reservee} Depuis votre espace ${LIBELLE_ROLE[role].toLowerCase()}, je peux vous aider sur :`,
          points: suggestions(role),
        };
  }

  return {
    texte: "Je n'ai pas compris votre question. Voici ce que je sais faire :",
    points: suggestions(role, 6),
  };
};
