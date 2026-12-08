/** Menus de chaque espace et page d'accueil de chaque rôle. */
import type { ComponentType } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckSquare,
  FileDown,
  Home,
  Link2,
  List,
  PieChart,
  QrCode,
  Search,
  User as UserIcon,
  Users,
} from 'lucide-react';
import type { Role } from '../domain/types';

export interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  end?: boolean;
}

export const NAV: Record<Role, { principal: NavItem[]; parametres?: NavItem[]; mobile: NavItem[] }> = {
  organisateur: {
    principal: [
      { to: '/org', label: 'Tableau de bord', icon: Home, end: true },
      { to: '/org/evenements', label: 'Événements', icon: CalendarDays },
      { to: '/org/planning', label: 'Planning', icon: List },
      { to: '/org/benevoles', label: 'Bénévoles', icon: Users },
      { to: '/org/invitations', label: "Liens d'invitation", icon: Link2 },
      { to: '/org/documents', label: 'Documents et exports', icon: FileDown },
      { to: '/org/impact', label: 'Impact', icon: PieChart },
    ],
    parametres: [
      { to: '/org/parametres/poles', label: 'Pôles et compétences', icon: List },
      { to: '/org/parametres/notice', label: "Notice d'information", icon: List },
      { to: '/org/parametres/abonnement', label: 'Abonnement', icon: List },
      { to: '/org/parametres/audit', label: "Journal d'audit", icon: List },
    ],
    mobile: [
      { to: '/org', label: 'Accueil', icon: Home, end: true },
      { to: '/org/evenements', label: 'Événements', icon: CalendarDays },
      { to: '/org/planning', label: 'Planning', icon: List },
      { to: '/org/benevoles', label: 'Bénévoles', icon: Users },
    ],
  },
  chef_pole: {
    principal: [
      { to: '/pole', label: 'Jour J', icon: CheckSquare, end: true },
      { to: '/pole/equipe', label: 'Mon pôle', icon: CalendarDays },
      { to: '/pole/alertes', label: 'Alertes', icon: AlertTriangle },
      { to: '/compte', label: 'Profil', icon: UserIcon },
    ],
    mobile: [
      { to: '/pole', label: 'Jour J', icon: CheckSquare, end: true },
      { to: '/pole/equipe', label: 'Mon pôle', icon: CalendarDays },
      { to: '/pole/alertes', label: 'Alertes', icon: AlertTriangle },
      { to: '/compte', label: 'Profil', icon: UserIcon },
    ],
  },
  benevole: {
    principal: [
      { to: '/benevole', label: 'Accueil', icon: Home, end: true },
      { to: '/benevole/creneaux', label: 'Créneaux', icon: Search },
      { to: '/benevole/planning', label: 'Mon planning', icon: CalendarDays },
      { to: '/benevole/scan', label: 'Pointer', icon: QrCode },
      { to: '/benevole/profil', label: 'Profil', icon: UserIcon },
    ],
    mobile: [
      { to: '/benevole', label: 'Accueil', icon: Home, end: true },
      { to: '/benevole/creneaux', label: 'Créneaux', icon: Search },
      { to: '/benevole/planning', label: 'Mon planning', icon: CalendarDays },
      { to: '/benevole/profil', label: 'Profil', icon: UserIcon },
    ],
  },
  observateur: {
    principal: [{ to: '/observateur', label: 'Événements', icon: CalendarDays, end: true }],
    mobile: [{ to: '/observateur', label: 'Événements', icon: CalendarDays, end: true }],
  },
};

export const ACCUEIL_ROLE: Record<Role, string> = {
  organisateur: '/org',
  chef_pole: '/pole',
  benevole: '/benevole',
  observateur: '/observateur',
};
