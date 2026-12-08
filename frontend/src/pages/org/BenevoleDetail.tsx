import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { ArrowLeft, FileText, Mail, Phone } from 'lucide-react';
import { LIBELLE_ROLE, affectationsDe, byId, heuresRealisees, poleDuBenevole } from '../../domain/rules';
import { fmtCreneau, fmtDateCourte, nomComplet, toMs } from '../../domain/format';
import { audit, validerAutorisation, validerCompetenceBenevole } from '../../domain/actions';
import { useAuth } from '../../app/store';
import { StatutBadge } from '../../components/domain';
import { Avatar, Badge, Button, ButtonLink, Callout, Card, Input, PageHeader, SectionTitle, Select, Stat } from '../../ui/kit';

export const BenevoleDetail = () => {
  const { id } = useParams();
  const { state, org, me, now, update, toast } = useAuth();
  const [expirations, setExpirations] = useState<Record<string, string>>({});
  const u = byId(state.users, id);
  if (!u || !state.memberships.some((m) => m.userId === u.id && m.orgId === org.id)) return <Navigate to="/org/benevoles" replace />;
  const roles = state.memberships.filter((m) => m.userId === u.id && m.orgId === org.id);
  const historique = affectationsDe(state, u.id).filter(({ c }) => byId(state.evenements, c.evenementId)?.orgId === org.id);
  const poleId = poleDuBenevole(state, u.id, org.id);
  const competences = state.competences.filter((c) => c.orgId === org.id);
  const presences = historique.filter(({ a }) => a.statut === 'presente').length;
  const absences = historique.filter(({ a }) => a.statut === 'absente').length;

  return (
    <>
      <PageHeader
        back={
          <Link to="/org/benevoles" className="mb-2 inline-flex items-center gap-1 text-sm font-bold text-slate-600">
            <ArrowLeft className="h-4 w-4" /> Bénévoles
          </Link>
        }
        title={nomComplet(u)}
        subtitle={
          <span className="flex flex-wrap gap-2">
            {roles.map((r) => (
              <Badge key={r.id} tone="slate">
                {LIBELLE_ROLE[r.role]}
                {r.poleId && ` · ${byId(state.poles, r.poleId)?.nom}`}
              </Badge>
            ))}
            {!u.majeur && <Badge tone="amber">Mineur</Badge>}
            {!u.mobileVerifie && <Badge tone="red">Mobile non vérifié</Badge>}
          </span>
        }
        actions={
          <ButtonLink to={`/imprimer/attestation/${u.id}`} target="_blank" variant="secondary">
            <FileText className="h-4 w-4" /> Attestation d'activité
          </ButtonLink>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <Avatar prenom={u.prenom} nom={u.nom} url={u.avatarUrl} size={56} />
              <div className="text-sm">
                {u.mobile && (
                  <a href={`tel:${u.mobile.replace(/\s/g, '')}`} className="flex items-center gap-2 hover:underline">
                    <Phone className="h-4 w-4" /> {u.mobile}
                  </a>
                )}
                {u.email && (
                  <a href={`mailto:${u.email}`} className="flex items-center gap-2 break-all hover:underline">
                    <Mail className="h-4 w-4" /> {u.email}
                  </a>
                )}
              </div>
            </div>
            <label className="mt-4 block text-sm font-bold">
              Pôle habituel
              <Select
                className="mt-1"
                value={poleId ?? ''}
                onChange={(e) =>
                  update((d) => {
                    const m = d.memberships.find((x) => x.userId === u.id && x.orgId === org.id && x.role === 'benevole');
                    if (m) m.poleId = e.target.value || undefined;
                    audit(d, org.id, me.id, 'Changement de pôle', nomComplet(u), byId(d.poles, poleId)?.nom, byId(d.poles, e.target.value)?.nom);
                  })
                }
              >
                <option value="">Aucun</option>
                {state.poles.filter((p) => p.orgId === org.id).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nom}
                  </option>
                ))}
              </Select>
            </label>
            <p className="mt-3 text-xs text-slate-500">Inscrit le {fmtDateCourte(u.creeLe)}</p>
          </Card>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Heures" value={heuresRealisees(state, u.id).toFixed(1)} />
            <Stat label="Présences" value={presences} sub={absences ? `${absences} absence(s) non prévenue(s)` : undefined} />
          </div>
        </div>

        <div>
          {!u.majeur && (
            <>
              <SectionTitle>Autorisation parentale</SectionTitle>
              {u.autorisationParentale?.fichierNom ? (
                <Callout
                  tone={u.autorisationParentale.statut === 'validee' ? 'green' : u.autorisationParentale.statut === 'refusee' ? 'red' : 'amber'}
                  title={u.autorisationParentale.statut === 'validee' ? 'Autorisation validée' : u.autorisationParentale.statut === 'refusee' ? 'Autorisation refusée' : 'Autorisation à vérifier'}
                  action={
                    u.autorisationParentale.statut === 'en_attente' && (
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => { update((d) => validerAutorisation(d, me.id, org.id, u.id, 'validee')); toast('Autorisation validée, places confirmées'); }}>
                          Valider
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => update((d) => validerAutorisation(d, me.id, org.id, u.id, 'refusee'))}>
                          Refuser
                        </Button>
                      </div>
                    )
                  }
                >
                  Document : {u.autorisationParentale.fichierUrl ? <a href={u.autorisationParentale.fichierUrl} target="_blank" rel="noreferrer" className="underline">{u.autorisationParentale.fichierNom}</a> : u.autorisationParentale.fichierNom}
                  {u.autorisationParentale.deposeeLe && ` · déposé le ${fmtDateCourte(u.autorisationParentale.deposeeLe)}`}
                </Callout>
              ) : (
                <Callout tone="amber">Aucune autorisation déposée : ce bénévole ne peut pas être affecté.</Callout>
              )}
            </>
          )}

          <SectionTitle>Compétences</SectionTitle>
          <Card className="divide-y divide-slate-100">
            {competences.map((cp) => {
              const cb = u.competences.find((x) => x.competenceId === cp.id);
              const expire = cb?.expireLe && toMs(cb.expireLe) < now;
              return (
                <div key={cp.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="font-display font-bold">{cp.nom}</p>
                    <p className="text-sm text-slate-600">
                      {cp.justificatifRequis ? 'Justificatif requis' : 'Déclarative'}
                      {cb?.justificatifNom && ` · ${cb.justificatifNom}`}
                      {cb?.expireLe && ` · expire le ${fmtDateCourte(cb.expireLe)}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {!cb ? (
                      <Badge tone="slate">Non déclarée</Badge>
                    ) : expire ? (
                      <Badge tone="red">Expirée</Badge>
                    ) : (
                      <Badge tone={cb.statut === 'validee' ? 'green' : cb.statut === 'en_attente' ? 'amber' : cb.statut === 'refusee' ? 'red' : 'slate'}>
                        {{ validee: 'Validée', en_attente: 'À vérifier', refusee: 'Refusée', declaree: 'Déclarée' }[cb.statut]}
                      </Badge>
                    )}
                    {cb && (cb.statut === 'en_attente' || cb.statut === 'declaree') && (
                      <>
                        {cp.avecExpiration && (
                          <Input
                            type="date"
                            className="h-9 w-40 text-sm"
                            aria-label="Date d'expiration"
                            value={expirations[cp.id] ?? ''}
                            onChange={(e) => setExpirations({ ...expirations, [cp.id]: e.target.value })}
                          />
                        )}
                        <Button
                          size="sm"
                          disabled={cp.avecExpiration && !expirations[cp.id]}
                          onClick={() => update((d) => validerCompetenceBenevole(d, me.id, org.id, u.id, cp.id, 'validee', expirations[cp.id] ? new Date(expirations[cp.id]).toISOString() : undefined))}
                        >
                          Valider
                        </Button>
                        {cp.justificatifRequis && (
                          <Button size="sm" variant="danger" onClick={() => update((d) => validerCompetenceBenevole(d, me.id, org.id, u.id, cp.id, 'refusee'))}>
                            Refuser
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </Card>

          <SectionTitle>Historique ({historique.length})</SectionTitle>
          <Card className="divide-y divide-slate-100">
            {historique.length === 0 && <p className="p-4 text-sm text-slate-600">Aucune affectation.</p>}
            {[...historique].reverse().map(({ a, c }) => (
              <Link key={a.id} to={`/org/creneaux/${c.id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-surface">
                <span>
                  <b>{byId(state.evenements, c.evenementId)?.titre}</b>
                  <span className="block text-sm text-slate-600">
                    {byId(state.poles, c.poleId)?.nom} · {fmtCreneau(c.debut, c.fin)}
                  </span>
                </span>
                <StatutBadge statut={a.statut} />
              </Link>
            ))}
          </Card>
        </div>
      </div>
    </>
  );
};
