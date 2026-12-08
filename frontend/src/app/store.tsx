import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AppState, Membership, Organisation, Session, User } from '../domain/types';
import { tick } from '../domain/actions';
import { byId } from '../domain/rules';
import { TEMPS, uid } from '../domain/format';
import { storage } from '../services/storage';

export type ToastType = 'succes' | 'info' | 'alerte';
interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

interface StoreValue {
  state: AppState;
  now: number;
  session?: Session;
  me?: User;
  membership?: Membership;
  org?: Organisation;
  online: boolean;
  /** Applique une mutation sur une copie de l'état, persiste, et renvoie son résultat. */
  update: <R>(fn: (draft: AppState, now: number) => R) => R;
  login: (userId: string, membershipId?: string) => Session;
  validerDeuxFacteurs: () => void;
  changerEspace: (membershipId: string) => void;
  logout: () => void;
  resetDemo: () => void;
  toasts: Toast[];
  toast: (message: string, type?: ToastType) => void;
  dismissToast: (id: string) => void;
}

const StoreContext = createContext<StoreValue | undefined>(undefined);

/** Fréquence de l'horloge qui simule les traitements planifiés du serveur. */
const TICK_MS = 15_000;
const TOAST_MS = 4_500;
/** EF-03 : session de 30 jours sur l'appareil. */
const DUREE_SESSION_J = 30;

/** Rôle prioritaire pour l'espace par défaut. */
const RANG = { organisateur: 0, chef_pole: 1, benevole: 2, observateur: 3 } as const;

const libelleAppareil = () => {
  const ua = navigator.userAgent;
  const nav = /Edg/.test(ua) ? 'Edge' : /Chrome/.test(ua) ? 'Chrome' : /Firefox/.test(ua) ? 'Firefox' : /Safari/.test(ua) ? 'Safari' : 'Navigateur';
  const os = /iPhone|iPad/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Linux';
  return `${nav} · ${os}`;
};

// ------------------------------------------------------------- Hooks internes, un par responsabilité

/** État de la connexion réseau du navigateur. */
const useOnline = () => {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
};

/** Messages éphémères affichés en bas de l'écran. */
const useToasts = () => {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismissToast = useCallback((id: string) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback(
    (message: string, type: ToastType = 'succes') => {
      const id = uid('toast');
      setToasts((t) => [...t, { id, message, type }]);
      window.setTimeout(() => dismissToast(id), TOAST_MS);
    },
    [dismissToast],
  );
  return { toasts, toast, dismissToast };
};

/** État de l'application, persisté, synchronisé entre onglets et avancé par l'horloge. */
const useAppState = () => {
  const [state, setState] = useState<AppState>(() => storage.loadState());
  const [now, setNow] = useState(() => Date.now());
  const stateRef = useRef(state);
  stateRef.current = state;

  const commit = useCallback((next: AppState) => {
    stateRef.current = next;
    storage.saveState(next);
    setState(next);
  }, []);

  const update = useCallback(<R,>(fn: (draft: AppState, now: number) => R): R => {
    const draft = structuredClone(stateRef.current);
    const result = fn(draft, Date.now());
    commit(draft);
    return result;
  }, [commit]);

  const replace = useCallback((next: AppState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    const run = () => {
      const t = Date.now();
      setNow(t);
      const draft = structuredClone(stateRef.current);
      if (tick(draft, t)) commit(draft);
    };
    run();
    const id = window.setInterval(run, TICK_MS);
    return () => window.clearInterval(id);
  }, [commit]);

  return { state, stateRef, now, update, replace };
};

// ------------------------------------------------------------- Fournisseur

export const StoreProvider = ({ children }: { children: ReactNode }) => {
  const { state, stateRef, now, update, replace } = useAppState();
  const [session, setSession] = useState<Session | undefined>(() => storage.loadSession());
  const online = useOnline();
  const { toasts, toast, dismissToast } = useToasts();

  const saveSession = useCallback((s: Session | undefined) => {
    storage.saveSession(s);
    setSession(s);
  }, []);

  // Synchronisation entre onglets
  useEffect(
    () =>
      storage.onExternalChange((quoi) => {
        if (quoi === 'state') replace(storage.loadState());
        else setSession(storage.loadSession());
      }),
    [replace],
  );

  const login = useCallback((userId: string, membershipId?: string) => {
    const appareilId = uid('app');
    const mine = stateRef.current.memberships
      .filter((m) => m.userId === userId)
      .sort((a, b) => RANG[a.role] - RANG[b.role]);
    const user = byId(stateRef.current.users, userId);
    const needs2fa = !!user?.deuxFacteurs && mine.some((m) => m.role === 'organisateur');
    update((d) => {
      d.appareils.forEach((a) => {
        if (a.userId === userId) a.courant = false;
      });
      d.appareils.push({ id: appareilId, userId, libelle: libelleAppareil(), derniereActivite: new Date().toISOString(), courant: true });
    });
    const s: Session = {
      userId,
      membershipId: membershipId ?? mine[0]?.id ?? '',
      appareilId,
      deuxFacteursOk: !needs2fa,
      expireLe: new Date(Date.now() + DUREE_SESSION_J * TEMPS.DAY).toISOString(),
    };
    saveSession(s);
    return s;
  }, [stateRef, update, saveSession]);

  const value = useMemo<StoreValue>(() => {
    const me = session ? byId(state.users, session.userId) : undefined;
    const membership = session ? byId(state.memberships, session.membershipId) : undefined;
    const org = membership ? byId(state.organisations, membership.orgId) : undefined;
    return {
      state,
      now,
      session,
      me,
      membership,
      org,
      online,
      update,
      login,
      validerDeuxFacteurs: () => session && saveSession({ ...session, deuxFacteursOk: true }),
      changerEspace: (membershipId) => session && saveSession({ ...session, membershipId }),
      logout: () => {
        if (session) update((d) => {
          d.appareils = d.appareils.filter((a) => a.id !== session.appareilId);
        });
        saveSession(undefined);
      },
      resetDemo: () => {
        replace(storage.resetState());
        setSession(undefined);
      },
      toasts,
      toast,
      dismissToast,
    };
  }, [state, now, session, online, update, replace, login, saveSession, toasts, toast, dismissToast]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export const useStore = () => {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore doit être utilisé dans <StoreProvider>');
  return ctx;
};

/** Raccourci pour les écrans connectés : garantit me, membership et org. */
export const useAuth = () => {
  const s = useStore();
  if (!s.me || !s.membership || !s.org) throw new Error('Session requise');
  return { ...s, me: s.me, membership: s.membership, org: s.org };
};
