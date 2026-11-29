import { useState } from 'react';
import type { Affectation, MotifDesistement } from '../domain/types';
import { MOTIFS, byId, estDesistementTardif } from '../domain/rules';
import { fmtCreneau } from '../domain/format';
import { desister } from '../domain/actions';
import { useStore } from '../app/store';
import { Button, Callout, Modal, Textarea, cx } from '../ui/kit';

/** EF-18 : désistement en un clic, motif facultatif choisi dans une liste. */
export const DesistementModal = ({ affectation, onClose, onDone }: { affectation: Affectation; onClose: () => void; onDone?: () => void }) => {
  const { state, update, toast, now } = useStore();
  const [motif, setMotif] = useState<MotifDesistement>();
  const [note, setNote] = useState('');
  const c = byId(state.creneaux, affectation.creneauId)!;
  const ev = byId(state.evenements, c.evenementId)!;
  const pole = byId(state.poles, c.poleId);
  const tardif = estDesistementTardif(c, now);

  const valider = () => {
    update((d, t) => desister(d, t, affectation.id, motif, note.trim() || undefined));
    toast('Désistement enregistré. Votre place est proposée à un remplaçant.', 'info');
    onDone?.();
    onClose();
  };

  return (
    <Modal
      title="Je ne pourrai pas venir"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="danger" onClick={valider}>
            Me désister
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Callout tone="slate" title={`${pole?.nom} · ${ev.titre}`}>
          {fmtCreneau(c.debut, c.fin)} · {ev.lieu}
        </Callout>
        <p className="text-sm text-slate-700">
          Votre place sera proposée automatiquement à des remplaçants et votre chef de pôle sera prévenu.
          {tardif && ' Le créneau commence dans moins de 2 heures : le désistement sera compté comme tardif.'}
        </p>
        <fieldset>
          <legend className="mb-2 font-display text-sm font-bold">Motif (facultatif)</legend>
          <div className="flex flex-wrap gap-2">
            {MOTIFS.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={motif === m.id}
                onClick={() => setMotif(motif === m.id ? undefined : m.id)}
                className={cx(
                  'rounded-full border-2 px-3 py-1.5 text-sm font-medium',
                  motif === m.id ? 'border-brand bg-brand-soft text-brand-dark' : 'border-slate-200 bg-white',
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
        </fieldset>
        <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Un mot pour votre chef de pôle (facultatif)" aria-label="Message au chef de pôle" />
      </div>
    </Modal>
  );
};
