import { useNavigate } from 'react-router';
import { useStore } from './store';

/** Ferme la session sur cet appareil puis revient à l'accueil public. */
export const useDeconnexion = () => {
  const { logout } = useStore();
  const navigate = useNavigate();
  return () => {
    logout();
    navigate('/');
  };
};
