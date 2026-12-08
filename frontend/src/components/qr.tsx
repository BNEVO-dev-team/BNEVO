import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Camera, Keyboard } from 'lucide-react';
import { codeQr } from '../domain/actions';
import { useStore } from '../app/store';
import { Button, Input, Modal } from '../ui/kit';

export const QrCode = ({ value, size = 240 }: { value: string; size?: number }) => {
  const [src, setSrc] = useState('');
  useEffect(() => {
    QRCode.toDataURL(value, { width: size * 2, margin: 1, color: { dark: '#181818', light: '#ffffff' } })
      .then(setSrc)
      .catch(() => setSrc(''));
  }, [value, size]);
  return src ? (
    <img src={src} width={size} height={size} alt={`QR code de pointage`} className="rounded-2xl" />
  ) : (
    <div style={{ width: size, height: size }} className="animate-pulse rounded-2xl bg-slate-100" />
  );
};

/** EF-21 : QR code du créneau renouvelé toutes les 60 secondes. */
export const QrModal = ({ creneauId, titre, onClose }: { creneauId: string; titre: string; onClose: () => void }) => {
  const { now } = useStore();
  const code = codeQr(creneauId, now);
  const reste = 60 - Math.floor((now / 1000) % 60);
  return (
    <Modal title="QR de pointage" onClose={onClose}>
      <div className="flex flex-col items-center gap-3 text-center">
        <p className="font-display font-bold">{titre}</p>
        <QrCode value={code} size={260} />
        <p className="font-mono text-sm">{code}</p>
        <p className="text-sm text-slate-600">Les bénévoles scannent ce code depuis « Pointer ». Il change toutes les minutes (prochain dans ~{reste} s).</p>
      </div>
    </Modal>
  );
};

interface Detector {
  detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]>;
}
declare global {
  interface Window {
    BarcodeDetector?: new (opts: { formats: string[] }) => Detector;
  }
}

/**
 * Scan du QR de pointage par le bénévole (EF-21). Utilise l'API BarcodeDetector
 * quand elle existe (Chrome Android) ; sinon saisie manuelle du code affiché.
 */
export const QrScanner = ({ onCode }: { onCode: (code: string) => void }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [mode, setMode] = useState<'camera' | 'manuel'>(() => (window.BarcodeDetector ? 'camera' : 'manuel'));
  const [erreur, setErreur] = useState('');
  const [code, setCode] = useState('');

  useEffect(() => {
    if (mode !== 'camera' || !window.BarcodeDetector) return;
    let stream: MediaStream | undefined;
    let stop = false;
    const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        const loop = async () => {
          if (stop || !videoRef.current) return;
          const found = await detector.detect(videoRef.current).catch(() => []);
          if (found[0]?.rawValue) {
            onCode(found[0].rawValue);
            return;
          }
          window.setTimeout(loop, 400);
        };
        loop();
      } catch {
        setErreur("Impossible d'accéder à la caméra. Saisissez le code affiché sous le QR.");
        setMode('manuel');
      }
    })();
    return () => {
      stop = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [mode, onCode]);

  return (
    <div className="space-y-4">
      {mode === 'camera' ? (
        <div className="overflow-hidden rounded-3xl bg-ink">
          <video ref={videoRef} className="aspect-square w-full object-cover" muted playsInline />
        </div>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim()) onCode(code.trim());
          }}
        >
          {erreur && <p className="text-sm text-amber-800">{erreur}</p>}
          <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="BNEVO-…" aria-label="Code de pointage" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          <Button type="submit" block disabled={!code.trim()}>
            Valider mon arrivée
          </Button>
        </form>
      )}
      {window.BarcodeDetector && (
        <Button variant="ghost" block onClick={() => setMode(mode === 'camera' ? 'manuel' : 'camera')}>
          {mode === 'camera' ? <Keyboard className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
          {mode === 'camera' ? 'Saisir le code à la main' : 'Utiliser la caméra'}
        </Button>
      )}
    </div>
  );
};
