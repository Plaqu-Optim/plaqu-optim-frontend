# Guide de lancement, de test et de démonstration (F6 & F9)

## Contrat à confirmer

Les types de présentation F5 et les types API provisoires restent séparés.
Les équivalences `hospitalId` / `hospital`, `quantity` / `remaining`,
`total` / `totalCost` et `transport` / `travelCost` nécessitent une
confirmation du backend et du moteur. Aucun adaptateur entre ces champs
n’est appliqué.

Confirmer également la présence et la signification de `initialGreedy.totalCost`,
la composition de `totalCost`, les unités des coûts et les champs de diagnostic.
La comparaison des trois composantes de coût est indicative tant que la
composition officielle reste inconnue. Le coût du glouton est affiché seulement
si sa valeur est fournie.

Pour F9, `initialDemand` ne remplace pas automatiquement `initialShortage`.
Le calcul provisoire `delivered + remaining` suppose que les deux quantités
concernent le même déficit initial. Faire confirmer cette hypothèse et la
priorité des valeurs explicites avant la mise en production.

Ce document décrit les commandes de lancement et la procédure de démonstration de bout en bout pour Plaqu’Optim (**tâche F6**), ainsi que la vérification des besoins non couverts (**tâche F9**).

> **État d’avancement des dépendances (au moment de cette rédaction)**
>
> - **Optimizer (`plaqu-optim-optimizer`)** : structure initiale uniquement (`api.optimize` lève `NotImplementedError`). Les tâches O1–O6 (dont **O2** pour les diagnostics) ne sont pas encore implémentées.
> - **Backend (`plaqu-optim-backend`)** : seul `GET /health` est exposé. Le contrat Pydantic (**B2**), `POST /optimize` (**B3**), l’intégration du moteur (**B4**) et le CORS / diagnostics (**B5**) ne sont pas encore implémentés.
> - **Frontend (`plaqu-optim-frontend`)** : **F6** et **F9** disposent d’un flux JSON minimal, de la validation client, du client API (`GET /health` et `POST /optimize`), de l’affichage fidèle des résultats reçus et du tableau F9 groupé par hôpital et catégorie. Les écrans métier F2/F3/F4/F5 complets restent assignés aux autres membres.

---

## 1. Commandes de lancement

### Frontend (Node.js 22.12+ recommandé ; fonctionne également sous WSL Node 20.20.2 avec Vite 7)

Sous **Windows PowerShell** (si Node.js est installé sur Windows) :

```powershell
cd c:\dev\plaqu-Optium\plaqu-optim-frontend
npm.cmd ci
Copy-Item .env.example .env
npm.cmd run dev
```

Sous **WSL** (environnement actuellement disponible sur ce poste) :

```bash
cd /mnt/c/dev/plaqu-Optium/plaqu-optim-frontend
cp -n .env.example .env
npm run dev
```

L’URL locale affichée par Vite est généralement `http://localhost:5173`.
`VITE_API_URL` configure l’URL de base du backend (par défaut `http://localhost:8000`).

### Backend (à lancer dans un second terminal, dans le dépôt voisin)

```powershell
cd c:\dev\plaqu-Optium\plaqu-optim-backend
python -m venv .venv
.venv\Scripts\python.exe -m pip install -e ".[dev]"
.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Une fois **B4** terminé, le backend devra également installer le moteur voisin :

```powershell
.venv\Scripts\python.exe -m pip install -e ../plaqu-optim-optimizer
```

---

## 2. Commandes de build et de tests frontend

```bash
npm run build   # Vérification TypeScript (tsc -b) + bundle production Vite
npm test        # Tests automatisés F5, F6 et F9 avec Vitest
```

---

## 3. Procédure de démonstration (F6)

### Étape 1 — Vérifier la connectivité backend (`GET /health`)

1. Ouvrir l’onglet **Scénario**.
2. Cliquer sur **Tester /health**.
3. Résultat attendu :
   - Si le backend tourne et autorise le CORS (**B5**) : message vert `Backend accessible (status : ok).`
   - Si le backend est arrêté ou sans CORS : message d’erreur rouge explicite, sans résultat fictif.

### Étape 2 — Tester une saisie invalide

1. Laisser le champ JSON vide ou saisir `{invalide` ou `"vehicleCapacity": 0`.
2. Cliquer sur **Lancer le calcul**.
3. Résultat attendu :
   - Le calcul n’est **pas** envoyé à l’API.
   - Les erreurs de validation s’affichent clairement.
   - Le texte saisi reste intact dans le champ.

### Étape 3 — Charger, configurer et exécuter le scénario de référence A-B-C

1. Cliquer sur **Charger scénario A → B → C (provisoire)** (ou coller l’exemple officiel publié dans `plaqu-optim-backend/examples/` dès livraison de **B2**).
2. Ajuster si besoin les paramètres (date, dépôt, hôpitaux, capacité véhicule, coûts, lots, demandes) via l’onglet **Formulaire structuré** ou directement dans **JSON brut**. Les deux vues partagent la même source de vérité.
3. Cliquer sur **Lancer le calcul**.
4. Pendant l’appel, le bouton affiche `Calcul en cours…` et est désactivé (empêche tout double envoi).
5. En cas d’erreur API (ex. `404` si **B3** absent, `501` si moteur non intégré, ou erreur réseau), le message d’erreur s’affiche et **le scénario saisi est conservé**.
6. En cas de succès (`200 OK`), l’application bascule sur l’onglet **Résultats**.

### Étape 4 — Vérifier les résultats par rapport à la réponse réelle

1. Ouvrir **Voir la réponse JSON brute de l’API (vérification F6)**.
2. Comparer chaque valeur affichée à la réponse JSON réelle :
   - **Ordre de visite** (séquence numérotée issue de `route`) ;
   - **Opérations et évolution de la charge véhicule par arrêt** (`transfers`, ex. `4 → 0 → 3` chez B si fourni) ;
   - **Indicateurs de coût et gain du partage** (`costBreakdown` et `expiredUnits`) ;
   - **Besoins non couverts** (`remainingShortages` et éventuels `diagnostics`, section **F9** avec résumé chiffré et filtres par hôpital / statut).

> **Repère documenté du plan imposé O → A → B → C → O (ne pas forcer le moteur)**
>
> - Capacité véhicule : **4**
> - Chez A : collecte de 4 unités de X pour B
> - Chez B : livraison de 4 unités de X, puis collecte de 3 unités de Y pour C (charge : **4 → 0 → 3**)
> - Chez C : livraison de 3 unités de Y
> - Distance totale : **20 km**
> - Coût trajet : **20 pts** · Pénalité déficit : **0 pts** · Pénalité péremption : **2 pts** · **Total : 22 pts**
> - Plan sans partage : **80 pts**
>
> Si le moteur retourne une autre solution réalisable, vérifier l’affichage par rapport à la réponse réelle de l’API (ne pas modifier le moteur pour forcer ce plan).

### Étape 5 — Tester un scénario à demande partiellement satisfaite (F6 + F9)

1. Retourner dans **Scénario**.
2. Cliquer sur **Charger gabarit partiel (provisoire)** (ou l’exemple officiel équivalent).
3. Lancer le calcul.
4. Dans **Résultats → Besoins non couverts (F9)**, vérifier :
   - le regroupement par **hôpital** puis le tri par **catégorie** ;
   - les colonnes **Déficit initial**, **Livré**, **Restant**, **Statut** et **Explication fournie par le moteur** ;
   - les valeurs `0` affichées explicitement comme `0` (jamais masquées) ;
   - l’absence de valeur `delivered` affichée comme `—` (jamais supposée égale à `0`) ;
   - lorsqu’aucun diagnostic n’est fourni par le moteur, le message neutre `Aucun diagnostic fourni par le moteur.` (aucune cause inventée) ;
   - lorsqu’un diagnostic mentionne un rejet de candidat, l’avertissement précisant que ce rejet ne prouve pas l’infaisabilité globale du scénario.
