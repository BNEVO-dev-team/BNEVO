import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Plus, Trash2 } from 'lucide-react';
import type { Organisation } from '../../domain/types';
import { uid } from '../../domain/format';
import { audit, creerBenevole } from '../../domain/actions';
import { AIDE_MOT_DE_PASSE, erreurMotDePasse } from '../../domain/motDePasse';
import { useStore } from '../../app/store';
import { Button, Callout, Field, Input, PasswordInput, Select } from '../../ui/kit';
import { PublicLayout } from './PublicLayout';
import { QrCode } from '../../components/qr';
import { lireFichier } from '../../utils/download';

const NOTICE_MODELE = (nom: string) =>
  `${nom} utilise vos informations (prénom, nom, mobile, compétences, disponibilités et présences) pour organiser ses événements et vous envoyer des rappels. Base légale : intérêt légitime de l'association, avec droit d'opposition.

Vos données sont conservées tant que vous participez, puis 3 ans après votre dernière participation, avant anonymisation. Les autres bénévoles ne voient que votre prénom.

Vous pouvez consulter, exporter ou supprimer vos données depuis votre profil.`;

/** EF-01 : organisation et pôles créés, premier chef de pôle invité en moins de 5 minutes. */
export const CreerOrganisation = () => {
  const { update, login, validerDeuxFacteurs, toast } = useStore();
  const navigate = useNavigate();
  const [etape, setEtape] = useState(1);
  const [org, setOrg] = useState({ nom: '', type: 'association' as Organisation['type'], rna: '', siren: '', logoUrl: '' });
  const [poles, setPoles] = useState<{ nom: string; chef: string }[]>([
    { nom: 'Accueil', chef: '' },
    { nom: 'Logistique', chef: '' },
  ]);
  const [compte, setCompte] = useState({ prenom: '', nom: '', email: '', motDePasse: '', confirmation: '' });
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState('');
  const [erreurMdp, setErreurMdp] = useState('');
  const secret = 'JBSWY3DPEHPK3PXP';

  const terminer = () => {
    const erreurMdp = erreurMotDePasse(compte.motDePasse, compte.confirmation);
    if (erreurMdp) return setErreurMdp(erreurMdp);
    if (code !== '123456') return setErreur('Code incorrect (démonstration : 123456).');
    const r = update((d) => {
      const orgId = uid('org');
      d.organisations.push({
        id: orgId,
        nom: org.nom.trim(),
        type: org.type,
        rna: org.rna || undefined,
        siren: org.siren || undefined,
        logoUrl: org.logoUrl || undefined,
        notice: NOTICE_MODELE(org.nom.trim()),
        dureeConservationMois: 36,
        abonnement: { palier: 'decouverte', maxBenevolesActifs: 50, smsQuotaMensuel: 100, smsUtilisesMois: 0 },
        creeLe: new Date().toISOString(),
      });
      const u = creerBenevole(d, { prenom: compte.prenom, nom: compte.nom, email: compte.email, motDePasse: compte.motDePasse, majeur: true });
      u.deuxFacteurs = true;
      const memId = uid('mem');
      d.memberships.push({ id: memId, userId: u.id, orgId, role: 'organisateur' });
      poles
        .filter((p) => p.nom.trim())
        .forEach((p) => {
          const poleId = uid('pol');
          d.poles.push({ id: poleId, orgId, nom: p.nom.trim() });
          if (p.chef.trim()) {
            const chef = creerBenevole(d, { prenom: p.chef.split('@')[0], nom: '', email: p.chef.trim(), majeur: true });
            d.memberships.push({ id: uid('mem'), userId: chef.id, orgId, role: 'chef_pole', poleId });
            audit(d, orgId, u.id, 'Invitation chef de pôle', `${p.chef} · ${p.nom}`);
          }
        });
      d.invitations.push({
        id: uid('inv'),
        orgId,
        code: org.nom.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6) + '-' + new Date().getFullYear(),
        libelle: `Rejoindre ${org.nom.trim()}`,
        creeLe: new Date().toISOString(),
        expireLe: new Date(Date.now() + 30 * 86_400_000).toISOString(),
        utilisations: 0,
        revoque: false,
        validationRequise: false,
      });
      audit(d, orgId, u.id, 'Création organisation', org.nom.trim());
      return { userId: u.id, memId };
    });
    login(r.userId, r.memId);
    validerDeuxFacteurs();
    toast('Votre association est prête !');
    navigate('/org');
  };

  return (
    <PublicLayout
      title="Créer mon association"
      subtitle={`Étape ${etape} sur 3`}
      onBack={etape > 1 ? () => setEtape(etape - 1) : () => navigate('/')}
      progress={[etape, 3]}
      logo={false}
      footer={
        etape === 1 ? (
          <Button size="lg" block disabled={!org.nom.trim()} onClick={() => setEtape(2)}>
            Continuer
          </Button>
        ) : etape === 2 ? (
          <Button size="lg" block disabled={!poles.some((p) => p.nom.trim())} onClick={() => setEtape(3)}>
            Continuer
          </Button>
        ) : (
          <Button size="lg" block disabled={!compte.prenom.trim() || !compte.nom.trim() || !compte.email.includes('@') || !compte.motDePasse || !compte.confirmation || code.length !== 6} onClick={terminer}>
            Créer mon association
          </Button>
        )
      }
    >
      {etape === 1 && (
        <div className="space-y-4">
          <h1 className="font-display text-2xl font-black">Votre organisation</h1>
          <Field label="Nom">{(id) => <Input id={id} value={org.nom} onChange={(e) => setOrg({ ...org, nom: e.target.value })} placeholder="Ex. Collectif Éco-Solidaire" />}</Field>
          <Field label="Type">
            {(id) => (
              <Select id={id} value={org.type} onChange={(e) => setOrg({ ...org, type: e.target.value as Organisation['type'] })}>
                <option value="association">Association</option>
                <option value="collectif">Collectif</option>
                <option value="collectivite">Collectivité</option>
                <option value="autre">Autre</option>
              </Select>
            )}
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="N° RNA" hint="Facultatif">{(id) => <Input id={id} value={org.rna} onChange={(e) => setOrg({ ...org, rna: e.target.value })} placeholder="W…" />}</Field>
            <Field label="SIREN" hint="Facultatif">{(id) => <Input id={id} value={org.siren} onChange={(e) => setOrg({ ...org, siren: e.target.value })} inputMode="numeric" />}</Field>
          </div>
          <Field label="Logo" hint="Facultatif · utilisé sur les PDF (émargement, attestations)">
            {(id) => (
              <div className="flex items-center gap-3">
                {org.logoUrl && <img src={org.logoUrl} alt="" className="h-12 w-12 rounded-xl object-contain ring-1 ring-slate-200" />}
                <input
                  id={id}
                  type="file"
                  accept="image/*"
                  className="text-sm"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setOrg({ ...org, logoUrl: await lireFichier(f, 'dataUrl') });
                  }}
                />
              </div>
            )}
          </Field>
        </div>
      )}
      {etape === 2 && (
        <div className="space-y-4">
          <h1 className="font-display text-2xl font-black">Vos pôles</h1>
          <p className="text-slate-600">Un pôle regroupe une équipe (buvette, sécurité, logistique…). Invitez son chef de pôle maintenant ou plus tard.</p>
          {poles.map((p, i) => (
            <div key={i} className="rounded-2xl border border-slate-200 p-4">
              <div className="flex gap-2">
                <Input
                  value={p.nom}
                  onChange={(e) => setPoles(poles.map((x, j) => (j === i ? { ...x, nom: e.target.value } : x)))}
                  placeholder="Nom du pôle"
                  aria-label={`Nom du pôle ${i + 1}`}
                />
                <Button variant="secondary" aria-label="Supprimer ce pôle" onClick={() => setPoles(poles.filter((_, j) => j !== i))}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <Input
                className="mt-2"
                value={p.chef}
                type="email"
                onChange={(e) => setPoles(poles.map((x, j) => (j === i ? { ...x, chef: e.target.value } : x)))}
                placeholder="Email du chef de pôle (facultatif)"
                aria-label={`Email du chef du pôle ${i + 1}`}
              />
            </div>
          ))}
          <Button variant="ghost" onClick={() => setPoles([...poles, { nom: '', chef: '' }])}>
            <Plus className="h-4 w-4" /> Ajouter un pôle
          </Button>
        </div>
      )}
      {etape === 3 && (
        <div className="space-y-4">
          <h1 className="font-display text-2xl font-black">Votre compte organisateur</h1>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Prénom">{(id) => <Input id={id} value={compte.prenom} onChange={(e) => setCompte({ ...compte, prenom: e.target.value })} />}</Field>
            <Field label="Nom">{(id) => <Input id={id} value={compte.nom} onChange={(e) => setCompte({ ...compte, nom: e.target.value })} />}</Field>
          </div>
          <Field label="Email" hint="Votre identifiant de connexion.">
            {(id) => <Input id={id} type="email" autoComplete="username" value={compte.email} onChange={(e) => setCompte({ ...compte, email: e.target.value })} />}
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Mot de passe" hint={AIDE_MOT_DE_PASSE}>
              {(id) => (
                <PasswordInput
                  id={id}
                  autoComplete="new-password"
                  value={compte.motDePasse}
                  onChange={(e) => {
                    setCompte({ ...compte, motDePasse: e.target.value });
                    setErreurMdp('');
                  }}
                />
              )}
            </Field>
            <Field label="Confirmation" error={erreurMdp}>
              {(id) => (
                <PasswordInput
                  id={id}
                  autoComplete="new-password"
                  value={compte.confirmation}
                  onChange={(e) => {
                    setCompte({ ...compte, confirmation: e.target.value });
                    setErreurMdp('');
                  }}
                />
              )}
            </Field>
          </div>
          <Callout tone="slate" title="Double authentification obligatoire">
            Scannez ce QR code avec une application d'authentification (Google Authenticator, Aegis…), puis saisissez le code affiché.
          </Callout>
          <div className="flex flex-col items-center gap-2">
            <QrCode value={`otpauth://totp/BNEVO:${compte.email || 'organisateur'}?secret=${secret}&issuer=BNEVO`} size={180} />
            <p className="font-mono text-sm text-slate-600">Clé : {secret}</p>
          </div>
          <Field label="Code à 6 chiffres" error={erreur} hint="Démonstration : 123456">
            {(id) => (
              <Input
                id={id}
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setErreur('');
                }}
                inputMode="numeric"
                className="text-center font-display text-xl tracking-[0.4em]"
              />
            )}
          </Field>
        </div>
      )}
    </PublicLayout>
  );
};
