import { useState } from 'react';
import { Download, ImagePlus, KeyRound, LogOut, ShieldCheck, Smartphone, Trash2 } from 'lucide-react';
import { LIBELLE_STATUT, byId } from '../../domain/rules';
import { fmtDateHeure } from '../../domain/format';
import { changerMotDePasse, exporterDonnees, supprimerCompte } from '../../domain/actions';
import { AIDE_MOT_DE_PASSE } from '../../domain/motDePasse';
import { useAuth } from '../../app/store';
import { useDeconnexion } from '../../app/useDeconnexion';
import { prepareProfileImage } from '../../utils/profileImage';
import { telechargerCsv, telechargerJson } from '../../utils/download';
import { Avatar, Badge, Button, Callout, Card, Field, Input, Modal, PageHeader, PasswordInput, SectionTitle } from '../../ui/kit';

/** Identité et photo, partagé entre « Mon compte » et le profil bénévole. */
export const Identite = () => {
  const { me, update, toast } = useAuth();
  const [f, setF] = useState({ prenom: me.prenom, nom: me.nom, email: me.email ?? '', mobile: me.mobile ?? '' });
  const [erreur, setErreur] = useState('');
  const modifie = f.prenom !== me.prenom || f.nom !== me.nom || f.email !== (me.email ?? '') || f.mobile !== (me.mobile ?? '');
  return (
    <Card className="p-6">
      <div className="mb-5 flex flex-wrap items-center gap-4">
        <Avatar prenom={me.prenom} nom={me.nom} url={me.avatarUrl} size={72} />
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3 font-display text-sm font-bold hover:bg-slate-50">
            <ImagePlus className="h-4 w-4" /> Changer de photo
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  const url = await prepareProfileImage(file);
                  update((d) => {
                    d.users.find((u) => u.id === me.id)!.avatarUrl = url;
                  });
                  setErreur('');
                  toast('Photo mise à jour');
                } catch (err) {
                  setErreur(err instanceof Error ? err.message : 'Image illisible');
                }
              }}
            />
          </label>
          {me.avatarUrl && (
            <Button variant="ghost" size="sm" onClick={() => update((d) => { d.users.find((u) => u.id === me.id)!.avatarUrl = undefined; })}>
              Retirer
            </Button>
          )}
        </div>
        {erreur && <p className="w-full text-sm text-red-700">{erreur}</p>}
      </div>
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          update((d) => {
            const u = d.users.find((x) => x.id === me.id)!;
            if (f.mobile !== (u.mobile ?? '')) u.mobileVerifie = false;
            Object.assign(u, { prenom: f.prenom.trim(), nom: f.nom.trim(), email: f.email.trim() || undefined, mobile: f.mobile.trim() || undefined });
          });
          toast('Informations enregistrées');
        }}
      >
        <Field label="Prénom">{(i) => <Input id={i} value={f.prenom} onChange={(e) => setF({ ...f, prenom: e.target.value })} required />}</Field>
        <Field label="Nom">{(i) => <Input id={i} value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} required />}</Field>
        <Field label="Email">{(i) => <Input id={i} type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />}</Field>
        <Field label="Mobile" hint={me.mobileVerifie ? 'Vérifié' : 'Non vérifié'}>
          {(i) => <Input id={i} type="tel" value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value })} />}
        </Field>
        <p className="text-sm text-slate-600 sm:col-span-2">Âge : {me.majeur ? 'majeur' : 'mineur'}. Aucune date de naissance n'est collectée.</p>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={!modifie || !f.prenom.trim() || !f.nom.trim() || (!f.email.trim() && !f.mobile.trim())}>
            Enregistrer
          </Button>
        </div>
      </form>
    </Card>
  );
};

/** Création ou changement du mot de passe. L'ancien est demandé s'il existe. */
export const MotDePasseCarte = () => {
  const { me, update, toast } = useAuth();
  const vide = { actuel: '', nouveau: '', confirmation: '' };
  const [f, setF] = useState(vide);
  const [erreur, setErreur] = useState('');
  const aUnMotDePasse = !!me.motDePasse;
  const saisir = (champ: keyof typeof vide) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setF({ ...f, [champ]: e.target.value });
    setErreur('');
  };
  return (
    <Card className="p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <KeyRound className="h-6 w-6 text-brand" />
          <div>
            <p className="font-display font-bold">Mot de passe</p>
            <p className="text-sm text-slate-600">
              {aUnMotDePasse ? `Modifié le ${fmtDateHeure(me.motDePasse!.modifieLe)}.` : 'Pas encore défini : vous vous connectez par lien.'}
            </p>
          </div>
        </div>
        <Badge tone={aUnMotDePasse ? 'green' : 'amber'}>{aUnMotDePasse ? 'Défini' : 'Non défini'}</Badge>
      </div>
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          const r = update((d) => changerMotDePasse(d, me.id, f));
          if ('erreur' in r) return setErreur(r.erreur);
          setF(vide);
          toast(aUnMotDePasse ? 'Mot de passe modifié' : 'Mot de passe créé');
        }}
      >
        {aUnMotDePasse && (
          <Field label="Mot de passe actuel" className="sm:col-span-2">
            {(i) => <PasswordInput id={i} value={f.actuel} onChange={saisir('actuel')} autoComplete="current-password" required />}
          </Field>
        )}
        <Field label="Nouveau mot de passe" hint={AIDE_MOT_DE_PASSE}>
          {(i) => <PasswordInput id={i} value={f.nouveau} onChange={saisir('nouveau')} autoComplete="new-password" required />}
        </Field>
        <Field label="Confirmation" error={erreur}>
          {(i) => <PasswordInput id={i} value={f.confirmation} onChange={saisir('confirmation')} autoComplete="new-password" required />}
        </Field>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={!f.nouveau || !f.confirmation || (aUnMotDePasse && !f.actuel)}>
            {aUnMotDePasse ? 'Changer le mot de passe' : 'Créer mon mot de passe'}
          </Button>
        </div>
      </form>
    </Card>
  );
};

/** EF-34 : consulter, exporter, supprimer ses données. */
export const MesDonnees = () => {
  const { state, me, update } = useAuth();
  const deconnecter = useDeconnexion();
  const [supprimer, setSupprimer] = useState(false);
  const [saisie, setSaisie] = useState('');
  return (
    <Card className="space-y-4 p-6">
      <p className="text-sm text-slate-700">
        Vous pouvez télécharger toutes vos données ou supprimer votre compte. Vos présences passées restent comptées dans les statistiques, de façon anonyme.
        Pour toute autre demande (opposition, limitation), contactez l'association : réponse sous un mois.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => telechargerJson('mes-donnees-bnevo.json', exporterDonnees(state, me.id))}>
          <Download className="h-4 w-4" /> Mes données (JSON)
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            const d = exporterDonnees(state, me.id);
            telechargerCsv(
              'mes-creneaux-bnevo.csv',
              ['Événement', 'Pôle', 'Début', 'Fin', 'Statut'],
              d.affectations.map((a) => {
                const c = byId(state.creneaux, a.creneauId);
                return [byId(state.evenements, c?.evenementId)?.titre, byId(state.poles, c?.poleId)?.nom, c?.debut, c?.fin, LIBELLE_STATUT[a.statut]];
              }),
            );
          }}
        >
          <Download className="h-4 w-4" /> Mes créneaux (CSV)
        </Button>
        <Button variant="danger" onClick={() => setSupprimer(true)}>
          <Trash2 className="h-4 w-4" /> Supprimer mon compte
        </Button>
      </div>
      {supprimer && (
        <Modal
          title="Supprimer mon compte"
          onClose={() => setSupprimer(false)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setSupprimer(false)}>
                Annuler
              </Button>
              <Button
                variant="danger"
                disabled={saisie !== 'SUPPRIMER'}
                onClick={() => {
                  update((d) => supprimerCompte(d, me.id));
                  deconnecter();
                }}
              >
                Supprimer définitivement
              </Button>
            </>
          }
        >
          <Callout tone="red" title="Action irréversible">
            Vos inscriptions à venir seront annulées et vos informations anonymisées.
          </Callout>
          <Field label="Tapez SUPPRIMER pour confirmer" className="mt-4">
            {(i) => <Input id={i} value={saisie} onChange={(e) => setSaisie(e.target.value)} />}
          </Field>
        </Modal>
      )}
    </Card>
  );
};

export const Compte = () => {
  const { state, me, session, membership, update, toast } = useAuth();
  const deconnecter = useDeconnexion();
  const appareils = state.appareils.filter((a) => a.userId === me.id);
  const estOrga = state.memberships.some((m) => m.userId === me.id && m.role === 'organisateur');
  return (
    <>
      <PageHeader title="Mon compte" />
      <Identite />

      <SectionTitle>Sécurité</SectionTitle>
      <MotDePasseCarte />
      <Card className="mt-4 flex flex-wrap items-center justify-between gap-3 p-6">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-6 w-6 text-brand" />
          <div>
            <p className="font-display font-bold">Double authentification</p>
            <p className="text-sm text-slate-600">{estOrga ? 'Obligatoire pour les organisateurs.' : 'Réservée aux organisateurs.'}</p>
          </div>
        </div>
        <Badge tone={me.deuxFacteurs ? 'green' : 'slate'}>{me.deuxFacteurs ? 'Activée' : 'Non activée'}</Badge>
      </Card>

      <SectionTitle>Appareils connectés</SectionTitle>
      <Card className="divide-y divide-slate-100">
        {appareils.map((a) => {
          const courant = a.id === session?.appareilId;
          return (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div className="flex items-center gap-3">
                <Smartphone className="h-5 w-5 text-slate-500" />
                <div>
                  <p className="font-display font-bold">
                    {a.libelle} {courant && <Badge tone="green">Cet appareil</Badge>}
                  </p>
                  <p className="text-sm text-slate-600">Dernière activité : {fmtDateHeure(a.derniereActivite)}</p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (courant) {
                    deconnecter();
                    return;
                  }
                  update((d) => {
                    d.appareils = d.appareils.filter((x) => x.id !== a.id);
                  });
                  toast('Appareil déconnecté à distance');
                }}
              >
                <LogOut className="h-4 w-4" /> Déconnecter
              </Button>
            </div>
          );
        })}
      </Card>

      {membership.role !== 'organisateur' && (
        <>
          <SectionTitle>Mes données</SectionTitle>
          <MesDonnees />
        </>
      )}
    </>
  );
};
