/**
 * Mots de passe du front de démonstration.
 *
 * Les données vivent dans le navigateur : on n'y garde jamais le mot de passe en clair,
 * seulement une empreinte SHA-256 salée. À l'intégration Symfony, le hachage et la
 * vérification passeront côté API (PasswordHasher) et ce module ne servira plus qu'aux
 * règles de saisie (`erreurMotDePasse`).
 *
 * SHA-256 est écrit ici en synchrone : `crypto.subtle` est asynchrone et absent hors
 * contexte sécurisé (application ouverte en http depuis un téléphone du réseau local).
 */

/** Mot de passe des comptes du jeu de démonstration (même valeur que le code 2FA de démo). */
export const MDP_DEMO = '123456';

export const MDP_LONGUEUR_MIN = 8;

export interface MotDePasse {
  sel: string;
  hash: string;
  modifieLe: string;
}

// ------------------------------------------------------------- SHA-256

const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be,
  0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa,
  0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85,
  0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3,
  0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f,
  0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

export const sha256 = (message: string): string => {
  const octets = new TextEncoder().encode(message);
  const longueur = octets.length;
  const bloc = new Uint8Array(((longueur + 9 + 63) >> 6) << 6);
  bloc.set(octets);
  bloc[longueur] = 0x80;
  const vue = new DataView(bloc.buffer);
  const bits = longueur * 8;
  vue.setUint32(bloc.length - 8, Math.floor(bits / 2 ** 32));
  vue.setUint32(bloc.length - 4, bits >>> 0);

  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const W = new Uint32Array(64);
  for (let i = 0; i < bloc.length; i += 64) {
    for (let t = 0; t < 16; t++) W[t] = vue.getUint32(i + t * 4);
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(W[t - 15], 7) ^ rotr(W[t - 15], 18) ^ (W[t - 15] >>> 3);
      const s1 = rotr(W[t - 2], 17) ^ rotr(W[t - 2], 19) ^ (W[t - 2] >>> 10);
      W[t] = (W[t - 16] + s0 + W[t - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + W[t]) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    [a, b, c, d, e, f, g, h].forEach((v, k) => (H[k] = (H[k] + v) >>> 0));
  }
  return H.map((x) => x.toString(16).padStart(8, '0')).join('');
};

// ------------------------------------------------------------- Empreintes

const nouveauSel = () => {
  const octets = new Uint8Array(16);
  crypto.getRandomValues(octets);
  return Array.from(octets, (o) => o.toString(16).padStart(2, '0')).join('');
};

export const hacherMotDePasse = (motDePasse: string, sel = nouveauSel()): MotDePasse => ({
  sel,
  hash: sha256(`${sel}:${motDePasse}`),
  modifieLe: new Date().toISOString(),
});

/** Comparaison en temps constant, pour ne pas révéler la position de la première différence. */
const egaux = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

export const verifierMotDePasse = (enregistre: MotDePasse | undefined, saisi: string) =>
  !!enregistre && egaux(sha256(`${enregistre.sel}:${saisi}`), enregistre.hash);

// ------------------------------------------------------------- Règles de saisie

/** Règle des nouveaux mots de passe. Les comptes de démonstration gardent `123456`. */
export const erreurMotDePasse = (motDePasse: string, confirmation?: string): string | undefined => {
  if (motDePasse.length < MDP_LONGUEUR_MIN) return `Au moins ${MDP_LONGUEUR_MIN} caractères.`;
  if (!/[a-zA-Z]/.test(motDePasse) || !/\d/.test(motDePasse)) return 'Au moins une lettre et un chiffre.';
  if (confirmation !== undefined && confirmation !== motDePasse) return 'Les deux mots de passe ne correspondent pas.';
  return undefined;
};

export const AIDE_MOT_DE_PASSE = `${MDP_LONGUEUR_MIN} caractères minimum, avec au moins une lettre et un chiffre.`;
