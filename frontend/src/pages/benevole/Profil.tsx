import { useState } from 'react';
import { Link } from 'react-router';
import { FileText, Plus, Trash2 } from 'lucide-react';
import type { StatutValidation } from '../../domain/types';
import { byId, heuresRealisees, membershipsDe } from '../../domain/rules';
import { fmtDateCourte, nomCourt, uid, toMs } from '../../domain/format';
import { notifierResponsables } from '../../domain/actions';
import { useAuth } from '../../app/store';
import { Identite, MesDonnees, MotDePasseCarte } from '../shared/Compte';
import { AutorisationParentale } from '../../components/AutorisationParentale';
import { InstallCard } from '../../components/InstallCard';
import { Badge, ButtonLink, Button, Card, Input, PageHeader, SectionTitle, Select, Stat } from '../../ui/kit';
import { lireFichier } from '../../utils/download';

const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const TON: Record<StatutValidation, 'green' | 'amber' | 'red' | 'slate'> = { validee: 'green', en_attente: 'amber', refusee: 'red', declaree: 'slate' };
const LIB: Record<StatutValidation, string> = { validee: 'Validée', en_attente: 'En vérification', refusee: 'Refusée', declaree: 'Déclarée' };

export const BenevoleProfil = () => {
  const { state, me, now, update, toast } = useAuth();
  const [plage, setPlage] = useState({ jour: 6, debut: '09:00', fin: '18:00' });
  const [exception, setException] = useState('');
  const orgIds = new Set(membershipsDe(state, me.id).map((m) => m.orgId));
  const competences = state.competences.filter((c) => orgIds.has(c.orgId));
  const majUser = (fn: (u: typeof me) => void) =>
    update((d) => {
      fn(d.users.find((u) => u.id === me.id)!);
    });

  return (
    <>
      <PageHeader
        title="Profil"
        actions={
          <ButtonLink to={`/imprimer/attestation/${me.id}`} target="_blank" variant="secondary">
            <FileText className="h-4 w-4" /> Mon attestation
          </ButtonLink>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Heures réalisées" value={heuresRealisees(state, me.id).toFixed(1)} />
        <Stat label="Présences" value={state.affectations.filter((a) => a.benevoleId === me.id && a.statut === 'presente').length} />
      </div>

      {!me.majeur && (
        <>
          <SectionTitle>Autorisation parentale</SectionTitle>
          <AutorisationParentale userId={me.id} />
        </>
      )}

      <SectionTitle>Mes informations</SectionTitle>
      <Identite />

      <SectionTitle>Mot de passe</SectionTitle>
      <MotDePasseCarte />

      <SectionTitle>Mes compétences</SectionTitle>
      <Card className="divide-y divide-slate-100">
        {competences.map((cp) => {
          const cb = me.competences.find((x) => x.competenceId === cp.id);
          const expiree = cb?.expireLe && toMs(cb.expireLe) < now;
          return (
            <div key={cp.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div>
                <p className="font-display font-bold">{cp.nom}</p>
                <p className="text-sm text-slate-600">
                  {cp.justificatifRequis ? 'Justificatif requis' : 'Sur déclaration'}
                  {cb?.justificatifNom && ` · ${cb.justificatifNom}`}
                  {cb?.expireLe && ` · valable jusqu'au ${fmtDateCourte(cb.expireLe)}`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {cb && <Badge tone={expiree ? 'red' : TON[cb.statut]}>{expiree ? 'Expirée' : LIB[cb.statut]}</Badge>}
                {cp.justificatifRequis ? (
                  <label className="inline-flex h-9 cursor-pointer items-center rounded-xl border border-slate-300 px-3 font-display text-sm font-bold hover:bg-slate-50">
                    {cb ? 'Nouveau justificatif' : 'Ajouter un justificatif'}
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      className="sr-only"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const url = f.size < 1_500_000 ? await lireFichier(f, 'dataUrl') : undefined;
                        update((d) => {
                          const u = d.users.find((x) => x.id === me.id)!;
                          u.competences = u.competences.filter((x) => x.competenceId !== cp.id);
                          u.competences.push({ competenceId: cp.id, statut: 'en_attente', justificatifNom: f.name, justificatifUrl: url });
                          notifierResponsables(d, { orgId: cp.orgId }, 'Justificatif à valider', `${nomCourt(me)} · ${cp.nom}`, 'action', `/org/benevoles/${me.id}`);
                        });
                        toast('Justificatif envoyé pour vérification');
                      }}
                    />
                  </label>
                ) : cb ? (
                  <Button size="sm" variant="ghost" onClick={() => majUser((u) => { u.competences = u.competences.filter((x) => x.competenceId !== cp.id); })}>
                    Retirer
                  </Button>
                ) : (
                  <Button size="sm" variant="secondary" onClick={() => majUser((u) => { u.competences.push({ competenceId: cp.id, statut: 'validee' }); })}>
                    J'ai cette compétence
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </Card>

      <SectionTitle>Mes disponibilités</SectionTitle>
      <Card className="p-5">
        <p className="text-sm text-slate-600">Vos plages habituelles. Sans plage déclarée, on considère que vous pouvez être sollicité à tout moment.</p>
        <ul className="mt-3 divide-y divide-slate-100">
          {me.disponibilites.recurrentes.map((p) => (
            <li key={p.id} className="flex items-center justify-between py-2">
              <span>
                <b>{JOURS[p.jour]}</b> de {p.debut} à {p.fin}
              </span>
              <button type="button" className="text-red-700" aria-label="Supprimer cette plage" onClick={() => majUser((u) => { u.disponibilites.recurrentes = u.disponibilites.recurrentes.filter((x) => x.id !== p.id); })}>
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <Select className="w-40" value={plage.jour} onChange={(e) => setPlage({ ...plage, jour: Number(e.target.value) })} aria-label="Jour">
            {[1, 2, 3, 4, 5, 6, 0].map((j) => (
              <option key={j} value={j}>
                {JOURS[j]}
              </option>
            ))}
          </Select>
          <Input className="w-32" type="time" value={plage.debut} onChange={(e) => setPlage({ ...plage, debut: e.target.value })} aria-label="De" />
          <Input className="w-32" type="time" value={plage.fin} onChange={(e) => setPlage({ ...plage, fin: e.target.value })} aria-label="À" />
          <Button variant="secondary" disabled={plage.fin <= plage.debut} onClick={() => majUser((u) => { u.disponibilites.recurrentes.push({ id: uid('pl'), ...plage }); })}>
            <Plus className="h-4 w-4" /> Ajouter
          </Button>
        </div>
        <p className="mt-6 font-display text-sm font-bold">Indisponible exceptionnellement</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {me.disponibilites.exceptions.map((x) => (
            <button key={x.id} type="button" onClick={() => majUser((u) => { u.disponibilites.exceptions = u.disponibilites.exceptions.filter((y) => y.id !== x.id); })}>
              <Badge tone="amber">{fmtDateCourte(x.date)} ✕</Badge>
            </button>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <Input type="date" className="w-48" value={exception} onChange={(e) => setException(e.target.value)} aria-label="Date d'indisponibilité" />
          <Button
            variant="secondary"
            disabled={!exception}
            onClick={() => {
              majUser((u) => { u.disponibilites.exceptions.push({ id: uid('ex'), date: exception }); });
              setException('');
            }}
          >
            Ajouter
          </Button>
        </div>
      </Card>

      <SectionTitle>Application</SectionTitle>
      <InstallCard />
      <p className="mt-3 text-sm">
        <Link to="/compte" className="font-bold text-brand-dark underline">
          Appareils connectés et sécurité
        </Link>
      </p>

      <SectionTitle>Mes données</SectionTitle>
      <MesDonnees />
      <p className="mt-3 text-sm text-slate-600">
        Associations : {[...orgIds].map((id) => byId(state.organisations, id)?.nom).join(', ')}
      </p>
    </>
  );
};
