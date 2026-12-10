import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { MailCheck, ShieldCheck } from 'lucide-react';
import { consommerLienConnexion, demanderLienConnexion, verifierIdentifiants } from '../../domain/actions';
import { MDP_DEMO } from '../../domain/motDePasse';
import { LIBELLE_ROLE, byId } from '../../domain/rules';
import { useStore } from '../../app/store';
import { ACCUEIL_ROLE } from '../../app/navigation';
import { useDeconnexion } from '../../app/useDeconnexion';
import { Button, ButtonLink, Callout, Field, Input, PasswordInput, cx } from '../../ui/kit';
import { PublicLayout } from './PublicLayout';
import { toMs } from '../../domain/format';
import { asset } from '../../utils/asset';

const suite = (next: string | null) => (next && next.startsWith('/') ? next : '/espace');

/** Après 5 échecs, le formulaire se bloque 30 s (le serveur fera sa propre limitation). */
const ECHECS_MAX = 5;
const BLOCAGE_S = 30;

/** Connexion par identifiant et mot de passe ; le lien personnel (EF-03) reste disponible en secours. */
export const Connexion = () => {
  const { state, login } = useStore();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [mode, setMode] = useState<'motdepasse' | 'lien'>('motdepasse');
  const [identifiant, setIdentifiant] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [erreur, setErreur] = useState('');
  const [echecs, setEchecs] = useState(0);
  const [blocage, setBlocage] = useState(0);
  const next = suite(params.get('next'));

  useEffect(() => {
    if (!blocage) return;
    const id = window.setTimeout(() => setBlocage(blocage - 1), 1000);
    return () => window.clearTimeout(id);
  }, [blocage]);

  if (mode === 'lien') return <ConnexionParLien identifiantInitial={identifiant} onMotDePasse={() => setMode('motdepasse')} />;

  const seConnecter = () => {
    const u = verifierIdentifiants(state, identifiant, motDePasse);
    if (!u) {
      const n = echecs + 1;
      setMotDePasse('');
      if (n >= ECHECS_MAX) {
        setEchecs(0);
        setBlocage(BLOCAGE_S);
        setErreur(`Trop de tentatives. Réessayez dans ${BLOCAGE_S} secondes ou recevez un lien de connexion.`);
      } else {
        setEchecs(n);
        setErreur('Identifiant ou mot de passe incorrect.');
      }
      return;
    }
    const s = login(u.id);
    navigate(s.deuxFacteursOk ? next : `/connexion/2fa?next=${encodeURIComponent(next)}`, { replace: true });
  };

  return (
    <PublicLayout>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (identifiant.trim() && motDePasse && !blocage) seConnecter();
        }}
        className="space-y-5"
      >
        <div>
          <h1 className="font-display text-3xl font-black">Se connecter</h1>
          <p className="mt-2 text-slate-600">Avec votre email ou votre mobile, et votre mot de passe.</p>
        </div>
        <Field label="Email ou téléphone mobile">
          {(id) => (
            <Input
              id={id}
              value={identifiant}
              onChange={(e) => {
                setIdentifiant(e.target.value);
                setErreur('');
              }}
              placeholder="vous@exemple.fr ou 06 12 34 56 78"
              autoComplete="username"
              inputMode="email"
              required
            />
          )}
        </Field>
        <Field label="Mot de passe" error={erreur}>
          {(id) => (
            <PasswordInput
              id={id}
              value={motDePasse}
              onChange={(e) => {
                setMotDePasse(e.target.value);
                setErreur('');
              }}
              autoComplete="current-password"
              required
            />
          )}
        </Field>
        <Button type="submit" size="lg" block disabled={!identifiant.trim() || !motDePasse || blocage > 0}>
          {blocage > 0 ? `Réessayer dans ${blocage} s` : 'Se connecter'}
        </Button>
        <button type="button" className="w-full text-sm font-bold text-brand-dark underline" onClick={() => setMode('lien')}>
          Mot de passe oublié ou pas encore créé ? Recevoir un lien de connexion
        </button>
        <Callout tone="blue" title="Démonstration">
          Comptes fictifs : mot de passe <b>{MDP_DEMO}</b> (ex. valentin@exemple.fr, antoine@chantducoq.fr).
        </Callout>
        <p className="text-center text-sm text-slate-600">
          Première fois ? Utilisez le lien d'invitation de votre association, ou{' '}
          <Link to="/creer-organisation" className="font-bold text-brand-dark underline">
            créez votre association
          </Link>
          .
        </p>
      </form>
    </PublicLayout>
  );
};

/** EF-03 : connexion sans mot de passe par lien personnel (email ou SMS), aussi utilisée si le mot de passe est oublié. */
const ConnexionParLien = ({ identifiantInitial, onMotDePasse }: { identifiantInitial: string; onMotDePasse: () => void }) => {
  const { update } = useStore();
  const [params] = useSearchParams();
  const [identifiant, setIdentifiant] = useState(identifiantInitial);
  const [envoye, setEnvoye] = useState<{ token?: string; a: number }>();
  const [attente, setAttente] = useState(0);

  useEffect(() => {
    if (!attente) return;
    const id = window.setTimeout(() => setAttente(attente - 1), 1000);
    return () => window.clearTimeout(id);
  }, [attente]);

  const envoyer = () => {
    const token = update((d, now) => demanderLienConnexion(d, now, identifiant));
    setEnvoye({ token, a: Date.now() });
    setAttente(60); // limitation du nombre de demandes de lien
  };

  const next = params.get('next');
  const estMobile = /^[\d\s+]+$/.test(identifiant.trim());

  return (
    <PublicLayout>
      {!envoye ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (identifiant.trim()) envoyer();
          }}
          className="space-y-5"
        >
          <div>
            <h1 className="font-display text-3xl font-black">Recevoir un lien de connexion</h1>
            <p className="mt-2 text-slate-600">
              On vous envoie un lien valable 15 minutes. Une fois connecté, vous pourrez créer ou changer votre mot de passe dans « Mon compte ».
            </p>
          </div>
          <Field label="Email ou téléphone mobile">
            {(id) => (
              <Input
                id={id}
                value={identifiant}
                onChange={(e) => setIdentifiant(e.target.value)}
                placeholder="vous@exemple.fr ou 06 12 34 56 78"
                autoComplete="username"
                inputMode="email"
                required
              />
            )}
          </Field>
          <Button type="submit" size="lg" block disabled={!identifiant.trim()}>
            Recevoir mon lien de connexion
          </Button>
          <button type="button" className="w-full text-sm font-bold text-brand-dark underline" onClick={onMotDePasse}>
            Se connecter avec un mot de passe
          </button>
        </form>
      ) : (
        <div className="space-y-5 text-center">
          <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-brand-soft text-brand">
            <MailCheck className="h-10 w-10" />
          </span>
          <h1 className="font-display text-2xl font-black">Vérifiez vos {estMobile ? 'SMS' : 'emails'}</h1>
          <p className="text-slate-600">
            Si un compte correspond à <b>{identifiant}</b>, un lien de connexion vient d'être envoyé. Il est valable 15 minutes et ne
            fonctionne qu'une fois.
          </p>
          {envoye.token && (
            <Callout tone="blue" title="Démonstration">
              Aucun message n'est réellement envoyé.{' '}
              <Link className="font-bold underline" to={`/connexion/lien/${envoye.token}${next ? `?next=${encodeURIComponent(next)}` : ''}`}>
                Ouvrir le lien reçu
              </Link>
            </Callout>
          )}
          <Button variant="secondary" block disabled={attente > 0} onClick={envoyer}>
            {attente > 0 ? `Renvoyer le lien (${attente} s)` : 'Renvoyer le lien'}
          </Button>
          <button type="button" className="text-sm font-bold text-brand-dark underline" onClick={() => setEnvoye(undefined)}>
            Utiliser un autre identifiant
          </button>
          <button type="button" className="block w-full text-sm font-bold text-slate-600 underline" onClick={onMotDePasse}>
            Revenir à la connexion par mot de passe
          </button>
        </div>
      )}
    </PublicLayout>
  );
};

/** Page intermédiaire « Se connecter » : les antivirus de messagerie ne consomment pas le lien. */
export const LienConnexion = () => {
  const { token = '' } = useParams();
  const [params] = useSearchParams();
  const { update, login, state, now } = useStore();
  const navigate = useNavigate();
  const [erreur, setErreur] = useState<string>();
  const lien = state.liensConnexion.find((l) => l.token === token);
  const user = byId(state.users, lien?.userId);

  const etatInitial = !lien ? 'introuvable' : lien.utiliseLe ? 'utilise' : toMs(lien.expireLe) <= now ? 'expire' : undefined;
  const probleme = erreur ?? etatInitial;

  if (probleme)
    return (
      <PublicLayout>
        <div className="space-y-4 text-center">
          <h1 className="font-display text-2xl font-black">Ce lien n'est plus valable</h1>
          <p className="text-slate-600">
            {probleme === 'utilise' ? 'Il a déjà été utilisé.' : probleme === 'expire' ? 'Il a expiré (validité : 15 minutes).' : 'Il est incorrect.'} Demandez-en un
            nouveau.
          </p>
          <ButtonLink to="/connexion" block size="lg">
            Recevoir un nouveau lien
          </ButtonLink>
        </div>
      </PublicLayout>
    );

  return (
    <PublicLayout>
      <div className="space-y-5 text-center">
        <img src={asset('images/MASCOTTE.png')} alt="" className="mx-auto h-24 w-auto" />
        <h1 className="font-display text-2xl font-black">Bonjour {user?.prenom} !</h1>
        <p className="text-slate-600">Appuyez sur le bouton pour ouvrir votre session sur cet appareil. Elle restera active 30 jours.</p>
        <Button
          size="lg"
          block
          onClick={() => {
            const r = update((d, t) => consommerLienConnexion(d, t, token));
            if ('erreur' in r) return setErreur(r.erreur);
            const s = login(r.userId!);
            const next = suite(params.get('next'));
            navigate(s.deuxFacteursOk ? next : `/connexion/2fa?next=${encodeURIComponent(next)}`, { replace: true });
          }}
        >
          Se connecter
        </Button>
      </div>
    </PublicLayout>
  );
};

/** EF-04 : double authentification des organisateurs (TOTP). Démo : 123456. */
export const DeuxFacteurs = () => {
  const { session, validerDeuxFacteurs } = useStore();
  const deconnecter = useDeconnexion();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState('');
  if (!session) return <Navigate to="/connexion" replace />;
  return (
    <PublicLayout>
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          // La vérification TOTP réelle sera faite par l'API.
          if (code === '123456') {
            validerDeuxFacteurs();
            navigate(suite(params.get('next')), { replace: true });
          } else setErreur('Code incorrect. Vérifiez l’heure de votre téléphone et réessayez.');
        }}
      >
        <ShieldCheck className="h-12 w-12 text-brand" />
        <h1 className="font-display text-2xl font-black">Double authentification</h1>
        <p className="text-slate-600">Saisissez le code à 6 chiffres affiché par votre application d'authentification.</p>
        <Field label="Code de vérification" error={erreur} hint="Démonstration : 123456">
          {(id) => (
            <Input
              id={id}
              value={code}
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                setErreur('');
              }}
              inputMode="numeric"
              autoComplete="one-time-code"
              className="text-center font-display text-2xl tracking-[0.5em]"
              autoFocus
            />
          )}
        </Field>
        <Button type="submit" size="lg" block disabled={code.length !== 6}>
          Vérifier
        </Button>
        <button
          type="button"
          className="w-full text-sm font-bold text-slate-600 underline"
          onClick={deconnecter}
        >
          Annuler et se déconnecter
        </button>
      </form>
    </PublicLayout>
  );
};

/** Choix de l'espace quand une personne cumule plusieurs rôles. */
export const ChoixEspace = () => {
  const { session, state, changerEspace } = useStore();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const mine = session ? state.memberships.filter((m) => m.userId === session.userId) : [];
  const voulu = params.get('role');
  const next = params.get('next');
  const unique = mine.length === 1 ? mine[0] : undefined;
  useEffect(() => {
    if (!unique) return;
    changerEspace(unique.id);
    navigate(ACCUEIL_ROLE[unique.role], { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unique?.id]);
  if (!session) return <Navigate to="/connexion" replace />;
  if (unique) return null;
  if (!mine.length)
    return (
      <PublicLayout>
        <Callout tone="amber" title="Aucun espace">
          Votre compte n'est rattaché à aucune organisation pour le moment.
        </Callout>
      </PublicLayout>
    );
  return (
    <PublicLayout>
      <h1 className="font-display text-2xl font-black">Quel espace ouvrir ?</h1>
      <div className="mt-5 space-y-2">
        {mine.map((m) => {
          const pole = byId(state.poles, m.poleId);
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                changerEspace(m.id);
                navigate(voulu === m.role && next ? next : ACCUEIL_ROLE[m.role], { replace: true });
              }}
              className={cx(
                'w-full rounded-2xl border-2 px-4 py-4 text-left hover:border-brand',
                voulu === m.role ? 'border-brand bg-brand-soft' : 'border-slate-200',
              )}
            >
              <span className="block font-display text-lg font-bold">
                {LIBELLE_ROLE[m.role]}
                {pole && ` · ${pole.nom}`}
              </span>
              <span className="text-sm text-slate-600">{byId(state.organisations, m.orgId)?.nom}</span>
            </button>
          );
        })}
      </div>
    </PublicLayout>
  );
};
