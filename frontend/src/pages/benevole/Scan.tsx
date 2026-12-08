import { useCallback, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { byId, occupe } from '../../domain/rules';
import { fmtHeure, fmtPlage } from '../../domain/format';
import { pointer, verifierQr } from '../../domain/actions';
import { useAuth } from '../../app/store';
import { QrScanner } from '../../components/qr';
import { Button, ButtonLink, PageHeader } from '../../ui/kit';

/** EF-21 : le bénévole scanne le QR du créneau pour pointer son arrivée. Aucune position n'est tracée. */
export const BenevoleScan = () => {
  const { state, me, update } = useAuth();
  const [resultat, setResultat] = useState<{ ok: boolean; titre: string; texte: string }>();

  const onCode = useCallback(
    (code: string) => {
      const m = code.match(/^BNEVO-(.+)-([A-Z0-9]+)$/);
      const creneauId = m?.[1];
      const c = byId(state.creneaux, creneauId);
      if (!c || !verifierQr(c.id, code, Date.now())) {
        setResultat({ ok: false, titre: 'Code non reconnu', texte: 'Le QR a peut-être expiré (il change chaque minute). Demandez à votre chef de pôle de le réafficher.' });
        return;
      }
      const a = state.affectations.find((x) => x.creneauId === c.id && x.benevoleId === me.id && occupe(x));
      if (!a) {
        setResultat({ ok: false, titre: "Vous n'êtes pas sur ce créneau", texte: 'Rapprochez-vous de votre chef de pôle.' });
        return;
      }
      if (a.statut !== 'presente') update((d, t) => pointer(d, t, me.id, a.id, 'arrivee'));
      const pole = byId(state.poles, c.poleId);
      setResultat({ ok: true, titre: `Bienvenue, ${me.prenom} !`, texte: `Arrivée enregistrée à ${fmtHeure(new Date().toISOString())} · ${pole?.nom} ${fmtPlage(c.debut, c.fin)}` });
    },
    [state, me, update],
  );

  if (resultat)
    return (
      <div className="mx-auto max-w-md space-y-4 pt-8 text-center">
        {resultat.ok ? <CheckCircle2 className="mx-auto h-16 w-16 text-brand" /> : <XCircle className="mx-auto h-16 w-16 text-red-600" />}
        <h1 className="font-display text-2xl font-black">{resultat.titre}</h1>
        <p className="text-slate-700">{resultat.texte}</p>
        {resultat.ok ? (
          <ButtonLink to="/benevole" block>
            Retour à l'accueil
          </ButtonLink>
        ) : (
          <Button block onClick={() => setResultat(undefined)}>
            Réessayer
          </Button>
        )}
      </div>
    );

  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Pointer mon arrivée" subtitle="Scannez le QR affiché par votre chef de pôle." />
      <QrScanner onCode={onCode} />
    </div>
  );
};
