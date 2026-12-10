import { useEffect, useRef, useState } from 'react';
import { EyeOff, ImagePlus, Send } from 'lucide-react';
import type { Id } from '../domain/types';
import { byId } from '../domain/rules';
import { fmtDateHeure, uid } from '../domain/format';
import { useAuth } from '../app/store';
import { Avatar, Badge, Button, Segmented, cx } from '../ui/kit';
import { lireFichier } from '../utils/download';

/**
 * Messagerie par événement et par pôle (EF-26) : texte et photo, modération par
 * l'organisateur. Les autres bénévoles ne voient que le prénom de l'auteur.
 */
export const ChatPanel = ({ evenementId, poleIds, peutModerer }: { evenementId: Id; poleIds: Id[]; peutModerer: boolean }) => {
  const { state, me, update, toast } = useAuth();
  const [canal, setCanal] = useState<string>('general');
  const [texte, setTexte] = useState('');
  const [photo, setPhoto] = useState<string>();
  const finRef = useRef<HTMLDivElement>(null);
  const messages = state.messages
    .filter((m) => m.evenementId === evenementId && (canal === 'general' ? !m.poleId : m.poleId === canal))
    .filter((m) => peutModerer || !m.masque)
    .sort((a, b) => a.date.localeCompare(b.date));

  useEffect(() => {
    finRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  const envoyer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!texte.trim() && !photo) return;
    update((d) => {
      d.messages.push({
        id: uid('msg'),
        evenementId,
        poleId: canal === 'general' ? undefined : canal,
        auteurId: me.id,
        texte: texte.trim(),
        photoUrl: photo,
        date: new Date().toISOString(),
      });
    });
    setTexte('');
    setPhoto(undefined);
  };

  return (
    <div className="flex h-[min(70vh,640px)] flex-col">
      <div className="mb-3 overflow-x-auto">
        <Segmented
          value={canal}
          onChange={setCanal}
          options={[{ value: 'general', label: 'Général' }, ...poleIds.map((id) => ({ value: id, label: byId(state.poles, id)?.nom ?? id }))]}
        />
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto rounded-2xl bg-surface p-3">
        {messages.length === 0 && <p className="py-10 text-center text-sm text-slate-500">Aucun message sur ce fil pour le moment.</p>}
        {messages.map((m) => {
          const auteur = byId(state.users, m.auteurId);
          const moi = m.auteurId === me.id;
          return (
            <div key={m.id} className={cx('flex gap-2', moi && 'flex-row-reverse')}>
              {!moi && <Avatar prenom={auteur?.prenom ?? '?'} url={auteur?.avatarUrl} size={32} />}
              <div className={cx('max-w-[80%] rounded-2xl px-3 py-2 text-sm', moi ? 'bg-brand text-white' : 'bg-white ring-1 ring-slate-200', m.masque && 'opacity-50')}>
                {!moi && <p className="font-display text-xs font-bold">{auteur?.prenom}</p>}
                {m.photoUrl && <img src={m.photoUrl} alt="Photo partagée" className="my-1 max-h-56 rounded-xl" />}
                {m.texte && <p className="whitespace-pre-wrap">{m.texte}</p>}
                <p className={cx('mt-1 flex items-center gap-2 text-[11px]', moi ? 'text-emerald-100' : 'text-slate-400')}>
                  {fmtDateHeure(m.date)}
                  {m.masque && <Badge tone="slate">masqué</Badge>}
                  {peutModerer && !moi && (
                    <button
                      type="button"
                      className="underline"
                      onClick={() => {
                        update((d) => {
                          const x = d.messages.find((y) => y.id === m.id);
                          if (x) x.masque = !x.masque;
                        });
                        toast(m.masque ? 'Message rétabli' : 'Message masqué', 'info');
                      }}
                    >
                      <EyeOff className="inline h-3 w-3" /> {m.masque ? 'Rétablir' : 'Masquer'}
                    </button>
                  )}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={finRef} />
      </div>
      {photo && (
        <div className="mt-2 flex items-center gap-2 text-sm">
          <img src={photo} alt="" className="h-12 w-12 rounded-lg object-cover" />
          <button type="button" className="text-red-700 underline" onClick={() => setPhoto(undefined)}>
            Retirer la photo
          </button>
        </div>
      )}
      <form onSubmit={envoyer} className="mt-3 flex items-center gap-2">
        <label className="cursor-pointer rounded-xl p-3 text-slate-600 hover:bg-slate-100" aria-label="Ajouter une photo">
          <ImagePlus className="h-5 w-5" />
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setPhoto(await lireFichier(f, 'dataUrl'));
            }}
          />
        </label>
        <input
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
          placeholder="Écrire un message…"
          className="h-12 flex-1 rounded-xl border border-slate-300 px-4 focus:border-brand focus:outline-none"
          aria-label="Message"
        />
        <Button type="submit" aria-label="Envoyer" disabled={!texte.trim() && !photo}>
          <Send className="h-4 w-4" />
        </Button>
      </form>
      <p className="mt-2 text-xs text-slate-500">Les messages sont supprimés 90 jours après l’événement.</p>
    </div>
  );
};
