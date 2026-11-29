import { useState } from 'react';
import { Pencil, Plus, Search } from 'lucide-react';
import type { Competence, Palier, Pole } from '../../domain/types';
import { benevolesActifs, byId } from '../../domain/rules';
import { fmtDateHeure, nomCourt, uid } from '../../domain/format';
import { audit, enregistrerCompetence, enregistrerPole } from '../../domain/actions';
import { useAuth } from '../../app/store';
import { Badge, Button, Callout, Card, Field, Input, Modal, PageHeader, Progress, SectionTitle, Table, Textarea, Toggle, cx } from '../../ui/kit';

// ------------------------------------------------------------- Pôles et compétences (EF-01, EF-06)

export const ParamPoles = () => {
  const { state, org, me, update, toast } = useAuth();
  const [pole, setPole] = useState<Pole>();
  const [comp, setComp] = useState<Competence>();
  const poles = state.poles.filter((p) => p.orgId === org.id);
  const competences = state.competences.filter((c) => c.orgId === org.id);
  const chefs = (poleId: string) => state.memberships.filter((m) => m.role === 'chef_pole' && m.poleId === poleId).map((m) => byId(state.users, m.userId)!);
  const membres = state.users.filter((u) => state.memberships.some((m) => m.userId === u.id && m.orgId === org.id && m.role === 'benevole'));
  const [chefChoisi, setChefChoisi] = useState('');

  return (
    <>
      <PageHeader title="Pôles et compétences" />
      <SectionTitle action={<Button size="sm" variant="ghost" onClick={() => setPole({ id: uid('pol'), orgId: org.id, nom: '' })}><Plus className="h-4 w-4" /> Nouveau pôle</Button>}>Pôles</SectionTitle>
      <div className="grid gap-3 md:grid-cols-2">
        {poles.map((p) => (
          <Card key={p.id} className="flex items-start justify-between gap-3 p-5">
            <div>
              <p className="font-display text-lg font-bold">{p.nom}</p>
              <p className="text-sm text-slate-600">
                Chef(s) de pôle : {chefs(p.id).map((u) => nomCourt(u)).join(', ') || 'aucun'}
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setPole(p)} aria-label={`Modifier ${p.nom}`}>
              <Pencil className="h-4 w-4" />
            </Button>
          </Card>
        ))}
      </div>

      <SectionTitle
        action={
          <Button size="sm" variant="ghost" onClick={() => setComp({ id: uid('cmp'), orgId: org.id, nom: '', justificatifRequis: false, avecExpiration: false })}>
            <Plus className="h-4 w-4" /> Nouvelle compétence
          </Button>
        }
      >
        Référentiel de compétences
      </SectionTitle>
      <Card className="divide-y divide-slate-100">
        {competences.map((c) => (
          <button key={c.id} type="button" onClick={() => setComp(c)} className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left hover:bg-surface">
            <span className="font-display font-bold">{c.nom}</span>
            <span className="flex gap-2">
              {c.justificatifRequis && <Badge tone="amber">Justificatif requis</Badge>}
              {c.avecExpiration && <Badge tone="slate">Expire</Badge>}
            </span>
          </button>
        ))}
      </Card>
      <p className="mt-2 text-sm text-slate-600">Une compétence à justificatif non validée ne rend pas éligible aux postes qui l'exigent.</p>

      {pole && (
        <Modal
          title={poles.some((p) => p.id === pole.id) ? 'Modifier le pôle' : 'Nouveau pôle'}
          onClose={() => setPole(undefined)}
          footer={
            <Button
              disabled={!pole.nom.trim()}
              onClick={() => {
                update((d) => {
                  enregistrerPole(d, me.id, { ...pole, nom: pole.nom.trim() });
                  if (chefChoisi) {
                    d.memberships.push({ id: uid('mem'), userId: chefChoisi, orgId: org.id, role: 'chef_pole', poleId: pole.id });
                    audit(d, org.id, me.id, 'Nomination chef de pôle', `${nomCourt(byId(d.users, chefChoisi)!)} · ${pole.nom}`);
                  }
                });
                setPole(undefined);
                setChefChoisi('');
                toast('Pôle enregistré');
              }}
            >
              Enregistrer
            </Button>
          }
        >
          <div className="space-y-4">
            <Field label="Nom du pôle">{(i) => <Input id={i} value={pole.nom} onChange={(e) => setPole({ ...pole, nom: e.target.value })} />}</Field>
            <div>
              <p className="mb-2 font-display text-sm font-bold">Chefs de pôle</p>
              {chefs(pole.id).map((u) => (
                <div key={u.id} className="flex items-center justify-between py-1 text-sm">
                  {nomCourt(u)}
                  <button
                    type="button"
                    className="font-bold text-red-700"
                    onClick={() =>
                      update((d) => {
                        d.memberships = d.memberships.filter((m) => !(m.userId === u.id && m.role === 'chef_pole' && m.poleId === pole.id));
                        audit(d, org.id, me.id, 'Retrait chef de pôle', `${nomCourt(u)} · ${pole.nom}`);
                      })
                    }
                  >
                    Retirer
                  </button>
                </div>
              ))}
              <select className="mt-2 h-11 w-full rounded-xl border border-slate-300 px-3" value={chefChoisi} onChange={(e) => setChefChoisi(e.target.value)} aria-label="Nommer un chef de pôle">
                <option value="">+ Nommer un chef de pôle parmi les bénévoles</option>
                {membres.map((u) => (
                  <option key={u.id} value={u.id}>
                    {nomCourt(u)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </Modal>
      )}
      {comp && (
        <Modal
          title={competences.some((c) => c.id === comp.id) ? 'Modifier la compétence' : 'Nouvelle compétence'}
          onClose={() => setComp(undefined)}
          footer={
            <Button
              disabled={!comp.nom.trim()}
              onClick={() => {
                update((d) => enregistrerCompetence(d, me.id, { ...comp, nom: comp.nom.trim() }));
                setComp(undefined);
                toast('Compétence enregistrée');
              }}
            >
              Enregistrer
            </Button>
          }
        >
          <Field label="Nom">{(i) => <Input id={i} value={comp.nom} onChange={(e) => setComp({ ...comp, nom: e.target.value })} placeholder="Ex. Secourisme PSC1" />}</Field>
          <div className="mt-3 divide-y divide-slate-100">
            <Toggle checked={comp.justificatifRequis} onChange={(v) => setComp({ ...comp, justificatifRequis: v })} label="Justificatif requis" hint="Le bénévole dépose un document, validé par un organisateur ou un chef de pôle." />
            <Toggle checked={comp.avecExpiration} onChange={(v) => setComp({ ...comp, avecExpiration: v })} label="Date d'expiration" hint="Pour le secourisme, certaines habilitations…" />
          </div>
        </Modal>
      )}
    </>
  );
};

// ------------------------------------------------------------- Notice RGPD (EF-33, EF-35)

export const ParamNotice = () => {
  const { org, me, update, toast } = useAuth();
  const [notice, setNotice] = useState(org.notice);
  const [duree, setDuree] = useState(org.dureeConservationMois);
  return (
    <>
      <PageHeader title="Notice d'information" subtitle="Affichée à chaque inscription. Votre association est responsable du traitement ; BNEVO est sous-traitant." />
      <Card className="space-y-4 p-6">
        <Field label="Texte de la notice">{(i) => <Textarea id={i} rows={12} value={notice} onChange={(e) => setNotice(e.target.value)} />}</Field>
        <Field label="Conservation après la dernière participation (mois)" hint="36 mois maximum. Un message d'avertissement est envoyé 30 jours avant l'anonymisation.">
          {(i) => <Input id={i} type="number" min={1} max={36} value={duree} onChange={(e) => setDuree(Math.min(36, Math.max(1, Number(e.target.value) || 36)))} className="max-w-40" />}
        </Field>
        <Button
          onClick={() => {
            update((d) => {
              const o = d.organisations.find((x) => x.id === org.id)!;
              o.notice = notice;
              o.dureeConservationMois = duree;
              audit(d, org.id, me.id, 'Modification notice RGPD', org.nom);
            });
            toast('Notice enregistrée');
          }}
        >
          Enregistrer
        </Button>
      </Card>
    </>
  );
};

// ------------------------------------------------------------- Abonnement (EF-31)

const PALIERS: { id: Palier; nom: string; max: number; sms: number; prix: string }[] = [
  { id: 'decouverte', nom: 'Découverte', max: 50, sms: 100, prix: 'Gratuit' },
  { id: 'essentiel', nom: 'Essentiel', max: 200, sms: 500, prix: 'Sur devis' },
  { id: 'premium', nom: 'Premium', max: 1000, sms: 2000, prix: 'Sur devis' },
];

export const ParamAbonnement = () => {
  const { state, org, now } = useAuth();
  const actifs = benevolesActifs(state, org.id, now);
  const a = org.abonnement;
  return (
    <>
      <PageHeader title="Abonnement" subtitle="Paliers selon le nombre de bénévoles actifs sur 12 mois (au moins une affectation)." />
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-6">
          <p className="section-title">Bénévoles actifs</p>
          <p className="mt-2 font-display text-3xl font-black">
            {actifs} / {a.maxBenevolesActifs}
          </p>
          <div className="mt-3">
            <Progress value={actifs} max={a.maxBenevolesActifs} tone={actifs > a.maxBenevolesActifs ? 'red' : 'green'} />
          </div>
        </Card>
        <Card className="p-6">
          <p className="section-title">SMS ce mois</p>
          <p className="mt-2 font-display text-3xl font-black">
            {a.smsUtilisesMois} / {a.smsQuotaMensuel}
          </p>
          <div className="mt-3">
            <Progress value={a.smsUtilisesMois} max={a.smsQuotaMensuel} tone={a.smsUtilisesMois > a.smsQuotaMensuel * 0.9 ? 'red' : 'green'} />
          </div>
          <p className="mt-2 text-sm text-slate-600">Les SMS sont réservés aux alertes critiques (créneau dans moins de 3 h).</p>
        </Card>
      </div>
      {(actifs > a.maxBenevolesActifs || a.smsUtilisesMois > a.smsQuotaMensuel) && (
        <div className="mt-4">
          <Callout tone="amber" title="Dépassement de palier">
            Vous dépassez votre palier. Rien n'est bloqué, et jamais pendant un événement en cours : le support vous contactera.
          </Callout>
        </div>
      )}
      <SectionTitle>Paliers</SectionTitle>
      <div className="grid gap-4 md:grid-cols-3">
        {PALIERS.map((p) => (
          <Card key={p.id} className={cx('p-6', p.id === a.palier && 'border-2 border-brand')}>
            <div className="flex items-center justify-between">
              <p className="font-display text-xl font-black">{p.nom}</p>
              {p.id === a.palier && <Badge tone="green">Actuel</Badge>}
            </div>
            <p className="mt-1 text-slate-600">{p.prix}</p>
            <ul className="mt-4 space-y-1 text-sm">
              <li>Jusqu'à {p.max} bénévoles actifs</li>
              <li>{p.sms} SMS par mois</li>
              <li>Remplacement automatique, rappels, pointage</li>
            </ul>
          </Card>
        ))}
      </div>
      <p className="mt-4 text-sm text-slate-600">Au lancement, le palier est attribué par le support BNEVO et la facturation se fait hors de l'outil. Pour changer de palier : support@bnevo.fr</p>
    </>
  );
};

// ------------------------------------------------------------- Journal d'audit (EF-14)

export const ParamAudit = () => {
  const { state, org } = useAuth();
  const [q, setQ] = useState('');
  const liste = state.audit
    .filter((a) => a.orgId === org.id)
    .filter((a) => !q || `${a.action} ${a.cible} ${a.avant ?? ''} ${a.apres ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <PageHeader title="Journal d'audit" subtitle="Toute création, modification, suppression, affectation, changement de droits et export, avec auteur, date et valeurs avant/après." />
      <div className="relative mb-4 max-w-md">
        <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrer (action, cible…)" className="pl-10" aria-label="Filtrer le journal" />
      </div>
      <Table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Auteur</th>
            <th>Action</th>
            <th>Cible</th>
            <th>Avant → après</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((a) => {
            const auteur = a.auteurId === 'systeme' ? undefined : byId(state.users, a.auteurId);
            return (
              <tr key={a.id}>
                <td className="whitespace-nowrap tabular-nums">{fmtDateHeure(a.date)}</td>
                <td>{auteur ? nomCourt(auteur) : <Badge tone="slate">Système</Badge>}</td>
                <td className="font-bold">{a.action}</td>
                <td>{a.cible}</td>
                <td className="text-slate-600">{a.avant || a.apres ? `${a.avant ?? '∅'} → ${a.apres ?? '∅'}` : ''}</td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </>
  );
};
