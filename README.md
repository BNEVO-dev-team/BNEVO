# BNEVO

BNEVO garantit qu'un créneau bénévole reste pourvu jusqu'à l'heure de début : rappels de confirmation, désistements détectés tôt, remplaçants proposés automatiquement.

## Organisation du dépôt

| Dossier | Contenu |
| --- | --- |
| [`frontend/`](frontend/) | Application React (Vite) : voir [frontend/README.md](frontend/README.md) |
| [`backend/`](backend/) | API Symfony (FrankenPHP, Mercure) |
| [`compose.yaml`](compose.yaml) | Environnement de développement Docker (API + front) |
| [`conception-technique/`](conception-technique/) | Diagrammes et documents de conception |

## Démarrer le front

Depuis la racine du dépôt :

```bash
npm run install:front   # installe les dépendances de frontend/
npm run dev             # lance Vite (http://localhost:5173)
```

Hors Docker, copiez d'abord `frontend/.env.example` en `frontend/.env` (cible de l'API : `API_TARGET`, `https://localhost` par défaut).

Les commandes `build`, `preview` et `lint` sont aussi relayées vers `frontend/`. On peut également travailler directement dans le dossier : `cd frontend && npm install && npm run dev`.

## Démarrer l'ensemble avec Docker

```bash
docker compose up -d --build
```

Au premier lancement, le service `frontend` crée `frontend/.env` à partir de [`frontend/.env.example`](frontend/.env.example) (s'il existe déjà, il n'est pas modifié). Dans Docker, `API_TARGET` est fixé par `compose.yaml` (`http://php`) : le front appelle `/api/...` et le proxy de Vite transmet à l'API.

| Service | Adresse |
| --- | --- |
| API Symfony | https://localhost |
| Hub Mercure | https://localhost/.well-known/mercure |
| Front React | http://localhost:5173 |

Le front fonctionne encore sur ses données de démonstration (`localStorage`) : son branchement sur l'API se fera en remplaçant l'implémentation de `Persistance` dans `frontend/src/services/storage.ts`.
