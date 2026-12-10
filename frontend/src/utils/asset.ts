/**
 * URL d'un fichier du dossier public/ (images, service worker…), préfixée par le
 * chemin de publication : « / » en local, « /BNEVO/ » sur GitHub Pages.
 */
export const asset = (chemin: string) => `${import.meta.env.BASE_URL}${chemin.replace(/^\//, '')}`;
