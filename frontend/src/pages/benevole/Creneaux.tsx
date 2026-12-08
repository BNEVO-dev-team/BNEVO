import { useMemo, useState } from 'react';
import { CalendarDays, MapPin } from 'lucide-react';
import type { Creneau } from '../../domain/types';
import { LIBELLE_RAISON, bloquantsInscription, byId, estDisponible, membershipsDe, statsCreneau } from '../../domain/rules';
import { cleJour, fmtJourLong, fmtPlage, toMs } from '../../domain/format';
import { inscrire } from '../../domain/actions';
import { useAuth } from '../../app/store';
import { Badge, Button, Callout, Card, EmptyState, Modal, PageHeader, Select, Toggle } from '../../ui/kit';

/** Catalogue des créneaux ouverts (inscription libre, EF-12) avec contrôles bloquants (EF-13). */
export const BenevoleCreneaux = () => {
  const { state, me, now, update, toast } = useAuth();
  const [evenementId, setEvenementId] = useState('');
  const [mesDispos, setMesDispos] = useState(false);
  const [choisi, setChoisi] = useState<Creneau>();
  const orgIds = new Set(membershipsDe(state, me.id).map((m) => m.orgId));
  const evenements = state.evenements
    .filter((e) => orgIds.has(e.orgId) && (e.statut === 'publie' || e.statut === 'en_cours') && toMs(e.fin) > now)
    .sort((a, b) => a.debut.localeCompare(b.debut));
  const libres = evenements.filter((e) => e.modeInscription === 'libre');
  const surProposition = evenements.filter((e) => e.modeInscription === 'proposition');

  const creneaux = useMemo(
    () =>
      state.creneaux
        .filter((c) => libres.some((e) => e.id === c.evenementId) && toMs(c.debut) > now)
        .filter((c) => !evenementId || c.evenementId === evenementId)
        .filter((c) => !mesDispos || estDisponible(me, c))
        .sort((a, b) => a.debut.localeCompare(b.debut)),
    [state.creneaux, libres, evenementId, mesDispos, me, now],
  );
  const jours = new Map<string, Creneau[]>();
  creneaux.forEach((c) => jours.set(cleJour(c.debut), [...(jours.get(cleJour(c.debut)) ?? []), c]));

  const blocages = choisi ? bloquantsInscription(state, me, choisi, now) : [];
  const complet = choisi ? statsCreneau(state, choisi, now).complet : false;

  return (
    <>
      <PageHeader title="Créneaux" subtitle="Inscrivez-vous en un clic sur les créneaux ouverts de vos associations." />
      <div className="mb-5 flex flex-wrap items-center gap-4">
        <Select value={evenementId} onChange={(e) => setEvenementId(e.target.value)} className="max-w-sm" aria-label="Événement">
          <option value="">Tous les événements</option>
          {libres.map((e) => (
            <option key={e.id} value={e.id}>
              {e.titre}
            </option>
          ))}
        </Select>
        <div className="min-w-64">
          <Toggle checked={mesDispos} onChange={setMesDispos} label="Selon mes disponibilités" />
        </div>
      </div>

      {creneaux.length === 0 && <EmptyState icon={<CalendarDays className="h-6 w-6" />} title="Aucun créneau ouvert">Revenez bientôt ou déclarez vos disponibilités dans votre profil.</EmptyState>}
      {[...jours.values()].map((liste) => (
        <section key={liste[0].id} className="mb-6">
          <h2 className="section-title mb-3">{fmtJourLong(liste[0].debut)}</h2>
          <div className="space-y-2">
            {liste.map((c) => {
              const st = statsCreneau(state, c, now);
              const ev = byId(state.evenements, c.evenementId)!;
              const b = bloquantsInscription(state, me, c, now);
              const inscrit = b.includes('deja_inscrit');
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setChoisi(c)}
                  className="flex w-full flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-brand"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-lg font-bold">
                      {fmtPlage(c.debut, c.fin)} · {byId(state.poles, c.poleId)?.nom}
                    </span>
                    <span className="block text-sm text-slate-600">
                      {c.poste} · {ev.titre}
                    </span>
                  </span>
                  <span className="flex flex-wrap gap-1.5">
                    {c.reserveMajeurs && <Badge tone="slate">Majeurs</Badge>}
                    {inscrit ? (
                      <Badge tone="green">Inscrit</Badge>
                    ) : st.complet ? (
                      <Badge tone="amber">Complet · liste d'attente</Badge>
                    ) : b.length ? (
                      <Badge tone="red">{LIBELLE_RAISON[b[0]]}</Badge>
                    ) : (
                      <Badge tone="green">
                        {st.placesRestantes} place{st.placesRestantes > 1 ? 's' : ''}
                      </Badge>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}

      {surProposition.length > 0 && (
        <>
          <h2 className="section-title mb-3 mt-8">Sur proposition</h2>
          {surProposition.map((e) => (
            <Card key={e.id} className="mb-2 p-4">
              <p className="font-display font-bold">{e.titre}</p>
              <p className="text-sm text-slate-600">Les chefs de pôle proposent les créneaux : vous recevrez une proposition à accepter en un clic. Tenez vos disponibilités à jour dans votre profil.</p>
            </Card>
          ))}
        </>
      )}

      {choisi && (() => {
        const ev = byId(state.evenements, choisi.evenementId)!;
        const st = statsCreneau(state, choisi, now);
        const point = ev.points.find((p) => p.id === choisi.pointId);
        const inscrit = blocages.includes('deja_inscrit');
        return (
          <Modal
            title="Créneau"
            onClose={() => setChoisi(undefined)}
            footer={
              inscrit ? (
                <Button variant="secondary" onClick={() => setChoisi(undefined)}>
                  Fermer
                </Button>
              ) : (
                <Button
                  size="lg"
                  block
                  disabled={blocages.length > 0}
                  onClick={() => {
                    const r = update((d, t) => inscrire(d, t, me.id, choisi.id));
                    toast(r.statut === 'liste_attente' ? "Vous êtes sur liste d'attente" : r.statut === 'en_attente' ? 'Inscription en attente de validation' : 'Inscription confirmée !');
                    setChoisi(undefined);
                  }}
                >
                  {complet ? "Rejoindre la liste d'attente" : "M'inscrire"}
                </Button>
              )
            }
          >
            <p className="font-display text-xl font-bold">
              {byId(state.poles, choisi.poleId)?.nom} · {choisi.poste}
            </p>
            <p className="mt-1 text-slate-700">
              {fmtJourLong(choisi.debut)} · {fmtPlage(choisi.debut, choisi.fin)}
            </p>
            <p className="mt-1 flex items-center gap-1 text-slate-700">
              <MapPin className="h-4 w-4" /> {point?.nom ? `${point.nom}, ` : ''}
              {ev.lieu}
            </p>
            <p className="mt-3 text-sm text-slate-700">{ev.description}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge tone="green">{st.placesRestantes} place(s) restante(s)</Badge>
              {ev.avantages.map((a) => (
                <Badge key={a} tone="slate">
                  {a}
                </Badge>
              ))}
              {choisi.competencesRequises.map((id) => (
                <Badge key={id} tone="amber">
                  {byId(state.competences, id)?.nom}
                </Badge>
              ))}
            </div>
            {blocages.length > 0 && (
              <div className="mt-4">
                <Callout tone={inscrit ? 'green' : 'red'} title={inscrit ? 'Vous êtes inscrit sur ce créneau' : 'Inscription impossible'}>
                  {!inscrit && (
                    <ul className="list-disc pl-5">
                      {blocages.map((r) => (
                        <li key={r}>
                          {LIBELLE_RAISON[r]}
                          {r === 'competence' && ' : ajoutez votre justificatif dans votre profil.'}
                        </li>
                      ))}
                    </ul>
                  )}
                </Callout>
              </div>
            )}
          </Modal>
        );
      })()}
    </>
  );
};
