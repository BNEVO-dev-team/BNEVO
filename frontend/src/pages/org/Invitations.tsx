import { useState } from 'react';
import { Copy, Plus, QrCode as QrIcon } from 'lucide-react';
import type { LienInvitation } from '../../domain/types';
import { byId } from '../../domain/rules';
import { TEMPS, fmtDateCourte } from '../../domain/format';
import { audit, creerInvitation, etatInvitation } from '../../domain/actions';
import { useAuth } from '../../app/store';
import { QrCode } from '../../components/qr';
import { Badge, Button, Card, Field, Input, Modal, PageHeader, Select, Toggle } from '../../ui/kit';

const ETAT = {
  valide: { label: 'Actif', tone: 'green' },
  expire: { label: 'Expiré', tone: 'slate' },
  revoque: { label: 'Révoqué', tone: 'red' },
  plafond: { label: 'Plafond atteint', tone: 'amber' },
  introuvable: { label: '—', tone: 'slate' },
} as const;

/** EF-02 : liens d'invitation collectifs (expiration, plafond, révocation, validation facultative). */
export const OrgInvitations = () => {
  const { state, org, me, now, update, toast } = useAuth();
  const [creer, setCreer] = useState(false);
  const [qr, setQr] = useState<LienInvitation>();
  const [form, setForm] = useState({ evenementId: '', libelle: '', jours: 30, max: '', validation: false });
  const liens = state.invitations.filter((l) => l.orgId === org.id);
  const evenements = state.evenements.filter((e) => e.orgId === org.id && (e.statut === 'publie' || e.statut === 'en_cours'));
  const url = (l: LienInvitation) => `${window.location.origin}${import.meta.env.BASE_URL}i/${l.code}`;

  return (
    <>
      <PageHeader
        title="Liens d'invitation"
        subtitle="Partagez un lien pour que les bénévoles s'inscrivent en moins d'une minute, sans mot de passe."
        actions={
          <Button onClick={() => setCreer(true)}>
            <Plus className="h-4 w-4" /> Nouveau lien
          </Button>
        }
      />
      <div className="space-y-3">
        {liens.map((l) => {
          const etat = etatInvitation(l, now);
          return (
            <Card key={l.id} className="flex flex-wrap items-center gap-4 p-5">
              <div className="min-w-48 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-lg font-bold">{l.libelle}</p>
                  <Badge tone={ETAT[etat].tone}>{ETAT[etat].label}</Badge>
                  {l.validationRequise && <Badge tone="blue">Validation organisateur</Badge>}
                </div>
                <p className="mt-1 font-mono text-sm text-slate-700">{url(l)}</p>
                <p className="mt-1 text-sm text-slate-600">
                  {l.evenementId ? byId(state.evenements, l.evenementId)?.titre : 'Toute l’association'} · expire le {fmtDateCourte(l.expireLe)} · {l.utilisations}
                  {l.maxUtilisations ? ` / ${l.maxUtilisations}` : ''} inscription(s)
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={etat !== 'valide'}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(url(l));
                      toast('Lien copié');
                    } catch {
                      toast('Copie impossible : sélectionnez le lien pour le copier.', 'alerte');
                    }
                  }}
                >
                  <Copy className="h-4 w-4" /> Copier
                </Button>
                <Button variant="secondary" size="sm" disabled={etat !== 'valide'} onClick={() => setQr(l)}>
                  <QrIcon className="h-4 w-4" /> QR
                </Button>
                {!l.revoque && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      update((d) => {
                        d.invitations.find((x) => x.id === l.id)!.revoque = true;
                        audit(d, org.id, me.id, "Révocation lien d'invitation", l.libelle);
                      });
                      toast('Lien révoqué : il est refusé dès le prochain clic.', 'info');
                    }}
                  >
                    Révoquer
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {creer && (
        <Modal
          title="Nouveau lien d'invitation"
          onClose={() => setCreer(false)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setCreer(false)}>
                Annuler
              </Button>
              <Button
                disabled={!form.libelle.trim()}
                onClick={() => {
                  const ev = byId(state.evenements, form.evenementId);
                  update((d) =>
                    creerInvitation(d, me.id, {
                      orgId: org.id,
                      evenementId: form.evenementId || undefined,
                      code: `${(ev?.titre ?? org.nom).toUpperCase().normalize('NFD').replace(/[^A-Z]/g, '').slice(0, 6)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
                      libelle: form.libelle.trim(),
                      expireLe: new Date(Date.now() + form.jours * TEMPS.DAY).toISOString(),
                      maxUtilisations: form.max ? Number(form.max) : undefined,
                      validationRequise: form.validation,
                    }),
                  );
                  setCreer(false);
                  toast('Lien créé');
                }}
              >
                Créer le lien
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <Field label="Nom du lien">{(i) => <Input id={i} value={form.libelle} onChange={(e) => setForm({ ...form, libelle: e.target.value })} placeholder="Ex. Affiche du marché" />}</Field>
            <Field label="Pour">
              {(i) => (
                <Select id={i} value={form.evenementId} onChange={(e) => setForm({ ...form, evenementId: e.target.value })}>
                  <option value="">Toute l'association</option>
                  {evenements.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.titre}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Expire dans (jours)">{(i) => <Input id={i} type="number" min={1} value={form.jours} onChange={(e) => setForm({ ...form, jours: Number(e.target.value) || 30 })} />}</Field>
              <Field label="Inscriptions max." hint="Vide = illimité">{(i) => <Input id={i} type="number" min={1} value={form.max} onChange={(e) => setForm({ ...form, max: e.target.value })} />}</Field>
            </div>
            <Toggle checked={form.validation} onChange={(v) => setForm({ ...form, validation: v })} label="Valider chaque inscription" hint="Désactivé par défaut : les bénévoles sont inscrits immédiatement." />
          </div>
        </Modal>
      )}
      {qr && (
        <Modal title="QR du lien" onClose={() => setQr(undefined)}>
          <div className="flex flex-col items-center gap-3 text-center">
            <QrCode value={url(qr)} size={260} />
            <p className="font-display font-bold">{qr.libelle}</p>
            <p className="text-sm text-slate-600">À imprimer sur vos affiches et flyers.</p>
          </div>
        </Modal>
      )}
    </>
  );
};
