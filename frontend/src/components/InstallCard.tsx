import { useEffect, useState } from 'react';
import { Button } from '../ui/kit';
import { asset } from '../utils/asset';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | undefined;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e as InstallPromptEvent;
});

const estInstallee = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const estIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent);

/** Incitation à installer la PWA (nécessaire aux notifications sur iPhone). */
export const InstallCard = () => {
  const [installee, setInstallee] = useState(estInstallee);
  const [dispo, setDispo] = useState(!!deferred);
  const [aide, setAide] = useState(false);

  useEffect(() => {
    const onPrompt = () => setDispo(true);
    const onInstalled = () => setInstallee(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installee) return null;

  return (
    <div className="flex gap-4 rounded-3xl bg-brand-soft p-5">
      <img src={asset('images/ICONE.png')} alt="" className="h-14 w-14 shrink-0 rounded-2xl" />
      <div>
        <p className="font-display text-lg font-bold">Ajoutez BNEVO à votre écran d'accueil</p>
        <p className="mt-1 text-sm text-slate-700">
          Pour recevoir les rappels en notification.
          {estIos() && ' Sur iPhone : touchez Partager, puis « Sur l’écran d’accueil ».'}
        </p>
        {dispo ? (
          <Button
            className="mt-3"
            onClick={async () => {
              await deferred?.prompt();
              const choix = await deferred?.userChoice;
              if (choix?.outcome === 'accepted') setInstallee(true);
              deferred = undefined;
              setDispo(false);
            }}
          >
            Installer
          </Button>
        ) : (
          !estIos() && (
            <>
              <Button className="mt-3" onClick={() => setAide(!aide)}>
                Installer
              </Button>
              {aide && <p className="mt-2 text-sm text-slate-700">Ouvrez le menu de votre navigateur puis choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».</p>}
            </>
          )
        )}
      </div>
    </div>
  );
};
