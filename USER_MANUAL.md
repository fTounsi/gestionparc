# TrakMaroc - Manuel d'Utilisation & Guide Opérationnel de Flotte
*Plateforme Centralisée de Télématique & Géolocalisation GPS pour l'Administration et les Flottes Publiques Marocaines*
*Conforme aux normes CNDP de souveraineté des données - Hébergement sur infrastructure nationale*

---

## Sommaire
1. [Présentation Générale & Rôles d'Accès](#1-présentation-générale--rôles-daccès)
2. [Poste de Contrôle & Suivi GPS en Temps Réel](#2-poste-de-contrôle--suivi-gps-en-temps-réel)
3. [Historique & Rejeu des Trajets (Trip Replay)](#3-historique--rejeu-des-trajets-trip-replay)
4. [Gestion Avancée des Périmètres Virtuels (Géofencing)](#4-gestion-avancée-des-périmètres-virtuels-géofencing)
5. [Maintenance Prédictive & Rappels Odomètre](#5-maintenance-prédictive--rappels-odomètre)
6. [Gestion des Chauffeurs, RSE & Éco-Conduite](#6-gestion-des-chauffeurs-rse--éco-conduite)
7. [Centre d'Intelligence Carburant & Détection de Siphonnage](#7-centre-dintelligence-carburant--détection-de-siphonnage)
8. [Partage Sécurisé Live ETA aux Destinataires](#8-partage-sécurisé-live-eta-aux-destinataires)
9. [Application Mobile Terrain TrakMaroc](#9-application-mobile-terrain-trakmaroc)
10. [Banc d'Essais & Simulateur de Scénarios Opérationnels](#10-banc-dessais--simulateur-de-scénarios-opérationnels)

---

## 1. Présentation Générale & Rôles d'Accès

TrakMaroc est une solution complète de télématique de flotte destinée aux administrations, régies et entreprises de logistique au Maroc. Elle intègre un protocole d'ingestion direct compatible Teltonika (Codec8/8E), Queclink et NMEA 0183.

### 1.1 Rôles Utilisateurs & Permissions
- **Administrateur (`admin`)** : Accès intégral à tous les modules, gestion des utilisateurs, affectation des traceurs, coupure moteur d'urgence et configuration des seuils globaux.
- **Gestionnaire de Flotte (`manager`)** : Supervision active de la flotte assignée, validation des ordres de maintenance, création de géofences et affectation des chauffeurs.
- **Observateur (`viewer`)** : Consultation en lecture seule de la carte en direct, de l'état des véhicules et des tableaux de bord télématiques.

### 1.2 Support Bilingue et Ergonomie
La plateforme bascule instantanément entre le **Français** et l'**Arabe** (avec mise en page RTL native et typographie optimisée). Un mode sombre/clair haute lisibilité est disponible dans la barre supérieure.

---

## 2. Poste de Contrôle & Suivi GPS en Temps Réel

Le module principal de suivi cartographique offre une vue globale des unités mobiles déployées sur le territoire national :
- **Statuts Télématiques Instantanés** :
  - 🟢 **En Mouvement (Actif)** : Véhicule roulant avec contact mis (ACC ON).
  - 🟡 **Ralenti Moteur (Idle)** : Moteur allumé mais vitesse nulle (> 3 min).
  - 🔴 **Arrêté (Parked)** : Contact coupé, véhicule stationné en sécurité.
  - ⚪ **Hors Ligne (Offline)** : Absence de trame GPS (> 30 min).
- **Modes d'Affichage** :
  - *Split Carte & Tableau* : Carte interactive Leaflet à gauche et tableau détaillé à droite.
  - *Plein Écran Mur d'Images (Control Room)* : Mode d'affichage haute densité pour centres de dispatching avec affichage tête haute (HUD).
  - *Cluster Dynamique* : Regroupement automatique des marqueurs dans les zones denses (ex: Hub portuaire de Casablanca).

---

## 3. Historique & Rejeu des Trajets (Trip Replay)

Le lecteur de trajets permet d'auditer avec précision chaque mission exécutée :
1. **Sélection du Véhicule & Plage Temporelle** : Choix du véhicule par matricule officiel marocain (ex: `12345 | أ | 1`).
2. **Contrôles du Lecteur** :
   - Vitesse d'accélération : x1, x2, x5, x10.
   - Barre de défilement temporelle interactive.
   - Pointeur dynamique sur la route avec affichage continu de la vitesse instantanée, du niveau de carburant et de l'odomètre.
3. **Détection des Arrêts et Infractions** : Marqueurs distincts pour chaque arrêt avec horodatage précis (début, fin, durée en minutes).

---

## 4. Gestion Avancée des Périmètres Virtuels (Géofencing)

Le module de géofencing permet de tracer et d'affecter des règles géographiques strictes pour prévenir les dérives de trajet et les usages hors-mission.

### 4.1 Modes de Tracé Direct sur Carte
- **Mode Cercle (Point & Rayon)** :
  - Cliquez sur la carte pour placer le point central du dépôt ou du site.
  - Ajustez le curseur de rayon interactif (300 m à 15 km).
- **Mode Polygone Libre** :
  - Cliquez successivement sur la carte pour placer les sommets du périmètre.
  - Un minimum de 3 points est requis pour fermer la surface.
  - **Bouton « Annuler point » (`Touche Retour`)** : Retire le dernier sommet placé sans perdre le reste du tracé.
  - **Bouton « Effacer tracé »** : Supprime intégralement les sommets du polygone en cours d'édition.
  - **Bouton « Annuler » (`Touche Échap`)** : Quitte le mode tracé sans enregistrer.
- **Préréglages Nationaux en 1 Clic** : Accès direct aux grands périmètres stratégiques marocains (Port de Casablanca, Médina Ancienne No-Go, Plateforme Logistique Zenata, Port Tanger Med).

### 4.2 Règles d'Affectation & Surveillance
- **Confinement Obligatoire (`must_stay_inside`)** : Le véhicule ne doit jamais franchir la limite extérieure du périmètre (ex: camion portuaire).
- **Zone Interdite d'Accès (`forbidden_to_enter`)** : Alerte immédiate dès qu'un véhicule pénètre dans la zone (ex: rues étroites de la Médina).
- **Affectation Ciblée de Véhicules** : Possibilité de lier un ou plusieurs véhicules spécifiques à un périmètre avec filtres rapides (*Tous les Poids Lourds*, *Fourgons*, *Sélection par service*).

---

## 5. Maintenance Prédictive & Rappels Odomètre

Le sous-module d'entretien télématique lie les relevés d'odomètre CAN-Bus aux plans d'entretien constructeur :

### 5.1 Configuration d'un Rappel d'Odomètre
1. Rendez-vous dans **Maintenance Prédictive** > **Rappels d'Odomètre (km)**.
2. Cliquez sur **« Nouveau Rappel d'Odomètre »** ou sélectionnez un préréglage :
   - *Vidange Huile Moteur Synthétique 10W40* (tous les 10 000 km, alerte à 1 000 km restants).
   - *Pack 3 Filtres (Huile, Carburant, Air)* (tous les 20 000 km, alerte à 1 500 km restants).
   - *Plaquettes de Frein Avant/Arrière* (tous les 30 000 km, alerte à 2 000 km restants).
3. Renseignez :
   - Le véhicule assigné.
   - Le relevé de la dernière intervention (km).
   - L'intervalle kilométrique.
   - Le seuil d'anticipation de l'alerte (ex: 1 000 km avant terme).
   - L'option **Auto-renouvellement** (avance automatiquement l'échéance au cycle suivant après validation).

### 5.2 États du Compteur & Actions
- 🟢 **En Règle (`ok`)** : Distance restante supérieure au seuil d'alerte.
- 🟡 **Approche du Seuil (`approaching`)** : Distance restante inférieure au seuil (ex: reste 800 km). Déclenche une notification visuelle et sonore d'ordonnancement d'atelier.
- 🔴 **Échéance Dépassée (`overdue`)** : Dépassement effectif du kilométrage limite. Priorité haute d'immobilisation pour révision.
- **Validation d'Intervention** : Cliquez sur « Valider Entretien Effectué » pour générer automatiquement l'enregistrement dans le carnet d'entretien atelier et réinitialiser le cycle odométrique.

---

## 6. Gestion des Chauffeurs, RSE & Éco-Conduite

Assure la conformité avec la réglementation du travail et la sécurité routière marocaine :
- **Plafond RSE de Conduite Continue** : Alerte automatique à 4h00 de conduite continue et alerte bloquante d'infraction à 4h30 (nécessitant une pause réglementaire de 45 minutes).
- **Plafond Journalier** : Surveillance du maximum de 9 heures de volant par jour.
- **Score d'Éco-Conduite (0 à 100)** : Algorithme pondéré analysant les freinages brusques, accélérations brutales et minutes passées au ralenti moteur.

---

## 7. Centre d'Intelligence Carburant & Détection de Siphonnage

Surveillance continue des réservoirs par sondes capacitives et ultrasoniques étalonnées :
- **Détection de Vol en Stationnement** : Si le volume de carburant diminue de plus de 15 Litres alors que le contact est coupé (`ACC = OFF`), le système génère immédiatement une alarme sonore et un marqueur GPS de vol.
- **Calcul de Consommation Réelle aux 100 km** : Comparaison avec la norme constructeur pour repérer les anomalies d'injection ou les dérives de conduite.

---

## 8. Partage Sécurisé Live ETA aux Destinataires

Permet aux répartiteurs de générer un lien de suivi temporaire et tokenisé à envoyer par WhatsApp ou SMS au destinataire d'une livraison :
- Affichage de l'heure estimée d'arrivée (ETA) en direct avec prise en compte du trafic.
- Masquage des informations confidentielles de la flotte (seule la mission en cours est visible).
- Expiration automatique du lien dès que le véhicule arrive à destination.

---

## 9. Application Mobile Terrain TrakMaroc

Disponible via l'onglet **Application Mobile** dans l'en-tête pour les répartiteurs en déplacement et les chefs d'atelier :
- Interface responsive native à 5 onglets : *Unités*, *Carte GPS*, *Trajets*, *Alertes*, *Paramètres*.
- Fiche détaillée par véhicule avec jauges télématiques et bouton d'action d'urgence.
- **Coupure Moteur à Distance Sécurisée** : Boîte de dialogue de confirmation avec saisie du motif et accusé de réception télématique immédiat.

---

## 10. Banc d'Essais & Simulateur de Scénarios Opérationnels

Accessible via l'onglet **Simulateur** de l'en-tête ou le bouton flottant **« Scénarios Démo Client »** :
- **7 Scénarios Prédéfinis en 1 Clic** :
  1. *Franchissement de Géofence* (Port de Casablanca).
  2. *Excès de Vitesse Sectoriel* (118 km/h).
  3. *Alerte Odomètre Imminente* (Vidange 10 000 km).
  4. *Coupure Moteur à Distance (Immobilizer)*.
  5. *Dépassement Temps de Conduite Continue (RSE)*.
  6. *Coupure Alimentation Tracker (Power Cut)*.
  7. *Chute Brutale Carburant / Siphonnage*.
- **Injecteur Manuel de Trames** : Permet de moduler manuellement la vitesse, le niveau de carburant, l'état de l'allumage et l'odomètre pour tester n'importe quelle condition aux limites.
- **Validation Audio & Système** : Test du carillon synthétisé Web Audio et vérification de la réception des notifications bureau.
