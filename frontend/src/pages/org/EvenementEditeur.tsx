import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { MapPin, Paperclip, Plus, Trash2 } from 'lucide-react';
import type { Creneau, Evenement, PointAction } from '../../domain/types';
import { byId, creneauxDeLEvenement } from '../../domain/rules';
import { TEMPS, fmtTaille, fromInputDateTime, toInputDateTime, toIso, toMs, uid } from '../../domain/format';
import { enregistrerEvenement } from '../../domain/actions';
import { useAuth } from '../../app/store';
import { LIBELLE_STATUT_EVENEMENT } from '../../components/domain';
import { MapView } from '../../components/MapView';
import { Badge, Button, Callout, Card, Field, Input, Modal, PageHeader, RadioCards, Select, SectionTitle, Textarea } from '../../ui/kit';

const MAX_DOC = 20 * 1024 * 1024;

const dansDeuxSemaines = (heure: number) => {
  const d = new Date(Date.now() + 14 * TEMPS.DAY);
  d.setHours(heure, 0, 0, 0);
  return d.toISOString();
};

/** EF-10 / EF-11 : informations, statut, documents, points de la carte, créneaux par pôle. */
export const EvenementEditeur = () => {
  const { id } = useParams();
  const { state, org, me, update, toast } = useAuth();
  const navigate = useNavigate();
  const existant = byId(state.evenements, id);
  const poles = state.poles.filter((p) => p.orgId === org.id);
  const competences = state.competences.filter((c) => c.orgId === org.id);

  const [ev, setEv] = useState<Evenement>(
    () =>
      existant ? structuredClone(existant) : {
        id: uid('evt'),
        orgId: org.id,
        titre: '',
        description: '',
        lieu: '',
        debut: dansDeuxSemaines(9),
        fin: dansDeuxSemaines(18),
        statut: 'brouillon',
        modeInscription: 'libre',
        avantages: [],
        documents: [],
        points: [],
        creeLe: new Date().toISOString(),
      },
  );
  const [creneaux, setCreneaux] = useState<Creneau[]>(() => (existant ? structuredClone(creneauxDeLEvenement(state, existant.id)) : []));
  const [avantage, setAvantage] = useState('');
  const [point, setPoint] = useState<PointAction>();
  const [erreurs, setErreurs] = useState<string[]>([]);

  const majCreneau = (i: number, patch: Partial<Creneau>) => setCreneaux(creneaux.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const ajouterCreneau = () => {
    const dernier = creneaux[creneaux.length - 1];
    setCreneaux([
      ...creneaux,
      {
        id: uid('cre'),
        evenementId: ev.id,
        poleId: dernier?.poleId ?? poles[0]?.id ?? '',
        poste: dernier?.poste ?? '',
        debut: dernier?.fin ?? ev.debut,
        fin: dernier ? toIso(toMs(dernier.fin) + 3 * TEMPS.HOUR) : toIso(toMs(ev.debut) + 3 * TEMPS.HOUR),
        effectifMin: dernier?.effectifMin ?? 2,
        effectifMax: dernier?.effectifMax ?? 4,
        competencesRequises: [],
        reserveMajeurs: false,
      },
    ]);
  };

  const enregistrer = (statut?: Evenement['statut']) => {
    const e: string[] = [];
    if (!ev.titre.trim()) e.push('Le titre est obligatoire.');
    if (!ev.lieu.trim()) e.push('Le lieu est obligatoire.');
    if (ev.fin <= ev.debut) e.push('La fin doit être après le début.');
    creneaux.forEach((c, i) => {
      if (!c.poste.trim()) e.push(`Créneau ${i + 1} : intitulé du poste manquant.`);
      if (c.fin <= c.debut) e.push(`Créneau ${i + 1} : la fin doit être après le début.`);
      if (c.effectifMin > c.effectifMax) e.push(`Créneau ${i + 1} : le minimum dépasse le maximum.`);
    });
    if (statut === 'publie' && !creneaux.length) e.push('Ajoutez au moins un créneau avant de publier.');
    setErreurs(e);
    if (e.length) return window.scrollTo({ top: 0, behavior: 'smooth' });
    const final = { ...ev, statut: statut ?? ev.statut };
    update((d) => enregistrerEvenement(d, me.id, final, creneaux));
    toast(statut === 'publie' ? 'Événement publié' : 'Événement enregistré');
    navigate(`/org/evenements/${ev.id}`);
  };

  return (
    <>
      <PageHeader
        title={existant ? 'Modifier l’événement' : 'Nouvel événement'}
        actions={
          <>
            <Button variant="secondary" onClick={() => enregistrer()}>
              Enregistrer{ev.statut === 'brouillon' ? ' le brouillon' : ''}
            </Button>
            {ev.statut === 'brouillon' && <Button onClick={() => enregistrer('publie')}>Publier</Button>}
          </>
        }
      />
      {erreurs.length > 0 && (
        <Callout tone="red" title="À corriger avant d’enregistrer">
          <ul className="list-disc pl-5">
            {erreurs.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </Callout>
      )}

      <Card className="mt-4 space-y-4 p-6">
        <Field label="Titre">{(i) => <Input id={i} value={ev.titre} onChange={(e) => setEv({ ...ev, titre: e.target.value })} placeholder="Ex. Marché de Noël solidaire" />}</Field>
        <Field label="Description">{(i) => <Textarea id={i} rows={3} value={ev.description} onChange={(e) => setEv({ ...ev, description: e.target.value })} />}</Field>
        <Field label="Lieu">{(i) => <Input id={i} value={ev.lieu} onChange={(e) => setEv({ ...ev, lieu: e.target.value })} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Début">{(i) => <Input id={i} type="datetime-local" value={toInputDateTime(ev.debut)} onChange={(e) => e.target.value && setEv({ ...ev, debut: fromInputDateTime(e.target.value) })} />}</Field>
          <Field label="Fin">{(i) => <Input id={i} type="datetime-local" value={toInputDateTime(ev.fin)} onChange={(e) => e.target.value && setEv({ ...ev, fin: fromInputDateTime(e.target.value) })} />}</Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Statut">
            {(i) => (
              <Select id={i} value={ev.statut} onChange={(e) => setEv({ ...ev, statut: e.target.value as Evenement['statut'] })}>
                {Object.entries(LIBELLE_STATUT_EVENEMENT).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <fieldset>
          <legend className="mb-2 font-display text-sm font-bold">Mode d'inscription</legend>
          <RadioCards
            name="mode"
            columns={2}
            value={ev.modeInscription}
            onChange={(v) => setEv({ ...ev, modeInscription: v })}
            options={[
              { value: 'libre', label: 'Libre', hint: 'Le bénévole choisit son créneau' },
              { value: 'proposition', label: 'Sur proposition', hint: 'Le chef de pôle propose, le bénévole accepte' },
            ]}
          />
        </fieldset>
        <div>
          <p className="mb-2 font-display text-sm font-bold">Avantages pour les bénévoles</p>
          <div className="mb-2 flex flex-wrap gap-2">
            {ev.avantages.map((a) => (
              <button key={a} type="button" onClick={() => setEv({ ...ev, avantages: ev.avantages.filter((x) => x !== a) })} aria-label={`Retirer ${a}`}>
                <Badge tone="green">{a} ✕</Badge>
              </button>
            ))}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (avantage.trim()) setEv({ ...ev, avantages: [...ev.avantages, avantage.trim()] });
              setAvantage('');
            }}
          >
            <Input value={avantage} onChange={(e) => setAvantage(e.target.value)} placeholder="Ex. Repas offert" aria-label="Nouvel avantage" />
            <Button type="submit" variant="secondary">
              Ajouter
            </Button>
          </form>
        </div>
      </Card>

      <SectionTitle>Documents joints</SectionTitle>
      <Card className="p-6">
        {ev.documents.length > 0 && (
          <ul className="mb-3 divide-y divide-slate-100">
            {ev.documents.map((d) => (
              <li key={d.id} className="flex items-center justify-between py-2 text-sm">
                <span className="flex items-center gap-2">
                  <Paperclip className="h-4 w-4" /> {d.nom} <span className="text-slate-500">({fmtTaille(d.taille)})</span>
                </span>
                <button type="button" onClick={() => setEv({ ...ev, documents: ev.documents.filter((x) => x.id !== d.id) })} className="text-red-700" aria-label={`Supprimer ${d.nom}`}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-4 font-display text-sm font-bold hover:bg-slate-50">
          <Paperclip className="h-4 w-4" /> Joindre un document (20 Mo max.)
          <input
            type="file"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              if (f.size > MAX_DOC) return toast('Fichier trop lourd : 20 Mo maximum.', 'alerte');
              setEv({ ...ev, documents: [...ev.documents, { id: uid('doc'), nom: f.name, taille: f.size }] });
            }}
          />
        </label>
      </Card>

      <SectionTitle
        action={
          <Button variant="ghost" size="sm" onClick={() => setPoint({ id: uid('pt'), nom: '', lat: ev.points[0]?.lat ?? 43.6047, lng: ev.points[0]?.lng ?? 1.4442 })}>
            <MapPin className="h-4 w-4" /> Ajouter un point
          </Button>
        }
      >
        Points d'action sur la carte
      </SectionTitle>
      <Card className="p-4">
        {ev.points.length ? <MapView points={ev.points} height={260} /> : <p className="p-2 text-sm text-slate-600">Aucun point : ajoutez l'accueil, les postes, le poste de secours…</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {ev.points.map((p) => (
            <button key={p.id} type="button" onClick={() => setPoint(p)}>
              <Badge tone="green">
                <MapPin className="h-3 w-3" /> {p.nom}
              </Badge>
            </button>
          ))}
        </div>
      </Card>

      <SectionTitle action={<Button variant="ghost" size="sm" onClick={ajouterCreneau}><Plus className="h-4 w-4" /> Ajouter un créneau</Button>}>
        Créneaux et postes ({creneaux.length})
      </SectionTitle>
      {poles.length === 0 && <Callout tone="amber">Créez d'abord vos pôles dans Paramètres › Pôles et compétences.</Callout>}
      <div className="space-y-3">
        {creneaux.map((c, i) => (
          <Card key={c.id} className="p-4">
            <div className="grid gap-3 sm:grid-cols-[160px_1fr_auto]">
              <Select value={c.poleId} onChange={(e) => majCreneau(i, { poleId: e.target.value })} aria-label="Pôle">
                {poles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nom}
                  </option>
                ))}
              </Select>
              <Input value={c.poste} onChange={(e) => majCreneau(i, { poste: e.target.value })} placeholder="Intitulé du poste (ex. Service et caisse)" aria-label="Poste" />
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  aria-label="Dupliquer ce créneau"
                  onClick={() => setCreneaux([...creneaux.slice(0, i + 1), { ...structuredClone(c), id: uid('cre') }, ...creneaux.slice(i + 1)])}
                >
                  Copier
                </Button>
                <Button variant="danger" aria-label="Supprimer ce créneau" onClick={() => setCreneaux(creneaux.filter((_, j) => j !== i))}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
              <label className="text-sm">
                <span className="mb-1 block font-bold">Début</span>
                <Input type="datetime-local" value={toInputDateTime(c.debut)} onChange={(e) => e.target.value && majCreneau(i, { debut: fromInputDateTime(e.target.value) })} />
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-bold">Fin</span>
                <Input type="datetime-local" value={toInputDateTime(c.fin)} onChange={(e) => e.target.value && majCreneau(i, { fin: fromInputDateTime(e.target.value) })} />
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-bold">Effectif min.</span>
                <Input type="number" min={0} value={c.effectifMin} onChange={(e) => majCreneau(i, { effectifMin: Number(e.target.value) })} />
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-bold">Effectif max.</span>
                <Input type="number" min={1} value={c.effectifMax} onChange={(e) => majCreneau(i, { effectifMax: Number(e.target.value) })} />
              </label>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="font-bold">Compétences requises :</span>
              {competences.map((cp) => {
                const on = c.competencesRequises.includes(cp.id);
                return (
                  <button
                    key={cp.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => majCreneau(i, { competencesRequises: on ? c.competencesRequises.filter((x) => x !== cp.id) : [...c.competencesRequises, cp.id] })}
                  >
                    <Badge tone={on ? 'green' : 'slate'}>{cp.nom}</Badge>
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" className="h-5 w-5 accent-[var(--color-brand)]" checked={c.reserveMajeurs} onChange={(e) => majCreneau(i, { reserveMajeurs: e.target.checked })} />
                Réservé aux majeurs
              </label>
              {ev.points.length > 0 && (
                <label className="flex items-center gap-2">
                  Point de rendez-vous :
                  <select className="rounded-lg border border-slate-300 px-2 py-1" value={c.pointId ?? ''} onChange={(e) => majCreneau(i, { pointId: e.target.value || undefined })}>
                    <option value="">—</option>
                    {ev.points.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nom}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </Card>
        ))}
      </div>
      <Button variant="secondary" block className="mt-3" onClick={ajouterCreneau} disabled={!poles.length}>
        <Plus className="h-4 w-4" /> Ajouter un créneau
      </Button>

      {point && (
        <Modal
          title="Point de rendez-vous"
          onClose={() => setPoint(undefined)}
          footer={
            <>
              {ev.points.some((p) => p.id === point.id) && (
                <Button
                  variant="danger"
                  onClick={() => {
                    setEv({ ...ev, points: ev.points.filter((p) => p.id !== point.id) });
                    setPoint(undefined);
                  }}
                >
                  Supprimer
                </Button>
              )}
              <Button
                variant="secondary"
                onClick={() =>
                  navigator.geolocation?.getCurrentPosition((pos) => setPoint({ ...point, lat: pos.coords.latitude, lng: pos.coords.longitude }))
                }
              >
                Ma position
              </Button>
              <Button
                disabled={!point.nom.trim()}
                onClick={() => {
                  const autres = ev.points.filter((p) => p.id !== point.id);
                  setEv({ ...ev, points: [...autres, point] });
                  setPoint(undefined);
                }}
              >
                Valider ce point
              </Button>
            </>
          }
        >
          <MapView points={ev.points.filter((p) => p.id !== point.id)} selection={point} onPick={(lat, lng) => setPoint((p) => (p ? { ...p, lat, lng } : p))} height={300} />
          <Field label="Nom de ce repère" hint="Cliquez sur la carte ou glissez le repère pour le placer." className="mt-4">
            {(i) => <Input id={i} value={point.nom} onChange={(e) => setPoint({ ...point, nom: e.target.value })} placeholder="Ex. Poste de secours, Entrée…" />}
          </Field>
        </Modal>
      )}
    </>
  );
};
