# FlotteMaestro

Plateforme d'Entreprise pour la Gestion de Flotte et la Télématique GPS en Temps Réel.

FlotteMaestro assure la supervision centralisée des parcs automobiles, la gouvernance des affectations chauffeurs, le géofencing géospatial, la détection des anomalies de carburant, l'immobilisation moteur à distance et le reporting décisionnel. Conçue pour les entreprises et les administrations publiques marocaines, la plateforme intègre une interface trilingue (Français, Arabe avec support complet RTL, Anglais) ainsi que des mécanismes de conformité à la loi marocaine CNDP 09-08.

---

## Sommaire

- [Fonctionnalités Principales](#fonctionnalités-principales)
- [Architecture du Système](#architecture-du-système)
- [Pile Technologique](#pile-technologique)
- [Structure du Dépôt](#structure-du-dépôt)
- [Installation en Développement Local](#installation-en-développement-local)
- [Déploiement en Production (Docker Compose)](#déploiement-en-production-docker-compose)
- [Configuration et Variables d'Environnement](#configuration-et-variables-denvironnement)
- [Référence API et WebSockets](#référence-api-et-websockets)
- [Sécurité et Conformité](#sécurité-et-conformité)
- [Tests et Vérification](#tests-et-vérification)
- [Documentation Complémentaire](#documentation-complémentaire)

---

## Fonctionnalités Principales

- **Télémétrie GPS en Direct et Cartographie Interactive** : Suivi temps réel avec regroupement de marqueurs (Leaflet MarkerCluster), orientation directionnelle, lecture historique des trajets (Trip Replay) et diffusion différentielle par WebSocket.
- **Passerelle Protocole Traccar Core** : Architecture hybride combinant le moteur Traccar Core pour le décodage natif des protocoles matériels (Teltonika, GT06, Queclink, Ruptela) avec une API métier Express dédiée et un moteur d'alertes.
- **Ingestion Asynchrone BullMQ et Worker Dédié** : Réception non bloquante des paquets GPS (`202 Accepted`), traitement en arrière-plan par `flottemaestro-worker`, reprises automatiques exponentielles pour les commandes Traccar et planification CNDP distribuée.
- **Gouvernance Flotte et Matériel GPS** : Cycle de vie complet (CRUD) des véhicules et balises GPS avec synchronisation bidirectionnelle des liaisons IMEI et envoi de commandes d'immobilisation à distance (`engineStop` / `engineResume`).
- **Gestion Multi-Véhicules des Chauffeurs et Performance** : Affectation 1-à-N entre chauffeurs et véhicules avec sélection du véhicule actif, suivi du temps de conduite réglementaire, score d'éco-conduite et classement mensuel (« Chauffeur du mois »).
- **Géofencing Administratif Marocain** : Catalogue intégré des 12 régions administratives et de 20 grandes villes du Maroc au format GeoJSON RFC 7946 (polygones et multipolygones), gérant les règles de confinement, d'exclusion et de limitation de vitesse.
- **Intelligence Carburant et Maintenance Prédictive** : Détection de siphonnage à l'arrêt, analyse de consommation et remontée des codes défauts OBD-II.
- **Partage Live ETA Client** : Génération de liens publics temporaires et tokenisés pour le suivi de livraison par le destinataire, avec protection optionnelle par code PIN.
- **Reporting Hiérarchique et Exportation** : Agrégation des indicateurs filtrables par département, division et chauffeur, avec export PDF (jsPDF) et CSV.
- **Contrôle d'Accès Basé sur les Rôles (RBAC)** : Cloisonnement strict des droits et périmètres entre les profils `admin`, `manager` et `viewer`.

---

## Architecture du Système

En production, le frontend statique (servi par **Caddy 2**), l'**API métier**, le **worker asynchrone BullMQ** et le **moteur Traccar Core** fonctionnent dans des conteneurs séparés :

```
+-----------------------+         TCP/UDP (5001, 5013, 5023, 5027)
|  Balises GPS Terrain  | -----------------------------------------+
| (Teltonika, GT06,     |                                          |
|  Queclink, Ruptela)   |                                          v
+-----------------------+                          +-------------------------------+
                                                   |      Moteur Traccar Core      |
                                                   |    (traccar/traccar:latest)    |
                                                   +-------------------------------+
                                                      |                       |
                                JDBC (traccar_db)     |                       | Webhook JSON (POST /api/ingest/traccar)
                                                      v                       v
+-----------------------+                  +---------------------+   +----------------------------------+
|    PostgreSQL 16      |                  |   API Métier Node   |   |  Caddy 2 (Edge + SPA Statique)   |
|     + PostGIS 3.4     | <--------------- | (Express + ws, JS   |<- |  Auto-TLS, HTTP/3, /srv/dist     |
|  (flottemaestro_db)   |                  |  compilé sans tsx)  |   +----------------------------------+
+-----------------------+                  +---------------------+            ^
            ^                                    |         ^                  | HTTPS / WSS
            |                                    |         | Pub/Sub          |
            |                          Enqueue   v         |         +----------------------------------+
            |                              +---------------------+   |   Clients Web et Portail Mobile  |
            |                              | Redis 7 + BullMQ    |   +----------------------------------+
            |                              | (Queues + Pub/Sub)  |
            |                              +---------------------+
            |                                    |
            |                                    v
            |                              +---------------------+
            +----------------------------- | Worker Asynchrone   |
                                           | (flottemaestro-     |
                                           |  worker)            |
                                           +---------------------+
```

### Modes de Persistance et de Traitement

1. **Mode Production (PostgreSQL + PostGIS + Redis / BullMQ)** : Obligatoire en production (`NODE_ENV=production`). Le serveur exige `DATABASE_URL` et échoue explicitement au démarrage si PostgreSQL est indisponible. Aucun fichier JSON local ni `localStorage` métier n'est utilisé : les véhicules, chauffeurs, affectations, règles d'alertes, pleins et incidents carburant, géofences, points GPS, récompenses, liens ETA et journaux d'audit sont stockés dans PostgreSQL.
2. **Jeu de Données de Test Initial (`server/seed.ts`)** : Au premier démarrage sur une base PostgreSQL vide, l'API applique `src/db/schema.sql` puis charge automatiquement un jeu complet de données de test marocaines. Vous pouvez également exécuter ou réinitialiser ce jeu manuellement via `npm run db:seed` ou `npm run db:seed:force` (`node dist-server/seed.mjs` en Docker).
3. **Mode Mémoire Temporaire (Prévisualisation Hors Docker)** : Uniquement hors production lorsque `DATABASE_URL` n'est pas renseigné, le serveur utilise une copie éphémère en mémoire vive (sans écriture sur disque) et un traitement direct des événements afin de permettre la prévisualisation de l'interface. Seules les préférences d'affichage (`lang` et thème sombre) restent dans le navigateur.

---

## Pile Technologique

- **Frontend** : React 19, TypeScript, Vite 8, Tailwind CSS v4, Leaflet et MarkerCluster, Recharts, Lucide Icons, jsPDF et jspdf-autotable.
- **Serveur Web Edge** : Caddy 2 (`caddy:2-alpine`) avec compression Zstd/Gzip, HTTP/3, gestion WebSocket native et certificats TLS automatiques.
- **Backend API & Worker** : Node.js 22 compilé via `esbuild` (`dist-server/server.mjs` et `dist-server/worker.mjs`), Express 4, WebSocket `ws`, pilote PostgreSQL `pg`, exécution non-root (`USER node`).
- **Files de Tâches et Pub/Sub** : Redis 7 (persistance AOF), BullMQ et `ioredis`.
- **Moteur d'Ingestion GPS** : Traccar Core (`traccar/traccar:latest`).
- **Base de Données** : PostgreSQL 16 avec extension PostGIS 3.4.

---

## Structure du Dépôt

```text
.
├── docker/
│   ├── caddy/
│   │   └── Caddyfile               # Serveur statique SPA, proxy inverse /api/* et /ws, auto-TLS
│   ├── postgres/
│   │   └── init-databases.sql      # Création de traccar_db et activation PostGIS sur flottemaestro_db
│   └── traccar/
│       └── traccar.xml             # Configuration JDBC Traccar, forwarder JSON et ports protocoles
├── server/
│   ├── auth.ts                     # Hachage scrypt, jetons HMAC-SHA256, validation prod JWT_SECRET et RBAC
│   ├── db.ts                       # Couche PostgreSQL 16 + PostGIS (fail-fast en prod, mémoire éphémère en dev sans DB)
│   ├── queues.ts                   # Gestionnaire BullMQ (telemetry-ingest, traccar-commands, maintenance-jobs)
│   ├── realtime.ts                 # Hub WebSocket avec tickets à usage unique et diffusion Redis Pub/Sub
│   ├── redis.ts                    # Fabrique de connexions ioredis et constantes Pub/Sub
│   ├── seed.ts                     # Script CLI idempotent d'injection de données de test PostgreSQL (--force)
│   ├── telemetryEngine.ts          # Normalisation des trames, règles vol carburant, survitesse et géofence
│   ├── traccarClient.ts            # Client REST Traccar (santé, synchronisation équipements, commandes)
│   └── worker.ts                   # Processus worker BullMQ dédié (ingestion, retries Traccar, purge CNDP)
├── src/
│   ├── components/                 # Modules fonctionnels (Tableau de bord, Carte, Chauffeurs, Géofences, Carburant, ETA, Rapports)
│   ├── data/                       # Données initiales et limites GeoJSON des villes et régions du Maroc
│   ├── db/
│   │   └── schema.sql              # Schéma DDL complet PostgreSQL + PostGIS
│   ├── i18n/                       # Dictionnaires de traduction Français, Arabe (RTL) et Anglais
│   ├── services/
│   │   └── apiClient.ts            # Client typé REST et WebSocket (jeton Bearer en mémoire, tickets WS)
│   ├── tests/
│   │   └── fleet-telemetry.test.ts # Suite de tests automatisés unitaires et d'intégration
│   ├── types/
│   │   └── fleet.ts                # Interfaces TypeScript du domaine métier
│   ├── utils/                      # Calculs géospatiaux, évaluation géofence et helpers organisationnels
│   └── App.tsx                     # Contrôleur principal de l'application web
├── server.ts                       # Point d'entrée API Express + WebSocket (+ Vite en dev uniquement)
├── docker-compose.yml              # Orchestration complète des conteneurs (Caddy, API, Worker, Traccar, Postgres, Redis)
├── Dockerfile                      # Build multi-étapes séparant la cible `web` (Caddy) et la cible `api` (Node.js)
├── package.json                    # Dépendances et scripts (build, build:server, start:prod, start:worker)
└── .env.example                    # Modèle de configuration des variables d'environnement
```

---

## Installation en Développement Local

### Prérequis

- Node.js 20 ou supérieur (Node.js 22 recommandé)
- Gestionnaire de paquets `npm` ou `bun`

### Étapes de Démarrage

1. Installer les dépendances du projet :
   ```bash
   npm install
   ```

2. Créer le fichier d'environnement local à partir du modèle :
   ```bash
   cp .env.example .env
   ```
   Renseigner `DATABASE_URL` pour connecter votre instance PostgreSQL 16 + PostGIS. En l'absence de `DATABASE_URL`, l'environnement de développement fonctionne uniquement en mémoire vive (données réinitialisées au redémarrage, sans fichier local).

3. Initialiser les tables et injecter le jeu de données de test dans PostgreSQL :
   ```bash
   npm run db:seed
   # Ou pour vider et réinjecter intégralement les données de test :
   npm run db:seed:force
   ```

4. Démarrer le serveur de développement unifié (API Express, WebSockets et middleware Vite sur le port `3000`) :
   ```bash
   npm run dev
   ```

5. Ouvrir `http://localhost:3000` dans votre navigateur. Lors de la première connexion, l'écran de configuration initiale permet de définir le mot de passe du compte Administrateur (les comptes de test ne contiennent aucun mot de passe en clair).

---

## Déploiement en Production (Docker Compose)

La pile Docker Compose sépare le frontend statique, l'API métier compilée et le worker asynchrone pour permettre des mises à jour sans coupure de service.

### Services Déployés

| Service | Cible / Image | Port Interne | Ports Exposés | Rôle |
| :--- | :--- | :--- | :--- | :--- |
| `caddy` | `Dockerfile` (`target: web`) | `80`, `443` | `80/tcp`, `443/tcp`, `443/udp` | Serveur SPA statique (`/srv/dist`), proxy `/api/*` et `/ws`, TLS automatique |
| `flottemaestro-api` | `Dockerfile` (`target: api`) | `3000` | Interne | API métier compilée (`node dist-server/server.mjs`), RBAC, WebSockets |
| `flottemaestro-worker` | `Dockerfile` (`target: api`) | — | Interne | Worker BullMQ (`node dist-server/worker.mjs`) : ingestion, retries Traccar, CNDP |
| `traccar` | `traccar/traccar:latest` | `8082` | `5001`, `5013`, `5023`, `5027` | Réception des balises GPS, décodage protocoles et transfert webhook |
| `postgres` | `postgis/postgis:16-3.4-alpine` | `5432` | Interne | Stockage relationnel et spatial (`flottemaestro_db`, `traccar_db`) |
| `redis` | `redis:7-alpine` | `6379` | Interne | Files BullMQ et bus Pub/Sub WebSocket multi-instances |

### Procédure de Déploiement

1. Préparer les variables d'environnement sur le serveur hôte :
   ```bash
   cp .env.example .env
   ```
   Renseigner des secrets robustes pour `POSTGRES_PASSWORD`, `JWT_SECRET` (obligatoire en production, 16+ caractères), `TRACCAR_INGEST_SECRET` (obligatoire), `ADMIN_PASSCODE`, `TRACCAR_USER`, `TRACCAR_PASSWORD` (ou `TRACCAR_API_TOKEN`), `CORS_ALLOWED_ORIGINS` et `SITE_ADDRESS` (ex. `flotte.entreprise.ma` pour TLS automatique Let's Encrypt, ou `:80` en HTTP local).

2. Mettre à jour les identifiants PostgreSQL dans `docker/traccar/traccar.xml` pour qu'ils correspondent exactement à `POSTGRES_USER` et `POSTGRES_PASSWORD`.

3. Construire et démarrer l'ensemble de la pile :
   ```bash
   docker compose up -d --build
   ```

4. Injecter (ou réinitialiser) les données de test dans PostgreSQL si besoin :
   ```bash
   docker compose exec flottemaestro-api node dist-server/seed.mjs
   # Ou pour réinitialiser complètement le jeu de test :
   docker compose exec flottemaestro-api node dist-server/seed.mjs --force
   ```

   Le jeu de test couvre les départements, divisions, utilisateurs (sans mots de passe codés en dur), balises GPS, véhicules, chauffeurs, affectations multi-véhicules, distinction mensuelle, zones géofences, alertes, règles d'alerte (`alert_rules`), pleins carburant (`fuel_refills`), incidents de siphonnage (`fuel_incidents`), points historiques de télémétrie (`telemetry_points`), liens ETA et journal d'audit.

5. Vérifier l'état des conteneurs et la santé des sous-systèmes :
   ```bash
   docker compose ps
   curl -s http://localhost/api/health
   ```
   La réponse doit indiquer `"ok": true`, `"storageMode": "postgres"`, `"queue.mode": "bullmq"` et `"queue.redisConnected": true`.

---

## Configuration et Variables d'Environnement

| Variable | Requis | Description |
| :--- | :--- | :--- |
| `APP_URL` | Oui | URL publique racine de la plateforme. |
| `SITE_ADDRESS` | Docker | Domaine public pour HTTPS automatique Caddy (ex. `flotte.entreprise.ma`) ou `:80` en HTTP local. |
| `SERVE_STATIC` | Docker | Fixé à `false` dans Docker Compose lorsque Caddy sert le frontend compilé. |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` | Production | Identifiants de l'instance PostgreSQL 16 + PostGIS. |
| `DATABASE_URL` | Production | Chaîne de connexion PostgreSQL (`postgres://user:pass@host:5432/flottemaestro_db`). |
| `REDIS_URL` | Production | URI de connexion Redis (`redis://redis:6379`) activant BullMQ et Pub/Sub. |
| `WORKER_TELEMETRY_CONCURRENCY` | Optionnel | Nombre de paquets GPS traités en parallèle par le worker (défaut : `10`). |
| `TRACCAR_URL` | Production | URL interne du serveur Traccar (ex. `http://traccar:8082`). |
| `TRACCAR_USER` / `TRACCAR_PASSWORD` | Optionnel | Identifiants HTTP Basic pour l'API REST Traccar. |
| `TRACCAR_API_TOKEN` | Optionnel | Jeton Bearer alternatif pour l'API REST Traccar. |
| `TRACCAR_INGEST_SECRET` | Production | Secret partagé vérifié via `X-Traccar-Secret` sur `/api/ingest/traccar`. |
| `ADMIN_PASSCODE` | Recommandé | Mot de passe administrateur initial pré-configuré (sinon défini au premier démarrage via l'UI). |
| `JWT_SECRET` | Production | Clé secrète obligatoire en production pour signer les jetons HMAC-SHA256. |
| `CORS_ALLOWED_ORIGINS` | Production | Liste d'origines autorisées séparées par des virgules. |

---

## Référence API et WebSockets

### Authentification et Diagnostic Système

- `GET /api/health` — Retourne l'état du serveur, le mode de stockage (`postgres`/`file`), l'état Traccar, les métriques BullMQ/Redis et le statut Pub/Sub.
- `GET /api/auth/status` — Indique l'état d'initialisation et les profils disponibles (sans données sensibles).
- `POST /api/auth/bootstrap` — Définition unique du mot de passe administrateur initial.
- `POST /api/auth/login` — Authentifie l'utilisateur et délivre un jeton Bearer signé.
- `GET /api/auth/me` — Retourne le profil de l'utilisateur authentifié.
- `POST /api/auth/ws-ticket` — Délivre un ticket WebSocket à usage unique valable 30 secondes afin de ne pas exposer le jeton JWT dans l'URL.

### Opérations Flotte (Authentifiées et Filtrées par Périmètre)

- `GET /api/fleet/state` — Charge l'état complet autorisé (incluant `alertRules`, `fuelRefills` et `fuelIncidents`).
- `POST /api/vehicles`, `PUT /api/vehicles/:id`, `DELETE /api/vehicles/:id` — Gestion CRUD des véhicules.
- `POST /api/vehicles/:id/immobilizer` — Met en file une commande fiable de coupure/rétablissement moteur vers Traccar (avec reprise automatique BullMQ).
- `POST /api/trackers`, `PUT /api/trackers/:id`, `DELETE /api/trackers/:id` — Gestion du parc de balises GPS et synchronisation Traccar.
- `POST /api/trackers/:id/bind`, `POST /api/trackers/unbind` — Synchronisation bidirectionnelle véhicule-balise.
- `GET /api/drivers`, `POST /api/drivers`, `PUT /api/drivers/:id`, `PUT /api/drivers/:id/vehicles` — Gestion des chauffeurs et affectations multi-véhicules.
- `POST /api/geofences`, `PUT /api/geofences/:id`, `DELETE /api/geofences/:id` — Gestion des périmètres géographiques.
- `POST /api/alerts`, `POST /api/alerts/:id/acknowledge` — Création et acquittement des alertes.
- `PUT /api/alert-rules` — Mise à jour en base des seuils globaux d'alerte (Administrateur uniquement, journalisée).
- `POST /api/fuel/refills`, `POST /api/fuel/incidents`, `POST /api/fuel/incidents/:id/resolve` — Enregistrement et suivi des pleins carburant et incidents de siphonnage en base PostgreSQL.
- `POST /api/awards` — Enregistrement des distinctions mensuelles « Chauffeur du mois ».
- `POST /api/users` — Création de comptes collaborateurs (Administrateur uniquement).
- `GET /api/reports/summary` — Synthèse filtrée par département, division et chauffeur.
- `GET /api/audit-logs` — Consultation du journal d'audit (Administrateur uniquement).
- `POST /api/cndp/purge` — Déclenchement manuel de la purge CNDP à 6 mois.

### Ingestion Télémétrique et Liens ETA Publics

- `POST /api/ingest/traccar` — Reçoit les trames GPS de Traccar Core et répond immédiatement `202 Accepted` lors de l'enfilement BullMQ.
- `POST /api/simulator/packet` — Injection de variations synthétiques pour les tests.
- `POST /api/eta` — Création d'un lien de suivi temporaire.
- `GET /api/eta/public/:token`, `POST /api/eta/public/:token/verify` — Consultation publique de livraison avec vérification PIN optionnelle.

### Flux Temps Réel WebSocket

Connexion via `/ws?ticket=<TICKET_USAGE_UNIQUE>` (obtenu par `POST /api/auth/ws-ticket`). Les événements diffusés via Redis Pub/Sub respectent le périmètre de chaque utilisateur :

- `fleet:snapshot`
- `vehicle:updated` / `vehicle:deleted`
- `tracker:synced`
- `driver:updated`
- `geofence:synced`
- `alert:created` / `alert:updated`
- `award:updated`

---

## Sécurité et Conformité

- **Configuration Fail-Fast en Production** : Le démarrage de l'API échoue explicitement en mode `production` si `JWT_SECRET` est absent ou insuffisant, et les conteneurs applicatifs s'exécutent sous un utilisateur non-privilégié (`USER node`).
- **Tickets WebSocket à Usage Unique** : L'authentification temps réel passe par un ticket aléatoire à durée de vie de 30 secondes consommé de façon atomique (`GETDEL` Redis), évitant d'exposer les jetons JWT dans les journaux de proxy.
- **Protection des Identifiants** : Les mots de passe et codes PIN ETA sont hachés avec `crypto.scrypt` et vérifiés en temps constant via `crypto.timingSafeEqual`.
- **Jetons de Session en Mémoire** : Le jeton Bearer est conservé uniquement en mémoire vive JavaScript côté navigateur (`src/services/apiClient.ts`).
- **Prévention des Injections SQL** : Toutes les requêtes PostgreSQL utilisent des paramètres liés (`$1, $2, ...`).
- **Rétention CNDP (Loi 09-08)** : Un planificateur BullMQ unique exécute la purge des données GPS de plus de 6 mois toutes les 24 heures, sans doublons même en multi-réplicas.
- **Traçabilité d'Audit** : Les connexions, échecs, changements de rôle, créations d'utilisateurs, suppressions de véhicules et commandes de coupure moteur (y compris l'exécution confirmée par le worker) sont journalisés dans `audit_logs`.

---

## Tests et Vérification

```bash
# Exécuter la suite de tests (77 assertions)
npm test

# Vérifier le typage strict TypeScript (frontend + backend)
npm run lint

# Compiler le frontend (dist/) et les bundles serveur/worker/seed (dist-server/)
npm run build && npm run build:server

# Injecter ou réinitialiser les données de test PostgreSQL
npm run db:seed
npm run db:seed:force
```

---

## Documentation Complémentaire

- `USER_MANUAL.md` — Manuel utilisateur détaillant l'exploitation quotidienne du portail.
- `FLEET_RUNBOOK.md` — Procédures opérationnelles et gestion des incidents terrain.
