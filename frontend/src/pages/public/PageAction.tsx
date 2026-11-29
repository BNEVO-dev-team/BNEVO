import { useState } from 'react';
import { useParams } from 'react-router';
import { CheckCircle2, Clock, Link2Off, XCircle } from 'lucide-react';
import { byId } from '../../domain/rules';
import { fmtCreneau, fmtDuree, nomCourt, toMs } from '../../domain/format';
import { confirmer, repondreSollicitation, type ReponseRemplacement } from '../../domain/actions';
import { useStore } from '../../app/store';
import { Badge, Button, ButtonLink, Card } from '../../ui/kit';
import { PublicLayout } from './PublicLayout';
import { DesistementModal } from '../../components/DesistementModal';

type Issue = 'confirme' | 'desiste' | ReponseRemplacement;

/**
 * Page d'action ouverte depuis la notification, l'email ou le SMS (décision 9.4).
 * Fonctionne sans être connecté grâce au jeton à usage unique ; un lien n'agit
 * jamais à la simple ouverture (protection contre les antivirus de messagerie).
 */
export const PageAction = () => {
  const { token = '' } = useParams();
  const { state, now, update, session } = useStore();
  const [issue, setIssue] = useState<Issue>();
  const [desister, setDesister] = useState(false);
  const jeton = state.jetons.find((j) => j.token === token);
  const affectation = byId(state.affectations, jeton?.affectationId);
  const demande = byId(state.remplacements, jeton?.demandeId);
  const creneau = byId(state.creneaux, affectation?.creneauId ?? demande?.creneauId);
  const ev = byId(state.evenements, creneau?.evenementId);
  const pole = byId(state.poles, creneau?.poleId);
  const user = byId(state.users, jeton?.userId);
  const chef = creneau ? byId(state.users, state.memberships.find((m) => m.role === 'chef_pole' && m.poleId === creneau.poleId)?.userId) : undefined;

  const marquerUtilise = () =>
    update((d) => {
      const j = d.jetons.find((x) => x.token === token);
      if (j) j.utiliseLe = new Date().toISOString();
    });

  const fin = (icone: React.ReactNode, titre: string, texte: string) => (
    <PublicLayout>
      <div className="space-y-4 pt-6 text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-brand-soft">{icone}</div>
        <h1 className="font-display text-2xl font-black">{titre}</h1>
        <p className="text-slate-600">{texte}</p>
        <ButtonLink to={session ? '/benevole' : '/connexion'} block size="lg" variant={session ? 'primary' : 'secondary'}>
          {session ? 'Ouvrir mon espace' : 'Recevoir un lien de connexion'}
        </ButtonLink>
      </div>
    </PublicLayout>
  );

  // Issues après action
  if (issue === 'confirme') return fin(<CheckCircle2 className="h-10 w-10 text-brand" />, 'Merci, c’est confirmé !', 'Votre chef de pôle sait qu’il peut compter sur vous.');
  if (issue === 'desiste') return fin(<CheckCircle2 className="h-10 w-10 text-brand" />, 'C’est noté', 'Votre place est proposée à un remplaçant. Merci de nous avoir prévenus.');
  if (issue === 'affecte') return fin(<CheckCircle2 className="h-10 w-10 text-brand" />, 'Le poste est à vous !', 'Merci ! Vous êtes affecté et votre chef de pôle est prévenu.');
  if (issue === 'refuse') return fin(<CheckCircle2 className="h-10 w-10 text-slate-500" />, 'Merci pour votre réponse', 'Nous proposons le poste à quelqu’un d’autre.');
  if (issue === 'deja_pourvu') return fin(<CheckCircle2 className="h-10 w-10 text-brand" />, 'Poste déjà pourvu, merci !', 'Quelqu’un a répondu avant vous. Merci pour votre réactivité.');
  if (issue === 'conflit') return fin(<XCircle className="h-10 w-10 text-red-600" />, 'Conflit d’horaire', 'Vous êtes déjà inscrit sur un créneau qui chevauche celui-ci.');
  if (issue === 'expire') return fin(<Clock className="h-10 w-10 text-slate-500" />, 'Le délai de réponse est passé', 'Le poste a été proposé à d’autres bénévoles.');

  // États d'erreur du lien
  const commence = creneau && toMs(creneau.debut) <= now;
  const expire = jeton && toMs(jeton.expireLe) <= now;
  if (!jeton || !creneau || !ev || !user)
    return fin(<Link2Off className="h-10 w-10 text-slate-500" />, "Ce lien n'est pas valable", 'Il est incorrect ou a été désactivé.');
  if (jeton.utiliseLe) return fin(<Link2Off className="h-10 w-10 text-slate-500" />, 'Ce lien a déjà été utilisé', 'Votre réponse a bien été enregistrée.');
  if (commence) return fin(<Clock className="h-10 w-10 text-slate-500" />, 'Le créneau a commencé', 'Ce lien n’est plus utilisable. Contactez votre chef de pôle si besoin.');
  if (demande && demande.statut === 'pourvue') return fin(<CheckCircle2 className="h-10 w-10 text-brand" />, 'Poste déjà pourvu, merci !', 'Quelqu’un a répondu avant vous.');
  if (expire || (demande && demande.statut !== 'en_cours'))
    return fin(<Clock className="h-10 w-10 text-slate-500" />, 'Le délai de réponse est passé', 'Le poste a été proposé à d’autres bénévoles.');
  if (affectation && !['inscrite', 'a_risque', 'proposee'].includes(affectation.statut))
    return fin(<CheckCircle2 className="h-10 w-10 text-brand" />, 'Rien à faire', 'Votre statut sur ce créneau est déjà à jour.');

  const resume = (
    <Card className="p-5">
      <p className="font-display text-xl font-bold">
        {pole?.nom} · {ev.titre}
      </p>
      <p className="mt-1 text-slate-700">{fmtCreneau(creneau.debut, creneau.fin)}</p>
      <p className="text-slate-700">{ev.lieu}</p>
      <p className="mt-2 text-sm text-slate-600">
        Poste : {creneau.poste}
        {chef && ` · Chef de pôle : ${nomCourt(chef)}`}
      </p>
    </Card>
  );

  if (jeton.type === 'remplacement' && demande) {
    const reste = toMs(jeton.expireLe) - now;
    const repondre = (oui: boolean) => {
      const r = update((d, t) => repondreSollicitation(d, t, demande.id, user.id, oui));
      marquerUtilise();
      setIssue(r);
    };
    return (
      <PublicLayout>
        <Badge tone="amber">
          <Clock className="h-3.5 w-3.5" /> Réponse attendue sous {fmtDuree(reste)}
        </Badge>
        <h1 className="mt-4 font-display text-3xl font-black">Un poste se libère, {user.prenom}</h1>
        <p className="mt-2 text-slate-700">Un bénévole s'est désisté. Le premier qui accepte obtient le poste.</p>
        <div className="mt-5">{resume}</div>
        <div className="mt-6 space-y-3">
          <Button size="lg" block onClick={() => repondre(true)}>
            J'accepte
          </Button>
          <Button size="lg" variant="secondary" block onClick={() => repondre(false)}>
            Je refuse
          </Button>
        </div>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <p className="section-title">{affectation?.statut === 'proposee' ? 'Proposition de créneau' : 'À confirmer'}</p>
      <h1 className="mt-2 font-display text-3xl font-black">{affectation?.statut === 'proposee' ? `On a pensé à vous, ${user.prenom}` : `Serez-vous là, ${user.prenom} ?`}</h1>
      <div className="mt-5">{resume}</div>
      <div className="mt-6 space-y-3">
        <Button
          size="lg"
          block
          onClick={() => {
            update((d, t) => confirmer(d, t, affectation!.id));
            marquerUtilise();
            setIssue('confirme');
          }}
        >
          {affectation?.statut === 'proposee' ? "J'accepte ce créneau" : 'Je confirme ma présence'}
        </Button>
        <Button size="lg" variant="secondary" block onClick={() => setDesister(true)}>
          {affectation?.statut === 'proposee' ? 'Je ne suis pas disponible' : 'Je ne pourrai pas venir'}
        </Button>
      </div>
      {desister && affectation && (
        <DesistementModal
          affectation={affectation}
          onClose={() => setDesister(false)}
          onDone={() => {
            marquerUtilise();
            setIssue('desiste');
          }}
        />
      )}
    </PublicLayout>
  );
};
