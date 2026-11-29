import { CheckCircle2 } from 'lucide-react';
import type { Id } from '../domain/types';
import { byId } from '../domain/rules';
import { notifierResponsables } from '../domain/actions';
import { nomCourt } from '../domain/format';
import { useStore } from '../app/store';
import { Badge, ButtonLink, Card, cx } from '../ui/kit';
import { lireFichier } from '../utils/download';

/** EF-36 : autorisation parentale déposée puis validée avant toute affectation. */
export const AutorisationParentale = ({ userId }: { userId: Id }) => {
  const { state, update, toast } = useStore();
  const u = byId(state.users, userId);
  if (!u) return null;
  const a = u.autorisationParentale;
  const depose = !!a?.fichierNom;

  const Etape = ({ n, fait, titre, children }: { n: number; fait?: boolean; titre: string; children?: React.ReactNode }) => (
    <Card className="flex gap-4 p-5">
      <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display font-black', fait ? 'bg-brand text-white' : n === 3 ? 'bg-slate-100 text-slate-600' : 'bg-brand text-white')}>
        {fait ? <CheckCircle2 className="h-5 w-5" /> : n}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-display font-bold">{titre}</p>
        {children}
      </div>
    </Card>
  );

  return (
    <div className="space-y-3">
      <Etape n={1} titre="Télécharge le formulaire d'autorisation">
        <ButtonLink to={`/imprimer/autorisation/${u.id}`} target="_blank" variant="secondary" size="sm" className="mt-2">
          Formulaire (PDF)
        </ButtonLink>
      </Etape>
      <Etape n={2} fait={depose} titre="Fais-le signer par un parent, puis envoie une photo">
        {depose ? (
          <p className="mt-1 text-sm text-slate-600">Document reçu : {a?.fichierNom}</p>
        ) : null}
        <label className="mt-2 inline-flex h-11 cursor-pointer items-center rounded-xl bg-brand px-4 font-display text-sm font-bold text-white hover:bg-brand-dark">
          {depose ? 'Remplacer le document' : 'Déposer le document'}
          <input
            type="file"
            accept="image/*,application/pdf"
            className="sr-only"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const url = f.size < 2_000_000 ? await lireFichier(f, 'dataUrl') : undefined;
              update((d) => {
                const x = d.users.find((y) => y.id === u.id)!;
                x.autorisationParentale = { statut: 'en_attente', fichierNom: f.name, fichierUrl: url, deposeeLe: new Date().toISOString() };
                const orgIds = new Set(d.memberships.filter((m) => m.userId === u.id).map((m) => m.orgId));
                orgIds.forEach((orgId) =>
                  notifierResponsables(d, { orgId }, 'Autorisation parentale à valider', `${nomCourt(u)} a déposé son autorisation.`, 'action', `/org/benevoles/${u.id}`),
                );
              });
              toast('Document envoyé. L’organisateur va le vérifier.');
            }}
          />
        </label>
      </Etape>
      <Etape n={3} fait={a?.statut === 'validee'} titre="L'organisateur valide">
        <p className="mt-1 text-sm text-slate-600">
          {a?.statut === 'validee' ? (
            <Badge tone="green">Autorisation validée</Badge>
          ) : a?.statut === 'refusee' ? (
            <Badge tone="red">Document refusé : dépose un nouveau document</Badge>
          ) : (
            'Tu recevras un SMS dès que ta place est confirmée.'
          )}
        </p>
      </Etape>
    </div>
  );
};
