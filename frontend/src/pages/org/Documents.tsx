import { useState } from 'react';
import { Link } from 'react-router';
import { Download, FileText, Printer } from 'lucide-react';
import { LIBELLE_STATUT, byId, creneauxDeLEvenement, membresBenevoles } from '../../domain/rules';
import { fmtCreneau, fmtDateCourte, fmtHeure, nomComplet } from '../../domain/format';
import { audit } from '../../domain/actions';
import { useAuth } from '../../app/store';
import { Button, ButtonLink, Card, PageHeader, SectionTitle, Select } from '../../ui/kit';
import { telechargerCsv, telechargerJson } from '../../utils/download';

/** EF-09 (exports, journalisés) et EF-27 (feuilles d'émargement, attestations). */
export const OrgDocuments = () => {
  const { state, org, me, update, toast } = useAuth();
  const evenements = state.evenements.filter((e) => e.orgId === org.id && e.statut !== 'brouillon');
  const [evenementId, setEvenementId] = useState(evenements[0]?.id ?? '');
  const [benevoleId, setBenevoleId] = useState('');
  const membres = membresBenevoles(state, org.id).sort((a, b) => a.prenom.localeCompare(b.prenom));
  const evIds = new Set(evenements.map((e) => e.id));
  const creneauxOrg = state.creneaux.filter((c) => evIds.has(c.evenementId));
  const crIds = new Set(creneauxOrg.map((c) => c.id));
  const aff = state.affectations.filter((a) => crIds.has(a.creneauId));

  const journaliser = (quoi: string, lignes: number) => {
    update((d) => audit(d, org.id, me.id, 'Export', `${quoi} · ${lignes} lignes`));
    toast('Export téléchargé (action enregistrée dans le journal)');
  };

  const exports = [
    {
      titre: 'Bénévoles',
      detail: 'Coordonnées, pôle, compétences validées',
      run: () => {
        telechargerCsv('benevoles.csv', ['Prénom', 'Nom', 'Email', 'Mobile', 'Majeur'], membres.map((u) => [u.prenom, u.nom, u.email, u.mobile, u.majeur ? 'oui' : 'non']));
        journaliser('Bénévoles', membres.length);
      },
    },
    {
      titre: 'Affectations',
      detail: 'Qui est inscrit sur quel créneau, avec son statut',
      run: () => {
        telechargerCsv(
          'affectations.csv',
          ['Événement', 'Pôle', 'Poste', 'Début', 'Fin', 'Bénévole', 'Statut', 'Source'],
          aff.map((a) => {
            const c = byId(state.creneaux, a.creneauId)!;
            const u = byId(state.users, a.benevoleId)!;
            return [byId(state.evenements, c.evenementId)?.titre, byId(state.poles, c.poleId)?.nom, c.poste, c.debut, c.fin, nomComplet(u), LIBELLE_STATUT[a.statut], a.source];
          }),
        );
        journaliser('Affectations', aff.length);
      },
    },
    {
      titre: 'Présences',
      detail: 'Pointages d’arrivée et de départ, absences',
      run: () => {
        const p = aff.filter((a) => a.statut === 'presente' || a.statut === 'absente');
        telechargerCsv(
          'presences.csv',
          ['Événement', 'Pôle', 'Date', 'Bénévole', 'Statut', 'Arrivée', 'Départ'],
          p.map((a) => {
            const c = byId(state.creneaux, a.creneauId)!;
            return [byId(state.evenements, c.evenementId)?.titre, byId(state.poles, c.poleId)?.nom, fmtDateCourte(c.debut), nomComplet(byId(state.users, a.benevoleId)!), LIBELLE_STATUT[a.statut], a.arriveeLe && fmtHeure(a.arriveeLe), a.departLe && fmtHeure(a.departLe)];
          }),
        );
        journaliser('Présences', p.length);
      },
    },
    {
      titre: 'Export complet (JSON)',
      detail: 'Réversibilité : toutes les données de l’organisation',
      run: () => {
        telechargerJson('export-complet.json', {
          organisation: org,
          poles: state.poles.filter((p) => p.orgId === org.id),
          competences: state.competences.filter((c) => c.orgId === org.id),
          evenements,
          creneaux: creneauxOrg,
          affectations: aff,
          benevoles: membres,
        });
        journaliser('Export complet', aff.length);
      },
    },
  ];

  return (
    <>
      <PageHeader title="Documents et exports" subtitle="Exports réservés aux organisateurs, enregistrés dans le journal d'audit." />
      <SectionTitle>Exports Excel (CSV)</SectionTitle>
      <div className="grid gap-3 sm:grid-cols-2">
        {exports.map((e) => (
          <Card key={e.titre} className="flex items-center justify-between gap-3 p-5">
            <div>
              <p className="font-display font-bold">{e.titre}</p>
              <p className="text-sm text-slate-600">{e.detail}</p>
            </div>
            <Button variant="secondary" onClick={e.run} aria-label={`Exporter ${e.titre}`}>
              <Download className="h-4 w-4" />
            </Button>
          </Card>
        ))}
      </div>

      <SectionTitle>Feuilles d'émargement</SectionTitle>
      <Card className="p-5">
        <p className="text-sm text-slate-600">Une feuille par créneau, aux couleurs de l'association. Elle sert aussi de repli sans réseau le jour J.</p>
        <Select className="mt-3 max-w-md" value={evenementId} onChange={(e) => setEvenementId(e.target.value)} aria-label="Événement">
          {evenements.map((e) => (
            <option key={e.id} value={e.id}>
              {e.titre}
            </option>
          ))}
        </Select>
        <div className="mt-3 divide-y divide-slate-100">
          {creneauxDeLEvenement(state, evenementId).map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span>
                <b>{byId(state.poles, c.poleId)?.nom}</b> · {c.poste} · {fmtCreneau(c.debut, c.fin)}
              </span>
              <Link to={`/imprimer/emargement/${c.id}`} target="_blank" className="inline-flex items-center gap-1 font-bold text-brand-dark">
                <Printer className="h-4 w-4" /> Imprimer
              </Link>
            </div>
          ))}
        </div>
        {evenementId && (
          <ButtonLink to={`/imprimer/emargement/evenement/${evenementId}`} target="_blank" variant="secondary" className="mt-3">
            <Printer className="h-4 w-4" /> Toutes les feuilles de l'événement
          </ButtonLink>
        )}
      </Card>

      <SectionTitle>Attestations d'activité</SectionTitle>
      <Card className="flex flex-wrap items-end gap-3 p-5">
        <p className="w-full text-sm text-slate-600">
          Attestation nominative à partir des heures pointées : elle aide le bénévole à déclarer ses heures au Compte d'Engagement Citoyen.
        </p>
        <Select className="max-w-md" value={benevoleId} onChange={(e) => setBenevoleId(e.target.value)} aria-label="Bénévole">
          <option value="">Choisir un bénévole</option>
          {membres.map((u) => (
            <option key={u.id} value={u.id}>
              {nomComplet(u)}
            </option>
          ))}
        </Select>
        <ButtonLink to={benevoleId ? `/imprimer/attestation/${benevoleId}` : '#'} target="_blank" aria-disabled={!benevoleId} className={!benevoleId ? 'pointer-events-none opacity-50' : ''}>
          <FileText className="h-4 w-4" /> Générer l'attestation
        </ButtonLink>
      </Card>
    </>
  );
};
