/** Téléchargements générés côté navigateur (CSV, JSON, iCalendar). */

const save = (contenu: BlobPart, nom: string, type: string) => {
  const url = URL.createObjectURL(new Blob([contenu], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nom;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const cellule = (v: unknown) => {
  const s = v === undefined || v === null ? '' : String(v);
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV séparé par des points-virgules (ouverture directe dans Excel en français), BOM UTF-8. */
export const telechargerCsv = (nom: string, entetes: string[], lignes: unknown[][]) => {
  const csv = [entetes, ...lignes].map((l) => l.map(cellule).join(';')).join('\r\n');
  save(`﻿${csv}`, nom, 'text/csv;charset=utf-8');
};

export const telechargerJson = (nom: string, data: unknown) =>
  save(JSON.stringify(data, null, 2), nom, 'application/json');

const icsDate = (iso: string) => iso.replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export const telechargerIcs = (nom: string, ev: { titre: string; debut: string; fin: string; lieu: string; description?: string }) => {
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BNEVO//FR',
    'BEGIN:VEVENT',
    `UID:${crypto.randomUUID()}@bnevo`,
    `DTSTAMP:${icsDate(new Date().toISOString())}`,
    `DTSTART:${icsDate(ev.debut)}`,
    `DTEND:${icsDate(ev.fin)}`,
    `SUMMARY:${ev.titre}`,
    `LOCATION:${ev.lieu}`,
    `DESCRIPTION:${(ev.description ?? '').replace(/\n/g, '\\n')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  save(ics, nom, 'text/calendar;charset=utf-8');
};

/** Parse un CSV simple (séparateur ; ou , détecté), guillemets gérés. */
export const parseCsv = (texte: string): string[][] => {
  const contenu = texte.replace(/^﻿/, '');
  const premiereLigne = contenu.split(/\r?\n/)[0] ?? '';
  const sep = (premiereLigne.match(/;/g)?.length ?? 0) >= (premiereLigne.match(/,/g)?.length ?? 0) ? ';' : ',';
  const lignes: string[][] = [];
  let ligne: string[] = [];
  let champ = '';
  let guillemets = false;
  for (let i = 0; i < contenu.length; i++) {
    const ch = contenu[i];
    if (guillemets) {
      if (ch === '"' && contenu[i + 1] === '"') {
        champ += '"';
        i++;
      } else if (ch === '"') guillemets = false;
      else champ += ch;
    } else if (ch === '"') guillemets = true;
    else if (ch === sep) {
      ligne.push(champ);
      champ = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && contenu[i + 1] === '\n') i++;
      ligne.push(champ);
      lignes.push(ligne);
      ligne = [];
      champ = '';
    } else champ += ch;
  }
  if (champ || ligne.length) {
    ligne.push(champ);
    lignes.push(ligne);
  }
  return lignes.filter((l) => l.some((c) => c.trim()));
};

export const lireFichier = (file: File, mode: 'text' | 'dataUrl' = 'text') =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    if (mode === 'text') r.readAsText(file);
    else r.readAsDataURL(file);
  });
