import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  // Variables de frontend/.env (modèle : .env.example), écrasées par celles du shell (compose.yaml).
  // Sans préfixe VITE_ : lues ici seulement, jamais envoyées au navigateur.
  const env = {...loadEnv(mode, process.cwd(), ''), ...process.env};
  const inDocker = env.IN_DOCKER === '1';

  /**
   * API Symfony jointe par le proxy de développement : le front appelle des chemins relatifs
   * (/api/..., /.well-known/mercure) et Vite les transmet, sans CORS ni certificat à accepter.
   * - Docker : http://php (réseau du compose, défini dans compose.yaml)
   * - Hors Docker (npm run dev sous Windows) : https://localhost (frontend/.env), le FrankenPHP du compose
   */
  const apiTarget = env.API_TARGET || 'https://localhost';
  const proxy = {
    target: apiTarget,
    // Host = « php » ou « localhost » : Caddy choisit son site d'après cet en-tête.
    changeOrigin: true,
    // Certificat local auto-signé de FrankenPHP en https.
    secure: false,
  };

  return {
    // Chemin de publication : « / » en local et dans Docker, « /BNEVO/ » sur GitHub Pages (voir deploy.yml).
    base: env.BASE_PATH || '/',
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': import.meta.dirname,
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      // Dans Docker sous Windows/Mac, le dossier partagé ne transmet pas les événements de modification :
      // on interroge les fichiers régulièrement (polling) pour que les changements s'affichent sans redémarrer.
      watch: env.DISABLE_HMR === 'true' ? null : inDocker ? {usePolling: true, interval: 300} : {},
      proxy: {
        '/api': proxy,
        // Hub Mercure (temps réel, flux SSE)
        '/.well-known/mercure': proxy,
      },
    },
  };
});
