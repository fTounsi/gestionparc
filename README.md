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
- **Gouvernance Flotte et Matériel GPS** : Cycle de vie complet (CRUD) des véhicules et balises GPS avec synchronisation bidirectionnelle des liaisons IMEI et envoi de commandes d'immobilisation à distance (`engineStop` / `engineResume`).
- **Gestion Multi-Véhicules des Chauffeurs et Performance** : Affectation 1-à-N entre chauffeurs et véhicules avec sélection du véhicule actif, suivi du temps de conduite réglementaire, score d'éco-conduite et classement mensuel (« Chauffeur du mois »).
- **Géofencing Administratif Marocain** : Catalogue intégré des 12 régions administratives et de 20 grandes villes du Maroc au format GeoJSON RFC 7946 (polygones et multipolygones), gérant les règles de confinement, d'exclusion et de limitation de vitesse.
- **Intelligence Carburant et Maintenance Prédictive** : Détection de siphonnage à l'arrêt, analyse de consommation et remontée des codes défauts OBD-II.
- **Partage Live ETA Client** : Génération de liens publics temporaires et tokenisés pour le suivi de livraison par le destinataire, avec protection optionnelle par code PIN.
- **Reporting Hiérarchique et Exportation** : Agrégation des indicateurs filtrables par département, division et chauffeur, avec export PDF (jsPDF) et CSV.
- **Contrôle d'Accès Basé sur les Rôles (RBAC)** : Cloisonnement strict des droits et périmètres entre les profils `admin`, `manager` et `viewer`.

---

## Architecture du Système

FlotteMaestro repose sur une architecture hybride séparant l'acquisition brute des trames GPS de la logique métier et de la diffusion temps réel :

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
                                JDBC (traccar_db)     |                       | Transfert Webhook JSON
                                                      v                       v (POST /api/ingest/traccar)
+-----------------------+                  +---------------------+   +----------------------------------+
|    PostgreSQL 16      | <--------------- |    Cache Redis 7    |   |   API Métier FlotteMaestro       |
|     + PostGIS 3.4     |   Requêtes       | (Tampon Flux GPS)   |   |   (Express + ws + React SPA)     |
|  (flottemaestro_db)   |   paramétrées    +---------------------+   +----------------------------------+
+-----------------------+                                                     ^
                                                                              | HTTP / WebSocket (/ws)
                                                                     +----------------------------------+
                                                                     |      Proxy Inverse Nginx         |
                                                                     |          (Port 80/443)           |
                                                                     +----------------------------------+
                                                                              ^
                                                                              | HTTPS / WSS
                                                                     +----------------------------------+
                                                                     |   Clients Web et Portail Mobile  |
                                                                     +----------------------------------+
```

### Modes de Persistance

1. **Mode PostgreSQL + PostGIS (Production)** : Activé automatiquement lorsque `DATABASE_URL` est défini. Stocke les points de télémétrie géospatiale, les zones géofences indexées GIST, les affectations transactionnelles, les journaux d'audit et les liens ETA selon le schéma relationnel défini dans `src/db/schema.sql`.
2. **Mode Fichier Autonome (Développement Local / Prévisualisation)** : Lorsque `DATABASE_URL` est vide, le serveur initialise automatiquement une base JSON atomique dans `.data/flottemaestro-db.json` pré-chargée avec le jeu de données d'entreprise, permettant une exécution immédiate sans dépendance externe.

---

## Pile Technologique

- **Frontend** : React 19, TypeScript, Vite 8, Tailwind CSS v4, Leaflet et MarkerCluster, Recharts, Lucide Icons, jsPDF et jspdf-autotable.
- **Backend** : Node.js 22, Express 4, serveur WebSocket `ws`, pilote PostgreSQL `pg`, exécution `tsx`.
- **Moteur d'Ingestion GPS** : Traccar Core (`traccar/traccar:latest`) transmettant les paquets normalisés au format JSON sur le réseau interne Docker.
- **Base de Données et Cache** : PostgreSQL 16 avec extension PostGIS 3.4, Redis 7 (persistance AOF activée).
- **Infrastructure et Reverse Proxy** : Docker Compose, Dockerfile multi-étapes, Nginx 1.27 configuré pour les mises à niveau WebSocket.

---

## Structure du Dépôt

```text
.
├── docker/
│   ├── nginx/
│   │   └── default.conf            # Configuration proxy inverse Nginx (HTTP, API REST et /ws)
│   ├── postgres/
│   │   └── init-databases.sql      # Création de traccar_db et activation PostGIS sur flottemaestro_db
│   └── traccar/
│       └── traccar.xml             # Configuration JDBC Traccar, forwarder JSON et ports protocoles
├── server/
│   ├── auth.ts                     # Hachage scrypt, jetons HMAC-SHA256 et gardes RBAC
│   ├── db.ts                       # Couche de persistance duale PostgreSQL / fichier JSON atomique
│   ├── realtime.ts                 # Hub WebSocket filtré par rôle et diffuseur d'événements
│   ├── telemetryEngine.ts          # Normalisation des trames, règles vol carburant, survitesse et géofence
│   └── traccarClient.ts            # Client REST Traccar (santé, synchronisation équipements, commandes)
├── src/
│   ├── components/                 # Modules fonctionnels (Tableau de bord, Carte, Chauffeurs, Géofences, Carburant, ETA, Rapports)
│   ├── data/                       # Données initiales et limites GeoJSON des villes et régions du Maroc
│   ├── db/
│   │   └── schema.sql              # Schéma DDL complet PostgreSQL + PostGIS
│   ├── i18n/                       # Dictionnaires de traduction Français, Arabe (RTL) et Anglais
│   ├── services/
│   │   └── apiClient.ts            # Client typé REST et WebSocket (jeton Bearer conservé en mémoire vive)
│   ├── tests/
│   │   └── fleet-telemetry.test.ts # Suite de tests automatisés unitaires et d'intégration
│   ├── types/
│   │   └── fleet.ts                # Interfaces TypeScript du domaine métier
│   ├── utils/                      # Calculs géospatiaux, évaluation géofence et helpers organisationnels
│   └── App.tsx                     # Contrôleur principal de l'application web
├── server.ts                       # Point d'entrée unifié Express HTTP + WebSocket + Vite/Statique
├── docker-compose.yml              # Orchestration complète des conteneurs
├── Dockerfile                      # Image de production Node.js
├── package.json                    # Dépendances et scripts d'exploitation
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
   En développement autonome, les variables `DATABASE_URL` et `TRACCAR_URL` peuvent rester vides afin d'utiliser le mode de persistance local par fichier.

3. Démarrer le serveur unifié (API Express, WebSockets et middleware Vite sur le port `3000`) :
   ```bash
   npm run dev
   ```

4. Ouvrir `http://localhost:3000` dans votre navigateur. Lors de la première connexion, l'écran de configuration initiale permet de définir le mot de passe du compte Administrateur.

---

## Déploiement en Production (Docker Compose)

Le dépôt fournit une pile Docker Compose complète prête pour un déploiement sur serveur VPS ou en Data Center local.

### Services Déployés

| Service | Image / Build | Port Interne | Ports Exposés | Rôle |
| :--- | :--- | :--- | :--- | :--- |
| `nginx` | `nginx:1.27-alpine` | `80` | `80/tcp` | Proxy inverse public pour l'interface Web, `/api/*` et `/ws` |
| `flottemaestro-api` | `Dockerfile` local | `3000` | Interne | API métier, authentification RBAC, WebSockets et frontend compilé |
| `traccar` | `traccar/traccar:latest` | `8082` | `5001`, `5013`, `5023`, `5027` | Réception des balises GPS, décodage protocoles et transfert webhook |
| `postgres` | `postgis/postgis:16-3.4-alpine` | `5432` | Interne | Stockage relationnel et spatial (`flottemaestro_db`, `traccar_db`) |
| `redis` | `redis:7-alpine` | `6379` | Interne | Mise en cache et tampon de flux télémétrique |

### Procédure de Déploiement

1. Préparer les variables d'environnement sur le serveur hôte :
   ```bash
   cp .env.example .env
   ```
   Renseigner des secrets robustes pour `POSTGRES_PASSWORD`, `JWT_SECRET`, `ADMIN_PASSCODE`, `TRACCAR_USER`, `TRACCAR_PASSWORD` (ou `TRACCAR_API_TOKEN`), `TRACCAR_INGEST_SECRET` et `CORS_ALLOWED_ORIGINS`.

2. Mettre à jour les identifiants PostgreSQL dans `docker/traccar/traccar.xml` pour qu'ils correspondent exactement à `POSTGRES_USER` et `POSTGRES_PASSWORD`.

3. Construire et démarrer l'ensemble de la pile :
   ```bash
   docker compose up -d --build
   ```

4. Vérifier l'état des conteneurs et la disponibilité de l'API :
   ```bash
   docker compose ps
   curl -s http://localhost/api/health
   ```
   La réponse doit indiquer `"ok": true` et `"storageMode": "postgres"`.

5. Mettre en place le chiffrement TLS (Let's Encrypt / Certbot ou répartiteur de charge d'entreprise) sur le port `443` avant d'orienter les boîtiers GPS physiques vers les ports `5001` (Queclink), `5013` (Ruptela), `5023` (GT06) ou `5027` (Teltonika).

---

## Configuration et Variables d'Environnement

| Variable | Requis | Description |
| :--- | :--- | :--- |
| `APP_URL` | Oui | URL publique racine de la plateforme (ex. `https://flotte.entreprise.ma`). |
| `DATABASE_URL` | Production | Chaîne de connexion PostgreSQL (`postgres://user:pass@host:5432/flottemaestro_db`). Laisser vide en mode fichier local. |
| `TRACCAR_URL` | Production | URL de base du serveur Traccar (ex. `http://traccar:8082` dans Docker). |
| `TRACCAR_USER` / `TRACCAR_PASSWORD` | Optionnel | Identifiants HTTP Basic pour l'API REST Traccar (synchronisation et coupure moteur). |
| `TRACCAR_API_TOKEN` | Optionnel | Jeton Bearer alternatif pour l'authentification auprès de l'API REST Traccar. |
| `TRACCAR_INGEST_SECRET` | Recommandé | Secret partagé vérifié via l'en-tête `X-Traccar-Secret` sur `/api/ingest/traccar`. |
| `REDIS_URL` | Production | URI de connexion Redis (`redis://redis:6379`). |
| `ADMIN_PASSCODE` | Recommandé | Mot de passe administrateur initial pré-configuré. S'il est omis, l'écran de premier démarrage permet de le définir. |
| `JWT_SECRET` | Production | Clé secrète utilisée pour signer les jetons de session HMAC-SHA256. |
| `CORS_ALLOWED_ORIGINS` | Production | Liste d'origines autorisées séparées par des virgules. |

---

## Référence API et WebSockets

### Authentification et Diagnostic Système

- `GET /api/health` — Retourne l'état du serveur, le mode de stockage (`postgres` ou `file`) et la connectivité avec Traccar.
- `GET /api/auth/status` — Indique l'état d'initialisation et les profils disponibles pour la sélection de connexion (sans données sensibles).
- `POST /api/auth/bootstrap` — Définition unique du mot de passe administrateur initial lorsque l'instance n'est pas encore initialisée.
- `POST /api/auth/login` — Authentifie l'utilisateur et délivre un jeton Bearer signé.
- `GET /api/auth/me` — Retourne le profil de l'utilisateur authentifié.

### Opérations Flotte (Authentifiées et Filtrées par Périmètre)

- `GET /api/fleet/state` — Charge l'état complet autorisé (véhicules, balises, géofences, alertes, chauffeurs, récompenses et liens ETA).
- `POST /api/vehicles`, `PUT /api/vehicles/:id`, `DELETE /api/vehicles/:id` — Gestion CRUD des véhicules.
- `POST /api/vehicles/:id/immobilizer` — Transmet une commande de coupure ou de rétablissement moteur à Traccar et journalise l'événement critique.
- `POST /api/trackers`, `PUT /api/trackers/:id`, `DELETE /api/trackers/:id` — Gestion du parc de balises GPS et enregistrement auprès de Traccar.
- `POST /api/trackers/:id/bind`, `POST /api/trackers/unbind` — Synchronisation bidirectionnelle véhicule-balise.
- `GET /api/drivers`, `POST /api/drivers`, `PUT /api/drivers/:id`, `PUT /api/drivers/:id/vehicles` — Gestion des chauffeurs et des affectations multi-véhicules.
- `POST /api/geofences`, `PUT /api/geofences/:id`, `DELETE /api/geofences/:id` — Gestion des périmètres géographiques.
- `POST /api/alerts`, `POST /api/alerts/:id/acknowledge` — Création et acquittement opérateur des alertes.
- `POST /api/awards` — Enregistrement des distinctions mensuelles « Chauffeur du mois ».
- `POST /api/users` — Création de comptes collaborateurs réservée au rôle Administrateur.
- `GET /api/reports/summary` — Synthèse filtrée par département, division et chauffeur.
- `GET /api/audit-logs` — Consultation du journal d'audit réservée à l'Administrateur.
- `POST /api/cndp/purge` — Déclenchement manuel de la purge de rétention CNDP à 6 mois.

### Ingestion Télémétrique et Liens ETA Publics

- `POST /api/ingest/traccar` — Point d'entrée des paquets GPS transmis par Traccar Core (protégé par `X-Traccar-Secret` ou jeton Bearer opérateur).
- `POST /api/simulator/packet` — Injection de variations synthétiques de vitesse et de carburant pour les scénarios de test.
- `POST /api/eta` — Création d'un lien de suivi temporaire pour destinataire.
- `GET /api/eta/public/:token`, `POST /api/eta/public/:token/verify` — Consultation publique de livraison avec vérification optionnelle par code PIN.

### Flux Temps Réel WebSocket

Connexion sur `/ws?token=<JETON_BEARER>`. Les événements diffusés par `RealtimeHub` respectent le périmètre de l'utilisateur connecté (`admin` reçoit toute la flotte ; `manager` et `viewer` ne reçoivent que les véhicules autorisés) :

- `fleet:snapshot`
- `vehicle:updated` / `vehicle:deleted`
- `tracker:synced`
- `driver:updated`
- `geofence:synced`
- `alert:created` / `alert:updated`
- `award:updated`

---

## Sécurité et Conformité

- **Protection des Identifiants** : Les mots de passe utilisateurs et codes PIN ETA sont hachés avec `crypto.scrypt` et sel aléatoire unique par enregistrement, puis vérifiés en temps constant via `crypto.timingSafeEqual`.
- **Jetons de Session en Mémoire** : Le jeton Bearer est conservé uniquement en mémoire vive JavaScript côté navigateur (`src/services/apiClient.ts`) et n'est jamais écrit dans `localStorage` ou `sessionStorage`.
- **Prévention des Injections SQL** : Toutes les requêtes PostgreSQL dans `server/db.ts` utilisent exclusivement des requêtes paramétrées (`$1, $2, ...`).
- **Cloisonnement RBAC et Périmètre** : Chaque route REST et chaque flux WebSocket contrôlent le rôle (`admin`, `manager`, `viewer`) et l'habilitation sur le véhicule ciblé.
- **Rétention CNDP (Loi 09-08)** : Un traitement planifié s'exécute toutes les 24 heures (`purgeExpiredTelemetryCNDP`) pour supprimer les points de télémétrie GPS historiques de plus de 6 mois, complété par une commande dédiée sur `/api/cndp/purge`.
- **Traçabilité d'Audit** : Les connexions, échecs d'authentification, changements de rôle, créations d'utilisateurs, suppressions de véhicules et commandes de coupure moteur sont enregistrés dans `audit_logs`.

---

## Tests et Vérification

Exécuter la suite de tests automatisés, le contrôle de typage TypeScript et la compilation de production :

```bash
# Exécuter les tests de télémétrie, géofencing, parité i18n et gestion de flotte (77 assertions)
npm test

# Vérifier le typage strict TypeScript sur le frontend et le backend
npm run lint

# Générer le bundle de production optimisé dans dist/
npm run build
```

---

## Documentation Complémentaire

- `USER_MANUAL.md` — Manuel utilisateur détaillant l'exploitation quotidienne du portail.
- `FLEET_RUNBOOK.md` — Procédures opérationnelles et gestion des incidents terrain.
