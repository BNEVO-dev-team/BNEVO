/**
 * Jeu de démonstration, généré relativement à l'heure d'ouverture pour que les
 * situations du cahier des charges soient visibles : créneau en cours (jour J),
 * créneau à risque, sous-effectif, remplacement en cours, événement passé.
 */
import type {
  Affectation,
  AppState,
  Competence,
  Creneau,
  Evenement,
  Membership,
  Pole,
  User,
} from './types';
import { TEMPS } from './format';
import { MDP_DEMO, hacherMotDePasse } from './motDePasse';

export const SEED_VERSION = 4;

export const ORG_ID = 'org_coq';

const NOTICE = `Le Chant du Coq Solidaire utilise vos informations (prénom, nom, mobile, compétences, disponibilités et présences) pour organiser ses événements et vous envoyer des rappels. Base légale : intérêt légitime de l'association, avec droit d'opposition.

Vos données sont conservées tant que vous participez, puis 3 ans après votre dernière participation, avant anonymisation. Les autres bénévoles ne voient que votre prénom ; votre téléphone n'est visible que par votre chef de pôle pendant l'événement.

Vous pouvez consulter, exporter ou supprimer vos données depuis votre profil. Pour toute autre demande : contact@chantducoq.fr.`;

export const createSeed = (nowMs = Date.now()): AppState => {
  const hour = new Date(nowMs);
  hour.setMinutes(0, 0, 0);
  const base = hour.getTime();
  const at = (h: number) => new Date(base + h * TEMPS.HOUR).toISOString();
  /** Jour J+n à l'heure h (heure locale). */
  const jour = (n: number, h: number, m = 0) => {
    const x = new Date(nowMs);
    x.setDate(x.getDate() + n);
    x.setHours(h, m, 0, 0);
    return x.toISOString();
  };
  const ago = (ms: number) => new Date(nowMs - ms).toISOString();

  const poles: Pole[] = [
    { id: 'pol_buvette', orgId: ORG_ID, nom: 'Buvette' },
    { id: 'pol_accueil', orgId: ORG_ID, nom: 'Accueil' },
    { id: 'pol_securite', orgId: ORG_ID, nom: 'Sécurité' },
    { id: 'pol_logistique', orgId: ORG_ID, nom: 'Logistique' },
  ];

  const competences: Competence[] = [
    { id: 'cmp_psc1', orgId: ORG_ID, nom: 'Secourisme PSC1', justificatifRequis: true, avecExpiration: true },
    { id: 'cmp_permis', orgId: ORG_ID, nom: 'Permis B', justificatifRequis: true, avecExpiration: false },
    { id: 'cmp_hygiene', orgId: ORG_ID, nom: 'Hygiène alimentaire', justificatifRequis: false, avecExpiration: false },
    { id: 'cmp_caisse', orgId: ORG_ID, nom: 'Tenue de caisse', justificatifRequis: false, avecExpiration: false },
    { id: 'cmp_anglais', orgId: ORG_ID, nom: 'Anglais courant', justificatifRequis: false, avecExpiration: false },
  ];

  const user = (
    id: string,
    prenom: string,
    nom: string,
    extra: Partial<User> = {},
  ): User => ({
    id,
    prenom,
    nom,
    email: `${prenom.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')}.${nom.toLowerCase().replace(/\W/g, '')}@exemple.fr`,
    mobile: `06 ${String(10 + (id.length * 7) % 89).padStart(2, '0')} ${String((prenom.length * 13) % 100).padStart(2, '0')} ${String((nom.length * 17) % 100).padStart(2, '0')} ${String((id.charCodeAt(4) * 3) % 100).padStart(2, '0')}`,
    mobileVerifie: true,
    majeur: true,
    competences: [],
    disponibilites: { recurrentes: [], exceptions: [], parEvenement: {} },
    deuxFacteurs: false,
    motDePasse: hacherMotDePasse(MDP_DEMO),
    creeLe: ago(200 * TEMPS.DAY),
    ...extra,
  });

  const valide = (competenceId: string, expireDans?: number) => ({
    competenceId,
    statut: 'validee' as const,
    justificatifNom: 'justificatif.pdf',
    expireLe: expireDans ? new Date(nowMs + expireDans * TEMPS.DAY).toISOString() : undefined,
  });

  const users: User[] = [
    user('usr_antoine', 'Antoine', 'Bertrand', { email: 'antoine@chantducoq.fr', deuxFacteurs: true }),
    user('usr_sophie', 'Sophie', 'Renard', { email: 'sophie@chantducoq.fr', competences: [valide('cmp_psc1', 300)] }),
    user('usr_valentin', 'Valentin', 'Arnaud', {
      email: 'valentin@exemple.fr',
      mobile: '06 12 34 56 78',
      competences: [valide('cmp_psc1', 400), { competenceId: 'cmp_caisse', statut: 'validee' },{ competenceId: 'cmp_permis', statut: 'en_attente', justificatifNom: 'permis.jpg' }],
      disponibilites: {
        recurrentes: [
          { id: 'pl1', jour: 6, debut: '08:00', fin: '20:00' },
          { id: 'pl2', jour: 0, debut: '08:00', fin: '20:00' },
          { id: 'pl3', jour: 3, debut: '14:00', fin: '22:00' },
        ],
        exceptions: [],
        parEvenement: {},
      },
    }),
    user('usr_marie', 'Marie', 'Lambert', { competences: [valide('cmp_hygiene')] }),
    user('usr_karim', 'Karim', 'Benali', { competences: [valide('cmp_caisse')] }),
    user('usr_lea', 'Léa', 'Dubois', { mobileVerifie: false }),
    user('usr_julie', 'Julie', 'Martin', { competences: [valide('cmp_psc1', 200)] }),
    user('usr_lucas', 'Lucas', 'Moreau', {
      majeur: false,
      autorisationParentale: { statut: 'en_attente', fichierNom: 'autorisation-lucas.jpg', deposeeLe: ago(TEMPS.DAY) },
    }),
    user('usr_sarah', 'Sarah', 'Benoit', { competences: [valide('cmp_psc1', 150)] }),
    user('usr_theo', 'Théo', 'Dupont', { competences: [valide('cmp_psc1', 90), valide('cmp_permis')] }),
    user('usr_emma', 'Emma', 'Rousseau', { competences: [valide('cmp_permis')] }),
    user('usr_hugo', 'Hugo', 'Petit'),
    user('usr_ines', 'Inès', 'Khelifi'),
    user('usr_nathan', 'Nathan', 'Girard'),
    user('usr_chloe', 'Chloé', 'Vincent'),
    user('usr_paul', 'Paul', 'Thomas'),
    user('usr_zoe', 'Zoé', 'Fabre'),
    user('usr_ahmed', 'Ahmed', 'Saidi', { competences: [valide('cmp_psc1', 60)] }),
    user('usr_camille', 'Camille', 'Leroy', { competences: [valide('cmp_psc1', 500)] }),
    user('usr_mairie', 'Service', 'Vie associative', { email: 'vie.asso@mairie-exemple.fr' }),
  ];

  const memberships: Membership[] = [
    { id: 'mem_antoine_org', userId: 'usr_antoine', orgId: ORG_ID, role: 'organisateur' },
    { id: 'mem_antoine_chef', userId: 'usr_antoine', orgId: ORG_ID, role: 'chef_pole', poleId: 'pol_buvette' },
    { id: 'mem_antoine_ben', userId: 'usr_antoine', orgId: ORG_ID, role: 'benevole', poleId: 'pol_buvette' },
    { id: 'mem_sophie_chef', userId: 'usr_sophie', orgId: ORG_ID, role: 'chef_pole', poleId: 'pol_securite' },
    { id: 'mem_mairie_obs', userId: 'usr_mairie', orgId: ORG_ID, role: 'observateur' },
  ];
  const poleDe: Record<string, string> = {
    usr_sophie: 'pol_securite',
    usr_valentin: 'pol_buvette',
    usr_marie: 'pol_buvette',
    usr_karim: 'pol_buvette',
    usr_lea: 'pol_buvette',
    usr_julie: 'pol_securite',
    usr_lucas: 'pol_accueil',
    usr_sarah: 'pol_securite',
    usr_theo: 'pol_securite',
    usr_emma: 'pol_logistique',
    usr_hugo: 'pol_buvette',
    usr_ines: 'pol_buvette',
    usr_nathan: 'pol_buvette',
    usr_chloe: 'pol_buvette',
    usr_paul: 'pol_buvette',
    usr_zoe: 'pol_accueil',
    usr_ahmed: 'pol_securite',
    usr_camille: 'pol_securite',
  };
  Object.entries(poleDe).forEach(([userId, poleId]) =>
    memberships.push({ id: `mem_${userId}`, userId, orgId: ORG_ID, role: 'benevole', poleId }),
  );

  // ---------------------------------------------------------------- Événements
  const evenements: Evenement[] = [
    {
      id: 'evt_noel',
      orgId: ORG_ID,
      titre: 'Marché de Noël solidaire',
      description:
        'Buvette, accueil et installation des stands : on a besoin de bras pour faire de ce marché un moment chaleureux. Aucune expérience requise.',
      lieu: 'Place de la Mairie, Blagnac',
      debut: at(-1),
      fin: jour(2, 20),
      statut: 'en_cours',
      modeInscription: 'libre',
      avantages: ['Repas offert', 'T-shirt'],
      documents: [{ id: 'doc_plan', nom: 'Plan du marché.pdf', taille: 845_000 }],
      points: [
        { id: 'pt_buvette', nom: 'Buvette', lat: 43.6372, lng: 1.3902 },
        { id: 'pt_accueil', nom: 'Point accueil', lat: 43.6368, lng: 1.3889 },
        { id: 'pt_secours', nom: 'Poste de secours', lat: 43.6376, lng: 1.3881 },
      ],
      creeLe: ago(30 * TEMPS.DAY),
    },
    {
      id: 'evt_distrib',
      orgId: ORG_ID,
      titre: 'Distribution alimentaire',
      description: 'Préparation et distribution des paniers solidaires aux familles du quartier.',
      lieu: 'Salle Polyvalente, Blagnac',
      debut: jour(7, 17),
      fin: jour(7, 21),
      statut: 'publie',
      modeInscription: 'libre',
      avantages: ['Repas partagé'],
      documents: [],
      points: [],
      creeLe: ago(10 * TEMPS.DAY),
    },
    {
      id: 'evt_berges',
      orgId: ORG_ID,
      titre: 'Nettoyage des berges',
      description: 'Ramassage citoyen des déchets le long de la Garonne et sensibilisation au tri.',
      lieu: 'Berges de la Garonne, Blagnac',
      debut: jour(40, 9),
      fin: jour(40, 12),
      statut: 'publie',
      modeInscription: 'proposition',
      avantages: ['Gants fournis', 'Collation'],
      documents: [],
      points: [
        { id: 'pt_rdv', nom: 'Point de rendez-vous', lat: 43.6431, lng: 1.3867 },
        { id: 'pt_zone_a', nom: 'Zone A', lat: 43.6452, lng: 1.3851 },
      ],
      creeLe: ago(5 * TEMPS.DAY),
    },
    {
      id: 'evt_loto',
      orgId: ORG_ID,
      titre: 'Loto solidaire',
      description: 'Soirée loto au profit des actions de l’association.',
      lieu: 'Salle des fêtes, Blagnac',
      debut: jour(55, 19),
      fin: jour(55, 23),
      statut: 'brouillon',
      modeInscription: 'libre',
      avantages: [],
      documents: [],
      points: [],
      creeLe: ago(2 * TEMPS.DAY),
    },
    {
      id: 'evt_printemps',
      orgId: ORG_ID,
      titre: 'Collecte de printemps',
      description: 'Collecte de denrées dans les supermarchés partenaires.',
      lieu: 'Supermarchés de Blagnac',
      debut: jour(-30, 9),
      fin: jour(-30, 18),
      statut: 'clos',
      modeInscription: 'libre',
      avantages: ['Collation'],
      documents: [],
      points: [],
      creeLe: ago(60 * TEMPS.DAY),
    },
  ];

  // ---------------------------------------------------------------- Créneaux
  const cr = (
    id: string,
    evenementId: string,
    poleId: string,
    poste: string,
    debut: string,
    fin: string,
    effectifMin: number,
    effectifMax: number,
    extra: Partial<Creneau> = {},
  ): Creneau => ({ id, evenementId, poleId, poste, debut, fin, effectifMin, effectifMax, competencesRequises: [], reserveMajeurs: false, ...extra });

  const creneaux: Creneau[] = [
    // Jour J : en cours
    cr('cre_buv_now', 'evt_noel', 'pol_buvette', 'Service et caisse', at(-1), at(2), 4, 5, { pointId: 'pt_buvette' }),
    // À risque : commence dans moins de 2 h
    cr('cre_buv_next', 'evt_noel', 'pol_buvette', 'Service et caisse', at(2), at(5), 3, 4, { pointId: 'pt_buvette' }),
    cr('cre_acc_now', 'evt_noel', 'pol_accueil', 'Orientation du public', at(-1), at(3), 2, 3, { pointId: 'pt_accueil' }),
    // Demain
    cr('cre_buv_d1', 'evt_noel', 'pol_buvette', 'Service et caisse', jour(1, 9), jour(1, 12), 3, 4),
    cr('cre_buv_d1pm', 'evt_noel', 'pol_buvette', 'Service et caisse', jour(1, 14), jour(1, 18), 2, 2),
    cr('cre_sec_d1', 'evt_noel', 'pol_securite', 'Contrôle des accès', jour(1, 14), jour(1, 18), 3, 3, {
      reserveMajeurs: true,
      competencesRequises: ['cmp_psc1'],
      pointId: 'pt_secours',
    }),
    cr('cre_log_d1', 'evt_noel', 'pol_logistique', 'Montage des stands', jour(1, 8), jour(1, 11), 2, 4),
    // J+2 : sous-effectif
    cr('cre_acc_d2', 'evt_noel', 'pol_accueil', 'Orientation du public', jour(2, 14), jour(2, 18), 4, 6),
    cr('cre_log_d2', 'evt_noel', 'pol_logistique', 'Démontage', jour(2, 18), jour(2, 20), 2, 6),
    // Distribution
    cr('cre_dis_prep', 'evt_distrib', 'pol_logistique', 'Préparation des paniers', jour(7, 17), jour(7, 19), 3, 5),
    cr('cre_dis_acc', 'evt_distrib', 'pol_accueil', 'Accueil des familles', jour(7, 18), jour(7, 21), 2, 3),
    // Berges (sur proposition)
    cr('cre_ber_1', 'evt_berges', 'pol_logistique', 'Ramassage', jour(40, 9), jour(40, 12), 6, 12, { pointId: 'pt_zone_a' }),
    cr('cre_ber_2', 'evt_berges', 'pol_accueil', 'Accueil et sensibilisation', jour(40, 9), jour(40, 12), 2, 3, { pointId: 'pt_rdv' }),
    // Loto (brouillon)
    cr('cre_lot_1', 'evt_loto', 'pol_buvette', 'Buvette', jour(55, 19), jour(55, 23), 3, 4),
    // Passé
    cr('cre_pri_1', 'evt_printemps', 'pol_logistique', 'Collecte matin', jour(-30, 9), jour(-30, 13), 4, 5),
    cr('cre_pri_2', 'evt_printemps', 'pol_logistique', 'Collecte après-midi', jour(-30, 14), jour(-30, 18), 4, 5),
  ];

  // ---------------------------------------------------------------- Affectations
  let n = 0;
  const aff = (creneauId: string, benevoleId: string, statut: Affectation['statut'], extra: Partial<Affectation> = {}): Affectation => ({
    id: `aff_seed_${++n}`,
    creneauId,
    benevoleId,
    statut,
    source: 'inscription',
    creeLe: ago(10 * TEMPS.DAY),
    ...extra,
  });

  const affectations: Affectation[] = [
    aff('cre_buv_now', 'usr_marie', 'presente', { arriveeLe: at(-1.1), confirmeeLe: ago(2 * TEMPS.DAY) }),
    aff('cre_buv_now', 'usr_paul', 'presente', { arriveeLe: at(-0.95), confirmeeLe: ago(2 * TEMPS.DAY) }),
    aff('cre_buv_now', 'usr_hugo', 'presente', { arriveeLe: at(-0.9), confirmeeLe: ago(TEMPS.DAY) }),
    aff('cre_buv_now', 'usr_karim', 'confirmee', { confirmeeLe: ago(TEMPS.DAY) }),
    aff('cre_buv_next', 'usr_lea', 'a_risque'),
    aff('cre_buv_next', 'usr_ines', 'a_risque'),
    aff('cre_buv_next', 'usr_nathan', 'a_risque'),
    aff('cre_acc_now', 'usr_zoe', 'presente', { arriveeLe: at(-1) }),
    aff('cre_acc_now', 'usr_lucas', 'en_attente'),
    aff('cre_buv_d1', 'usr_valentin', 'inscrite'),
    aff('cre_buv_d1', 'usr_karim', 'confirmee', { confirmeeLe: ago(TEMPS.HOUR) }),
    aff('cre_buv_d1pm', 'usr_chloe', 'confirmee'),
    aff('cre_buv_d1pm', 'usr_paul', 'confirmee'),
    aff('cre_buv_d1pm', 'usr_hugo', 'liste_attente'),
    aff('cre_sec_d1', 'usr_theo', 'confirmee'),
    aff('cre_sec_d1', 'usr_sarah', 'confirmee'),
    aff('cre_sec_d1', 'usr_julie', 'desistee', { desisteeLe: ago(50 * TEMPS.MINUTE), motif: 'sante' }),
    aff('cre_buv_d1', 'usr_paul', 'confirmee'),
    aff('cre_log_d1', 'usr_emma', 'confirmee'),
    aff('cre_log_d1', 'usr_ahmed', 'confirmee'),
    aff('cre_acc_d2', 'usr_zoe', 'inscrite'),
    aff('cre_acc_d2', 'usr_marie', 'inscrite'),
    aff('cre_log_d2', 'usr_theo', 'inscrite'),
    aff('cre_log_d2', 'usr_hugo', 'inscrite'),
    aff('cre_dis_prep', 'usr_valentin', 'confirmee', { confirmeeLe: ago(TEMPS.DAY) }),
    aff('cre_dis_prep', 'usr_emma', 'inscrite'),
    aff('cre_dis_prep', 'usr_marie', 'inscrite'),
    aff('cre_dis_acc', 'usr_zoe', 'inscrite'),
    aff('cre_dis_acc', 'usr_sarah', 'inscrite'),
    // Passé
    aff('cre_pri_1', 'usr_valentin', 'presente', { arriveeLe: jour(-30, 9, 5), departLe: jour(-30, 13) }),
    aff('cre_pri_1', 'usr_marie', 'presente', { arriveeLe: jour(-30, 8, 55), departLe: jour(-30, 13) }),
    aff('cre_pri_1', 'usr_karim', 'absente'),
    aff('cre_pri_1', 'usr_emma', 'presente', { arriveeLe: jour(-30, 9), departLe: jour(-30, 13) }),
    aff('cre_pri_2', 'usr_theo', 'presente', { arriveeLe: jour(-30, 14), departLe: jour(-30, 18) }),
    aff('cre_pri_2', 'usr_paul', 'remplacee', { motif: 'transport', desisteeLe: jour(-31, 20) }),
    aff('cre_pri_2', 'usr_sarah', 'presente', { source: 'remplacement', arriveeLe: jour(-30, 14, 10), departLe: jour(-30, 18) }),
    aff('cre_pri_2', 'usr_valentin', 'presente', { arriveeLe: jour(-30, 14), departLe: jour(-30, 17, 30) }),
    aff('cre_pri_2', 'usr_hugo', 'presente', { arriveeLe: jour(-30, 14), departLe: jour(-30, 18) }),
  ];

  // Remplacement en cours sur la Sécurité de demain (désistement de Julie), vague 2
  const vague2 = ago(5 * TEMPS.MINUTE);
  const remplacements: AppState['remplacements'] = [
    {
      id: 'rem_sec',
      creneauId: 'cre_sec_d1',
      affectationDesisteeId: affectations.find((a) => a.benevoleId === 'usr_julie')!.id,
      creeLe: ago(50 * TEMPS.MINUTE),
      vague: 2,
      vagueDebut: vague2,
      statut: 'en_cours',
      sollicitations: [
        { id: 'sol_1', benevoleId: 'usr_camille', vague: 1, canaux: ['notification', 'email'], envoyeeLe: ago(50 * TEMPS.MINUTE), statut: 'refusee', reponduLe: ago(40 * TEMPS.MINUTE) },
        { id: 'sol_2', benevoleId: 'usr_ahmed', vague: 1, canaux: ['notification', 'email'], envoyeeLe: ago(50 * TEMPS.MINUTE), statut: 'expiree' },
        { id: 'sol_3', benevoleId: 'usr_valentin', vague: 2, canaux: ['notification', 'email'], envoyeeLe: vague2, statut: 'envoyee' },
      ],
    },
    {
      id: 'rem_pri',
      creneauId: 'cre_pri_2',
      affectationDesisteeId: affectations.find((a) => a.benevoleId === 'usr_paul' && a.creneauId === 'cre_pri_2')!.id,
      creeLe: jour(-31, 20),
      vague: 1,
      vagueDebut: jour(-31, 20),
      statut: 'pourvue',
      pourvueLe: jour(-31, 20, 48),
      remplacantId: 'usr_sarah',
      sollicitations: [
        { id: 'sol_p1', benevoleId: 'usr_sarah', vague: 1, canaux: ['notification', 'email'], envoyeeLe: jour(-31, 20), statut: 'acceptee', reponduLe: jour(-31, 20, 48) },
      ],
    },
  ];
  const tokenValentin = 'demo-remplacement-valentin';

  return {
    version: SEED_VERSION,
    organisations: [
      {
        id: ORG_ID,
        nom: 'Le Chant du Coq Solidaire',
        type: 'association',
        rna: 'W313012345',
        notice: NOTICE,
        dureeConservationMois: 36,
        abonnement: { palier: 'essentiel', maxBenevolesActifs: 200, smsQuotaMensuel: 500, smsUtilisesMois: 310 },
        creeLe: ago(400 * TEMPS.DAY),
      },
    ],
    poles,
    competences,
    users,
    memberships,
    evenements,
    creneaux,
    affectations,
    remplacements,
    invitations: [
      {
        id: 'inv_noel',
        orgId: ORG_ID,
        evenementId: 'evt_noel',
        code: 'NOEL-2026',
        libelle: 'Marché de Noël · lien public',
        creeLe: ago(20 * TEMPS.DAY),
        expireLe: jour(2, 20),
        maxUtilisations: 100,
        utilisations: 37,
        revoque: false,
        validationRequise: false,
      },
      {
        id: 'inv_berges',
        orgId: ORG_ID,
        evenementId: 'evt_berges',
        code: 'BERGES',
        libelle: 'Nettoyage des berges',
        creeLe: ago(3 * TEMPS.DAY),
        expireLe: jour(30, 23),
        utilisations: 4,
        revoque: false,
        validationRequise: false,
      },
      {
        id: 'inv_org',
        orgId: ORG_ID,
        code: 'COQ-2026',
        libelle: 'Rejoindre l’association',
        creeLe: ago(60 * TEMPS.DAY),
        expireLe: jour(30, 23),
        utilisations: 52,
        revoque: false,
        validationRequise: true,
      },
      {
        id: 'inv_old',
        orgId: ORG_ID,
        evenementId: 'evt_printemps',
        code: 'PRINTEMPS',
        libelle: 'Collecte de printemps',
        creeLe: ago(70 * TEMPS.DAY),
        expireLe: jour(-29, 23),
        utilisations: 18,
        revoque: false,
        validationRequise: false,
      },
    ],
    notifications: [
      {
        id: 'not_v1',
        userId: 'usr_valentin',
        titre: 'Un poste se libère',
        message: 'Marché de Noël solidaire · Sécurité, demain 14 h – 18 h. Répondez vite !',
        date: vague2,
        lu: false,
        type: 'action',
        lien: `/a/${tokenValentin}`,
      },
      {
        id: 'not_a1',
        userId: 'usr_antoine',
        titre: 'Désistement de Julie M.',
        message: 'Sécurité · demain 14 h – 18 h · remplacement automatique lancé.',
        date: ago(50 * TEMPS.MINUTE),
        lu: false,
        type: 'alerte',
        lien: '/org/creneaux/cre_sec_d1',
      },
      {
        id: 'not_a2',
        userId: 'usr_antoine',
        titre: 'Inscription à valider',
        message: 'Lucas M. (mineur) attend la validation de son autorisation parentale.',
        date: ago(TEMPS.DAY),
        lu: false,
        type: 'action',
        lien: '/org/benevoles/usr_lucas',
      },
    ],
    jetons: [
      { token: tokenValentin, type: 'remplacement', userId: 'usr_valentin', demandeId: 'rem_sec', expireLe: new Date(new Date(vague2).getTime() + 30 * TEMPS.MINUTE).toISOString() },
    ],
    liensConnexion: [],
    audit: [
      { id: 'aud_1', orgId: ORG_ID, date: ago(50 * TEMPS.MINUTE), auteurId: 'usr_julie', action: 'Désistement', cible: 'Julie M. · Sécurité', avant: 'confirmee', apres: 'desistee' },
      { id: 'aud_2', orgId: ORG_ID, date: ago(50 * TEMPS.MINUTE), auteurId: 'systeme', action: 'Remplacement · vague 1', cible: 'Sécurité · Contrôle des accès', apres: '2 sollicités' },
      { id: 'aud_3', orgId: ORG_ID, date: ago(5 * TEMPS.MINUTE), auteurId: 'systeme', action: 'Remplacement · vague 2', cible: 'Sécurité · Contrôle des accès', apres: '1 sollicité' },
      { id: 'aud_4', orgId: ORG_ID, date: ago(2 * TEMPS.DAY), auteurId: 'usr_antoine', action: 'Création événement', cible: 'Loto solidaire', apres: 'brouillon' },
      { id: 'aud_5', orgId: ORG_ID, date: ago(3 * TEMPS.DAY), auteurId: 'usr_antoine', action: 'Export bénévoles', cible: 'CSV · 18 lignes' },
    ],
    messages: [
      { id: 'msg_1', evenementId: 'evt_noel', poleId: 'pol_buvette', auteurId: 'usr_marie', texte: 'Les gobelets réutilisables sont dans le camion blanc 👍', date: ago(70 * TEMPS.MINUTE) },
      { id: 'msg_2', evenementId: 'evt_noel', poleId: 'pol_buvette', auteurId: 'usr_antoine', texte: 'Merci Marie ! Pensez à garder la caisse fermée quand vous vous absentez.', date: ago(60 * TEMPS.MINUTE) },
      { id: 'msg_3', evenementId: 'evt_noel', auteurId: 'usr_antoine', texte: 'Bienvenue à toutes et tous sur le Marché de Noël ! Le café est offert au point accueil.', date: ago(2 * TEMPS.HOUR) },
    ],
    satisfaction: [
      { id: 'sat_1', evenementId: 'evt_printemps', userId: 'usr_marie', note: 5, revenir: 'oui', date: jour(-29, 10) },
      { id: 'sat_2', evenementId: 'evt_printemps', userId: 'usr_theo', note: 4, revenir: 'oui', date: jour(-29, 11) },
      { id: 'sat_3', evenementId: 'evt_printemps', userId: 'usr_hugo', note: 4, revenir: 'peut_etre', commentaire: 'Un peu long l’après-midi.', date: jour(-29, 12) },
    ],
    appareils: [
      { id: 'app_antoine_pc', userId: 'usr_antoine', libelle: 'Chrome · Windows', derniereActivite: ago(TEMPS.DAY) },
      { id: 'app_antoine_tel', userId: 'usr_antoine', libelle: 'Safari · iPhone', derniereActivite: ago(3 * TEMPS.DAY) },
    ],
  };
};
