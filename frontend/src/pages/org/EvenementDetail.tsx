import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { ArrowLeft, CalendarDays, Copy, Link2, MapPin, Paperclip, Pencil } from 'lucide-react';
import { byId, creneauxDeLEvenement, statsEvenement } from '../../domain/rules';
import { fmtDateHeure, fmtTaille, toMs } from '../../domain/format';
import { changerStatutEvenement, dupliquerEvenement } from '../../domain/actions';
import { useAuth } from '../../app/store';
import { StatutEvenementBadge } from '../../components/domain';
import { CreneauxListe } from '../../components/CreneauxListe';
import { MapView } from '../../components/MapView';
import { ChatPanel } from '../../components/ChatPanel';
import { Badge, Button, ButtonLink, Card, Modal, PageHeader, Segmented, Stat } from '../../ui/kit';

type Onglet = 'creneaux' | 'carte' | 'messages' | 'documents';

export const EvenementDetail = () => {
  const { id } = useParams();
  const { state, me, update, toast, now } = useAuth();
  const navigate = useNavigate();
  const [onglet, setOnglet] = useState<Onglet>('creneaux');
  const [confirmer, setConfirmer] = useState<'annule' | 'clos'>();
  const ev = byId(state.evenements, id);
  if (!ev) return <Navigate to="/org/evenements" replace />;
  const creneaux = creneauxDeLEvenement(state, ev.id);
  const st = statsEvenement(state, ev);
  const poleIds = [...new Set(creneaux.map((c) => c.poleId))];
  const invitations = state.invitations.filter((l) => l.evenementId === ev.id && !l.revoque && toMs(l.expireLe) > now);

  return (
    <>
      <PageHeader
        back={
          <Link to="/org/evenements" className="mb-2 inline-flex items-center gap-1 text-sm font-bold text-slate-600">
            <ArrowLeft className="h-4 w-4" /> Événements
          </Link>
        }
        title={ev.titre}
        subtitle={
          <span className="flex flex-wrap items-center gap-3">
            <StatutEvenementBadge statut={ev.statut} />
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-4 w-4" /> {fmtDateHeure(ev.debut)} → {fmtDateHeure(ev.fin)}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-4 w-4" /> {ev.lieu}
            </span>
            <Badge tone="slate">{ev.modeInscription === 'libre' ? 'Inscription libre' : 'Sur proposition'}</Badge>
          </span>
        }
        actions={
          <>
            <ButtonLink to={`/org/evenements/${ev.id}/modifier`} variant="secondary">
              <Pencil className="h-4 w-4" /> Modifier
            </ButtonLink>
            <Button
              variant="secondary"
              onClick={() => {
                const copie = update((d) => dupliquerEvenement(d, me.id, ev.id, 365));
                toast('Copie créée en brouillon (dates + 1 an)');
                navigate(`/org/evenements/${copie.id}/modifier`);
              }}
            >
              <Copy className="h-4 w-4" /> Dupliquer
            </Button>
            {ev.statut === 'brouillon' && (
              <Button
                onClick={() => {
                  if (!creneaux.length) return toast('Ajoutez au moins un créneau avant de publier.', 'alerte');
                  update((d) => changerStatutEvenement(d, me.id, ev.id, 'publie'));
                  toast('Événement publié');
                }}
              >
                Publier
              </Button>
            )}
            {(ev.statut === 'publie' || ev.statut === 'en_cours') && (
              <Button variant="danger" onClick={() => setConfirmer('annule')}>
                Annuler l'événement
              </Button>
            )}
            {ev.statut === 'en_cours' && (
              <Button variant="secondary" onClick={() => setConfirmer('clos')}>
                Clore
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Postes pourvus" value={`${st.pourvus} / ${st.postes}`} />
        <Stat label="Créneaux" value={st.creneaux} />
        <Card className="p-5">
          <p className="section-title text-xs">Lien d'invitation</p>
          {invitations[0] ? (
            <p className="mt-2 font-mono text-lg font-bold">{invitations[0].code}</p>
          ) : (
            <p className="mt-2 text-sm text-slate-600">Aucun lien actif</p>
          )}
          <Link to="/org/invitations" className="mt-1 inline-flex items-center gap-1 text-sm font-bold text-brand-dark">
            <Link2 className="h-4 w-4" /> Gérer les liens
          </Link>
        </Card>
      </div>

      <div className="mb-4 mt-8 overflow-x-auto">
        <Segmented
          value={onglet}
          onChange={setOnglet}
          options={[
            { value: 'creneaux', label: `Créneaux (${creneaux.length})` },
            { value: 'carte', label: `Carte (${ev.points.length})` },
            { value: 'messages', label: 'Messagerie' },
            { value: 'documents', label: `Documents (${ev.documents.length})` },
          ]}
        />
      </div>

      {onglet === 'creneaux' && <CreneauxListe creneaux={creneaux} lien={(c) => `/org/creneaux/${c.id}`} />}
      {onglet === 'carte' && (ev.points.length ? <MapView points={ev.points} height={420} /> : <p className="text-sm text-slate-600">Aucun point d'action. Ajoutez-en depuis « Modifier ».</p>)}
      {onglet === 'messages' && (
        <Card className="p-4">
          <ChatPanel evenementId={ev.id} poleIds={poleIds} peutModerer />
        </Card>
      )}
      {onglet === 'documents' && (
        <Card className="divide-y divide-slate-100">
          {ev.documents.length === 0 && <p className="p-5 text-sm text-slate-600">Aucun document joint.</p>}
          {ev.documents.map((d) => (
            <div key={d.id} className="flex items-center gap-3 p-4 text-sm">
              <Paperclip className="h-4 w-4" /> {d.nom} <span className="text-slate-500">{fmtTaille(d.taille)}</span>
            </div>
          ))}
        </Card>
      )}

      {confirmer && (
        <Modal
          title={confirmer === 'annule' ? "Annuler l'événement" : "Clore l'événement"}
          onClose={() => setConfirmer(undefined)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirmer(undefined)}>
                Retour
              </Button>
              <Button
                variant={confirmer === 'annule' ? 'danger' : 'primary'}
                onClick={() => {
                  update((d) => changerStatutEvenement(d, me.id, ev.id, confirmer));
                  toast(confirmer === 'annule' ? 'Événement annulé, bénévoles prévenus' : 'Événement clos');
                  setConfirmer(undefined);
                }}
              >
                Confirmer
              </Button>
            </>
          }
        >
          <p className="text-sm text-slate-700">
            {confirmer === 'annule'
              ? 'Tous les bénévoles inscrits seront prévenus. Cette action est enregistrée dans le journal d’audit.'
              : 'Les pointages ne seront plus modifiables par les chefs de pôle. Le questionnaire de satisfaction sera proposé aux présents.'}
          </p>
        </Modal>
      )}
    </>
  );
};
