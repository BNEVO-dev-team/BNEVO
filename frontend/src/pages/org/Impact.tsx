import { Printer } from 'lucide-react';
import { impact } from '../../domain/rules';
import { fmtDuree } from '../../domain/format';
import { useAuth } from '../../app/store';
import { Button, Callout, Card, PageHeader, Progress, Stat } from '../../ui/kit';

const pct = (x: number) => `${Math.round(x * 100)} %`;

/** EF-28 : tableau de bord d'impact agrégé, sans classement nominatif. */
export const OrgImpact = () => {
  const { state, org, now } = useAuth();
  const k = impact(state, org.id, now);
  const objectifs = [
    { label: 'Taux de présence réelle', valeur: k.tauxPresence, cible: 0.9, texte: '≥ 90 %' },
    { label: 'Désistements remplacés', valeur: k.partRemplaces, cible: 0.8, texte: '≥ 80 %' },
  ];
  return (
    <>
      <PageHeader
        title="Impact"
        subtitle="Indicateurs calculés sur les créneaux terminés. Aucun classement nominatif."
        actions={
          <Button variant="secondary" onClick={() => window.print()} className="no-print">
            <Printer className="h-4 w-4" /> Bilan PDF
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Taux de présence" value={pct(k.tauxPresence)} sub="présents / affectés à H-0" tone="green" />
        <Stat label="Absences non prévenues" value={pct(k.tauxAbsence)} tone={k.tauxAbsence > 0.1 ? 'red' : undefined} />
        <Stat label="Délai médian de remplacement" value={k.delaiMedianMs ? fmtDuree(k.delaiMedianMs) : '—'} sub="objectif < 2 h" />
        <Stat label="Heures réalisées" value={Math.round(k.heures)} sub="heures pointées" />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="section-title mb-4">Objectifs du pilote</h2>
          <div className="space-y-5">
            {objectifs.map((o) => (
              <div key={o.label}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{o.label}</span>
                  <b>
                    {pct(o.valeur)} <span className="font-normal text-slate-500">· cible {o.texte}</span>
                  </b>
                </div>
                <Progress value={o.valeur * 100} max={100} tone={o.valeur >= o.cible ? 'green' : 'amber'} />
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-6">
          <h2 className="section-title mb-4">Satisfaction</h2>
          {k.nbReponses ? (
            <>
              <p className="font-display text-4xl font-black">{k.satisfaction.toFixed(1)} / 5</p>
              <p className="mt-1 text-sm text-slate-600">{k.nbReponses} réponse(s) au questionnaire envoyé à J+1</p>
            </>
          ) : (
            <p className="text-sm text-slate-600">Pas encore de réponse.</p>
          )}
          <p className="mt-4 text-sm text-slate-600">{k.nbDemandes} demande(s) de remplacement traitée(s).</p>
        </Card>
      </div>
      <div className="mt-6">
        <Callout tone="slate">Ces chiffres seront calculés par le serveur à partir du journal d'audit (horodatage de chaque étape de remplacement).</Callout>
      </div>
    </>
  );
};
