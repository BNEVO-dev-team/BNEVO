/**
 * Assistant d'aide (chatbot). Le contenu dépend du rôle de l'espace courant (voir domain/assistant).
 *
 * Placement, pensé pour ne jamais recouvrir une fonctionnalité :
 * - ordinateur : bouton rond en bas à droite, dans une marge réservée à droite du contenu
 *   (classe `reserve-assistant`, index.css) ; ouvert, le panneau devient une colonne qui
 *   pousse le contenu au lieu de passer par-dessus ;
 * - mobile : bouton intégré à la barre d'onglets du bas (dernier onglet, à droite) ;
 *   ouvert, le panneau occupe tout l'écran avec un bouton Fermer, comme une page.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Bot, Send, X } from 'lucide-react';
import { accueil, repondre, suggestions, type Reponse } from '../domain/assistant';
import { LIBELLE_ROLE } from '../domain/rules';
import { uid } from '../domain/format';
import { useAuth } from '../app/store';
import { Button, cx } from '../ui/kit';

/** Même seuil que la barre latérale (lg de Tailwind). */
const estOrdinateur = () => window.matchMedia('(min-width: 64rem)').matches;

type Bulle = { id: string; de: 'moi'; texte: string } | { id: string; de: 'assistant'; reponse: Reponse };

/** Bouton d'ouverture pour ordinateur (le mobile utilise un onglet de la barre du bas). */
export const AssistantBouton = ({ onClick, className }: { onClick: () => void; className?: string }) => (
  <button
    type="button"
    onClick={onClick}
    className={cx(
      'h-14 w-14 items-center justify-center rounded-full bg-brand text-white shadow-lg ring-4 ring-white transition hover:bg-brand-dark',
      className,
    )}
    aria-label="Ouvrir l'assistant"
    title="Assistant"
  >
    <Bot className="h-7 w-7" />
  </button>
);

const BulleAssistant = ({ reponse, onLien }: { reponse: Reponse; onLien: () => void }) => (
  <div className="flex gap-2">
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-dark">
      <Bot className="h-4 w-4" />
    </span>
    <div className="max-w-[85%] space-y-2 rounded-2xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200">
      <p>{reponse.texte}</p>
      {reponse.points && reponse.points.length > 0 && (
        <ul className="list-disc space-y-1 pl-4 text-slate-700">
          {reponse.points.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ul>
      )}
      {reponse.liens && (
        <div className="flex flex-wrap gap-2 pt-1">
          {reponse.liens.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              onClick={onLien}
              className="rounded-xl bg-brand-soft px-3 py-1.5 font-display text-xs font-bold text-brand-dark hover:bg-emerald-100"
            >
              {l.label} →
            </Link>
          ))}
        </div>
      )}
    </div>
  </div>
);

export const AssistantPanel = ({ onClose }: { onClose: () => void }) => {
  const { state, now, me, membership, org } = useAuth();
  const contexte = { s: state, now, me, membership, org };
  const [fil, setFil] = useState<Bulle[]>(() => [{ id: uid('bot'), de: 'assistant', reponse: accueil(contexte) }]);
  const [texte, setTexte] = useState('');
  const finRef = useRef<HTMLDivElement>(null);
  const saisieRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    finRef.current?.scrollIntoView({ block: 'end' });
  }, [fil.length]);
  // Focus à l'ouverture seulement : le panneau se re-rend souvent (horloge du store) et
  // ne doit pas reprendre le focus à une page en cours de saisie.
  useEffect(() => {
    saisieRef.current?.focus();
  }, []);

  const poser = (question: string) => {
    if (!question.trim()) return;
    setFil((f) => [
      ...f,
      { id: uid('moi'), de: 'moi', texte: question.trim() },
      { id: uid('bot'), de: 'assistant', reponse: repondre(contexte, question) },
    ]);
    setTexte('');
  };

  // Sur mobile le panneau couvre la page : on le ferme pour montrer la page ouverte par un lien.
  const apresLien = () => {
    if (!estOrdinateur()) onClose();
  };

  return (
    <section
      aria-label="Assistant BNEVO"
      // Échap ferme l'assistant seulement si le focus y est (une fenêtre de la page garde son propre Échap).
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      className="fixed inset-0 z-50 flex flex-col bg-surface pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] lg:sticky lg:inset-auto lg:top-0 lg:z-auto lg:h-screen lg:w-96 lg:shrink-0 lg:border-l lg:border-slate-200 lg:pb-0 lg:pt-0"
    >
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand text-white">
          <Bot className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display font-bold leading-tight">Assistant</p>
          <p className="truncate text-xs text-slate-500">
            Espace {LIBELLE_ROLE[membership.role].toLowerCase()} · {org.nom}
          </p>
        </div>
        <button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100" aria-label="Fermer l'assistant">
          <X className="h-5 w-5" />
        </button>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {fil.map((b) =>
          b.de === 'moi' ? (
            <div key={b.id} className="flex justify-end">
              <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl bg-brand px-3 py-2 text-sm text-white">{b.texte}</p>
            </div>
          ) : (
            <BulleAssistant key={b.id} reponse={b.reponse} onLien={apresLien} />
          ),
        )}
        <div ref={finRef} />
      </div>

      <div className="shrink-0 border-t border-slate-200 bg-white p-3">
        <div className="mb-2 flex gap-2 overflow-x-auto pb-1">
          {suggestions(membership.role).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => poser(q)}
              className="shrink-0 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-brand hover:text-brand-dark"
            >
              {q}
            </button>
          ))}
        </div>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            poser(texte);
          }}
        >
          <input
            ref={saisieRef}
            value={texte}
            onChange={(e) => setTexte(e.target.value)}
            placeholder="Posez votre question…"
            className="h-12 min-w-0 flex-1 rounded-xl border border-slate-300 px-4 focus:border-brand focus:outline-none"
            aria-label="Question pour l'assistant"
          />
          <Button type="submit" aria-label="Envoyer" disabled={!texte.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
        <p className="mt-2 text-[11px] text-slate-500">Assistant automatique : réponses tirées de vos données, selon votre rôle.</p>
      </div>
    </section>
  );
};
