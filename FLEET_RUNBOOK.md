# FlotteMaestro - Runbook d'Exploitation & Procédures Opérationnelles (SOP)
*Cahier d'exploitation pour le Centre d'Opérations et de Supervision de Flotte (Dispatching & Sécurité)*

---

## 1. Matrice de Priorité et de Triage des Incidents

| Niveau | Alarme | Description | Délai Max de Prise en Charge | Destinataire de l'Alerte |
| :--- | :--- | :--- | :--- | :--- |
| **P0 - Critique** | Vol / Intrusion Nocturne | Mouvement sans clé autorisée / Coupure alimentation | **< 3 minutes** | Dispatcher d'Astreinte + Responsable Sécurité |
| **P0 - Critique** | Sortie de Géofence Non Autorisée | Franchissement de corridor ou pénétration en zone rouge | **< 5 minutes** | Chef d'Exploitation + Chauffeur |
| **P0 - Critique** | Siphonnage de Carburant | Chute > 15L à l'arrêt | **< 5 minutes** | Dispatcher + Responsable de Parc |
| **P1 - Avertissement** | Odomètre Seuil Imminent | Moins de 1 000 km avant terme vidange/freins | **< 24 heures** | Chef d'Atelier / Maintenance |
| **P1 - Avertissement** | Dépassement Vitesse / RSE | Dépassement seuil vitesse ou 4h00 de conduite | **< 15 minutes** | Chauffeur (appel/SMS) + Dispatcher |
| **P2 - Information** | Balise Hors Ligne | Perte signal GSM/GPS > 4h | **< 48 heures** | Technicien Télématique |

---

## 2. Procédures Opérationnelles Standardisées (SOP)

### SOP 01 : Alarme de Sortie Non Autorisée de Géofence (P0)

1. **Vérification Immédiate** :
   - Ouvrir la carte de suivi en direct et repérer la position du véhicule.
   - Vérifier si un ordre de mission officiel ou une feuille de route exceptionnelle a été émis pour ce créneau.
2. **Contact Chauffeur** :
   - Appeler directement le chauffeur assigné via son numéro enregistré dans la fiche chauffeur.
   - Demander la raison de la déviation de trajectoire (travaux, déviation policière, panne).
3. **Escalade Sécuritaire** :
   - Si le chauffeur est injoignable après 2 tentatives ou si le véhicule continue sa trajectoire vers une zone à risque :
     - Notifier immédiatement le Responsable des Opérations.
     - Activer le mode suivi intensif (rafraîchissement 5 secondes).
     - Si la suspicion de détournement est avérée, appliquer la SOP 02 (Télé-coupure).

---

### SOP 02 : Suspicion de Vol & Coupure Moteur à Distance (P0)

⚠️ **ATTENTION : La télé-coupure relais ne doit être enclenchée que si la vitesse du véhicule est inférieure à 10 km/h ou à l'arrêt complet pour éviter tout accident de la circulation.**

1. **Confirmation des Indicateurs** :
   - Véhicule en déplacement hors plage horaire de service.
   - Contact forcé ou absence d'identification du chauffeur.
2. **Ordre de Télé-Coupure (Anti-Démarrage)** :
   - Dans le portail d'administration ou l'application mobile, accéder à la fiche du véhicule concerné.
   - Cliquer sur **« Coupure Moteur d'Urgence »**.
   - Saisir le motif d'intervention et confirmer l'action.
   - Vérifier dans le journal socket que la commande `DOUT1 = 1` a bien reçu l'acquittement `ACK_OK`.
3. **Coordination avec les Forces de l'Ordre** :
   - Communiquer aux autorités compétentes (Gendarmerie Royale / Sûreté Nationale) :
     - La plaque d'immatriculation exacte.
     - Les dernières coordonnées GPS précises (Latitude, Longitude).
     - La marque, le modèle et la couleur de la carrosserie.

---

### SOP 03 : Détection de Siphonnage Carburant (P0)

1. **Audit de la Courbe Télématique** :
   - Accéder à l'onglet **Carburant** et consulter le graphique de la sonde ultrasonique/capacitive.
   - Vérifier si la baisse correspond à une pente raide (caractéristique du siphonnage) ou graduelle (consommation normale).
2. **Localisation du Véhicule** :
   - Vérifier le lieu d'arrêt (dépôt sécurisé, station-service partenaire, aire d'autoroute isolée).
   - Consulter la caméra de vidéosurveillance si l'incident a lieu sur un site de l'entreprise.
3. **Traitement Administratif** :
   - Générer le rapport PDF d'incident télématique horodaté.
   - Ouvrir une fiche de non-conformité et convoquer le chauffeur référent pour vérification des scellés de réservoir.

---

### SOP 04 : Ordonnancement d'Atelier pour Seuil Odomètre Imminent (P1)

1. **Réception de l'Alerte Kilométrique** :
   - L'alerte apparaît en jaune (`approaching`) dès que la distance restante est ≤ 1 000 km (ex: vidange prévue à 143 200 km, odomètre actuel à 142 400 km).
2. **Planification de l'Arrêt Technique** :
   - Le chef d'atelier contacte le répartiteur pour convenir d'une immobilisation programmée (créneau creux ou retour de tournée).
   - Réservation des consommables nécessaires (huile synthétique homologuée, filtres d'origine).
3. **Validation Post-Intervention** :
   - Une fois la révision effectuée à l'atelier :
     - Ouvrir le module **Maintenance Prédictive**.
     - Cliquer sur le bouton **« Valider Entretien Effectué »**.
     - Le système met à jour automatiquement la date de dernière révision, incrémente le prochain seuil de +10 000 km (mode auto-renouvellement) et enregistre la dépense dans le journal financier.

---

### SOP 05 : Gestion de la Fatigue Chauffeur & Infraction RSE (P1)

1. **Seuil Préventif (4h00 de conduite continue)** :
   - Le dispatcher envoie un message texte d'avertissement au chauffeur pour l'inviter à s'arrêter sur la prochaine aire de repos.
2. **Seuil Critique (4h30 sans pause de 45 minutes)** :
   - Le système génère une infraction de sécurité routière.
   - Le dispatcher contacte téléphoniquement le chauffeur avec ordre formel de stationnement.
   - Une pause minimale consécutive de 45 minutes (ou 15 min + 30 min) doit être observée avant que l'indicateur ne repasse au vert.

---

### SOP 06 : Déconnexion d'Alimentation Balise / Alarme Sabotage (P0)

1. **Vérification de la Tension Externe** :
   - Vérifier si la tension d'entrée principale est passée de ~24V/12V à 0.0V.
   - Contrôler le niveau de la batterie interne au lithium (Li-Po backup).
2. **Diagnostic Immédiat** :
   - Si la coupure d'alimentation s'accompagne d'un arrêt soudain en atelier : révision mécanique légitime avec coupure du coupe-circuit général de la batterie.
   - Si la coupure intervient en cours de mission sur la voie publique : suspicion de déconnexion volontaire du traceur par le chauffeur ou un tiers. Contact immédiat du chef de secteur.

---

## 3. Registre de Passation de Consignes (Relève de Quart)

Lors de chaque changement d'équipe au centre de dispatching (06h00, 14h00, 22h00) :
1. Vérifier qu'aucune alerte de niveau **P0** n'est en attente d'acquittement.
2. Relever la liste des véhicules actuellement en état d'immobilisation à distance active.
3. Vérifier le taux de disponibilité des passerelles TCP du serveur de télématique (Port 5027 Traccar).
4. Signer électroniquement le registre journalier des opérations.
