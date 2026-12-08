import { useEffect, useRef } from 'react';
import type { Map as LeafletMap, Marker } from 'leaflet';
import type { PointAction } from '../domain/types';

const pill = (nom: string) => `
  <div style="display:inline-flex;align-items:center;gap:6px;background:#fff;border:2px solid #079669;border-radius:9999px;padding:4px 12px;font:700 12px Nunito,Inter,sans-serif;color:#181818;box-shadow:0 2px 8px rgba(0,0,0,.15);white-space:nowrap;transform:translate(-50%,-50%)">
    <span style="width:8px;height:8px;border-radius:50%;background:#079669"></span>${nom.replace(/</g, '&lt;')}
  </div>`;

/**
 * Carte des points d'action (EF-25, Leaflet + OpenStreetMap).
 * Avec `onPick`, un clic sur la carte place ou déplace le repère `selection`.
 */
export const MapView = ({
  points,
  height = 320,
  selection,
  onPick,
}: {
  points: PointAction[];
  height?: number;
  selection?: { nom: string; lat: number; lng: number };
  onPick?: (lat: number, lng: number) => void;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const selRef = useRef<Marker | null>(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;

  useEffect(() => {
    let alive = true;
    (async () => {
      const L = (await import('leaflet')).default;
      if (!alive || !ref.current) return;
      const all = [...points, ...(selection ? [selection] : [])];
      const center: [number, number] = all.length
        ? [all.reduce((s, p) => s + p.lat, 0) / all.length, all.reduce((s, p) => s + p.lng, 0) / all.length]
        : [43.6047, 1.4442];
      const map = L.map(ref.current, { center, zoom: all.length ? 16 : 12 });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap', maxZoom: 19 }).addTo(map);
      points.forEach((p) => L.marker([p.lat, p.lng], { icon: L.divIcon({ className: '', html: pill(p.nom), iconSize: [0, 0] }) }).addTo(map));
      if (selection) {
        selRef.current = L.marker([selection.lat, selection.lng], {
          draggable: true,
          icon: L.divIcon({ className: '', html: pill(selection.nom || 'Nouveau point'), iconSize: [0, 0] }),
        }).addTo(map);
        selRef.current.on('dragend', () => {
          const p = selRef.current!.getLatLng();
          pickRef.current?.(p.lat, p.lng);
        });
      }
      map.on('click', (e) => {
        selRef.current?.setLatLng(e.latlng);
        pickRef.current?.(e.latlng.lat, e.latlng.lng);
      });
      mapRef.current = map;
      window.setTimeout(() => map.invalidateSize(), 150);
    })();
    return () => {
      alive = false;
      mapRef.current?.remove();
      mapRef.current = null;
      selRef.current = null;
    };
    // La carte est initialisée une fois ; le repère sélectionné est mis à jour ci-dessous.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(points)]);

  useEffect(() => {
    if (!selection || !selRef.current) return;
    import('leaflet').then(({ default: L }) =>
      selRef.current?.setIcon(L.divIcon({ className: '', html: pill(selection.nom || 'Nouveau point'), iconSize: [0, 0] })),
    );
  }, [selection?.nom, selection]);

  return <div ref={ref} style={{ height }} className="z-0 w-full overflow-hidden rounded-2xl bg-brand-soft" />;
};
