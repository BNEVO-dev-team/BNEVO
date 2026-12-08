# BNEVO

BNEVO garantit qu'un créneau bénévole reste pourvu jusqu'à l'heure de début : rappels de confirmation, désistements détectés tôt, remplaçants proposés automatiquement.

## Organisation du dépôt

| Dossier | Contenu |
| --- | --- |
| [`frontend/`](frontend/) | Application React (Vite) : voir [frontend/README.md](frontend/README.md) |
| `backend/` | API Symfony |
| [`conception-technique/`](conception-technique/) | Diagrammes et documents de conception |

## Démarrer le front

Depuis la racine du dépôt :

```bash
npm run install:front   # installe les dépendances de frontend/
npm run dev             # lance Vite (http://localhost:5173)
```

Les commandes `build`, `preview` et `lint` sont aussi relayées vers `frontend/`. On peut également travailler directement dans le dossier : `cd frontend && npm install && npm run dev`.
