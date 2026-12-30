# plaqu-optim-frontend

Structure React + TypeScript + Vite. Deux écrans de base sont accessibles ; formulaire, calcul et résultats métier restent à développer.

## Lancement (Node.js 22.12+)

```powershell
npm.cmd ci
Copy-Item .env.example .env
npm.cmd run dev
```

L'adresse locale est affichée par Vite. `VITE_API_URL` configure l'API (par défaut http://localhost:8000). Le backend devra autoriser l'origine du frontend dans B5 avant les appels navigateur.

## Vérification

```powershell
npm.cmd run build
```

`src/api` contient le client HTTP ; `src/types` accueillera les types du contrat commun ; `src/pages` contient les écrans ; `src/components` accueillera les composants métier.

Voir [l'architecture et la répartition](docs/architecture.md) et [le guide de lancement, test et démonstration (F6 & F9)](docs/demo-and-testing.md).

## F5 disponible

[Indicateurs du résultat](docs/F5.md) : coûts détaillés, unités, déficits et exemple explicitement identifié. Tests : `npm.cmd test`.
