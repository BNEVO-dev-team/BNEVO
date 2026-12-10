import { Link, Outlet, type RouteObject } from 'react-router';
import { AppShell } from './Shell';
import { RequireAuth } from './RequireAuth';
import { ToastContainer } from '../components/domain';
import { Accueil } from '../pages/public/Accueil';
import { ChoixEspace, Connexion, DeuxFacteurs, LienConnexion } from '../pages/public/Connexion';
import { Invitation } from '../pages/public/Invitation';
import { PageAction } from '../pages/public/PageAction';
import { CreerOrganisation } from '../pages/public/CreerOrganisation';
import { OrgDashboard } from '../pages/org/Dashboard';
import { OrgEvenements } from '../pages/org/Evenements';
import { EvenementEditeur } from '../pages/org/EvenementEditeur';
import { EvenementDetail } from '../pages/org/EvenementDetail';
import { OrgPlanning } from '../pages/org/Planning';
import { OrgBenevoles } from '../pages/org/Benevoles';
import { BenevoleDetail } from '../pages/org/BenevoleDetail';
import { OrgImport } from '../pages/org/Import';
import { OrgInvitations } from '../pages/org/Invitations';
import { OrgDocuments } from '../pages/org/Documents';
import { OrgImpact } from '../pages/org/Impact';
import { ParamAbonnement, ParamAudit, ParamNotice, ParamPoles } from '../pages/org/Parametres';
import { CreneauDetail } from '../pages/shared/CreneauDetail';
import { Compte } from '../pages/shared/Compte';
import { Notifications, Observateur, Satisfaction } from '../pages/shared/Divers';
import { AlertesPole, JourJ, MonPole } from '../pages/pole/Pole';
import { BenevoleAccueil } from '../pages/benevole/Accueil';
import { BenevoleCreneaux } from '../pages/benevole/Creneaux';
import { BenevolePlanning } from '../pages/benevole/Planning';
import { BenevoleProfil } from '../pages/benevole/Profil';
import { BenevoleScan } from '../pages/benevole/Scan';
import { Attestation, AutorisationModele, Emargement } from '../pages/print/Imprimer';
import { asset } from '../utils/asset';

const Racine = () => (
  <>
    <Outlet />
    <ToastContainer />
  </>
);

const Introuvable = () => (
  <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
    <img src={asset('images/MASCOTTE.png')} alt="" className="h-24" />
    <h1 className="font-display text-3xl font-black">Page introuvable</h1>
    <Link to="/" className="font-display font-bold text-brand-dark underline">
      Retour à l'accueil
    </Link>
  </div>
);

export const routes: RouteObject[] = [
  {
    element: <Racine />,
    errorElement: <Introuvable />,
    children: [
      // Public
      { path: '/', element: <Accueil /> },
      { path: '/connexion', element: <Connexion /> },
      { path: '/connexion/lien/:token', element: <LienConnexion /> },
      { path: '/connexion/2fa', element: <DeuxFacteurs /> },
      { path: '/espace', element: <ChoixEspace /> },
      { path: '/creer-organisation', element: <CreerOrganisation /> },
      { path: '/i/:code', element: <Invitation /> },
      { path: '/a/:token', element: <PageAction /> },

      // Documents imprimables (connecté, sans coquille)
      {
        element: <RequireAuth />,
        children: [
          { path: '/imprimer/emargement/:creneauId', element: <Emargement /> },
          { path: '/imprimer/emargement/evenement/:evenementId', element: <Emargement /> },
          { path: '/imprimer/attestation/:userId', element: <Attestation /> },
          { path: '/imprimer/autorisation/:userId', element: <AutorisationModele /> },
        ],
      },

      // Espaces connectés
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppShell />,
            children: [
              { path: '/notifications', element: <Notifications /> },
              { path: '/compte', element: <Compte /> },
              {
                element: <RequireAuth role="organisateur" />,
                children: [
                  { path: '/org', element: <OrgDashboard /> },
                  { path: '/org/evenements', element: <OrgEvenements /> },
                  { path: '/org/evenements/nouveau', element: <EvenementEditeur /> },
                  { path: '/org/evenements/:id', element: <EvenementDetail /> },
                  { path: '/org/evenements/:id/modifier', element: <EvenementEditeur /> },
                  { path: '/org/creneaux/:id', element: <CreneauDetail /> },
                  { path: '/org/planning', element: <OrgPlanning /> },
                  { path: '/org/benevoles', element: <OrgBenevoles /> },
                  { path: '/org/benevoles/import', element: <OrgImport /> },
                  { path: '/org/benevoles/:id', element: <BenevoleDetail /> },
                  { path: '/org/invitations', element: <OrgInvitations /> },
                  { path: '/org/documents', element: <OrgDocuments /> },
                  { path: '/org/impact', element: <OrgImpact /> },
                  { path: '/org/parametres/poles', element: <ParamPoles /> },
                  { path: '/org/parametres/notice', element: <ParamNotice /> },
                  { path: '/org/parametres/abonnement', element: <ParamAbonnement /> },
                  { path: '/org/parametres/audit', element: <ParamAudit /> },
                ],
              },
              {
                element: <RequireAuth role="chef_pole" />,
                children: [
                  { path: '/pole', element: <JourJ /> },
                  { path: '/pole/equipe', element: <MonPole /> },
                  { path: '/pole/alertes', element: <AlertesPole /> },
                  { path: '/pole/creneaux/:id', element: <CreneauDetail /> },
                ],
              },
              {
                element: <RequireAuth role="benevole" />,
                children: [
                  { path: '/benevole', element: <BenevoleAccueil /> },
                  { path: '/benevole/creneaux', element: <BenevoleCreneaux /> },
                  { path: '/benevole/planning', element: <BenevolePlanning /> },
                  { path: '/benevole/profil', element: <BenevoleProfil /> },
                  { path: '/benevole/scan', element: <BenevoleScan /> },
                  { path: '/benevole/satisfaction/:id', element: <Satisfaction /> },
                ],
              },
              {
                element: <RequireAuth role="observateur" />,
                children: [{ path: '/observateur', element: <Observateur /> }],
              },
            ],
          },
        ],
      },
      { path: '*', element: <Introuvable /> },
    ],
  },
];
