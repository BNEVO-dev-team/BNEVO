/**
 * Adaptateur de persistance. C'est le seul endroit qui sait où vivent les données.
 * V1 : localStorage. À l'intégration Symfony, fournir une autre implémentation de
 * `Persistance` (appels HTTP, Mercure pour les changements externes) sans toucher aux écrans.
 */
import type { AppState, Session } from '../domain/types';
import { SEED_VERSION, createSeed } from '../domain/seed';
import { toMs } from '../domain/format';

export interface Persistance {
  loadState(): AppState;
  saveState(state: AppState): void;
  /** Recrée le jeu de démonstration et ferme la session. */
  resetState(): AppState;
  loadSession(): Session | undefined;
  saveSession(session: Session | undefined): void;
  /** Prévient quand l'état ou la session change ailleurs (autre onglet). Renvoie la fonction de désabonnement. */
  onExternalChange(listener: (quoi: 'state' | 'session') => void): () => void;
}

const STATE_KEY = 'bnevo_v1_state';
const SESSION_KEY = 'bnevo_v1_session';

const read = <T>(key: string): T | undefined => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
};

const write = (key: string, value: unknown) => {
  try {
    if (value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`Impossible d'enregistrer ${key}`, error);
  }
};

export const storage: Persistance = {
  loadState() {
    const saved = read<AppState>(STATE_KEY);
    if (saved && saved.version === SEED_VERSION) return saved;
    const fresh = createSeed();
    write(STATE_KEY, fresh);
    return fresh;
  },
  saveState(state) {
    write(STATE_KEY, state);
  },
  resetState() {
    const fresh = createSeed();
    write(STATE_KEY, fresh);
    write(SESSION_KEY, undefined);
    return fresh;
  },
  loadSession() {
    const s = read<Session>(SESSION_KEY);
    return s && toMs(s.expireLe) > Date.now() ? s : undefined;
  },
  saveSession(session) {
    write(SESSION_KEY, session);
  },
  onExternalChange(listener) {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STATE_KEY) listener('state');
      if (e.key === SESSION_KEY) listener('session');
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  },
};
