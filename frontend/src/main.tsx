import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createBrowserRouter } from 'react-router';
import { StoreProvider } from './app/store';
import { routes } from './app/router';
import { asset } from './utils/asset';
import './index.css';

// Sur GitHub Pages, l'application est servie sous /BNEVO/ : les routes sont relatives à ce préfixe.
const router = createBrowserRouter(routes, { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <RouterProvider router={router} />
    </StoreProvider>
  </StrictMode>,
);

// PWA : cache de l'application pour la consultation hors connexion (EF-23).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(asset('sw.js'), { scope: import.meta.env.BASE_URL }).catch((error) => console.error('Service worker non enregistré', error));
  });
}
