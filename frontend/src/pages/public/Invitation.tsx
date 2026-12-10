import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { CalendarDays, Clock, Link2Off, MapPin } from 'lucide-react';
import type { Creneau, Id } from '../../domain/types';
import { byId, creneauxDeLEvenement, statsCreneau } from '../../domain/rules';
import { cleJour, dureeHeures, fmtCreneau, fmtJourLong, fmtPlage, initialesOrg, nomCourt, TEMPS, toMs } from '../../domain/format';
import { creerBenevole, etatInvitation, inscrire } from '../../domain/actions';
import { AIDE_MOT_DE_PASSE, erreurMotDePasse } from '../../domain/motDePasse';
import { useStore } from '../../app/store';
import { Badge, Button, ButtonLink, Callout, Card, Field, Input, Modal, PasswordInput, RadioCards, cx } from '../../ui/kit';
import { PublicLayout } from './PublicLayout';
import { telechargerIcs } from '../../utils/download';
import { InstallCard } from '../../components/InstallCard';
import { AutorisationParentale } from '../../components/AutorisationParentale';
import { asset } from '../../utils/asset';

type Etape = 'accueil' | 'creneau' | 'formulaire' | 'pourvu' | 'fin';

/**
 * Parcours du bénévole invité (wireframes 1 à 4 + états) :
 * lien → présentation → choix du créneau → formulaire minimal → inscrit et connecté.
 * Décision 9.1 : connexion directe après le formulaire, sans vérification SMS.
 */
export const Invitation = () => {
  const { code = '' } = useParams();
  const { state, now, update, login, me, session } = useStore();
  const navigate = useNavigate();
  const lien = state.invitations.find((l) => l.code.toUpperCase() === code.toUpperCase());
  const etatLien = etatInvitation(lien, now);
  const org = byId(state.organisations, lien?.orgId);
  const ev = byId(state.evenements, lien?.evenementId);
  const proposition = ev?.modeInscription === 'proposition';

  const [etape, setEtape] = useState<Etape>('accueil');
  const [creneauId, setCreneauId] = useState<Id>();
  const [form, setForm] = useState({ prenom: me?.prenom ?? '', nom: me?.nom ?? '', mobile: me?.mobile ?? '', motDePasse: '', majeur: me ? (me.majeur ? 'oui' : 'non') : undefined as 'oui' | 'non' | undefined });
  const [notice, setNotice] = useState(false);
  const [resultat, setResultat] = useState<{ statut: string; userId: Id; creneauId?: Id }>();

  const creneaux = useMemo(
    () => (ev ? creneauxDeLEvenement(state, ev.id).filter((c) => toMs(c.debut) > now) : []),
    [state, ev, now],
  );
  const parJour = useMemo(() => {
    const m = new Map<string, Creneau[]>();
    creneaux.forEach((c) => m.set(cleJour(c.debut), [...(m.get(cleJour(c.debut)) ?? []), c]));
    return [...m.values()];
  }, [creneaux]);
  const choisi = byId(state.creneaux, creneauId);
  const evenementActif = ev && ev.statut !== 'brouillon' && ev.statut !== 'annule' && ev.statut !== 'clos';

  // ---------------------------------------------------------------- Lien invalide
  if (etatLien !== 'valide' || !org || (ev && !evenementActif)) {
    return (
      <PublicLayout>
        <div className="space-y-5 pt-6 text-center">
          <span className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-slate-100 text-slate-600">
            <Link2Off className="h-10 w-10" />
          </span>
          <h1 className="font-display text-3xl font-black">Ce lien n'est plus valable</h1>
          <p className="text-slate-600">Il a peut-être expiré, atteint son nombre maximum d'inscriptions, ou été désactivé par l'association.</p>
          <Card className="bg-surface p-5 text-left">
            <p className="font-display font-bold">Demandez un nouveau lien</p>
            <p className="mt-1 text-slate-600">Contactez la personne qui vous a invité{org ? ` ou l'association ${org.nom}` : ''}.</p>
          </Card>
          <p className="pt-4 font-display font-bold">Vous êtes déjà inscrit ?</p>
          <ButtonLink to="/connexion" size="lg" block>
            Se connecter
          </ButtonLink>
        </div>
      </PublicLayout>
    );
  }

  const valider = (creneauCible: Id | undefined, listeAttente = false) => {
    if (creneauCible) {
      const c = byId(state.creneaux, creneauCible)!;
      if (!listeAttente && statsCreneau(state, c, Date.now()).complet) {
        setEtape('pourvu');
        return;
      }
    }
    const r = update((d, t) => {
      let userId = session?.userId;
      if (!userId) {
        userId = creerBenevole(d, {
          prenom: form.prenom,
          nom: form.nom,
          mobile: form.mobile,
          motDePasse: form.motDePasse,
          majeur: form.majeur === 'oui',
        }).id;
      }
      const l = d.invitations.find((x) => x.id === lien!.id)!;
      l.utilisations += 1;
      if (!d.memberships.some((m) => m.userId === userId && m.orgId === org.id)) {
        d.memberships.push({ id: `mem_${userId}_${org.id}`, userId, orgId: org.id, role: 'benevole' });
      }
      if (creneauCible) {
        const res = inscrire(d, t, userId, creneauCible, { validationRequise: l.validationRequise });
        return { statut: res.statut, userId, creneauId: creneauCible };
      }
      return { statut: proposition ? 'proposition' : 'membre', userId };
    });
    if (!session) login(r.userId, `mem_${r.userId}_${org.id}`);
    setResultat(r);
    setEtape('fin');
  };

  const mineurSurPosteMajeur = form.majeur === 'non' && choisi?.reserveMajeurs;
  const formulaireValide =
    !!session ||
    (form.prenom.trim() && form.nom.trim() && form.mobile.replace(/\D/g, '').length >= 10 && !erreurMotDePasse(form.motDePasse) && form.majeur);

  // ---------------------------------------------------------------- 1 · Arrivée par le lien
  if (etape === 'accueil') {
    const heures = creneaux.map((c) => dureeHeures(c.debut, c.fin));
    return (
      <PublicLayout
        right={
          !session && (
            <Link to={`/connexion?next=${encodeURIComponent(`/i/${code}`)}`} className="font-display font-bold text-brand-dark">
              Déjà inscrit ?
            </Link>
          )
        }
        footer={
          <>
            <Button size="lg" block onClick={() => setEtape(ev && !proposition ? 'creneau' : 'formulaire')}>
              {ev && !proposition ? 'Choisir mon créneau' : ev ? 'Proposer mon aide' : `Rejoindre ${org.nom}`}
            </Button>
            <p className="mt-2 text-center text-sm text-slate-500">Sans mot de passe · environ 1 minute</p>
          </>
        }
      >
        <div className="-mx-4 -mt-6 mb-6 flex h-44 items-center justify-center bg-brand-soft">
          {ev?.visuelUrl ? <img src={ev.visuelUrl} alt="" className="h-full w-full object-cover" /> : <img src={asset('images/MASCOTTE.png')} alt="" className="h-24" />}
        </div>
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft font-display font-black text-brand-dark">
            {initialesOrg(org.nom)}
          </span>
          <p className="font-display font-bold text-slate-700">{org.nom} vous invite</p>
        </div>
        <h1 className="mt-4 font-display text-3xl font-black">{ev?.titre ?? `Rejoindre ${org.nom}`}</h1>
        {ev ? (
          <>
            <ul className="mt-4 space-y-2 text-slate-800">
              <li className="flex items-center gap-3">
                <CalendarDays className="h-5 w-5 text-brand" />
                {cleJour(ev.debut) === cleJour(ev.fin) ? fmtJourLong(ev.debut) : `Du ${fmtJourLong(ev.debut)} au ${fmtJourLong(ev.fin).toLowerCase()}`}
              </li>
              <li className="flex items-center gap-3">
                <MapPin className="h-5 w-5 text-brand" />
                {ev.lieu}
              </li>
              {heures.length > 0 && (
                <li className="flex items-center gap-3">
                  <Clock className="h-5 w-5 text-brand" />
                  Créneaux de {Math.min(...heures)} à {Math.max(...heures)} heures
                </li>
              )}
            </ul>
            <p className="mt-4 text-slate-700">{ev.description}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {ev.avantages.map((a) => (
                <Badge key={a} tone="green">
                  {a}
                </Badge>
              ))}
              {!proposition && <Badge tone="green">{creneaux.filter((c) => !statsCreneau(state, c, now).complet).length} créneaux ouverts</Badge>}
              {proposition && <Badge tone="blue">Les chefs de pôle proposent les créneaux</Badge>}
            </div>
          </>
        ) : (
          <p className="mt-3 text-slate-700">Rejoignez l'équipe des bénévoles : vous recevrez les propositions de créneaux et pourrez vous inscrire en un clic.</p>
        )}
      </PublicLayout>
    );
  }

  // ---------------------------------------------------------------- 2 · Choix du créneau
  if (etape === 'creneau' && ev) {
    return (
      <PublicLayout
        title="Choisissez un créneau"
        subtitle={ev.titre}
        onBack={() => setEtape('accueil')}
        progress={[1, 2]}
        logo={false}
        footer={
          <Button size="lg" block disabled={!choisi} onClick={() => setEtape('formulaire')}>
            Continuer
          </Button>
        }
      >
        {parJour.length === 0 && <Callout tone="amber">Aucun créneau à venir sur cet événement.</Callout>}
        {parJour.map((liste) => (
          <section key={liste[0].id} className="mb-6">
            <h2 className="section-title mb-3">{fmtJourLong(liste[0].debut)}</h2>
            <div className="space-y-2">
              {liste.map((c) => {
                const st = statsCreneau(state, c, now);
                const pole = byId(state.poles, c.poleId);
                if (st.complet)
                  return (
                    <div key={c.id} className={cx('flex items-center justify-between gap-3 rounded-2xl border-2 border-dashed px-4 py-3', creneauId === c.id ? 'border-brand bg-brand-soft' : 'border-slate-300 bg-slate-50')}>
                      <div>
                        <p className="font-display font-bold text-slate-700">
                          {fmtPlage(c.debut, c.fin)} · {pole?.nom}
                        </p>
                        <p className="text-sm text-slate-600">Complet</p>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setCreneauId(c.id);
                          setEtape('formulaire');
                        }}
                      >
                        Liste d'attente
                      </Button>
                    </div>
                  );
                return (
                  <RadioCards
                    key={c.id}
                    name="creneau"
                    value={creneauId}
                    onChange={setCreneauId}
                    options={[
                      {
                        value: c.id,
                        label: `${fmtPlage(c.debut, c.fin)} · ${pole?.nom}`,
                        hint: (
                          <>
                            {c.poste} · {st.placesRestantes} place{st.placesRestantes > 1 ? 's' : ''} restante{st.placesRestantes > 1 ? 's' : ''}
                            {c.reserveMajeurs && (
                              <span className="ml-2 inline-block">
                                <Badge tone="slate">Réservé aux majeurs</Badge>
                              </span>
                            )}
                          </>
                        ),
                      },
                    ]}
                  />
                );
              })}
            </div>
          </section>
        ))}
      </PublicLayout>
    );
  }

  // ---------------------------------------------------------------- État · créneau pourvu pendant la saisie
  if (etape === 'pourvu' && choisi) {
    const pole = byId(state.poles, choisi.poleId);
    const autres = creneaux.filter((c) => c.id !== choisi.id && !statsCreneau(state, c, now).complet).slice(0, 3);
    return (
      <PublicLayout title="Vos informations" onBack={() => setEtape('formulaire')} logo={false}>
        <Callout tone="amber" title="Ce créneau vient d'être pourvu">
          Quelqu'un a pris la dernière place ({pole?.nom}, {fmtCreneau(choisi.debut, choisi.fin)}) pendant que vous remplissiez le formulaire. Vos informations sont
          conservées.
        </Callout>
        <h2 className="section-title mb-3 mt-6">Que voulez-vous faire ?</h2>
        <button type="button" onClick={() => valider(choisi.id, true)} className="w-full rounded-2xl border-2 border-brand bg-brand-soft p-4 text-left">
          <p className="font-display font-bold">Rejoindre la liste d'attente</p>
          <p className="text-sm text-slate-700">Vous serez prévenu si une place se libère sur ce créneau.</p>
        </button>
        <h2 className="section-title mb-3 mt-6">Ou choisir un autre créneau</h2>
        <div className="space-y-2">
          {autres.map((c) => (
            <Card key={c.id} className="flex items-center justify-between p-4">
              <div>
                <p className="font-display font-bold">
                  {fmtCreneau(c.debut, c.fin)} · {byId(state.poles, c.poleId)?.nom}
                </p>
                <p className="text-sm text-slate-600">{statsCreneau(state, c, now).placesRestantes} places restantes</p>
              </div>
              <Button
                variant="ghost"
                onClick={() => {
                  setCreneauId(c.id);
                  valider(c.id);
                }}
              >
                Choisir
              </Button>
            </Card>
          ))}
        </div>
        <button type="button" className="mt-4 w-full font-display font-bold text-brand-dark" onClick={() => setEtape('creneau')}>
          Voir tous les créneaux
        </button>
      </PublicLayout>
    );
  }

  // ---------------------------------------------------------------- 3 · Formulaire minimal
  if (etape === 'formulaire') {
    const complet = choisi && statsCreneau(state, choisi, now).complet;
    return (
      <PublicLayout
        title="Vos informations"
        onBack={() => setEtape(ev && !proposition ? 'creneau' : 'accueil')}
        progress={ev && !proposition ? [2, 2] : undefined}
        logo={false}
        footer={
          <Button size="lg" block disabled={!formulaireValide || !!mineurSurPosteMajeur} onClick={() => valider(choisi?.id, !!complet)}>
            {complet ? "Rejoindre la liste d'attente" : 'Valider mon inscription'}
          </Button>
        }
      >
        <form className="space-y-5" onSubmit={(e) => e.preventDefault()}>
          {choisi && (
            <div className="flex items-center justify-between rounded-2xl bg-brand-soft p-4">
              <div>
                <p className="font-display font-bold">{fmtCreneau(choisi.debut, choisi.fin)}</p>
                <p className="text-sm text-slate-700">
                  {byId(state.poles, choisi.poleId)?.nom} · {ev?.titre}
                  {complet && " · liste d'attente"}
                </p>
              </div>
              <button type="button" className="font-display font-bold text-brand-dark underline" onClick={() => setEtape('creneau')}>
                Modifier
              </button>
            </div>
          )}
          {session && me ? (
            <Callout tone="slate" title={`Connecté en tant que ${me.prenom} ${me.nom}`}>
              Votre inscription utilisera votre compte existant.
            </Callout>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Prénom">{(id) => <Input id={id} value={form.prenom} onChange={(e) => setForm({ ...form, prenom: e.target.value })} autoComplete="given-name" required />}</Field>
                <Field label="Nom">{(id) => <Input id={id} value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} autoComplete="family-name" required />}</Field>
              </div>
              <Field label="Téléphone mobile" hint="Pour vos rappels et pour vous reconnecter. Les autres bénévoles ne le voient jamais.">
                {(id) => (
                  <Input
                    id={id}
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="06 12 34 56 78"
                    value={form.mobile}
                    onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                    required
                  />
                )}
              </Field>
              <Field
                label="Mot de passe"
                hint={AIDE_MOT_DE_PASSE}
                error={form.motDePasse ? erreurMotDePasse(form.motDePasse) : undefined}
              >
                {(id) => (
                  <PasswordInput
                    id={id}
                    autoComplete="new-password"
                    value={form.motDePasse}
                    onChange={(e) => setForm({ ...form, motDePasse: e.target.value })}
                    required
                  />
                )}
              </Field>
              <fieldset>
                <legend className="mb-2 font-display text-sm font-bold">Avez-vous 18 ans ou plus ?</legend>
                <RadioCards
                  name="majeur"
                  columns={2}
                  value={form.majeur}
                  onChange={(v) => setForm({ ...form, majeur: v })}
                  options={[
                    { value: 'oui', label: 'Oui' },
                    { value: 'non', label: 'Non' },
                  ]}
                />
              </fieldset>
              {mineurSurPosteMajeur && (
                <Callout tone="red" title="Ce créneau est réservé aux majeurs" action={<Button variant="secondary" size="sm" onClick={() => setEtape('creneau')}>Changer de créneau</Button>} />
              )}
              <div className="rounded-2xl border border-slate-200 bg-surface p-4 text-sm text-slate-700">
                {org.nom} utilise ces informations pour organiser l'événement et vous envoyer des rappels. Elles sont supprimées {Math.round(org.dureeConservationMois / 12)} ans après
                votre dernière participation.{' '}
                <button type="button" className="font-bold text-brand-dark underline" onClick={() => setNotice(true)}>
                  Lire la notice d'information
                </button>
              </div>
            </>
          )}
        </form>
        {notice && (
          <Modal title="Notice d'information" onClose={() => setNotice(false)}>
            <p className="whitespace-pre-line text-sm text-slate-700">{org.notice}</p>
          </Modal>
        )}
      </PublicLayout>
    );
  }

  // ---------------------------------------------------------------- 4 · Fin (et états)
  const u = byId(state.users, resultat?.userId);
  const c = byId(state.creneaux, resultat?.creneauId);
  const pole = byId(state.poles, c?.poleId);
  const chef = c ? state.memberships.find((m) => m.role === 'chef_pole' && m.poleId === c.poleId) : undefined;
  const chefUser = byId(state.users, chef?.userId);

  if (resultat?.statut === 'en_attente' && u && !u.majeur) {
    return (
      <PublicLayout logo={false}>
        <Badge tone="amber">En attente d'autorisation parentale</Badge>
        <h1 className="mt-4 font-display text-3xl font-black">Presque fini, {u.prenom} !</h1>
        <p className="mt-3 text-slate-700">
          Ta place sur le créneau {pole?.nom} ({c && fmtCreneau(c.debut, c.fin)}) est notée. Comme tu as moins de 18 ans, il nous faut l'accord d'un parent avant de te
          confirmer.
        </p>
        <div className="mt-6">
          <AutorisationParentale userId={u.id} />
        </div>
        <ButtonLink to="/benevole" variant="ghost" block className="mt-6">
          Je le ferai plus tard
        </ButtonLink>
      </PublicLayout>
    );
  }

  if (resultat?.statut === 'proposition' && ev && u) {
    return <ProposerDispos evenementId={ev.id} prenom={u.prenom} onFin={() => navigate('/benevole')} />;
  }

  const titre =
    resultat?.statut === 'liste_attente'
      ? `Vous êtes sur liste d'attente, ${u?.prenom} !`
      : resultat?.statut === 'en_attente'
        ? `Demande envoyée, ${u?.prenom} !`
        : `C'est noté, ${u?.prenom} !`;
  const texte =
    resultat?.statut === 'liste_attente'
      ? 'Vous serez prévenu dès qu’une place se libère.'
      : resultat?.statut === 'en_attente'
        ? "L'organisateur doit valider votre inscription. Vous recevrez un SMS dès qu'elle est confirmée."
        : resultat?.statut === 'membre'
          ? `Bienvenue chez ${org.nom}. Vous pouvez maintenant choisir vos créneaux.`
          : 'Vous êtes inscrit. On vous enverra un rappel deux jours avant pour confirmer votre présence.';

  return (
    <PublicLayout logo={false} footer={<ButtonLink to="/benevole" variant="ghost" block>Voir mon espace bénévole</ButtonLink>}>
      <div className="text-center">
        <img src={asset('images/MASCOTTE.png')} alt="" className="mx-auto h-28 w-auto" />
        <h1 className="mt-6 font-display text-3xl font-black">{titre}</h1>
        <p className="mt-3 text-slate-700">{texte}</p>
      </div>
      {c && ev && (
        <Card className="mt-6 p-5">
          <Badge tone={resultat?.statut === 'inscrite' ? 'green' : 'amber'}>
            {resultat?.statut === 'inscrite' ? 'Inscrit' : resultat?.statut === 'liste_attente' ? "Liste d'attente" : 'En attente'}
          </Badge>
          <p className="mt-3 font-display text-lg font-bold">
            {pole?.nom} · {ev.titre}
          </p>
          <p className="mt-1 text-slate-700">
            {fmtCreneau(c.debut, c.fin)} · {ev.lieu}
          </p>
          {chefUser && <p className="mt-1 text-slate-700">Chef de pôle : {nomCourt(chefUser)}</p>}
          <Button
            variant="secondary"
            block
            className="mt-4"
            onClick={() => telechargerIcs('bnevo-creneau.ics', { titre: `${pole?.nom} · ${ev.titre}`, debut: c.debut, fin: c.fin, lieu: ev.lieu, description: c.poste })}
          >
            Ajouter à mon agenda
          </Button>
        </Card>
      )}
      <div className="mt-6">
        <InstallCard />
      </div>
    </PublicLayout>
  );
};

/** État « mode sur proposition » : déclarer ses disponibilités pour l'événement. */
const ProposerDispos = ({ evenementId, prenom, onFin }: { evenementId: Id; prenom: string; onFin: () => void }) => {
  const { state, update, me, toast } = useStore();
  const ev = byId(state.evenements, evenementId)!;
  const jours: string[] = [];
  for (let t = toMs(ev.debut); t <= toMs(ev.fin); t += TEMPS.DAY) jours.push(new Date(t).toISOString());
  const options = jours.flatMap((j) => [
    { id: `${cleJour(j)}_matin`, label: `${fmtJourLong(j).split(' ')[0].slice(0, 3)}. matin` },
    { id: `${cleJour(j)}_apresmidi`, label: `${fmtJourLong(j).split(' ')[0].slice(0, 3)}. après-midi` },
  ]);
  const [choix, setChoix] = useState<string[]>(me?.disponibilites.parEvenement[evenementId] ?? []);
  return (
    <PublicLayout logo={false} footer={<ButtonLink to="/benevole" variant="ghost" block>Voir mon espace bénévole</ButtonLink>}>
      <div className="text-center">
        <img src={asset('images/MASCOTTE.png')} alt="" className="mx-auto h-28 w-auto" />
        <h1 className="mt-6 font-display text-3xl font-black">Merci, {prenom} !</h1>
        <p className="mt-3 text-slate-700">
          Pour {ev.titre}, ce sont les chefs de pôle qui proposent les créneaux. Vous recevrez une proposition par SMS, à accepter ou refuser en un clic.
        </p>
      </div>
      <Card className="mt-6 p-5">
        <p className="font-display text-lg font-bold">Quand êtes-vous disponible ?</p>
        <p className="text-sm text-slate-600">Facultatif · aide à vous proposer le bon créneau</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {options.map((o) => {
            const on = choix.includes(o.id);
            return (
              <label key={o.id} className={cx('flex cursor-pointer items-center gap-3 rounded-2xl border-2 px-3 py-3', on ? 'border-brand bg-brand-soft' : 'border-slate-200')}>
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-[var(--color-brand)]"
                  checked={on}
                  onChange={() => setChoix(on ? choix.filter((x) => x !== o.id) : [...choix, o.id])}
                />
                <span className="font-display font-bold">{o.label}</span>
              </label>
            );
          })}
        </div>
        <Button
          block
          className="mt-4"
          onClick={() => {
            if (me)
              update((d) => {
                const u = d.users.find((x) => x.id === me.id)!;
                u.disponibilites.parEvenement[evenementId] = choix;
              });
            toast('Disponibilités enregistrées');
            onFin();
          }}
        >
          Enregistrer mes disponibilités
        </Button>
      </Card>
    </PublicLayout>
  );
};
