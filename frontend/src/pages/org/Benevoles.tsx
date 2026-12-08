import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Download, Search, Upload } from 'lucide-react';
import { affectationsDe, byId, heuresRealisees, membresBenevoles, poleDuBenevole } from '../../domain/rules';
import { fmtDateCourte, nomComplet } from '../../domain/format';
import { audit } from '../../domain/actions';
import { useAuth } from '../../app/store';
import { Avatar, Badge, Button, ButtonLink, EmptyState, Input, PageHeader, Select, Table } from '../../ui/kit';
import { telechargerCsv } from '../../utils/download';

export const OrgBenevoles = () => {
  const { state, org, me, update, toast } = useAuth();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const poleId = params.get('pole') ?? '';
  const filtre = params.get('filtre') ?? '';
  const competenceId = params.get('competence') ?? '';

  const liste = useMemo(() => {
    const s = q.trim().toLowerCase();
    return membresBenevoles(state, org.id)
      .filter((u) => !s || `${u.prenom} ${u.nom} ${u.email ?? ''} ${u.mobile ?? ''}`.toLowerCase().includes(s))
      .filter((u) => !poleId || poleDuBenevole(state, u.id, org.id) === poleId)
      .filter((u) => !competenceId || u.competences.some((c) => c.competenceId === competenceId && c.statut === 'validee'))
      .filter((u) =>
        filtre === 'a_valider'
          ? u.competences.some((c) => c.statut === 'en_attente') || u.autorisationParentale?.statut === 'en_attente'
          : filtre === 'mineurs'
            ? !u.majeur
            : true,
      )
      .sort((a, b) => a.prenom.localeCompare(b.prenom));
  }, [state, org.id, q, poleId, competenceId, filtre]);

  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  };

  const exporter = () => {
    telechargerCsv(
      `benevoles-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Prénom', 'Nom', 'Email', 'Mobile', 'Majeur', 'Pôle', 'Compétences validées', 'Heures réalisées', 'Inscrit le'],
      liste.map((u) => [
        u.prenom,
        u.nom,
        u.email,
        u.mobile,
        u.majeur ? 'oui' : 'non',
        byId(state.poles, poleDuBenevole(state, u.id, org.id))?.nom,
        u.competences.filter((c) => c.statut === 'validee').map((c) => byId(state.competences, c.competenceId)?.nom).join(', '),
        heuresRealisees(state, u.id).toFixed(1),
        fmtDateCourte(u.creeLe),
      ]),
    );
    update((d) => audit(d, org.id, me.id, 'Export bénévoles', `CSV · ${liste.length} lignes`));
    toast('Export téléchargé (action enregistrée dans le journal)');
  };

  return (
    <>
      <PageHeader
        title="Bénévoles"
        subtitle={`${membresBenevoles(state, org.id).length} membres`}
        actions={
          <>
            <ButtonLink to="/org/benevoles/import" variant="secondary">
              <Upload className="h-4 w-4" /> Importer
            </ButtonLink>
            <Button variant="secondary" onClick={exporter}>
              <Download className="h-4 w-4" /> Exporter
            </Button>
          </>
        }
      />
      <div className="mb-5 grid gap-3 md:grid-cols-[1fr_180px_200px_200px]">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, email ou téléphone" className="pl-10" aria-label="Rechercher" />
        </div>
        <Select value={poleId} onChange={(e) => set('pole', e.target.value)} aria-label="Pôle">
          <option value="">Tous les pôles</option>
          {state.poles.filter((p) => p.orgId === org.id).map((p) => (
            <option key={p.id} value={p.id}>
              {p.nom}
            </option>
          ))}
        </Select>
        <Select value={competenceId} onChange={(e) => set('competence', e.target.value)} aria-label="Compétence">
          <option value="">Toutes compétences</option>
          {state.competences.filter((c) => c.orgId === org.id).map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
            </option>
          ))}
        </Select>
        <Select value={filtre} onChange={(e) => set('filtre', e.target.value)} aria-label="Filtre">
          <option value="">Tous</option>
          <option value="a_valider">À valider</option>
          <option value="mineurs">Mineurs</option>
        </Select>
      </div>
      {liste.length === 0 ? (
        <EmptyState title="Aucun bénévole ne correspond" />
      ) : (
        <Table>
          <thead>
            <tr>
              <th>Bénévole</th>
              <th>Pôle</th>
              <th>Compétences</th>
              <th>Créneaux</th>
              <th>Heures</th>
              <th>À valider</th>
            </tr>
          </thead>
          <tbody>
            {liste.map((u) => {
              const enAttente = u.competences.filter((c) => c.statut === 'en_attente').length + (u.autorisationParentale?.statut === 'en_attente' ? 1 : 0);
              return (
                <tr key={u.id} className="hover:bg-surface">
                  <td>
                    <Link to={`/org/benevoles/${u.id}`} className="flex items-center gap-3 font-display font-bold hover:underline">
                      <Avatar prenom={u.prenom} nom={u.nom} url={u.avatarUrl} size={34} />
                      <span>
                        {nomComplet(u)}
                        {!u.majeur && <Badge tone="amber" className="ml-2">Mineur</Badge>}
                        <span className="block text-xs font-normal text-slate-500">{u.mobile ?? u.email}</span>
                      </span>
                    </Link>
                  </td>
                  <td>{byId(state.poles, poleDuBenevole(state, u.id, org.id))?.nom ?? '—'}</td>
                  <td className="max-w-56">
                    <div className="flex flex-wrap gap-1">
                      {u.competences
                        .filter((c) => c.statut === 'validee')
                        .map((c) => (
                          <Badge key={c.competenceId} tone="green">
                            {byId(state.competences, c.competenceId)?.nom}
                          </Badge>
                        ))}
                    </div>
                  </td>
                  <td className="tabular-nums">{affectationsDe(state, u.id).length}</td>
                  <td className="tabular-nums">{heuresRealisees(state, u.id).toFixed(1)} h</td>
                  <td>{enAttente > 0 && <Badge tone="amber">{enAttente}</Badge>}</td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </>
  );
};
