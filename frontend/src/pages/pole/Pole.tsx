import { useState } from 'react';
import { Link } from 'react-router';
import { CheckCircle2, Phone, QrCode as QrIcon } from 'lucide-react';
import { alertesATraiter, byId, fenetreEvenement, occupe, statsCreneau } from '../../domain/rules';
import { TEMPS, cleJour, fmtCreneau, fmtHeure, fmtPlage, nomCourt, toMs } from '../../domain/format';
import { pointer } from '../../domain/actions';
import { useAuth } from '../../app/store';
import { AlerteCard } from '../../components/domain';
import { CreneauxListe } from '../../components/CreneauxListe';
import { ChatPanel } from '../../components/ChatPanel';
import { QrModal } from '../../components/qr';
import { Button, Card, EmptyState, PageHeader, SectionTitle, cx } from '../../ui/kit';

/** Vue Jour J du chef de pôle (wireframe « Chef de pôle · mobile »). */
export const JourJ = () => {
  const { state, membership, me, now, update, online } = useAuth();
  const [qr, setQr] = useState(false);
  const pole = byId(state.poles, membership.poleId);
  const aujourdhui = cleJour(new Date(now).toISOString());
  const duJour = state.creneaux
    .filter((c) => c.poleId === membership.poleId && cleJour(c.debut) === aujourdhui)
    .filter((c) => {
      const e = byId(state.evenements, c.evenementId);
      return e && e.statut !== 'annule' && e.statut !== 'brouillon';
    })
    .sort((a, b) => a.debut.localeCompare(b.debut));
  const enCours = duJour.find((c) => toMs(c.debut) <= now && toMs(c.fin) > now);
  const [choisiId, setChoisiId] = useState<string>();
  const c = byId(state.creneaux, choisiId) ?? enCours ?? duJour.find((x) => toMs(x.fin) > now) ?? duJour[0];

  if (!c) {
    const prochains = state.creneaux
      .filter((x) => x.poleId === membership.poleId && toMs(x.debut) > now)
      .sort((a, b) => a.debut.localeCompare(b.debut))
      .slice(0, 5);
    return (
      <>
        <PageHeader title="Jour J" subtitle={`Pôle ${pole?.nom}`} />
        <EmptyState icon={<CheckCircle2 className="h-6 w-6" />} title="Pas de créneau aujourd'hui">
          La vue Jour J s'active le jour de l'événement : équipe, pointage, alertes.
        </EmptyState>
        {prochains.length > 0 && (
          <>
            <SectionTitle>Prochains créneaux</SectionTitle>
            <CreneauxListe creneaux={prochains} lien={(x) => `/pole/creneaux/${x.id}`} />
          </>
        )}
      </>
    );
  }

  const ev = byId(state.evenements, c.evenementId)!;
  const st = statsCreneau(state, c, now);
  const equipe = state.affectations
    .filter((a) => a.creneauId === c.id && (occupe(a) || a.statut === 'absente'))
    .sort((a, b) => Number(a.statut === 'presente') - Number(b.statut === 'presente'));
  const aPointer = equipe.filter((a) => a.statut !== 'presente');
  const presents = equipe.filter((a) => a.statut === 'presente');
  const remplacements = state.remplacements.filter((r) => {
    const cr = byId(state.creneaux, r.creneauId);
    return !!cr && cr.poleId === membership.poleId &&(r.statut === 'en_cours' || r.statut === 'escaladee') && cleJour(cr.debut) === aujourdhui;
  });
  const voitTel = fenetreEvenement(ev, now);
  const pointageOuvert = now >= toMs(c.debut) - TEMPS.HOUR && now <= toMs(c.fin) + 2 * TEMPS.HOUR;

  return (
    <div className="-mx-4 -mt-6 sm:-mx-6">
      <div className="bg-ink px-4 py-4 text-white sm:px-6">
        <p className="font-display text-sm font-extrabold uppercase tracking-[0.12em] text-emerald-300">Jour J · Pôle {pole?.nom}</p>
        <p className="font-display text-xl font-bold">{ev.titre}</p>
      </div>
      <div className="space-y-4 px-4 pt-4 sm:px-6">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {duJour.map((x) => {
            const actif = x.id === c.id;
            const live = x.id === enCours?.id;
            return (
              <button
                key={x.id}
                type="button"
                onClick={() => setChoisiId(x.id)}
                className={cx(
                  'shrink-0 rounded-2xl border-2 px-5 py-3 font-display font-bold',
                  actif ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white',
                )}
              >
                {fmtPlage(x.debut, x.fin)}
                {live && ' · en cours'}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Card className="p-4">
            <p className="section-title text-xs">Présents</p>
            <p className="font-display text-4xl font-black">
              {st.presents} <span className="text-xl text-slate-500">/ {st.occupes}</span>
            </p>
          </Card>
          <button type="button" onClick={() => setQr(true)} className="flex items-center justify-center gap-2 rounded-3xl bg-brand-soft p-4 font-display text-lg font-bold text-brand-dark">
            <QrIcon className="h-6 w-6" /> Afficher le QR de pointage
          </button>
        </div>

        {remplacements.map((r) => {
          const desiste = byId(state.users, byId(state.affectations, r.affectationDesisteeId)?.benevoleId);
          const cr = byId(state.creneaux, r.creneauId)!;
          return (
            <Link key={r.id} to={`/pole/creneaux/${cr.id}`} className="block rounded-3xl border-2 border-red-300 bg-red-50 p-4">
              <p className="font-display font-bold text-red-700">
                Désistement de {desiste?.prenom} · {r.statut === 'escaladee' ? 'à remplacer à la main' : 'remplacement en cours'}
              </p>
              <p className="text-sm text-red-800">
                {fmtPlage(cr.debut, cr.fin)} · vague {r.vague} / 3 · {r.sollicitations.filter((s) => s.vague === r.vague).length} bénévoles sollicités
              </p>
            </Link>
          );
        })}

        <SectionTitle>Mon équipe</SectionTitle>
        <div className="space-y-2">
          {aPointer.length === 0 && presents.length === 0 && <p className="text-sm text-slate-600">Personne sur ce créneau.</p>}
          {aPointer.map((a) => {
            const u = byId(state.users, a.benevoleId)!;
            const ligne =
              a.statut === 'a_risque'
                ? `À risque${u.mobileVerifie ? ' · non confirmé' : ' · mobile non vérifié'}`
                : a.statut === 'absente'
                  ? 'Absent non prévenu'
                  : a.statut === 'confirmee'
                    ? 'Confirmé · pas encore arrivé'
                    : a.statut === 'en_attente'
                      ? 'En attente de validation'
                      : 'Inscrit · non confirmé';
            return (
              <Card key={a.id} className={cx('flex items-center gap-3 p-4', a.statut === 'a_risque' && 'border-red-300')}>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-bold">{nomCourt(u)}</p>
                  <p className={cx('text-sm', a.statut === 'a_risque' || a.statut === 'absente' ? 'text-red-700' : 'text-slate-600')}>{ligne}</p>
                </div>
                {a.statut !== 'absente' && a.statut !== 'en_attente' && (
                  <Button size="lg" disabled={!pointageOuvert || !online} onClick={() => update((d, t) => pointer(d, t, me.id, a.id, 'arrivee'))}>
                    Pointer
                  </Button>
                )}
                {voitTel && u.mobile && (
                  <a href={`tel:${u.mobile.replace(/\s/g, '')}`} className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-slate-300" aria-label={`Appeler ${u.prenom}`}>
                    <Phone className="h-5 w-5" />
                  </a>
                )}
              </Card>
            );
          })}
          {presents.slice(0, 2).map((a) => {
            const u = byId(state.users, a.benevoleId)!;
            return (
              <Card key={a.id} className="flex items-center gap-3 p-4">
                <div className="flex-1">
                  <p className="font-display text-lg font-bold">{nomCourt(u)}</p>
                  <p className="text-sm text-brand-dark">Présent · {a.arriveeLe && fmtHeure(a.arriveeLe)}</p>
                </div>
                {voitTel && u.mobile && (
                  <a href={`tel:${u.mobile.replace(/\s/g, '')}`} className="flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-300" aria-label={`Appeler ${u.prenom}`}>
                    <Phone className="h-5 w-5" />
                  </a>
                )}
              </Card>
            );
          })}
          <Link to={`/pole/creneaux/${c.id}`} className="block py-2 text-center text-slate-600 underline">
            {presents.length > 2 ? `+ ${presents.length - 2} présents · ` : ''}voir toute l'équipe
          </Link>
        </div>
      </div>
      {qr && <QrModal creneauId={c.id} titre={`${pole?.nom} · ${fmtCreneau(c.debut, c.fin)}`} onClose={() => setQr(false)} />}
    </div>
  );
};

export const MonPole = () => {
  const { state, membership, now } = useAuth();
  const pole = byId(state.poles, membership.poleId);
  const creneaux = state.creneaux.filter((c) => {
    const e = byId(state.evenements, c.evenementId);
    return c.poleId === membership.poleId && toMs(c.fin) > now && e && e.statut !== 'brouillon' && e.statut !== 'annule';
  });
  const prochainEv = byId(state.evenements, [...creneaux].sort((a, b) => a.debut.localeCompare(b.debut))[0]?.evenementId);
  return (
    <>
      <PageHeader title={`Pôle ${pole?.nom ?? ''}`} subtitle="Créneaux à venir de votre pôle" />
      <CreneauxListe creneaux={creneaux} lien={(c) => `/pole/creneaux/${c.id}`} />
      {prochainEv && membership.poleId && (
        <>
          <SectionTitle>Messagerie · {prochainEv.titre}</SectionTitle>
          <Card className="p-4">
            <ChatPanel evenementId={prochainEv.id} poleIds={[membership.poleId]} peutModerer={false} />
          </Card>
        </>
      )}
    </>
  );
};

export const AlertesPole = () => {
  const { state, membership, org, now, me } = useAuth();
  const alertes = alertesATraiter(state, org.id, now, membership.poleId);
  const notifs = state.notifications.filter((n) => n.userId === me.id && n.type === 'alerte').slice(0, 10);
  return (
    <>
      <PageHeader title="Alertes" />
      {alertes.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {alertes.map((a) => (
            <AlerteCard key={`${a.type}-${a.creneau.id}`} alerte={a} to={`/pole/creneaux/${a.creneau.id}`} />
          ))}
        </div>
      ) : (
        <EmptyState icon={<CheckCircle2 className="h-6 w-6" />} title="Aucune alerte sur votre pôle" />
      )}
      {notifs.length > 0 && (
        <>
          <SectionTitle>Historique</SectionTitle>
          <Card className="divide-y divide-slate-100">
            {notifs.map((n) => (
              <Link key={n.id} to={n.lien?.replace('/org/', '/pole/') ?? '#'} className="block px-4 py-3 hover:bg-surface">
                <p className="font-display font-bold">{n.titre}</p>
                <p className="text-sm text-slate-600">{n.message}</p>
              </Link>
            ))}
          </Card>
        </>
      )}
    </>
  );
};
