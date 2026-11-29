import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { ArrowLeft, Bell, Phone, Printer, QrCode as QrIcon } from 'lucide-react';
import type { Affectation } from '../../domain/types';
import { CASCADE, MOTIFS, byId, fenetreEvenement, finDeVague, occupe, statsCreneau, suggestions } from '../../domain/rules';
import { TEMPS, fmtCreneau, fmtDateHeure, fmtDuree, fmtEcheance, fmtHeure, nomComplet, nomCourt, randomToken, toMs } from '../../domain/format';
import {
  annulerPointage,
  audit,
  desister,
  escalader,
  lancerVague,
  marquerAbsent,
  notifier,
  pointer,
  proposer,
  validerAffectation,
} from '../../domain/actions';
import { useAuth } from '../../app/store';
import { StatutBadge } from '../../components/domain';
import { QrModal } from '../../components/qr';
import { Avatar, Badge, Button, ButtonLink, Callout, Card, PageHeader, SectionTitle, Stat, cx } from '../../ui/kit';

export const CreneauDetail = () => {
  const { id } = useParams();
  const { state, me, membership, now, update, toast, online } = useAuth();
  const [qr, setQr] = useState(false);
  const [historique, setHistorique] = useState(false);
  const c = byId(state.creneaux, id);
  const estOrga = membership.role === 'organisateur';
  if (!c || (!estOrga && membership.poleId !== c.poleId)) return <Navigate to={estOrga ? '/org' : '/pole'} replace />;
  const ev = byId(state.evenements, c.evenementId)!;
  const pole = byId(state.poles, c.poleId);
  const point = ev.points.find((p) => p.id === c.pointId);
  const st = statsCreneau(state, c, now);
  const affectations = state.affectations.filter((a) => a.creneauId === c.id);
  const actives = affectations.filter((a) => occupe(a) || a.statut === 'absente');
  const attente = affectations.filter((a) => a.statut === 'liste_attente');
  const passees = affectations.filter((a) => a.statut === 'desistee' || a.statut === 'remplacee');
  const demande = [...state.remplacements].reverse().find((r) => r.creneauId === c.id);
  const voitTel = estOrga || fenetreEvenement(ev, now);
  const debut = toMs(c.debut);
  const fin = toMs(c.fin);
  const pointageOuvert = now >= debut - TEMPS.HOUR && now <= fin + 2 * TEMPS.HOUR;
  const aVenir = debut > now;
  const exclus = affectations.map((a) => a.benevoleId);
  const sugg = aVenir ? suggestions(state, c, now, exclus).slice(0, 8) : [];
  const retour = estOrga ? `/org/evenements/${ev.id}` : '/pole';

  const relancer = (a: Affectation) => {
    update((d) => {
      const token = randomToken();
      d.jetons.push({ token, type: 'confirmation', userId: a.benevoleId, affectationId: a.id, expireLe: c.debut });
      notifier(d, a.benevoleId, 'Confirmez votre présence', `${ev.titre} · ${pole?.nom}, ${fmtCreneau(c.debut, c.fin)}`, 'action', `/a/${token}`);
      audit(d, ev.orgId, me.id, 'Relance confirmation', `${nomCourt(byId(d.users, a.benevoleId)!)} · ${pole?.nom}`);
    });
    toast(`Relance envoyée${debut - now < 3 * TEMPS.HOUR ? ' (notification, email et SMS)' : ' (notification et email)'}`);
  };

  const ligne = (a: Affectation) => {
    const u = byId(state.users, a.benevoleId)!;
    return (
      <div key={a.id} className={cx('flex flex-wrap items-center gap-3 px-4 py-3', a.statut === 'a_risque' && 'bg-red-50/60')}>
        <Avatar prenom={u.prenom} nom={u.nom} url={u.avatarUrl} size={40} />
        <div className="min-w-40 flex-1">
          <p className="font-display font-bold">
            {estOrga ? <Link to={`/org/benevoles/${u.id}`} className="hover:underline">{nomComplet(u)}</Link> : nomComplet(u)}
            {!u.majeur && <Badge tone="amber" className="ml-2">Mineur</Badge>}
          </p>
          <p className="text-sm text-slate-600">
            <StatutBadge statut={a.statut} />
            {a.arriveeLe && <span className="ml-2">arrivée {fmtHeure(a.arriveeLe)}</span>}
            {a.departLe && <span className="ml-2">· départ {fmtHeure(a.departLe)}</span>}
            {a.source === 'remplacement' && <span className="ml-2">· remplaçant</span>}
            {!u.mobileVerifie && <span className="ml-2 text-red-700">· mobile non vérifié</span>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {a.statut === 'en_attente' &&
            (u.majeur ? (
              <Button size="sm" onClick={() => update((d) => validerAffectation(d, me.id, a.id))}>
                Valider
              </Button>
            ) : (
              estOrga && (
                <ButtonLink to={`/org/benevoles/${u.id}`} size="sm" variant="secondary">
                  Autorisation parentale
                </ButtonLink>
              )
            ))}
          {(a.statut === 'inscrite' || a.statut === 'a_risque' || a.statut === 'proposee') && aVenir && (
            <Button size="sm" variant="secondary" onClick={() => relancer(a)}>
              <Bell className="h-4 w-4" /> Relancer
            </Button>
          )}
          {['confirmee', 'inscrite', 'a_risque'].includes(a.statut) && pointageOuvert && (
            <>
              <Button size="sm" disabled={!online} onClick={() => update((d, t) => pointer(d, t, me.id, a.id, 'arrivee'))}>
                Pointer
              </Button>
              {now > debut && (
                <Button size="sm" variant="danger" disabled={!online} onClick={() => update((d) => marquerAbsent(d, me.id, a.id))}>
                  Absent
                </Button>
              )}
            </>
          )}
          {a.statut === 'presente' && !a.departLe && pointageOuvert && (
            <Button size="sm" variant="secondary" onClick={() => update((d, t) => pointer(d, t, me.id, a.id, 'depart'))}>
              Départ
            </Button>
          )}
          {(a.statut === 'presente' || a.statut === 'absente') && pointageOuvert && (
            <Button size="sm" variant="ghost" onClick={() => update((d) => annulerPointage(d, me.id, a.id))}>
              Annuler
            </Button>
          )}
          {voitTel && u.mobile && (
            <a href={`tel:${u.mobile.replace(/\s/g, '')}`} className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-300 px-3 text-sm font-bold" aria-label={`Appeler ${u.prenom}`}>
              <Phone className="h-4 w-4" /> <span className="hidden sm:inline">{u.mobile}</span>
            </a>
          )}
          {estOrga && occupe(a) && aVenir && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                update((d, t) => desister(d, t, a.id, 'autre', `Retiré par ${me.prenom}`));
                toast('Bénévole retiré, remplacement lancé', 'info');
              }}
            >
              Retirer
            </Button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      <PageHeader
        back={
          <Link to={retour} className="mb-2 inline-flex items-center gap-1 text-sm font-bold text-slate-600">
            <ArrowLeft className="h-4 w-4" /> {ev.titre}
          </Link>
        }
        title={`${pole?.nom} · ${c.poste}`}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            {fmtCreneau(c.debut, c.fin)} · {point?.nom ?? ev.lieu}
            <Badge tone={now >= debut && now < fin ? 'blue' : 'slate'}>{fmtEcheance(c.debut, c.fin, now)}</Badge>
            {c.reserveMajeurs && <Badge tone="slate">Réservé aux majeurs</Badge>}
            {c.competencesRequises.map((id) => (
              <Badge key={id} tone="slate">
                {byId(state.competences, id)?.nom}
              </Badge>
            ))}
          </span>
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => setQr(true)}>
              <QrIcon className="h-4 w-4" /> QR de pointage
            </Button>
            <ButtonLink to={`/imprimer/emargement/${c.id}`} target="_blank" variant="secondary">
              <Printer className="h-4 w-4" /> Feuille d'émargement
            </ButtonLink>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Inscrits" value={`${st.occupes} / ${c.effectifMax}`} sub={`minimum ${c.effectifMin}`} />
        <Stat label="Confirmés" value={st.confirmes} />
        <Stat label="Présents" value={st.presents} tone="green" />
        <Stat label="Liste d'attente" value={st.attente} />
      </div>

      <div className="mt-6 space-y-3">
        {st.aRisque.length > 0 && (
          <Callout tone="red" title={`À risque · ${st.aRisque.length} non confirmé${st.aRisque.length > 1 ? 's' : ''}`}>
            Sans confirmation à H-2. Relancez ou appelez les bénévoles concernés ci-dessous.
            <div className="mt-2">
              <Button size="sm" variant="danger" onClick={() => st.aRisque.forEach(relancer)}>
                Relancer tous les non confirmés
              </Button>
            </div>
          </Callout>
        )}
        {st.sousEffectif && (
          <Callout tone="amber" title={`Sous-effectif · ${st.occupes} / ${c.effectifMin} minimum`}>
            Proposez le créneau aux bénévoles suggérés plus bas ou partagez le lien d'invitation.
          </Callout>
        )}
        {demande && (demande.statut === 'en_cours' || demande.statut === 'escaladee') && (
          <Card className={cx('border-2 p-5', demande.statut === 'escaladee' ? 'border-red-300' : 'border-brand/40')}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Badge tone={demande.statut === 'escaladee' ? 'red' : 'green'}>
                  {demande.statut === 'escaladee' ? 'Escalade · affectation à la main' : `Remplacement · vague ${demande.vague} / ${CASCADE.maxVagues}`}
                </Badge>
                <p className="mt-2 font-display font-bold">
                  Désistement de {nomCourt(byId(state.users, byId(state.affectations, demande.affectationDesisteeId)?.benevoleId)!)}
                </p>
                {demande.statut === 'en_cours' && (
                  <p className="text-sm text-slate-600">
                    Réponse attendue avant {fmtHeure(new Date(finDeVague(demande, c)).toISOString())} (dans {fmtDuree(finDeVague(demande, c) - now)}) · escalade au plus
                    tard à H-1
                  </p>
                )}
              </div>
              {demande.statut === 'en_cours' && (
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => update((d, t) => lancerVague(d, t, d.remplacements.find((r) => r.id === demande.id)!))}>
                    Vague suivante
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => update((d) => escalader(d, d.remplacements.find((r) => r.id === demande.id)!))}>
                    Passer à la main
                  </Button>
                </div>
              )}
            </div>
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {demande.sollicitations.map((so) => {
                const u = byId(state.users, so.benevoleId)!;
                return (
                  <li key={so.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span>
                      <b>{nomCourt(u)}</b> · vague {so.vague} · {so.canaux.join(', ')}
                    </span>
                    <Badge tone={so.statut === 'acceptee' ? 'green' : so.statut === 'envoyee' ? 'blue' : 'slate'}>
                      {{ envoyee: 'En attente', acceptee: 'Accepté', refusee: 'Refusé', expiree: 'Sans réponse', pourvu_autre: 'Pourvu par un autre' }[so.statut]}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </div>

      <SectionTitle>Équipe ({actives.length})</SectionTitle>
      <Card className="divide-y divide-slate-100 overflow-hidden">
        {actives.length === 0 && <p className="p-5 text-sm text-slate-600">Personne n'est encore inscrit sur ce créneau.</p>}
        {actives.map(ligne)}
      </Card>
      {!online && <p className="mt-2 text-sm text-amber-800">Hors connexion : le pointage reprendra au retour du réseau. Utilisez la feuille d'émargement en secours.</p>}

      {attente.length > 0 && (
        <>
          <SectionTitle>Liste d'attente ({attente.length})</SectionTitle>
          <Card className="divide-y divide-slate-100">
            {attente.map((a) => {
              const u = byId(state.users, a.benevoleId)!;
              return (
                <div key={a.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="font-display font-bold">{nomComplet(u)}</span>
                  {!st.complet && (
                    <Button
                      size="sm"
                      onClick={() =>
                        update((d) => {
                          d.affectations.find((x) => x.id === a.id)!.statut = 'inscrite';
                          notifier(d, u.id, 'Une place s’est libérée', `${ev.titre} · ${pole?.nom}, ${fmtCreneau(c.debut, c.fin)}`, 'succes', '/benevole/planning');
                        })
                      }
                    >
                      Inscrire
                    </Button>
                  )}
                </div>
              );
            })}
          </Card>
        </>
      )}

      {aVenir && (st.placesRestantes > 0 || demande?.statut === 'escaladee') && (
        <>
          <SectionTitle>Bénévoles suggérés</SectionTitle>
          <p className="-mt-2 mb-3 text-sm text-slate-600">
            Compétences validées, disponibles, sans chevauchement{c.reserveMajeurs ? ', majeurs' : ''}. Triés par appartenance au pôle puis par répartition équitable.
          </p>
          {sugg.length === 0 ? (
            <Callout tone="amber">Aucun bénévole éligible. Partagez le lien d'invitation de l'événement.</Callout>
          ) : (
            <Card className="divide-y divide-slate-100">
              {sugg.map(({ user: u, memePole, creneauxSurEvenement }) => (
                <div key={u.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <Avatar prenom={u.prenom} nom={u.nom} url={u.avatarUrl} size={36} />
                  <div className="flex-1">
                    <p className="font-display font-bold">{nomComplet(u)}</p>
                    <p className="text-sm text-slate-600">
                      {memePole ? `Membre du pôle ${pole?.nom}` : 'Autre pôle'} · {creneauxSurEvenement} créneau{creneauxSurEvenement > 1 ? 'x' : ''} sur l'événement
                    </p>
                  </div>
                  {voitTel && u.mobile && (
                    <a href={`tel:${u.mobile.replace(/\s/g, '')}`} className="inline-flex h-9 items-center rounded-xl border border-slate-300 px-3" aria-label={`Appeler ${u.prenom}`}>
                      <Phone className="h-4 w-4" />
                    </a>
                  )}
                  <Button size="sm" variant="secondary" onClick={() => { update((d, t) => proposer(d, t, me.id, c.id, u.id)); toast(`Proposition envoyée à ${u.prenom}`); }}>
                    Proposer
                  </Button>
                  <Button size="sm" onClick={() => { update((d, t) => proposer(d, t, me.id, c.id, u.id, true)); toast(`${u.prenom} est affecté`); }}>
                    Affecter
                  </Button>
                </div>
              ))}
            </Card>
          )}
        </>
      )}

      {passees.length > 0 && (
        <>
          <button type="button" className="mt-8 font-display text-sm font-bold text-slate-600 underline" onClick={() => setHistorique(!historique)}>
            {historique ? 'Masquer' : 'Afficher'} les désistements ({passees.length})
          </button>
          {historique && (
            <Card className="mt-3 divide-y divide-slate-100">
              {passees.map((a) => {
                const u = byId(state.users, a.benevoleId)!;
                return (
                  <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <span>
                      <b>{nomComplet(u)}</b> {a.desisteeLe && `· le ${fmtDateHeure(a.desisteeLe)}`} {a.motif && `· motif : ${MOTIFS.find((m) => m.id === a.motif)?.label}`}
                      {a.motifNote && ` · « ${a.motifNote} »`}
                    </span>
                    <StatutBadge statut={a.statut} />
                  </div>
                );
              })}
            </Card>
          )}
        </>
      )}

      {qr && <QrModal creneauId={c.id} titre={`${pole?.nom} · ${fmtCreneau(c.debut, c.fin)}`} onClose={() => setQr(false)} />}
    </>
  );
};
