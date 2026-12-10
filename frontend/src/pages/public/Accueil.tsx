import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowRight, Building2, KeyRound, Link2, RotateCcw } from 'lucide-react';
import { useStore } from '../../app/store';
import { ACCUEIL_ROLE } from '../../app/navigation';
import { Button, ButtonLink, Card, Input } from '../../ui/kit';
import { asset } from '../../utils/asset';

const DEMOS = [
  { userId: 'usr_antoine', nom: 'Antoine B.', role: 'Organisateur (double authentification)', mem: 'mem_antoine_org' },
  { userId: 'usr_sophie', nom: 'Sophie R.', role: 'Cheffe de pôle Sécurité', mem: 'mem_sophie_chef' },
  { userId: 'usr_antoine', nom: 'Antoine B.', role: 'Chef de pôle Buvette · Jour J', mem: 'mem_antoine_chef' },
  { userId: 'usr_valentin', nom: 'Valentin A.', role: 'Bénévole (proposition de remplacement)', mem: 'mem_usr_valentin' },
  { userId: 'usr_lucas', nom: 'Lucas M.', role: 'Bénévole mineur', mem: 'mem_usr_lucas' },
  { userId: 'usr_mairie', nom: 'Mairie', role: 'Observateur (lecture seule)', mem: 'mem_mairie_obs' },
];

export const Accueil = () => {
  const { session, membership, login, resetDemo, toast } = useStore();
  const navigate = useNavigate();
  const [code, setCode] = useState('');

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-soft to-white">
      <div className="mx-auto max-w-xl px-4 pb-16 pt-[max(2.5rem,env(safe-area-inset-top))]">
        <img src={asset('images/LOGO_SOMBRE.png')} alt="BNEVO" className="mx-auto h-14 w-auto" />
        <p className="mt-5 text-center font-display text-sm font-extrabold uppercase tracking-[0.2em] text-slate-600">
          Moins d'absences, plus de cohésion.
        </p>
        <p className="mx-auto mt-3 max-w-md text-center text-slate-700">
          Vos créneaux restent pourvus jusqu'à l'heure de début : rappels de confirmation, désistements détectés tôt, remplaçants
          proposés automatiquement.
        </p>

        {session && membership ? (
          <ButtonLink to={ACCUEIL_ROLE[membership.role]} size="lg" block className="mt-8">
            Reprendre là où j'en étais <ArrowRight className="h-5 w-5" />
          </ButtonLink>
        ) : (
          <ButtonLink to="/connexion" size="lg" block className="mt-8">
            <KeyRound className="h-5 w-5" /> Se connecter
          </ButtonLink>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Card className="p-5">
            <Link2 className="h-6 w-6 text-brand" />
            <p className="mt-2 font-display font-bold">J'ai reçu une invitation</p>
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (code.trim()) navigate(`/i/${code.trim().toUpperCase()}`);
              }}
            >
              <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code (ex. NOEL-2026)" aria-label="Code d'invitation" className="h-11" />
              <Button type="submit" aria-label="Ouvrir l'invitation" disabled={!code.trim()}>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          </Card>
          <Link to="/creer-organisation" className="block rounded-3xl border border-slate-200 bg-white p-5 hover:border-brand">
            <Building2 className="h-6 w-6 text-brand" />
            <p className="mt-2 font-display font-bold">Créer mon association</p>
            <p className="mt-1 text-sm text-slate-600">Organisation, pôles et premier chef de pôle en moins de 5 minutes.</p>
          </Link>
        </div>

        <section className="mt-10 rounded-3xl border border-dashed border-slate-300 bg-white/70 p-5" aria-labelledby="demo-titre">
          <h2 id="demo-titre" className="section-title">Démonstration</h2>
          <p className="mt-1 text-sm text-slate-600">
            Données fictives stockées dans ce navigateur. Mot de passe des comptes et code de double authentification : <b>123456</b>.
          </p>
          <div className="mt-4 grid gap-2">
            {DEMOS.map((d) => (
              <button
                key={d.mem}
                type="button"
                onClick={() => {
                  const s = login(d.userId, d.mem);
                  const role = d.mem.includes('org') ? 'organisateur' : d.mem.includes('chef') ? 'chef_pole' : d.mem.includes('obs') ? 'observateur' : 'benevole';
                  navigate(s.deuxFacteursOk ? ACCUEIL_ROLE[role] : `/connexion/2fa?next=${ACCUEIL_ROLE[role]}`);
                }}
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left hover:border-brand"
              >
                <span>
                  <span className="block font-display font-bold">{d.nom}</span>
                  <span className="block text-sm text-slate-600">{d.role}</span>
                </span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </button>
            ))}
          </div>
          <p className="mt-4 text-sm text-slate-600">
            Parcours invité :{' '}
            <Link className="font-bold text-brand-dark underline" to="/i/NOEL-2026">
              inscription libre
            </Link>{' '}
            ·{' '}
            <Link className="font-bold text-brand-dark underline" to="/i/BERGES">
              sur proposition
            </Link>{' '}
            ·{' '}
            <Link className="font-bold text-brand-dark underline" to="/i/PRINTEMPS">
              lien expiré
            </Link>
          </p>
          <Button
            variant="ghost"
            size="sm"
            className="mt-3"
            onClick={() => {
              resetDemo();
              toast('Démonstration réinitialisée', 'info');
            }}
          >
            <RotateCcw className="h-4 w-4" /> Réinitialiser la démonstration
          </Button>
        </section>
      </div>
    </div>
  );
};
