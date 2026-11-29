import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { CalendarDays, Copy, MapPin, Plus } from 'lucide-react';
import type { StatutEvenement } from '../../domain/types';
import { statsEvenement } from '../../domain/rules';
import { cleJour, fmtJour, fmtJourLong, toMs } from '../../domain/format';
import { dupliquerEvenement } from '../../domain/actions';
import { useAuth } from '../../app/store';
import { StatutEvenementBadge } from '../../components/domain';
import { Button, ButtonLink, Card, EmptyState, Field, Input, Modal, PageHeader, Progress, Segmented } from '../../ui/kit';

type Filtre = 'avenir' | StatutEvenement | 'tous';

export const OrgEvenements = () => {
  const { state, org, now, me, update, toast } = useAuth();
  const navigate = useNavigate();
  const [filtre, setFiltre] = useState<Filtre>('avenir');
  const [dupliquer, setDupliquer] = useState<string>();
  const [jours, setJours] = useState(365);
  const liste = state.evenements
    .filter((e) => e.orgId === org.id)
    .filter((e) => (filtre === 'tous' ? true : filtre === 'avenir' ? toMs(e.fin) > now && e.statut !== 'annule' : e.statut === filtre))
    .sort((a, b) => (filtre === 'clos' ? b.debut.localeCompare(a.debut) : a.debut.localeCompare(b.debut)));

  return (
    <>
      <PageHeader
        title="Événements"
        actions={
          <ButtonLink to="/org/evenements/nouveau">
            <Plus className="h-4 w-4" /> Nouvel événement
          </ButtonLink>
        }
      />
      <div className="mb-5 overflow-x-auto">
        <Segmented
          value={filtre}
          onChange={setFiltre}
          options={[
            { value: 'avenir', label: 'À venir' },
            { value: 'brouillon', label: 'Brouillons' },
            { value: 'clos', label: 'Passés' },
            { value: 'annule', label: 'Annulés' },
            { value: 'tous', label: 'Tous' },
          ]}
        />
      </div>
      {liste.length === 0 ? (
        <EmptyState icon={<CalendarDays className="h-6 w-6" />} title="Aucun événement" action={<ButtonLink to="/org/evenements/nouveau">Créer un événement</ButtonLink>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {liste.map((e) => {
            const st = statsEvenement(state, e);
            return (
              <Card key={e.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <Link to={`/org/evenements/${e.id}`} className="font-display text-lg font-bold hover:underline">
                    {e.titre}
                  </Link>
                  <StatutEvenementBadge statut={e.statut} />
                </div>
                <p className="mt-2 flex items-center gap-2 text-sm text-slate-700">
                  <CalendarDays className="h-4 w-4 text-brand" />
                  {cleJour(e.debut) === cleJour(e.fin) ? fmtJourLong(e.debut) : `${fmtJour(e.debut)} → ${fmtJour(e.fin)}`}
                </p>
                <p className="mt-1 flex items-center gap-2 text-sm text-slate-700">
                  <MapPin className="h-4 w-4 text-brand" /> {e.lieu}
                </p>
                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{st.creneaux} créneaux</span>
                    <b className="tabular-nums">
                      {st.pourvus} / {st.postes} postes
                    </b>
                  </div>
                  <Progress value={st.pourvus} max={st.postes} />
                </div>
                <div className="mt-4 flex gap-2">
                  <ButtonLink to={`/org/evenements/${e.id}`} variant="secondary" size="sm" className="flex-1">
                    Ouvrir
                  </ButtonLink>
                  <Button variant="ghost" size="sm" onClick={() => setDupliquer(e.id)}>
                    <Copy className="h-4 w-4" /> Dupliquer
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      {dupliquer && (
        <Modal
          title="Dupliquer l'événement"
          onClose={() => setDupliquer(undefined)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setDupliquer(undefined)}>
                Annuler
              </Button>
              <Button
                onClick={() => {
                  const copie = update((d) => dupliquerEvenement(d, me.id, dupliquer, jours));
                  toast('Événement dupliqué en brouillon');
                  navigate(`/org/evenements/${copie.id}/modifier`);
                }}
              >
                Dupliquer
              </Button>
            </>
          }
        >
          <p className="text-sm text-slate-700">Les créneaux, postes et effectifs sont copiés ; les inscriptions ne le sont pas. La copie est créée en brouillon.</p>
          <Field label="Décaler les dates de (jours)" className="mt-4">
            {(id) => <Input id={id} type="number" value={jours} onChange={(e) => setJours(Number(e.target.value) || 0)} />}
          </Field>
        </Modal>
      )}
    </>
  );
};
