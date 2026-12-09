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

Chaque action sensible demande un motif, enregistré dans le journal d'audit (non modifiable).
Les modules suivants (paiements, abonnements, livraisons, gardes, support…) sont listés
« Prochaines versions » dans le menu.
# PharmaAdmin
