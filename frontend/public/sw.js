/*
 * Service worker BNEVO (V1) : met en cache l'application pour qu'elle s'ouvre
 * sans réseau. Les données de démonstration vivent dans le navigateur ; avec
 * l'API, le cache des 48 prochaines heures (EF-23) sera ajouté ici ou en IndexedDB.
 */
const CACHE = 'bnevo-v2';
// Chemins relatifs à ce fichier : fonctionne à la racine comme sous /BNEVO/ (GitHub Pages).
const SHELL = ['./', 'manifest.webmanifest', 'images/ICONE.png', 'images/LOGO_SOMBRE.png', 'images/MASCOTTE.png'];
const ACCUEIL = new URL('./', self.location).href;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  // Navigation : réseau d'abord, sinon la coquille en cache (routes SPA).
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(ACCUEIL)));
    return;
  }

  // Ressources : cache d'abord, mise à jour en arrière-plan.
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copie = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copie));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});
