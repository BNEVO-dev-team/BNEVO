import { useState } from 'react';
import { CalendarPlus, MapPin, MessageSquare, Paperclip, Phone } from 'lucide-react';
import type { Affectation, Creneau } from '../../domain/types';
import { affectationsDe, byId, fenetreEvenement, occupe, suitLeCreneau } from '../../domain/rules';
import { fmtCreneau, fmtHeure, fmtTaille, nomCourt, toMs } from '../../domain/format';
import { audit, confirmerEtFermerJetons, notifierResponsables } from '../../domain/actions';
import { useAuth } from '../../app/store';
import { StatutBadge } from '../../components/domain';
import { DesistementModal } from '../../components/DesistementModal';
import { ChatPanel } from '../../components/ChatPanel';
import { MapView } from '../../components/MapView';
import { Button, Card, EmptyState, Modal, PageHeader, Segmented, Textarea } from '../../ui/kit';
import { telechargerIcs } from '../../utils/download';

export const BenevolePlanning = () => {
  const { state, me, now, update, toast } = useAuth();
  const [vue, setVue] = useState<'avenir' | 'passe'>('avenir');
  const [desister, setDesister] = useState<Affectation>();
  const [chat, setChat] = useState<Creneau>();
  const [carte, setCarte] = useState<Creneau>();
  const [justifier, setJustifier] = useState<Affectation>();
  const [texte, setTexte] = useState('');
  const mes = affectationsDe(state, me.id);
  const aVenir = mes.filter(({ a, c }) => toMs(c.fin) > now && suitLeCreneau(a));
  const passes = mes.filter(({ c }) => toMs(c.fin) <= now).reverse();

  return (
    <>
      <PageHeader title="Mon planning" />
      <div className="mb-5">
        <Segmented value={vue} onChange={setVue} options={[{ value: 'avenir', label: `À venir (${aVenir.length})` }, { value: 'passe', label: 'Historique' }]} />
      </div>

      {vue === 'avenir' &&
        (aVenir.length === 0 ? (
          <EmptyState title="Aucun créneau à venir">Trouvez un créneau dans l'onglet Créneaux.</EmptyState>
        ) : (
          <div className="space-y-4">
            {aVenir.map(({ a, c }) => {
              const ev = byId(state.evenements, c.evenementId)!;
              const pole = byId(state.poles, c.poleId);
              const point = ev.points.find((p) => p.id === c.pointId);
              const chef = byId(state.users, state.memberships.find((m) => m.role === 'chef_pole' && m.poleId === c.poleId && m.orgId === ev.orgId)?.userId);
              const equipe = state.affectations
                .filter((x) => x.creneauId === c.id && occupe(x) && x.benevoleId !== me.id)
                .map((x) => byId(state.users, x.benevoleId)?.prenom)
                .filter(Boolean);
              return (
                <Card key={a.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-lg font-bold">
                        {pole?.nom} · {ev.titre}
                      </p>
                      <p className="text-slate-700">{fmtCreneau(c.debut, c.fin)}</p>
                      <p className="flex items-center gap-1 text-sm text-slate-600">
                        <MapPin className="h-4 w-4" /> {point ? `${point.nom}, ` : ''}
                        {ev.lieu}
                      </p>
                    </div>
                    <StatutBadge statut={a.statut} />
                  </div>
                  <p className="mt-3 text-sm text-slate-700">Poste : {c.poste}</p>
                  {chef && (
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-700">
                      Chef de pôle : {nomCourt(chef)}
                      {chef.mobile && fenetreEvenement(ev, now) && (
                        <a href={`tel:${chef.mobile.replace(/\s/g, '')}`} className="inline-flex items-center gap-1 font-bold text-brand-dark">
                          <Phone className="h-4 w-4" /> {chef.mobile}
                        </a>
                      )}
                    </p>
                  )}
                  {equipe.length > 0 && <p className="mt-1 text-sm text-slate-600">Avec : {equipe.join(', ')}</p>}
                  {ev.documents.length > 0 && (
                    <p className="mt-1 flex flex-wrap gap-3 text-sm text-slate-600">
                      {ev.documents.map((d) => (
                        <span key={d.id} className="inline-flex items-center gap-1">
                          <Paperclip className="h-3.5 w-3.5" /> {d.nom} ({fmtTaille(d.taille)})
                        </span>
                      ))}
                    </p>
                  )}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {['inscrite', 'a_risque', 'proposee'].includes(a.statut) && (
                      <Button size="sm" onClick={() => { update((d, t) => confirmerEtFermerJetons(d, t, a.id)); toast('Présence confirmée'); }}>
                        Je confirme
                      </Button>
                    )}
                    <Button size="sm" variant="secondary" onClick={() => telechargerIcs('bnevo-creneau.ics', { titre: `${pole?.nom} · ${ev.titre}`, debut: c.debut, fin: c.fin, lieu: ev.lieu, description: c.poste })}>
                      <CalendarPlus className="h-4 w-4" /> Agenda
                    </Button>
                    {occupe(a) && (
                      <Button size="sm" variant="secondary" onClick={() => setChat(c)}>
                        <MessageSquare className="h-4 w-4" /> Messages
                      </Button>
                    )}
                    {point && (
                      <Button size="sm" variant="secondary" onClick={() => setCarte(c)}>
                        <MapPin className="h-4 w-4" /> Carte
                      </Button>
                    )}
                    {a.statut !== 'presente' && toMs(c.debut) > now && (
                      <Button size="sm" variant="ghost" onClick={() => setDesister(a)}>
                        {a.statut === 'liste_attente' ? "Quitter la liste d'attente" : 'Je ne pourrai pas venir'}
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        ))}

      {vue === 'passe' && (
        <Card className="divide-y divide-slate-100">
          {passes.length === 0 && <p className="p-5 text-sm text-slate-600">Pas encore d'historique.</p>}
          {passes.map(({ a, c }) => {
            const ev = byId(state.evenements, c.evenementId)!;
            return (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="font-display font-bold">{ev.titre}</p>
                  <p className="text-sm text-slate-600">
                    {byId(state.poles, c.poleId)?.nom} · {fmtCreneau(c.debut, c.fin)}
                    {a.arriveeLe && ` · arrivée ${fmtHeure(a.arriveeLe)}`}
                  </p>
                  {a.justificationAbsence && <p className="text-sm text-slate-600">Justification envoyée : « {a.justificationAbsence} »</p>}
                </div>
                <div className="flex items-center gap-2">
                  <StatutBadge statut={a.statut} />
                  {a.statut === 'absente' && !a.justificationAbsence && (
                    <Button size="sm" variant="secondary" onClick={() => setJustifier(a)}>
                      Justifier
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {desister && (
        <DesistementModal affectation={desister} onClose={() => setDesister(undefined)} />
      )}
      {chat && (
        <Modal title="Messagerie" onClose={() => setChat(undefined)} wide>
          <ChatPanel evenementId={chat.evenementId} poleIds={[chat.poleId]} peutModerer={false} />
        </Modal>
      )}
      {carte && (() => {
        const ev = byId(state.evenements, carte.evenementId)!;
        return (
          <Modal title="Carte" onClose={() => setCarte(undefined)} wide>
            <MapView points={ev.points} height={380} />
          </Modal>
        );
      })()}
      {justifier && (
        <Modal
          title="Justifier mon absence"
          onClose={() => setJustifier(undefined)}
          footer={
            <Button
              disabled={!texte.trim()}
              onClick={() => {
                update((d) => {
                  const a = d.affectations.find((x) => x.id === justifier.id)!;
                  a.justificationAbsence = texte.trim();
                  const c = byId(d.creneaux, a.creneauId)!;
                  const ev = byId(d.evenements, c.evenementId)!;
                  audit(d, ev.orgId, me.id, 'Justification absence', `${me.prenom} · ${ev.titre}`);
                  notifierResponsables(d, { orgId: ev.orgId, poleId: c.poleId }, 'Absence justifiée', `${nomCourt(me)} : « ${texte.trim()} »`, 'info', `/org/creneaux/${c.id}`);
                });
                setJustifier(undefined);
                setTexte('');
                toast('Justification envoyée');
              }}
            >
              Envoyer
            </Button>
          }
        >
          <Textarea rows={4} value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Expliquez ce qui s'est passé" aria-label="Justification" />
        </Modal>
      )}
    </>
  );
};
