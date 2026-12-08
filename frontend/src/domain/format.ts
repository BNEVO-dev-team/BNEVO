const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const uid = (prefix = 'id') =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export const randomToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

const d = (iso: string | Date) => (typeof iso === 'string' ? new Date(iso) : iso);

/** Date ISO → millisecondes depuis l'époque Unix. */
export const toMs = (iso: string) => new Date(iso).getTime();

/** Millisecondes → date ISO. */
export const toIso = (ms: number) => new Date(ms).toISOString();

/** « sam. 12 déc. » */
export const fmtJour = (iso: string) =>
  d(iso).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });

/** « Samedi 12 décembre » */
export const fmtJourLong = (iso: string) => {
  const s = d(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** « 12/12/2026 » */
export const fmtDateCourte = (iso: string) => d(iso).toLocaleDateString('fr-FR');

/** « 9 h » ou « 9 h 30 » */
export const fmtHeure = (iso: string) => {
  const date = d(iso);
  const m = date.getMinutes();
  return `${date.getHours()} h${m ? ` ${String(m).padStart(2, '0')}` : ''}`;
};

/** « 9 h – 12 h » */
export const fmtPlage = (debut: string, fin: string) => `${fmtHeure(debut)} – ${fmtHeure(fin)}`;

/** « sam. 12 déc. · 9 h – 12 h » */
export const fmtCreneau = (debut: string, fin: string) => `${fmtJour(debut)} · ${fmtPlage(debut, fin)}`;

export const fmtDateHeure = (iso: string) =>
  d(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Durée lisible : « 1 h 40 », « 25 min », « 3 j » */
export const fmtDuree = (ms: number) => {
  const abs = Math.abs(ms);
  if (abs >= 2 * DAY) return `${Math.round(abs / DAY)} j`;
  const h = Math.floor(abs / HOUR);
  const m = Math.round((abs % HOUR) / MINUTE);
  if (h === 0) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
};

/** « début dans 1 h 40 », « J-2 », « en cours », « terminé » */
export const fmtEcheance = (debut: string, fin: string, now: number) => {
  const start = d(debut).getTime();
  const end = d(fin).getTime();
  if (now >= end) return 'terminé';
  if (now >= start) return 'en cours';
  const diff = start - now;
  if (diff < DAY) return `début dans ${fmtDuree(diff)}`;
  return `J-${Math.ceil(diff / DAY)}`;
};

export const dureeHeures = (debut: string, fin: string) =>
  Math.max(0, (d(fin).getTime() - d(debut).getTime()) / HOUR);

export const memeJour = (a: string, b: string) => {
  const x = d(a);
  const y = d(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
};

export const cleJour = (iso: string) => {
  const x = d(iso);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

/** ISO → valeur d'un <input type="datetime-local"> */
export const toInputDateTime = (iso: string) => {
  const x = d(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}`;
};

export const fromInputDateTime = (value: string) => new Date(value).toISOString();

export const initiales = (prenom: string, nom = '') =>
  `${prenom.charAt(0)}${nom.charAt(0)}`.toUpperCase();

/** « Le Chant du Coq » → « CC » : mots de plus de 2 lettres, 2 premiers. */
export const initialesOrg = (nom: string) =>
  nom
    .split(' ')
    .filter((w) => w.length > 2)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

export const nomCourt =(u: { prenom: string; nom: string }) => `${u.prenom} ${u.nom.charAt(0)}.`;
export const nomComplet = (u: { prenom: string; nom: string }) => `${u.prenom} ${u.nom}`;

export const fmtTaille = (octets: number) =>
  octets > 1_000_000 ? `${(octets / 1_000_000).toFixed(1)} Mo` : `${Math.round(octets / 1000)} Ko`;

export const TEMPS = { MINUTE, HOUR, DAY };
