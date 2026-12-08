import { Navigate, Outlet, useLocation } from 'react-router';
import type { Role } from '../domain/types';
import { useStore } from './store';
import { ACCUEIL_ROLE } from './navigation';

/** Garde d'accès : session valide, appareil non révoqué, double authentification faite. */
export const RequireAuth = ({ role }: { role?: Role }) => {
  const { session, state, membership } = useStore();
  const location = useLocation();
  const next = encodeURIComponent(location.pathname + location.search);
  if (!session || !state.appareils.some((a) => a.id === session.appareilId)) return <Navigate to={`/connexion?next=${next}`} replace />;
  if (!session.deuxFacteursOk) return <Navigate to={`/connexion/2fa?next=${next}`} replace />;
  if (!membership) return <Navigate to="/espace" replace />;
  if (role && membership.role !== role) {
    const autre = state.memberships.find((m) => m.userId === session.userId && m.role === role);
    return autre ? <Navigate to={`/espace?role=${role}&next=${next}`} replace /> : <Navigate to={ACCUEIL_ROLE[membership.role]} replace />;
  }
  return <Outlet />;
};
