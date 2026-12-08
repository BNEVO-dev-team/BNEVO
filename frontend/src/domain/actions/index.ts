/**
 * Mutations de l'état. Chaque fonction modifie un brouillon (copie de l'état)
 * passé en paramètre. En production, ces traitements seront faits par l'API
 * Symfony (moteur de remplacement, rappels, journal d'audit) : ce module simule
 * leur comportement pour que le front soit utilisable de bout en bout.
 *
 * Un fichier par sujet ; ce point d'entrée garde un import unique pour les écrans.
 */
export { audit, evenementDuCreneau, notifier, notifierResponsables, responsables } from './commun';
export * from './inscription';
export * from './remplacement';
export * from './horloge';
export * from './pointage';
export * from './evenements';
export * from './referentiels';
export * from './comptes';
