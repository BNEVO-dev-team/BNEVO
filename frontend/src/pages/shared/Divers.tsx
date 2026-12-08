import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { AlertTriangle, Bell, CheckCircle2, Info, Star } from 'lucide-react';
import { byId, creneauxDeLEvenement, statsEvenement } from '../../domain/rules';
import { TEMPS, fmtDateHeure, fmtJour, uid, toMs } from '../../domain/format';
import { useAuth } from '../../app/store';
import { StatutEvenementBadge } from '../../components/domain';
import { CreneauxListe } from '../../components/CreneauxListe';
import { Button, Card, EmptyState, PageHeader, RadioCards, Textarea, cx } from '../../ui/kit';

// ------------------------------------------------------------- Notifications

export const Notifications = () => {
  const { state, me, membership, update } = useAuth();
  const liste = state.notifications.filter((n) => n.userId === me.id);
  const nonLues = liste.filter((n) => !n.lu).length;
  /** Les liens d'alerte pointent vers l'espace organisateur ; on les adapte au rôle courant. */
  const adapter = (lien?: string) => (lien && membership.role === 'chef_pole' ? lien.replace('/org/creneaux/', '/pole/creneaux/') : lien);
  const lire = (id: string) =>
    update((d) => {
      const n = d.notifications.find((x) => x.id === id);
      if (n) n.lu = true;
    });
  return (
    <>
      <PageHeader
        title="Notifications"
        actions={
          nonLues > 0 && (
            <Button variant="secondary" onClick={() => update((d) => d.notifications.forEach((n) => n.userId === me.id && (n.lu = true)))}>
              Tout marquer comme lu
            </Button>
          )
        }
      />
      {liste.length === 0 ? (
        <EmptyState icon={<Bell className="h-6 w-6" />} title="Aucune notification" />
      ) : (
        <Card className="divide-y divide-slate-100 overflow-hidden">
          {liste.map((n) => {
            const Icone = n.type === 'alerte' ? AlertTriangle : n.type === 'succes' ? CheckCircle2 : n.type === 'action' ? Bell : Info;
            const contenu = (
              <div className={cx('flex gap-3 px-5 py-4', !n.lu && 'bg-brand-soft/50')}>
                <Icone className={cx('mt-0.5 h-5 w-5 shrink-0', n.type === 'alerte' ? 'text-red-600' : 'text-brand')} />
                <div className="min-w-0 flex-1">
                  <p className="font-display font-bold">{n.titre}</p>
                  <p className="text-sm text-slate-700">{n.message}</p>
                  <p className="mt-1 text-xs text-slate-500">{fmtDateHeure(n.date)}</p>
                </div>
                {!n.lu && <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-brand" aria-label="Non lue" />}
              </div>
            );
            const lien = adapter(n.lien);
            return lien ? (
              <Link key={n.id} to={lien} onClick={() => lire(n.id)} className="block hover:bg-surface">
                {contenu}
              </Link>
            ) : (
              <button key={n.id} type="button" className="block w-full text-left" onClick={() => lire(n.id)}>
                {contenu}
              </button>
            );
          })}
        </Card>
      )}
      <p className="mt-4 text-sm text-slate-500">
        Les alertes critiques sont aussi envoyées par email, puis par SMS quand le créneau commence dans moins de 3 heures. Le contenu des notifications reste générique sur l'écran verrouillé.
      </p>
    </>
  );
};

// ------------------------------------------------------------- Satisfaction (EF-29)

export const Satisfaction = () => {
  const { id } = useParams();
  const { state, me, update, toast } = useAuth();
  const navigate = useNavigate();
  const ev = byId(state.evenements, id);
  const [note, setNote] = useState(0);
  const [revenir, setRevenir] = useState<'oui' | 'peut_etre' | 'non'>();
  const [commentaire, setCommentaire] = useState('');
  if (!ev) return <Navigate to="/benevole" replace />;
  if (state.satisfaction.some((r) => r.evenementId === ev.id && r.userId === me.id))
    return <EmptyState icon={<CheckCircle2 className="h-6 w-6" />} title="Merci, votre avis est déjà enregistré" />;
  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title="Votre avis" subtitle={`${ev.titre} · 3 questions, 30 secondes`} />
      <Card className="space-y-6 p-6">
        <fieldset>
          <legend className="mb-2 font-display font-bold">1. Globalement, comment ça s'est passé ?</legend>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setNote(n)} aria-label={`${n} sur 5`} aria-pressed={note === n} className="rounded-xl p-1">
                <Star className={cx('h-9 w-9', n <= note ? 'fill-amber-400 text-amber-400' : 'text-slate-300')} />
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 font-display font-bold">2. Reviendriez-vous ?</legend>
          <RadioCards
            name="revenir"
            value={revenir}
            onChange={setRevenir}
            options={[
              { value: 'oui', label: 'Oui' },
              { value: 'peut_etre', label: 'Peut-être' },
              { value: 'non', label: 'Non' },
            ]}
          />
        </fieldset>
        <label className="block">
          <span className="mb-2 block font-display font-bold">3. Un mot pour l'équipe ? (facultatif)</span>
          <Textarea rows={3} value={commentaire} onChange={(e) => setCommentaire(e.target.value)} />
        </label>
        <Button
          block
          size="lg"
          disabled={!note || !revenir}
          onClick={() => {
            update((d) => {
              d.satisfaction.push({ id: uid('sat'), evenementId: ev.id, userId: me.id, note, revenir: revenir!, commentaire: commentaire.trim() || undefined, date: new Date().toISOString() });
            });
            toast('Merci pour votre avis !');
            navigate('/benevole');
          }}
        >
          Envoyer
        </Button>
      </Card>
    </div>
  );
};

// ------------------------------------------------------------- Observateur (lecture seule, sans contacts)

export const Observateur = () => {
  const { state, org, now } = useAuth();
  const [ouvert, setOuvert] = useState<string>();
  const evenements = state.evenements
    .filter((e) => e.orgId === org.id && e.statut !== 'brouillon' && toMs(e.fin) > now - 60 * TEMPS.DAY)
    .sort((a, b) => a.debut.localeCompare(b.debut));
  return (
    <>
      <PageHeader title="Événements" subtitle={`${org.nom} · accès en lecture seule, sans données de contact`} />
      <div className="space-y-3">
        {evenements.map((e) => {
          const st = statsEvenement(state, e);
          return (
            <Card key={e.id} className="p-5">
              <button type="button" className="flex w-full flex-wrap items-center justify-between gap-3 text-left" onClick={() => setOuvert(ouvert === e.id ? undefined : e.id)} aria-expanded={ouvert === e.id}>
                <span>
                  <span className="block font-display text-lg font-bold">{e.titre}</span>
                  <span className="text-sm text-slate-600">
                    {fmtJour(e.debut)} · {e.lieu} · {st.pourvus} / {st.postes} postes pourvus
                  </span>
                </span>
                <StatutEvenementBadge statut={e.statut} />
              </button>
              {ouvert === e.id && (
                <div className="mt-4">
                  <CreneauxListe creneaux={creneauxDeLEvenement(state, e.id)} lien={() => '#'} />
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
};
