import { Link } from 'react-router';
import { CheckCircle2, Plus } from 'lucide-react';
import { alertesATraiter, statsEvenement } from '../../domain/rules';
import { cleJour, fmtJour, toMs } from '../../domain/format';
import { useAuth } from '../../app/store';
import { AlerteCard, StatutEvenementBadge } from '../../components/domain';
import { MiniCalendrier } from '../../components/MiniCalendrier';
import { ButtonLink, Card, EmptyState, PageHeader, SectionTitle } from '../../ui/kit';

export const OrgDashboard = () => {
  const { state, org, now } = useAuth();
  const alertes = alertesATraiter(state, org.id, now);
  const evenements = state.evenements
    .filter((e) => e.orgId === org.id && toMs(e.fin) > now && e.statut !== 'annule')
    .sort((a, b) => a.debut.localeCompare(b.debut));
  const evIds = new Set(state.evenements.filter((e) => e.orgId === org.id && e.statut !== 'brouillon').map((e) => e.id));
  const aValider = state.users.filter(
    (u) =>
      state.memberships.some((m) => m.userId === u.id && m.orgId === org.id) &&
      (u.competences.some((c) => c.statut === 'en_attente') || u.autorisationParentale?.statut === 'en_attente'),
  );

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        actions={
          <ButtonLink to="/org/evenements/nouveau" size="lg">
            <Plus className="h-5 w-5" /> Nouvel événement
          </ButtonLink>
        }
      />

      <SectionTitle>À traiter ({alertes.length})</SectionTitle>
      {alertes.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {alertes.map((a) => (
            <AlerteCard key={`${a.type}-${a.creneau.id}`} alerte={a} to={`/org/creneaux/${a.creneau.id}`} />
          ))}
        </div>
      ) : (
        <EmptyState icon={<CheckCircle2 className="h-6 w-6" />} title="Rien d'urgent">
          Tous les créneaux à venir sont pourvus et confirmés.
        </EmptyState>
      )}

      {aValider.length > 0 && (
        <Link to="/org/benevoles?filtre=a_valider" className="mt-4 block rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 font-display font-bold text-amber-900">
          {aValider.length} justificatif{aValider.length > 1 ? 's' : ''} ou autorisation{aValider.length > 1 ? 's' : ''} à valider →
        </Link>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card className="p-6">
          <h2 className="section-title mb-4">Prochains événements</h2>
          {evenements.length === 0 && <p className="text-sm text-slate-600">Aucun événement à venir.</p>}
          <div className="space-y-2">
            {evenements.map((e) => {
              const st = statsEvenement(state, e);
              return (
                <Link key={e.id} to={`/org/evenements/${e.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-2xl bg-surface px-4 py-3 hover:bg-brand-soft">
                  <span className="w-28 font-display font-bold">
                    {cleJour(e.debut) === cleJour(e.fin) ? fmtJour(e.debut) : `${fmtJour(e.debut)} →`}
                  </span>
                  <span className="min-w-40 flex-1">{e.titre}</span>
                  <span className="tabular-nums text-slate-700">
                    {st.pourvus} / {st.postes} postes
                  </span>
                  <StatutEvenementBadge statut={e.statut} />
                </Link>
              );
            })}
          </div>
        </Card>
        <Card className="p-6">
          <MiniCalendrier creneaux={state.creneaux.filter((c) => evIds.has(c.evenementId))} lien={(j) => `/org/planning?jour=${j}`} />
        </Card>
      </div>
    </>
  );
};
