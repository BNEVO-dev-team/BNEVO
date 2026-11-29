import { useState } from 'react';
import { Link } from 'react-router';
import { Clock, QrCode, Search, Star } from 'lucide-react';
import type { Affectation } from '../../domain/types';
import { RAPPELS, affectationsDe, byId, membershipsDe, propositionsEnAttente, raisonsIneligibilite, statsCreneau, suitLeCreneau } from '../../domain/rules';
import { TEMPS, fmtCreneau, fmtDuree, fmtPlage, toMs } from '../../domain/format';
import { confirmerEtFermerJetons, repondreSollicitation } from '../../domain/actions';
import { useAuth } from '../../app/store';
import { StatutBadge } from '../../components/domain';
import { DesistementModal } from '../../components/DesistementModal';
import { Badge, Button, ButtonLink, SectionTitle } from '../../ui/kit';

/** Accueil bénévole (wireframe « Bénévole · mobile »). */
export const BenevoleAccueil = () => {
  const { state, me, now, update, toast } = useAuth();
  const [desister, setDesister] = useState<Affectation>();
  const mes = affectationsDe(state, me.id);
  const aVenir = mes.filter(({ a, c }) => toMs(c.fin) > now && suitLeCreneau(a));
  const aConfirmer = aVenir.filter(({ a, c }) => ['inscrite', 'a_risque', 'proposee'].includes(a.statut) && (a.statut === 'proposee' || toMs(c.debut) - now <= RAPPELS.confirmationH * TEMPS.HOUR));
  const propositions = propositionsEnAttente(state, me.id);
  const enCours = aVenir.find(({ a, c }) => a.statut !== 'presente' && now >= toMs(c.debut) - TEMPS.HOUR && now < toMs(c.fin));
  const orgIds = new Set(membershipsDe(state, me.id).map((m) => m.orgId));
  const ouverts = state.creneaux.filter((c) => {
    const e = byId(state.evenements, c.evenementId);
    return (
      e && orgIds.has(e.orgId) && (e.statut === 'publie' || e.statut === 'en_cours') && e.modeInscription === 'libre' &&
      toMs(c.debut) > now && toMs(c.debut) < now + 31 * TEMPS.DAY &&
      !statsCreneau(state, c, now).complet && raisonsIneligibilite(state, me, c, now, { ignorerDispo: true }).length === 0
    );
  });
  const aEvaluer = [...new Set(mes.filter(({ a, c }) => a.statut === 'presente' && toMs(c.fin) < now).map(({ c }) => c.evenementId))].filter(
    (evId) => {
      const e = byId(state.evenements, evId);
      return e && toMs(e.fin) < now && now - toMs(e.fin) < 30 * TEMPS.DAY && !state.satisfaction.some((r) => r.evenementId === evId && r.userId === me.id);
    },
  );
  const absences = mes.filter(({ a }) => a.statut === 'absente' && !a.justificationAbsence);

  return (
    <>
      <h1 className="font-display text-3xl font-black">Bonjour {me.prenom}</h1>

      {enCours && (
        <ButtonLink to="/benevole/scan" size="lg" block className="mt-5">
          <QrCode className="h-5 w-5" /> Je suis arrivé · scanner le QR
        </ButtonLink>
      )}

      {propositions.map(({ demande, creneau: c }) => {
        const ev = byId(state.evenements, c.evenementId)!;
        const jeton = state.jetons.find((j) => j.demandeId === demande.id && j.userId === me.id && !j.utiliseLe);
        const reste = jeton ? toMs(jeton.expireLe) - now : 0;
        return (
          <section key={demande.id} className="mt-5 rounded-3xl border-2 border-amber-300 bg-amber-50 p-5">
            <p className="flex items-center gap-2 font-display text-sm font-extrabold uppercase tracking-wider text-amber-900">
              <Clock className="h-4 w-4" /> Un poste se libère {reste > 0 && `· répondez sous ${fmtDuree(reste)}`}
            </p>
            <p className="mt-2 font-display text-xl font-bold">
              {byId(state.poles, c.poleId)?.nom} · {ev.titre}
            </p>
            <p className="text-slate-800">{fmtCreneau(c.debut, c.fin)} · {ev.lieu}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button
                onClick={() => {
                  const r = update((d, t) => repondreSollicitation(d, t, demande.id, me.id, true));
                  if (jeton) update((d) => { d.jetons.find((j) => j.token === jeton.token)!.utiliseLe = new Date().toISOString(); });
                  toast(r === 'affecte' ? 'Le poste est à vous, merci !' : r === 'deja_pourvu' ? 'Poste déjà pourvu, merci !' : r === 'conflit' ? 'Conflit avec un autre de vos créneaux' : 'Le délai est passé', r === 'affecte' ? 'succes' : 'info');
                }}
              >
                J'accepte
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  update((d, t) => repondreSollicitation(d, t, demande.id, me.id, false));
                  toast('Merci pour votre réponse', 'info');
                }}
              >
                Je refuse
              </Button>
            </div>
          </section>
        );
      })}

      {aConfirmer.map(({ a, c }) => {
        const ev = byId(state.evenements, c.evenementId)!;
        return (
          <section key={a.id} className="mt-5 rounded-3xl bg-brand p-5 text-white">
            <p className="font-display text-sm font-extrabold uppercase tracking-wider text-emerald-100">{a.statut === 'proposee' ? 'Proposition de créneau' : 'À confirmer'}</p>
            <p className="mt-2 font-display text-xl font-bold">
              {byId(state.poles, c.poleId)?.nom} · {ev.titre}
            </p>
            <p className="text-emerald-50">
              {fmtCreneau(c.debut, c.fin)} · {ev.lieu}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                className="h-12 rounded-2xl bg-white font-display font-bold text-brand-dark"
                onClick={() => {
                  update((d, t) => confirmerEtFermerJetons(d, t, a.id));
                  toast('Présence confirmée, merci !');
                }}
              >
                {a.statut === 'proposee' ? "J'accepte" : 'Je confirme'}
              </button>
              <button type="button" className="h-12 rounded-2xl border-2 border-white font-display font-bold" onClick={() => setDesister(a)}>
                {a.statut === 'proposee' ? 'Pas disponible' : 'Je ne pourrai pas venir'}
              </button>
            </div>
          </section>
        );
      })}

      {absences.length > 0 && (
        <Link to="/benevole/planning" className="mt-5 block rounded-2xl border border-red-200 bg-red-50 px-5 py-4 font-display font-bold text-red-800">
          Une absence a été constatée : vous pouvez la justifier →
        </Link>
      )}

      {aEvaluer.map((evId) => (
        <Link key={evId} to={`/benevole/satisfaction/${evId}`} className="mt-5 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4">
          <Star className="h-5 w-5 text-amber-500" />
          <span className="font-display font-bold">Comment s'est passé « {byId(state.evenements, evId)?.titre} » ? 3 questions</span>
        </Link>
      ))}

      <SectionTitle>Mes prochains créneaux</SectionTitle>
      <div className="space-y-3">
        {aVenir
          .filter(({ a }) => !aConfirmer.some((x) => x.a.id === a.id))
          .slice(0, 5)
          .map(({ a, c }) => {
            const d = new Date(c.debut);
            const ev = byId(state.evenements, c.evenementId)!;
            return (
              <Link key={a.id} to="/benevole/planning" className="flex items-center gap-4 rounded-3xl border border-slate-200 bg-white p-4 hover:border-brand">
                <span className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-brand-soft">
                  <span className="font-display text-xs font-black uppercase text-brand-dark">{d.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')}</span>
                  <span className="font-display text-2xl font-black leading-none">{d.getDate()}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-lg font-bold">{ev.titre}</span>
                  <span className="block text-sm text-slate-600">
                    {fmtPlage(c.debut, c.fin)} · Poste : {c.poste}
                  </span>
                </span>
                <StatutBadge statut={a.statut} />
              </Link>
            );
          })}
        {aVenir.length === 0 && <p className="text-slate-600">Aucun créneau prévu pour le moment.</p>}
        <Link to="/benevole/creneaux" className="flex items-center gap-4 rounded-3xl border-2 border-dashed border-brand/60 bg-white p-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-dark">
            <Search className="h-6 w-6" />
          </span>
          <span>
            <span className="block font-display text-lg font-bold">Trouver un créneau</span>
            <span className="block text-sm text-slate-600">
              {ouverts.length} créneau{ouverts.length > 1 ? 'x' : ''} ouvert{ouverts.length > 1 ? 's' : ''} ce mois-ci
            </span>
          </span>
        </Link>
      </div>

      {aVenir.some(({ a }) => a.statut === 'en_attente') && (
        <p className="mt-4 text-sm text-slate-600">
          <Badge tone="amber">En attente</Badge> Une inscription attend une validation{!me.majeur && ' ou ton autorisation parentale (voir ton profil)'}.
        </p>
      )}
      {desister && <DesistementModal affectation={desister} onClose={() => setDesister(undefined)} />}
    </>
  );
};
