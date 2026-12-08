import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import type { Creneau } from '../domain/types';
import { byId, statsCreneau } from '../domain/rules';
import { cleJour, fmtJourLong, fmtPlage, toMs } from '../domain/format';
import { useStore } from '../app/store';
import { Badge, Card } from '../ui/kit';

/** Créneaux groupés par jour, avec leurs indicateurs d'effectif. */
export const CreneauxListe = ({ creneaux, lien }: { creneaux: Creneau[]; lien: (c: Creneau) => string }) => {
  const { state, now } = useStore();
  const jours = new Map<string, Creneau[]>();
  [...creneaux].sort((a, b) => a.debut.localeCompare(b.debut)).forEach((c) => jours.set(cleJour(c.debut), [...(jours.get(cleJour(c.debut)) ?? []), c]));
  if (!creneaux.length) return <p className="text-sm text-slate-600">Aucun créneau.</p>;
  return (
    <div className="space-y-6">
      {[...jours.values()].map((liste) => (
        <section key={liste[0].id}>
          <h3 className="section-title mb-2">{fmtJourLong(liste[0].debut)}</h3>
          <Card className="divide-y divide-slate-100 overflow-hidden">
            {liste.map((c) => {
              const st = statsCreneau(state, c, now);
              const pole = byId(state.poles, c.poleId);
              const remplacement = state.remplacements.find((r) => r.creneauId === c.id && (r.statut === 'en_cours' || r.statut === 'escaladee'));
              const passe = toMs(c.fin) < now;
              return (
                <Link key={c.id} to={lien(c)} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 hover:bg-surface">
                  <span className="w-28 font-display font-bold tabular-nums">{fmtPlage(c.debut, c.fin)}</span>
                  <span className="min-w-40 flex-1">
                    <span className="block font-display font-bold">{pole?.nom}</span>
                    <span className="block text-sm text-slate-600">
                      {c.poste}
                      {c.reserveMajeurs && ' · majeurs'}
                    </span>
                  </span>
                  <span className="flex flex-wrap gap-1.5">
                    {st.aRisque.length > 0 && <Badge tone="red">À risque · {st.aRisque.length}</Badge>}
                    {remplacement && <Badge tone={remplacement.statut === 'escaladee' ? 'red' : 'green'}>{remplacement.statut === 'escaladee' ? 'Escalade' : `Remplacement · vague ${remplacement.vague}`}</Badge>}
                    {st.sousEffectif && <Badge tone="amber">Sous-effectif</Badge>}
                    {st.attente > 0 && <Badge tone="slate">{st.attente} en attente</Badge>}
                    {passe && <Badge tone="slate">{st.presents} présents</Badge>}
                  </span>
                  <span className="w-24 text-right tabular-nums">
                    <b>{st.occupes}</b> / {c.effectifMax}
                    <span className="block text-xs text-slate-500">min. {c.effectifMin}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </Link>
              );
            })}
          </Card>
        </section>
      ))}
    </div>
  );
};
