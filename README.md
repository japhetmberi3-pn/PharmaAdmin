# Back-office PharmaConnect (MUZAYA)

Interface d'administration de PharmaConnect : Next.js 16, TypeScript, Tailwind 4,
TanStack Query, Axios, Recharts.

- **Front** : ce projet, http://127.0.0.1:3002/admin/login
- **Backend** : le même que PharmaConnect (`~/Documents/mon-backend`, port 8001), API sous `/api/backoffice`
- **Base propre** : `pharmaconnect_backoffice` (comptes de l'équipe, rôles, permissions, jetons, journaux).
  Les données administrées (pharmacies, utilisateurs, produits, commandes) restent dans `pharmaconnect`.
  L'en-tête `X-App: pharmaconnect-admin` sélectionne ce contexte ; un jeton du site PharmaConnect
  est refusé ici, et inversement.

## Première installation

```bash
cd ~/Documents/mon-backend
./pharma migrate                 # nouveaux champs côté PharmaConnect (vérification, suspension, fiche produit)
./backoffice migrate             # tables du back-office + 6 rôles + 19 permissions
./backoffice admin vous@exemple.com --name="Votre nom"   # premier super administrateur
cd ~/Documents/pharma-admin && npm install
```

## Lancer

```bash
./start.sh        # ou : npm run dev
```

## Modules de la V1 (§25 du cahier des charges)

| Route | Module | Permission |
|---|---|---|
| `/admin/login` | Connexion (tentatives limitées et journalisées, session de 8 h) | — |
| `/admin/dashboard` | Indicateurs, graphiques sur 12 mois, activité récente | `dashboard.view` |
| `/admin/pharmacies` | Liste, dossier, validation / refus / documents, suspension, modification | `pharmacies.*` |
| `/admin/users` | Clients et pharmaciens, suspension (déconnexion immédiate) | `users.*` |
| `/admin/products` | Catalogue, fiches incomplètes, doublons, correction de stock justifiée, archivage | `products.*` |
| `/admin/orders` | Commandes, filtres, intervention sur le statut (annulation = stock libéré) | `orders.*` |
| `/admin/reservations` | Réservations, expirées après 48 h | `reservations.*` |
| `/admin/audit-logs` | Journal back-office, connexions, journal de la plateforme | `audit.view` |
| `/admin/administrators` | Comptes de l'équipe, désactivation, mot de passe provisoire | `admins.manage` |
| `/admin/roles` | Rôles et matrice des permissions | `roles.manage` |
| `/admin/crm` | Prospects par étape, liste, pharmacies partenaires, performances | `crm.*` |
| `/admin/crm/relances` | Relances en retard, du jour, à venir, terminées | `crm.view` |
| `/admin/telephonie` | Journal des appels, appels à rappeler, configuration | `calls.*` |

Chaque action sensible demande un motif, enregistré dans le journal d'audit (non modifiable).
Les modules suivants (paiements, abonnements, livraisons, gardes, support…) sont listés
« Prochaines versions » dans le menu.
# PharmaAdmin

## CRM et téléphonie

- Un commercial ne voit que ses fiches ; `crm.supervise` (Gestionnaire commercial, administrateurs) donne accès à toutes.
- « Partenaire actif » s'obtient en inscrivant la pharmacie depuis la fiche du prospect ; suspendre la pharmacie arrête le partenariat dans le CRM.
- Pharmacies inscrites avant le CRM : `php artisan crm:import-shops` (ou le bouton de l'onglet « Pharmacies partenaires »).
- Rappels de relances, synchronisation des appels et durées de conservation passent par le planificateur Laravel (cron `schedule:run`).
- **WhatsApp** : bouton sur la fiche et dans les relances ; trois modèles de message modifiables dans Paramètres → Téléphonie et CRM (`{pharmacie}`, `{contact}`, `{ville}`, `{commercial}`). Le message envoyé est noté dans l'historique ; la réponse s'ajoute avec « Nouvel échange » (type WhatsApp).
- **Import / export** : CRM → « Importer » (Gestionnaire commercial et administrateurs) lit un fichier Excel (.xlsx) ou CSV, montre les doublons et erreurs, puis crée les fiches nouvelles ; colonnes reconnues : Nom, Contact, Fonction, Téléphone, Téléphone 2, E-mail, Adresse, Quartier, Ville, Commercial, Observations. « Exporter (Excel) » dans les listes, avec les filtres en cours.
- **Santé des partenaires** (`crm:partner-health`, chaque jour à 6 h 30) : commandes, ventes au comptoir, mouvements de stock et connexions de chaque pharmacie partenaire. Active, en baisse (commandes divisées par deux sur un mois) ou inactive (délai réglable, 14 jours par défaut) ; au changement, alerte dans l'historique et relance programmée le lendemain pour le commercial.

Trois façons de téléphoner, choisies collaborateur par collaborateur (Téléphonie → Configuration → Lignes de l'équipe) :

1. **Téléphone de l'appareil** (par défaut, sans rien configurer) : « Appeler » compose le numéro sur le téléphone ; l'appel est noté et le compte rendu demandé. Sans compte rendu, il est clôturé au bout de 3 heures (`calls:close-phoned`).
2. **Standard téléphonique** de l'entreprise (3CX, Yeastar, FreePBX, Asterisk…) relié aux lignes MTN / Airtel : le collaborateur a un numéro de poste.
3. **Ringover**, si l'offre couvre vos numéros.

### Standard téléphonique

Dans le `.env` du backend : `PBX_WEBHOOK_TOKEN` (à générer avec `openssl rand -hex 32`), et facultativement `PBX_DIAL_URL` pour l'appel en un clic (ex. `https://standard.local/dial?ext={extension}&to={national}` ; `{number}` donne +242…).

Le standard envoie chaque étape d'un appel, avec le jeton dans l'en-tête `X-Pbx-Token` (ou `?token=` s'il ne sait qu'appeler une adresse) :

```
POST https://<backend>/api/backoffice/webhooks/pbx
{"event":"ringing","call_id":"1734450000.12","direction":"in","from":"061234567","to":"222810000","extension":"201"}
```

| Champ | Valeurs |
|---|---|
| `event` | `ringing`, `answered`, `ended`, `missed`, `voicemail` |
| `call_id` | Identifiant de l'appel sur le standard (le même à chaque étape) |
| `direction` | `in` ou `out` |
| `from`, `to` | Numéros, national (06…) ou international (+242…) |
| `extension` | Poste qui sonne ou qui décroche |
| `duration` | Secondes de conversation, à la fin |
| `internal` | `1` pour un appel entre collègues (ignoré) |

Nom de l'appelant pour l'écran des postes : `GET https://<backend>/api/backoffice/webhooks/pbx/lookup?number=061234567&token=…` renvoie `{"found":true,"name":"Pharmacie du Plateau","url":"…/admin/crm/12"}`.

### Ringover

Configuration Ringover, dans le `.env` du backend uniquement :

| Variable | Valeur |
|---|---|
| `RINGOVER_API_KEY` | Clé d'API (droits Calls lecture et écriture, Users lecture ; option Monitoring activée pour l'appel en un clic) |
| `RINGOVER_WEBHOOK_KEY` | Clé de signature des webhooks |
| `RINGOVER_WEBHOOK_URL` | Adresse HTTPS publique déclarée chez Ringover : `https://<backend>/api/backoffice/webhooks/ringover` (elle fait partie de la signature) |

Événements à activer : appel qui sonne, décroché, raccroché, manqué, messagerie. Puis Téléphonie → Configuration → Synchroniser.

Essai sans compte Ringover (`APP_ENV=local`) :

```bash
php artisan ringover:simulate "06 123 45 67" --pour=email@du-commercial
php artisan ringover:simulate "06 123 45 67" --manque
```
