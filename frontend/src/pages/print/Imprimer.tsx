import { useState, type ReactNode } from 'react';
import { Navigate, useParams } from 'react-router';
import { Printer } from 'lucide-react';
import type { Creneau, Organisation } from '../../domain/types';
import { affectationsDe, byId, creneauxDeLEvenement, membershipsDe, occupe } from '../../domain/rules';
import { TEMPS, dureeHeures, fmtCreneau, fmtDateCourte, fmtHeure, nomComplet, toIso, toMs } from '../../domain/format';
import { useStore } from '../../app/store';
import { Button } from '../../ui/kit';
import { asset } from '../../utils/asset';

/**
 * Documents imprimables « aux couleurs de l'organisation » (EF-27). V1 : impression
 * navigateur (Enregistrer en PDF). En production, PDF générés côté serveur.
 */
const Page = ({ org, titre, children }: { org?: Organisation; titre: string; children: ReactNode }) => (
  <section className="print-page mx-auto mb-8 max-w-[800px] bg-white p-10 shadow-sm print:mb-0 print:p-0 print:shadow-none">
    <header className="mb-6 flex items-center justify-between border-b-2 border-brand pb-4">
      <div className="flex items-center gap-3">
        {org?.logoUrl ? <img src={org.logoUrl} alt="" className="h-12 w-12 object-contain" /> : <img src={asset('images/ICONE.png')} alt="" className="h-12 w-12" />}
        <div>
          <p className="font-display text-lg font-black">{org?.nom}</p>
          {org?.rna && <p className="text-xs text-slate-500">RNA {org.rna}</p>}
        </div>
      </div>
      <p className="font-display text-sm font-extrabold uppercase tracking-wider text-brand-dark">{titre}</p>
    </header>
    {children}
    <footer className="mt-8 text-xs text-slate-400">Généré avec BNEVO le {fmtDateCourte(new Date().toISOString())}</footer>
  </section>
);

const Barre = () => (
  <div className="no-print sticky top-0 z-10 mb-6 flex justify-center gap-2 bg-surface py-3">
    <Button onClick={() => window.print()}>
      <Printer className="h-4 w-4" /> Imprimer ou enregistrer en PDF
    </Button>
  </div>
);

const FeuilleCreneau = ({ c }: { c: Creneau }) => {
  const { state } = useStore();
  const ev = byId(state.evenements, c.evenementId)!;
  const org = byId(state.organisations, ev.orgId);
  const pole = byId(state.poles, c.poleId);
  const lignes = state.affectations.filter((a) => a.creneauId === c.id && (occupe(a) || a.statut === 'absente'));
  const vides = Math.max(3, c.effectifMax - lignes.length);
  return (
    <Page org={org} titre="Feuille d'émargement">
      <h1 className="font-display text-2xl font-black">{ev.titre}</h1>
      <p className="mt-1 text-slate-700">
        Pôle {pole?.nom} · {c.poste} · {fmtCreneau(c.debut, c.fin)} · {ev.lieu}
      </p>
      <table className="mt-6 w-full border-collapse text-sm [&_td]:border [&_td]:border-slate-300 [&_td]:px-3 [&_td]:py-3 [&_th]:border [&_th]:border-slate-300 [&_th]:bg-brand-soft [&_th]:px-3 [&_th]:py-2 [&_th]:text-left">
        <thead>
          <tr>
            <th>Bénévole</th>
            <th className="w-24">Arrivée</th>
            <th className="w-24">Départ</th>
            <th className="w-48">Signature</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((a) => {
            const u = byId(state.users, a.benevoleId)!;
            return (
              <tr key={a.id}>
                <td>{nomComplet(u)}</td>
                <td>{a.arriveeLe ? fmtHeure(a.arriveeLe) : ''}</td>
                <td>{a.departLe ? fmtHeure(a.departLe) : ''}</td>
                <td />
              </tr>
            );
          })}
          {Array.from({ length: vides }, (_, i) => (
            <tr key={`v${i}`}>
              <td>&nbsp;</td>
              <td />
              <td />
              <td />
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-6 text-sm">Chef de pôle : ______________________ · Signature : ______________________</p>
    </Page>
  );
};

export const Emargement = () => {
  const { creneauId, evenementId } = useParams();
  const { state } = useStore();
  const creneaux = evenementId ? creneauxDeLEvenement(state, evenementId) : [byId(state.creneaux, creneauId)].filter((c): c is Creneau => !!c);
  if (!creneaux.length) return <Navigate to="/" replace />;
  return (
    <div className="min-h-screen bg-surface py-4 print:bg-white print:py-0">
      <Barre />
      {creneaux.map((c) => (
        <FeuilleCreneau key={c.id} c={c} />
      ))}
    </div>
  );
};

export const Attestation = () => {
  const { userId } = useParams();
  const { state, membership } = useStore();
  const u = byId(state.users, userId);
  const annee = new Date().getFullYear();
  const [du, setDu] = useState(`${annee - 1}-01-01`);
  const [au, setAu] = useState(new Date().toISOString().slice(0, 10));
  if (!u) return <Navigate to="/" replace />;
  const orgId = membership?.orgId ?? membershipsDe(state, u.id)[0]?.orgId;
  const org = byId(state.organisations, orgId);
  const debut = toMs(du);
  const fin = toMs(au) + TEMPS.DAY;
  const lignes = affectationsDe(state, u.id).filter(({ a, c }) => a.statut === 'presente' && byId(state.evenements, c.evenementId)?.orgId === orgId && toMs(c.debut) >= debut && toMs(c.debut) < fin);
  const heures = lignes.reduce((h, { a, c }) => h + dureeHeures(a.arriveeLe ?? c.debut, a.departLe ?? c.fin), 0);
  return (
    <div className="min-h-screen bg-surface py-4 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-2 flex max-w-[800px] flex-wrap items-center justify-center gap-2 px-4 text-sm">
        Période du <input type="date" value={du} onChange={(e) => setDu(e.target.value)} className="rounded-lg border px-2 py-1" aria-label="Début de période" /> au{' '}
        <input type="date" value={au} onChange={(e) => setAu(e.target.value)} className="rounded-lg border px-2 py-1" aria-label="Fin de période" />
      </div>
      <Barre />
      <Page org={org} titre="Attestation d'activité bénévole">
        <p className="leading-relaxed">
          L'association <b>{org?.nom}</b> atteste que <b>{nomComplet(u)}</b> a participé bénévolement à ses activités du {fmtDateCourte(new Date(debut).toISOString())} au{' '}
          {fmtDateCourte(toIso(fin - TEMPS.DAY))}, pour un total de <b>{heures.toFixed(1)} heures</b> pointées.
        </p>
        <table className="mt-6 w-full border-collapse text-sm [&_td]:border [&_td]:border-slate-300 [&_td]:px-3 [&_td]:py-2 [&_th]:border [&_th]:border-slate-300 [&_th]:bg-brand-soft [&_th]:px-3 [&_th]:py-2 [&_th]:text-left">
          <thead>
            <tr>
              <th>Date</th>
              <th>Événement</th>
              <th>Mission</th>
              <th className="w-20">Heures</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map(({ a, c }) => (
              <tr key={a.id}>
                <td>{fmtDateCourte(c.debut)}</td>
                <td>{byId(state.evenements, c.evenementId)?.titre}</td>
                <td>
                  {byId(state.poles, c.poleId)?.nom} · {c.poste}
                </td>
                <td className="tabular-nums">{dureeHeures(a.arriveeLe ?? c.debut, a.departLe ?? c.fin).toFixed(1)}</td>
              </tr>
            ))}
            {lignes.length === 0 && (
              <tr>
                <td colSpan={4}>Aucune présence pointée sur la période.</td>
              </tr>
            )}
          </tbody>
        </table>
        <p className="mt-6 text-sm text-slate-600">
          Cette attestation peut accompagner la déclaration des heures au Compte d'Engagement Citoyen (bénévoles dirigeants ou encadrants : 200 heures par an dont 100 dans une
          même association).
        </p>
        <p className="mt-10">Fait le {fmtDateCourte(new Date().toISOString())}, pour l'association : ______________________</p>
      </Page>
    </div>
  );
};

export const AutorisationModele = () => {
  const { userId } = useParams();
  const { state } = useStore();
  const u = byId(state.users, userId);
  const org = byId(state.organisations, u ? membershipsDe(state, u.id)[0]?.orgId : undefined);
  return (
    <div className="min-h-screen bg-surface py-4 print:bg-white print:py-0">
      <Barre />
      <Page org={org} titre="Autorisation parentale">
        <div className="space-y-5 leading-relaxed">
          <p>Je soussigné(e) ______________________________________, titulaire de l'autorité parentale,</p>
          <p>
            autorise <b>{u ? nomComplet(u) : '______________________'}</b> à participer en tant que bénévole aux activités de l'association <b>{org?.nom}</b>, sur les postes
            ouverts aux mineurs.
          </p>
          <p>Téléphone du parent : ______________________</p>
          <p>Fait à ______________________, le ____ / ____ / ________</p>
          <p className="pt-10">Signature :</p>
        </div>
      </Page>
    </div>
  );
};
