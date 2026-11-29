import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, CheckCircle2, Download, Upload } from 'lucide-react';
import { uid } from '../../domain/format';
import { audit, creerBenevole } from '../../domain/actions';
import { useAuth } from '../../app/store';
import { Badge, Button, ButtonLink, Callout, Card, PageHeader, Select, Table } from '../../ui/kit';
import { lireFichier, parseCsv, telechargerCsv } from '../../utils/download';

const CHAMPS = [
  { id: 'prenom', label: 'Prénom', requis: true, alias: ['prenom', 'prénom', 'first name', 'firstname'] },
  { id: 'nom', label: 'Nom', requis: true, alias: ['nom', 'last name', 'lastname', 'nom de famille'] },
  { id: 'email', label: 'Email', requis: false, alias: ['email', 'e-mail', 'mail', 'courriel'] },
  { id: 'mobile', label: 'Mobile', requis: false, alias: ['mobile', 'téléphone', 'telephone', 'portable', 'tel'] },
  { id: 'majeur', label: 'Majeur (oui/non)', requis: false, alias: ['majeur', 'adulte', '18 ans'] },
  { id: 'pole', label: 'Pôle', requis: false, alias: ['pole', 'pôle', 'equipe', 'équipe'] },
] as const;
type Champ = (typeof CHAMPS)[number]['id'];

const norm = (s: string) => s.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const normTel = (s?: string) => (s ?? '').replace(/\D/g, '').replace(/^33/, '0');

/** EF-08 : import Excel/CSV avec modèle, correspondance des colonnes, doublons et rapport d'erreurs. */
export const OrgImport = () => {
  const { state, org, me, update, toast } = useAuth();
  const [lignes, setLignes] = useState<string[][]>();
  const [fichier, setFichier] = useState('');
  const [mapping, setMapping] = useState<Record<Champ, number>>({} as Record<Champ, number>);
  const [rapport, setRapport] = useState<{ crees: number; ignores: number }>();
  const poles = state.poles.filter((p) => p.orgId === org.id);

  const entetes = lignes?.[0] ?? [];
  const donnees = lignes?.slice(1) ?? [];

  const analyse = useMemo(() => {
    const emails = new Set(state.users.map((u) => u.email?.toLowerCase()).filter(Boolean));
    const tels = new Set(state.users.map((u) => normTel(u.mobile)).filter(Boolean));
    const vus = new Set<string>();
    return donnees.map((l, i) => {
      const get = (c: Champ) => (mapping[c] !== undefined && mapping[c] >= 0 ? (l[mapping[c]] ?? '').trim() : '');
      const r = { ligne: i + 2, prenom: get('prenom'), nom: get('nom'), email: get('email'), mobile: get('mobile'), majeur: get('majeur'), pole: get('pole') };
      const erreurs: string[] = [];
      if (!r.prenom || !r.nom) erreurs.push('Prénom ou nom manquant');
      if (!r.email && !r.mobile) erreurs.push('Ni email ni mobile');
      if (r.email && !/^\S+@\S+\.\S+$/.test(r.email)) erreurs.push('Email invalide');
      if (r.mobile && normTel(r.mobile).length !== 10) erreurs.push('Mobile invalide');
      const cle = r.email.toLowerCase() || normTel(r.mobile);
      const doublon = (r.email && emails.has(r.email.toLowerCase())) || (r.mobile && tels.has(normTel(r.mobile))) ? 'existant' : vus.has(cle) ? 'fichier' : undefined;
      if (cle) vus.add(cle);
      const poleId = poles.find((p) => norm(p.nom) === norm(r.pole))?.id;
      return { ...r, erreurs, doublon, poleId };
    });
  }, [donnees, mapping, state.users, poles]);

  const valides = analyse.filter((r) => !r.erreurs.length && !r.doublon);
  const requisOk = CHAMPS.filter((c) => c.requis).every((c) => mapping[c.id] !== undefined && mapping[c.id] >= 0);

  const charger = async (f: File) => {
    const t0 = performance.now();
    const l = parseCsv(await lireFichier(f));
    setFichier(f.name);
    setLignes(l);
    setRapport(undefined);
    const m = {} as Record<Champ, number>;
    CHAMPS.forEach((c) => {
      m[c.id] = (l[0] ?? []).findIndex((h) => (c.alias as readonly string[]).includes(norm(h)) || norm(h) === norm(c.label));
    });
    setMapping(m);
    console.info(`Analyse de ${l.length} lignes en ${Math.round(performance.now() - t0)} ms`);
  };

  const importer = () => {
    update((d) => {
      valides.forEach((r) => {
        const u = creerBenevole(d, { prenom: r.prenom, nom: r.nom, email: r.email, mobile: r.mobile, majeur: !/^(non|no|n|0|false)$/i.test(r.majeur) });
        d.memberships.push({ id: uid('mem'), userId: u.id, orgId: org.id, role: 'benevole', poleId: r.poleId });
      });
      audit(d, org.id, me.id, 'Import bénévoles', fichier, undefined, `${valides.length} créés, ${analyse.length - valides.length} ignorés`);
    });
    setRapport({ crees: valides.length, ignores: analyse.length - valides.length });
    toast(`${valides.length} bénévoles importés. Un message d'information leur est envoyé.`);
  };

  return (
    <>
      <PageHeader
        back={
          <Link to="/org/benevoles" className="mb-2 inline-flex items-center gap-1 text-sm font-bold text-slate-600">
            <ArrowLeft className="h-4 w-4" /> Bénévoles
          </Link>
        }
        title="Importer des bénévoles"
        subtitle="Fichier CSV (export Excel « CSV UTF-8 »). Chaque personne importée reçoit un message d'information."
      />

      {rapport ? (
        <Card className="p-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-brand" />
          <p className="mt-3 font-display text-2xl font-black">{rapport.crees} bénévoles importés</p>
          {rapport.ignores > 0 && <p className="mt-1 text-slate-600">{rapport.ignores} ligne(s) ignorée(s) : erreurs ou doublons.</p>}
          <div className="mt-5 flex justify-center gap-2">
            <ButtonLink to="/org/benevoles">Voir l'annuaire</ButtonLink>
            <Button variant="secondary" onClick={() => { setLignes(undefined); setRapport(undefined); }}>
              Importer un autre fichier
            </Button>
          </div>
        </Card>
      ) : (
        <>
          <Card className="flex flex-wrap items-center justify-between gap-4 p-6">
            <div>
              <p className="font-display font-bold">1 · Choisissez votre fichier</p>
              <p className="text-sm text-slate-600">{fichier ? `${fichier} · ${donnees.length} lignes` : 'Utilisez notre modèle pour aller plus vite.'}</p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                onClick={() =>
                  telechargerCsv('modele-import-bnevo.csv', ['Prénom', 'Nom', 'Email', 'Mobile', 'Majeur', 'Pôle'], [['Camille', 'Durand', 'camille@exemple.fr', '06 11 22 33 44', 'oui', poles[0]?.nom ?? '']])
                }
              >
                <Download className="h-4 w-4" /> Modèle
              </Button>
              <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-brand px-4 font-display text-sm font-bold text-white hover:bg-brand-dark">
                <Upload className="h-4 w-4" /> Choisir un fichier
                <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => e.target.files?.[0] && charger(e.target.files[0])} />
              </label>
            </div>
          </Card>

          {lignes && (
            <>
              <Card className="mt-4 p-6">
                <p className="font-display font-bold">2 · Correspondance des colonnes</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {CHAMPS.map((c) => (
                    <label key={c.id} className="text-sm">
                      <span className="mb-1 block font-bold">
                        {c.label}
                        {c.requis && ' *'}
                      </span>
                      <Select value={mapping[c.id] ?? -1} onChange={(e) => setMapping({ ...mapping, [c.id]: Number(e.target.value) })}>
                        <option value={-1}>— Ignorer —</option>
                        {entetes.map((h, i) => (
                          <option key={i} value={i}>
                            {h || `Colonne ${i + 1}`}
                          </option>
                        ))}
                      </Select>
                    </label>
                  ))}
                </div>
              </Card>

              {requisOk && (
                <>
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                    <p className="font-display font-bold">3 · Vérification</p>
                    <div className="flex flex-wrap gap-2">
                      <Badge tone="green">{valides.length} prêts</Badge>
                      <Badge tone="amber">{analyse.filter((r) => r.doublon).length} doublons</Badge>
                      <Badge tone="red">{analyse.filter((r) => r.erreurs.length).length} erreurs</Badge>
                    </div>
                  </div>
                  <div className="mt-3">
                    <Table>
                      <thead>
                        <tr>
                          <th>Ligne</th>
                          <th>Nom</th>
                          <th>Contact</th>
                          <th>Pôle</th>
                          <th>Résultat</th>
                        </tr>
                      </thead>
                      <tbody>
                        {analyse.slice(0, 200).map((r) => (
                          <tr key={r.ligne}>
                            <td className="tabular-nums text-slate-500">{r.ligne}</td>
                            <td>
                              {r.prenom} {r.nom}
                            </td>
                            <td className="text-slate-600">{r.email || r.mobile}</td>
                            <td>{r.pole && (r.poleId ? r.pole : <span className="text-amber-700">{r.pole} (inconnu)</span>)}</td>
                            <td>
                              {r.erreurs.length ? (
                                <Badge tone="red">{r.erreurs.join(', ')}</Badge>
                              ) : r.doublon ? (
                                <Badge tone="amber">{r.doublon === 'existant' ? 'Déjà dans BNEVO' : 'En double dans le fichier'}</Badge>
                              ) : (
                                <Badge tone="green">OK</Badge>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </div>
                  {analyse.length > 200 && <p className="mt-2 text-sm text-slate-500">Aperçu limité aux 200 premières lignes.</p>}
                  <div className="mt-4 flex justify-end">
                    <Button size="lg" disabled={!valides.length} onClick={importer}>
                      Importer {valides.length} bénévole{valides.length > 1 ? 's' : ''}
                    </Button>
                  </div>
                </>
              )}
              {!requisOk && <Callout tone="amber" title="Associez au moins le prénom et le nom" />}
            </>
          )}
        </>
      )}
    </>
  );
};
