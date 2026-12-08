import { useSearchParams } from 'react-router';
import { byId } from '../../domain/rules';
import { cleJour, toMs } from '../../domain/format';
import { useAuth } from '../../app/store';
import { CreneauxListe } from '../../components/CreneauxListe';
import { Button, PageHeader, Select } from '../../ui/kit';

export const OrgPlanning = () => {
  const { state, org, now } = useAuth();
  const [params, setParams] = useSearchParams();
  const jour = params.get('jour') ?? '';
  const evenementId = params.get('evenement') ?? '';
  const poleId = params.get('pole') ?? '';
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  };
  const evenements = state.evenements.filter((e) => e.orgId === org.id && e.statut !== 'brouillon' && e.statut !== 'annule');
  const evIds = new Set(evenements.map((e) => e.id));
  const creneaux = state.creneaux.filter(
    (c) =>
      evIds.has(c.evenementId) &&
      (jour ? cleJour(c.debut) === jour : toMs(c.fin) > now) &&
      (!evenementId || c.evenementId === evenementId) &&
      (!poleId || c.poleId === poleId),
  );

  return (
    <>
      <PageHeader title="Planning" subtitle={jour ? `Journée du ${new Date(jour).toLocaleDateString('fr-FR', { dateStyle: 'full' })}` : 'Tous les créneaux à venir'} />
      <div className="mb-6 grid gap-3 sm:grid-cols-4">
        <input type="date" value={jour} onChange={(e) => set('jour', e.target.value)} className="h-12 rounded-xl border border-slate-300 px-3" aria-label="Jour" />
        <Select value={evenementId} onChange={(e) => set('evenement', e.target.value)} aria-label="Événement">
          <option value="">Tous les événements</option>
          {evenements.map((e) => (
            <option key={e.id} value={e.id}>
              {e.titre}
            </option>
          ))}
        </Select>
        <Select value={poleId} onChange={(e) => set('pole', e.target.value)} aria-label="Pôle">
          <option value="">Tous les pôles</option>
          {state.poles
            .filter((p) => p.orgId === org.id)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.nom}
              </option>
            ))}
        </Select>
        {(jour || evenementId || poleId) && (
          <Button variant="ghost" onClick={() => setParams({}, { replace: true })}>
            Effacer les filtres
          </Button>
        )}
      </div>
      <CreneauxListe
        creneaux={creneaux}
        lien={(c) => `/org/creneaux/${c.id}`}
      />
      {creneaux.length > 0 && !evenementId && (
        <p className="mt-4 text-sm text-slate-500">
          {creneaux.length} créneaux · {new Set(creneaux.map((c) => byId(state.evenements, c.evenementId)?.id)).size} événement(s)
        </p>
      )}
    </>
  );
};
