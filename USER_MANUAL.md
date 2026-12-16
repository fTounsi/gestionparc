# FlotteMaestro - Manuel d'Utilisation & Guide Opérationnel de Flotte
*Plateforme Centralisée de Télématique & Géolocalisation GPS pour l'Administration et les Flottes Professionnelles au Maroc*  
*Conforme aux directives CNDP (Loi n° 09-08 relative à la protection des données à caractère personnel) et aux normes de transport nationales*

---

## Table des Matières

1. [Introduction & Principes Fondamentaux](#1-introduction--principes-fondamentaux)
2. [Authentification, Rôles & Sécurité](#2-authentification-rôles--sécurité)
3. [Poste de Suivi Cartographique en Temps Réel](#3-poste-de-suivi-cartographique-en-temps-réel)
4. [Historique & Rejeu des Trajets (Trip Replay)](#4-historique--rejeu-des-trajets-trip-replay)
5. [Gestion des Périmètres Virtuels (Géofencing)](#5-gestion-des-périmètres-virtuels-géofencing)
6. [Gestion des Chauffeurs, RSE & Éco-Conduite](#6-gestion-des-chauffeurs-rse--éco-conduite)
7. [Gestion des Alertes Télématiques & Procédures Opérateur](#7-gestion-des-alertes-télématiques--procédures-opérateur)
8. [Commande de Coupure Moteur à Distance (Anti-Démarrage)](#8-commande-de-coupure-moteur-à-distance-anti-démarrage)
9. [Maintenance Prédictive & Alertes Odomètre](#9-maintenance-prédictive--alertes-odomètre)
10. [Intelligence Carburant & Prévention du Siphonnage](#10-intelligence-carburant--prévention-du-siphonnage)
11. [Gestion du Parc Traceurs & Télématique Matérielle](#11-gestion-du-parc-traceurs--télématique-matérielle)
12. [Application Mobile & Banc de Test / Simulateur](#12-application-mobile--banc-de-test--simulateur)
13. [Annexe : Raccourcis Clavier & Lexique Technique](#13-annexe--raccourcis-clavier--lexique-technique)

---

## 1. Introduction & Principes Fondamentaux

FlotteMaestro est une plateforme de télématique de niveau opérateur conçue pour la supervision, le diagnostic et le pilotage opérationnel de flottes de véhicules légers, utilitaires et poids lourds au Maroc.

### 1.1 Protocoles Télématiques Supportés
- **Teltonika Codec8 / Codec8 Extended** (FMB920, FMC130, FMB640, FMC650).
- **Queclink Protocol** (GV300, GV50, GL300).
- **NMEA 0183 standard** (`$GPRMC`, `$GPGGA`).
- **CAN-Bus J1939 / FMS** : Lecture directe odomètre réel, consommation moteur cumulée, niveau de jauge et température moteur.

### 1.2 Bilinguisme Intégral & Accessibilité
- **Français** et **Arabe (العربية)** avec inversion directionnelle native (RTL) et adaptation des polices typographiques.
- Mode sombre haute densité adapté aux salles de contrôle (Control Rooms 24/7) et mode clair haute luminosité pour la consultation nomade.

---

## 2. Authentification, Rôles & Sécurité

L'accès à la plateforme est strictement compartimenté selon le profil de l'utilisateur :

| Rôle | Périmètre d'Autorisation | Capacités d'Action |
| :--- | :--- | :--- |
| **Administrateur (`admin`)** | Accès total à la plateforme | Création/suppression d'unités, assignation matérielle IMEI/SIM, configuration des relais de coupure moteur (`DOUT1`), gestion des utilisateurs et audit CNDP. |
| **Gestionnaire de Flotte (`manager`)** | Supervision de son périmètre d'exploitation | Création et édition de géofences, affectation des chauffeurs, planification de maintenance, traitement des alertes et export des rapports. |
| **Opérateur Dispatcher (`viewer` / `operator`)** | Poste de commande opérationnel | Suivi temps réel sur carte, acquittement des alarmes P0/P1/P2, communication avec les chauffeurs, consultation de l'historique des trajets. |

---

## 3. Poste de Suivi Cartographique en Temps Réel

Le module principal de géolocalisation fournit la position exacte et l'état de chaque unité mobile sur le territoire marocain.

### 3.1 Statuts Opérationnels des Véhicules
- 🟢 **En Déplacement (`active`)** : Contact mis (`ACC ON`), vitesse > 3 km/h. La flèche d'orientation indique le cap géographique précis (Heading).
- 🟡 **Moteur Tournant au Ralenti (`idle`)** : Contact mis (`ACC ON`), vitesse nulle depuis plus de 2 minutes (alerte consommation inutile / climatisation prolongée).
- 🔴 **À l'Arrêt / Stationné (`stopped`)** : Contact coupé (`ACC OFF`), frein de parc serré.
- ⚪ **Hors Ligne (`offline`)** : Aucune émission télématique reçue depuis plus de 30 minutes (perte de couverture réseau GSM ou coupure batterie).

### 3.2 Outils Cartographiques & Vues
- **Mode Plein Écran (Wall Display / HUD)** : Masque les barres latérales pour projeter la carte sur les murs d'images du centre d'opérations.
- **Groupement Dynamique (Clustering)** : Regroupe automatiquement les véhicules dans les zones à haute densité (ex : Port de Casablanca, Zone Logistique Zenata, Port Tanger Med) pour éviter la surcharge visuelle.
- **Filtres Instantanés** : Recherche par immatriculation marocaine (ex: `12345 | أ | 1`), type de carrosserie (Fourgon, Tracteur, Semi-remorque, VL) ou chauffeur assigné.

---

## 4. Historique & Rejeu des Trajets (Trip Replay)

Le lecteur temporel permet d'analyser le déroulement d'une mission passée point par point :

1. **Sélection de la Période** : Définissez la date et la plage horaire souhaitées.
2. **Lecture Interactive** :
   - Vitesse réglable : **x1, x2, x5, x10**.
   - Curseur temporel scrubbable pour sauter directement à un instant précis.
   - Pointeur synchronisé sur le graphe de vitesse et la jauge de carburant.
3. **Identification des Arrêts & Arrêts Prolongés** :
   - Chaque point d'arrêt affiche l'heure d'arrivée, l'heure de départ et la durée exacte du stationnement.
   - Les points de franchissement de vitesse maximale autorisée sont surlignés en rouge.

---

## 5. Gestion des Périmètres Virtuels (Géofencing)

Le module de géofencing permet de délimiter des zones géographiques sous surveillance télématique continue.

### 5.1 Création d'une Nouvelle Zone Géographique
1. Accédez à l'onglet **Périmètres Virtuels (Géofences)**.
2. Cliquez sur le bouton **« Nouveau Périmètre »**.
3. Choisissez le mode de tracé :
   - **Mode Circulaire** :
     - Cliquez sur la carte pour déposer le centre de la zone (ex: Entrepôt, Dépôt, Siège).
     - Réglez le curseur de **Rayon** (de 300 mètres à 15 kilomètres).
   - **Mode Polygone Libre** :
     - Cliquez sur la carte pour poser successivement chaque sommet du polygone.
     - Un minimum de 3 points est requis pour former une zone fermée.
     - **Bouton « Annuler point » (ou touche `Retour Arrière`)** : Annule le dernier point cliqué sans perdre les sommets précédents.
     - **Bouton « Effacer tracé »** : Réinitialise l'ensemble des points saisis.
     - **Bouton « Annuler » (ou touche `Échap`)** : Quitte le mode d'édition sans enregistrer.
   - **Préréglages Nationaux en 1 Clic** :
     - *Port de Casablanca* (Périmètre douanier et quai conteneurs).
     - *Médina Ancienne No-Go* (Zone interdite aux véhicules > 3.5 tonnes).
     - *Hub Logistique Zenata* (Zone de fret et stockage sous douane).
     - *Port Tanger Med* (Zone de transit international et terminal roulier).

### 5.2 Définition des Règles de Surveillance
- **Type de Règle** :
  - **Confinement Obligatoire (`must_stay_inside`)** : Le véhicule doit impérativement rester dans la zone pendant ses heures de service. Une sortie non autorisée déclenche une alarme immédiate P1.
  - **Zone Interdite d'Accès (`forbidden_to_enter`)** : Aucune unité de la flotte ne doit pénétrer dans ce périmètre (zones piétonnes, voies non goudronnées ou zones de danger). Une entrée déclenche une alarme P1.
- **Vitesse Maximale Autorisée (km/h)** : Définit le plafond de vitesse applicable spécifiquement à l'intérieur de cette zone (ex: 20 km/h sur site portuaire).
- **Affectation des Unités** :
  - Sélection individuelle de véhicules par immatriculation.
  - Filtre par catégorie : *Tous les Poids Lourds*, *Tous les Fourgons*, *Flotte Commerciale*.
- **Alertes Associées** : Activer les notifications d'entrée, de sortie, ou d'excès de vitesse intra-zone.

---

## 6. Gestion des Chauffeurs, RSE & Éco-Conduite

Ce module permet de garantir la sécurité des conducteurs et la conformité avec la réglementation nationale sur le temps de travail et la sécurité routière.

### 6.1 Fiche Conducteur & Affectation
- Chaque profil conducteur intègre le nom, le numéro de **CIN**, la catégorie du permis de conduire (B, C, D, EC), la validité de la visite médicale et le véhicule actuellement jumelé (badge RFID / clé Dallas iButton).

### 6.2 Contrôle du Temps de Conduite (Règles RSE)
FlotteMaestro calcule en continu le temps de conduite ininterrompue depuis le dernier arrêt prolongé :
- **Plafond de Conduite Continue** :
  - **Normal (< 4h00)** : Statut conforme 🟢.
  - **Avertissement Préventif (entre 4h00 et 4h30)** : Statut 🟡. L'opérateur est invité à contacter le chauffeur pour planifier son arrêt au prochain relais routier.
  - **Infraction RSE Dépassée (> 4h30)** : Statut 🔴. Alerte sonore de fatigue déclenchée. Le conducteur doit observer une **pause réglementaire minimale de 45 minutes** (ou 15 min + 30 min fractionnées).
- **Plafond Journalier** : Surveillance du maximum de 9 heures de conduite journalière (avec tolérance exceptionnelle de 10 heures deux fois par semaine).

### 6.3 Calcul du Score d'Éco-Conduite (0 à 100)
L'algorithme analyse les événements télématiques transmises par l'accéléromètre 3 axes (G-Sensor) et le calculateur moteur :
- **Pénalités Freinages Brusques** : Décélération supérieure à 0.45 G.
- **Pénalités Accélérations Brutales** : Accélération longitudinale excessive.
- **Pénalités Virages Serrés** : Force centrifuge latérale anormale.
- **Pénalités Ralenti Excessif** : Consommation de carburant à l'arrêt moteur tournant.
- **Barème de Notation** :
  - `90 - 100` : Conduite exemplaire (faible usure, économie carburant optimale).
  - `75 - 89` : Conduite satisfaisante avec quelques à-coups.
  - `< 75` : Conduite agressive nécessitant un débriefing ou une session d'éco-formation.

---

## 7. Gestion des Alertes Télématiques & Procédures Opérateur

Le centre d'alertes centralise tous les événements nécessitant une réaction rapide du dispatcher.

### 7.1 Matrice de Priorité et de Triage des Incidents

| Priorité | Types d'Incidents | Délai d'Action | Signalétique |
| :--- | :--- | :--- | :--- |
| **P0 - Urgence Absolue** | - Coupure d'Alimentation Externe (Sabotage Tracker 24V -> 0V)<br>- Vol de Carburant en Stationnement (Chute > 15 L, Contact OFF)<br>- Déclenchement Bouton Panique / SOS Conducteur | **< 2 minutes** | 🔴 Signal clignotant rouge vif, carillon sonore continu d'alarme, toast persistant |
| **P1 - Haute Priorité** | - Sortie non autorisée d'une zone de confinement<br>- Entrée dans une zone interdite (No-Go)<br>- Dépassement critique du temps de conduite continue RSE (> 4h30)<br>- Excès de vitesse majeur (> 110 km/h pour PL) | **< 10 minutes** | 🟠 Badge ambre foncé, notification push, signal sonore à double tonalité |
| **P2 - Priorité Standard** | - Échéance d'odomètre de maintenance dépassée (`overdue`)<br>- Tension de batterie du véhicule faible (< 11.5 V)<br>- Arrêt prolongé non planifié (> 60 min hors zone) | **< 1 heure** | 🔵 Indicateur bleu/gris, enregistrement dans le journal d'exploitation |

### 7.2 Procédure Opérateur pour Chaque Alerte

#### Procédure P0-1 : Coupure d'Alimentation Externe (Power Cut)
1. **Identifier l'Unité** : Cliquer sur l'alerte pour centrer la carte sur la dernière position GPS transmise.
2. **Vérifier l'État de la Batterie Interne** : Vérifier la tension de secours Li-Po du boîtier (ex: 4.12 V, autonomie estimée à ~4 heures).
3. **Contacter Immédiatement le Chauffeur** : Vérifier si le véhicule est en atelier (débranchement de batterie pour maintenance légitime) ou sur la route.
4. **Si Non Réponse ou Suspicion de Vol** : Alerter le responsable d'astreinte et engager la surveillance satellite active.

#### Procédure P0-2 : Siphonnage ou Vol de Carburant (Fuel Drop)
1. **Consulter la Jauge Carburant** : Analyser le graphique de niveau : si la courbe passe instantanément de 320 L à 210 L alors que le contact est coupé (`ACC = OFF`), le vol est caractérisé.
2. **Relever le Point GPS** : Noter les coordonnées précises et l'adresse du stationnement (aire de repos, accotement autoroutier, parking isolé).
3. **Prendre Contact avec le Conducteur** : Réveiller le conducteur si celui-ci dort dans la cabine pour prévenir toute agression.
4. **Générer le Rapport d'Incident** : Exporter la fiche télématique certifiée avec horodatage pour dépôt de plainte auprès de la Gendarmerie Royale ou de la Sûreté Nationale.

#### Procédure P1-1 : Franchissement de Géofence
1. **Vérifier l'Ordre de Mission** : Vérifier si un changement de feuille de route exceptionnel a été accordé au conducteur.
2. **Si Non Autorisé** : Contacter le chauffeur par radio ou téléphone pour lui ordonner de réintégrer immédiatement son itinéraire prévu.
3. **Clôturer l'Alerte** : Renseigner le motif dans le journal (« Déviation travaux autoroute », « Erreur de guidage », ou « Non-respect consigne »).

---

## 8. Commande de Coupure Moteur à Distance (Anti-Démarrage)

Pour prévenir le vol de marchandises de haute valeur ou immobiliser un véhicule détourné, FlotteMaestro intègre une commande d'actionneur à distance par relais `DOUT1`.

### 8.1 Protocole de Sécurité & Garde-Fous
Pour éviter tout accident corporel, la commande d'immobilisation respecte des critères de sécurité stricts :
- **Condition de Vitesse Sécurisée** : L'activation du relais coupe-circuit ne doit jamais être exécutée lorsque le véhicule roule à vive allure. La commande n'est envoyée au traceur que si la vitesse mesurée est **inférieure à 15 km/h** ou dès le prochain arrêt complet.
- **Double Confirmation Obligatoire** : L'opérateur doit confirmer son identité et sélectionner un motif opérationnel explicite (*Suspicion de vol avéré*, *Arrêt administratif légal*, *Fin de contrat de location*).
- **Rétablissement du Moteur (Engine Unlock)** : Une fois la situation sécurisée, l'opérateur envoie la commande inverse (`DOUT1 = 0`) pour restaurer l'alimentation du démarreur.

---

## 9. Maintenance Prédictive & Alertes Odomètre

La maintenance prédictive s'appuie sur la synchronisation en temps réel de l'odomètre CAN-Bus du véhicule :

### 9.1 Cycle de Vie d'un Rappel d'Odomètre
- 🟢 **Conforme (`ok`)** : Kilométrage restant avant révision supérieur au seuil d'anticipation.
- 🟡 **Approche du Seuil (`approaching`)** : Kilométrage restant inférieur au seuil (ex: reste 900 km avant la vidange des 10 000 km). L'atelier est prévenu pour commander les pièces détachées (filtres, huile, plaquettes).
- 🔴 **Échéance Dépassée (`overdue`)** : Kilométrage dépassé. Le véhicule est marqué comme prioritaire pour immobilisation en atelier.

### 9.2 Validation de l'Entretien Effectué
1. Après réalisation de la révision au garage, l'opérateur clique sur **« Valider Entretien Effectué »**.
2. Le système archive l'intervention dans le carnet d'entretien numérique.
3. Si l'option **Auto-renouvellement** est cochée, la prochaine échéance est automatiquement recalculée (Odomètre actuel + Intervalle constructeur).

---

## 10. Intelligence Carburant & Prévention du Siphonnage

Surveillance télématique permanente des réservoirs par sondes capacitives immergées ou données directes CAN-Bus :

- **Graphique de Consommation Dynamique** : Affiche la courbe de niveau en litres et en pourcentage.
- **Détection des Pleins** : Toute hausse de volume de plus de 20 litres en station-service génère automatiquement un relevé de ravitaillement (date, heure, volume ajouté, coût estimé en MAD).
- **Consommation Moyenne aux 100 km** : Comparée en continu à la référence constructeur pour identifier les injecteurs encrassés ou les conduites surchargées.

---

## 11. Gestion du Parc Traceurs & Télématique Matérielle

Permet au responsable technique d'administrer l'inventaire des boîtiers GPS installés :
- Suivi de l'identifiant unique **IMEI**, du numéro d'appel de la carte SIM et de l'opérateur télécom national (Maroc Telecom, Orange Maroc, inwi).
- Diagnostic de santé matérielle : Tension d'alimentation du véhicule (12V / 24V), tension de la batterie interne Li-Po, nombre de satellites GPS accrochés (HDOP) et version de firmware.

---

## 12. Application Mobile & Banc de Test / Simulateur

### 12.1 Vue Mobile Embarquée
Accessible via l'onglet **Application Mobile** dans la barre supérieure :
- Spécialement adaptée pour les chefs de parc sur le terrain ou sur smartphone.
- Permet de localiser un véhicule, de consulter ses dernières alertes et d'exécuter la coupure moteur d'urgence directement depuis le terminal mobile.

### 12.2 Banc d'Essais & Simulateur de Scénarios
Accessible via l'onglet **Simulateur** ou via le bouton **« Scénarios Démo Client »** :
- Permet aux formateurs et exploitants de déclencher en 1 clic 7 scénarios réels d'urgence :
  1. Franchissement de la géofence du Port de Casablanca.
  2. Excès de vitesse sectoriel à 118 km/h.
  3. Alerte odomètre de vidange imminente.
  4. Coupure moteur à distance via relais DOUT1.
  5. Infraction RSE temps de conduite continue (> 4h30).
  6. Coupure d'alimentation du boîtier (sabotage 24V).
  7. Siphonnage de 110 litres de gasoil à l'arrêt.
- Permet d'injecter manuellement des trames de test pour valider la réactivité des équipes et vérifier le son du carillon d'alarme.

---

## 13. Annexe : Raccourcis Clavier & Lexique Technique

### Raccourcis Clavier en Mode Géofencing
- `Échap` : Annuler l'édition en cours du périmètre.
- `Retour Arrière` : Supprimer le dernier sommet placé sur le polygone.
- `Double Clic` : Fermer et terminer le polygone.

### Lexique des Termes Télématiques
- **ACC (Accessory / Ignition)** : Signal d'allumage du contact du véhicule.
- **CAN-Bus** : Réseau de bord du véhicule transmettant les informations directes du moteur (odomètre réel, niveau jauge carburant).
- **CNDP** : Commission Nationale de contrôle de la protection des Données à caractère Personnel (Royaume du Maroc).
- **DOUT1 (Digital Output 1)** : Sortie numérique du traceur reliée au relais coupe-circuit de la pompe à carburant ou du démarreur.
- **RSE** : Règlementation Sociale Européenne / Norme de sécurité régissant les temps de repos et de conduite des chauffeurs routiers.
- **SOP** : Standard Operating Procedure (Procédure opérationnelle standardisée).
