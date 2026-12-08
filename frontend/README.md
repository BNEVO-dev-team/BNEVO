# BNEVO · Front React (V1)

BNEVO garantit qu'un créneau bénévole reste pourvu jusqu'à l'heure de début : rappels de confirmation, désistements détectés tôt, remplaçants proposés automatiquement.

Cette V1 couvre côté interface l'ensemble du cahier des charges v2 (lot MVP et une partie du lot V1). Elle fonctionne **sans back-end** : les données vivent dans le navigateur et les traitements du serveur (rappels, cascade de remplacement, journal d'audit) sont simulés. Elle est prévue pour être branchée sur l'API Symfony.

## Démarrer

Prérequis : Node.js 20.19+ ou 22.12+.

```bash
cd frontend
npm install
npm run dev
```

| Commande | Action |
| --- | --- |
| `npm run dev` | Serveur de développement Vite |
| `npm run build` | Build statique dans `dist/` |
| `npm run preview` | Prévisualise le build (service worker actif) |
| `npm run lint` | Vérification TypeScript |

## Démonstration

La page d'accueil propose des comptes de démonstration (code de double authentification : `123456`) :

| Compte | Ce qu'on voit |
| --- | --- |
| Antoine B. · Organisateur | Tableau de bord « À traiter » (à risque, sous-effectif, remplacement en cours), événements, planning, bénévoles, liens, exports, impact, paramètres |
| Antoine B. · Chef de pôle Buvette | Vue Jour J : créneau en cours, pointage, QR tournant, appels, alerte de remplacement |
| Sophie R. · Cheffe de pôle Sécurité | Créneau avec remplacement en cours |
| Valentin A. · Bénévole | « À confirmer », proposition de remplacement à accepter, planning, profil |
| Lucas M. · Bénévole mineur | Autorisation parentale |
| Mairie · Observateur | Lecture seule, sans données de contact |

Parcours sans compte : `/i/NOEL-2026` (inscription libre), `/i/BERGES` (sur proposition), `/i/PRINTEMPS` (lien expiré). Les données sont générées par rapport à l'heure d'ouverture, pour que les situations « en cours », « à risque » ou « J-2 » soient toujours visibles. Le bouton « Réinitialiser la démonstration » les régénère.

## Architecture

```text
src/
  domain/          Modèle et règles métier, sans React
    types.ts         Entités (Organisation, Pôle, Événement, Créneau, Affectation…)
    rules.ts         Sélecteurs : statistiques, éligibilité, suggestions, alertes, impact
    actions/         Mutations, un fichier par sujet (import unique via index.ts)
      commun.ts        Audit, notifications, jetons, contexte d'une affectation
      inscription.ts   Inscription, proposition, confirmation, désistement
      remplacement.ts  Cascade : vagues, escalade, réponses
      horloge.ts       Traitements planifiés simulés (rappels, à risque, vagues)
      pointage.ts      QR tournant et présences
      evenements.ts    Création, statut, duplication
      referentiels.ts  Pôles, compétences, validations, invitations
      comptes.ts       Comptes, RGPD, connexion par lien
    seed.ts          Jeu de démonstration
    format.ts        Dates et libellés en français
  services/
    storage.ts       Interface `Persistance` + implémentation localStorage : seul point à remplacer par l'API
  app/
    store.tsx        État global, session, horloge simulant les traitements serveur
    Shell.tsx        Mise en page : barre latérale desktop, en-tête, onglets mobiles
    navigation.ts    Menus par rôle et page d'accueil de chaque rôle
    RequireAuth.tsx  Garde d'accès (session, appareil, double authentification)
    SpaceSwitcher.tsx Fenêtre profil : changement d'espace, compte, déconnexion
    useDeconnexion.ts Déconnexion puis retour à l'accueil
    router.tsx       Routes (react-router)
  ui/kit.tsx       Composants d'interface aux couleurs de la charte
  components/      Composants métier (carte, QR, messagerie, désistement…)
  pages/
    public/          Accueil, connexion par lien, 2FA, invitation, page d'action, création d'association
    org/             Espace organisateur
    pole/            Espace chef de pôle (Jour J)
    benevole/        Espace bénévole
    shared/          Fiche créneau, compte, notifications, observateur
    print/           Feuilles d'émargement, attestation, autorisation parentale
public/
  manifest.webmanifest, sw.js   PWA installable, coquille disponible hors connexion
```

Charte : vert `#079669`, vert désaturé `#E6F5ED`, anthracite `#181818`, polices Nunito (titres) et Inter (texte), définies dans `src/index.css`.

## Ce qui est simulé (à remplacer par l'API Symfony)

| Simulé dans le front | Responsable en production |
| --- | --- |
| Données dans `localStorage` (`services/storage.ts`) | API REST Symfony |
| Rappels J-2, passage « à risque » à H-2, vagues de remplacement (`actions.ts › tick`) | Tâches planifiées côté serveur |
| Lien de connexion « reçu » affiché à l'écran | Envoi email / SMS |
| Code 2FA `123456` | Vérification TOTP serveur |
| Code du QR de pointage (hachage local) | Code signé par le serveur |
| Documents PDF via l'impression du navigateur | PDF générés côté serveur |
| Envoi des notifications | Web Push + repli email puis SMS |

Les contrôles d'accès du front (rôles, pôle du chef, téléphone visible seulement pendant l'événement) sont une aide à l'interface : le serveur devra les appliquer réellement.

## Simplifications de la V1, à discuter

- Un créneau porte un seul poste (`Creneau.poste`). Plusieurs postes au même horaire = plusieurs créneaux.
- Pas d'actions hors connexion synchronisées (lot V1) : en mode avion, la consultation reste possible et le pointage est désactivé.
- Import : CSV uniquement (les fichiers Excel doivent être enregistrés en « CSV UTF-8 »).
- Délai de dépôt de l'autorisation parentale avant remise en jeu de la place : à définir.
