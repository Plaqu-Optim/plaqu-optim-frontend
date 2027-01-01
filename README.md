# plaqu-optim-frontend

Structure React + TypeScript + Vite. Deux écrans de base sont accessibles ; formulaire, calcul et résultats métier restent à développer.

## Lancement (Node.js 22.12+)

```powershell
npm.cmd ci
Copy-Item .env.example .env
npm.cmd run dev
```

En développement, laisser `VITE_API_URL` vide. Vite transmet `/health`, `/optimize` et `/compare` au backend sur `http://127.0.0.1:8000`. Une URL explicite contourne le proxy et nécessite une configuration CORS si les origines diffèrent. Redémarrer Vite après une modification de `.env`.

## Vérification

```powershell
npm.cmd run build
```

`src/api` contient le client HTTP ; `src/types` accueillera les types du contrat commun ; `src/pages` contient les écrans ; `src/components` accueillera les composants métier.

Voir [l'architecture et la répartition](docs/architecture.md) et [le guide de lancement, test et démonstration (F6 & F9)](docs/demo-and-testing.md).

## F5 disponible

[Indicateurs du résultat](docs/F5.md) : coûts détaillés, unités, déficits et exemple explicitement identifié. Tests : `npm.cmd test`.
