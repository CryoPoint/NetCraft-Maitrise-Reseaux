# NetCraft Studio — Maîtrise Réseau Cisco, Linux, Sécurité & Automatisation

Plateforme pédagogique interactive de simulation réseau permettant d’apprendre et de maîtriser progressivement l’administration d’infrastructures complètes (**PC, Switches L2/L3, Routeurs, Pare-feu, Serveurs Linux/DNS/Web**) à travers **112 scénarios pratiques** répartis sur **3 simulateurs** et **6 niveaux de difficulté**.

Chaque exercice de construction démarre **à zéro** sur des équipements vierges et s’appuie sur un système de **mots dispersés ciblés par étape** : seuls les jetons utiles (plus quelques distracteurs ciblés aux niveaux avancés) sont affichés pour composer vos commandes sans bruit inutile.

---

## Aperçu de l’application

### Espace Simulateur, Topologie Interactive & Mots Dispersés
![Simulateur et topologie interactive](docs/screenshots/01-simulateur-topologie.png)

### Sécurité Avancée : Firewall L4/L7, Web Filter, DNS Sinkhole (RPZ) & NAC 802.1X
![Scénario Zero-Trust Bancaire](docs/screenshots/02-filtrage-web-nac.png)

### Catalogue des 112 Scénarios (3 Simulateurs · 6 Niveaux · 11 Domaines)
![Catalogue complet des scénarios](docs/screenshots/03-catalogue-exercices.png)

### Référence CLI & Calculateur d’Adressage IPv4 / Wildcard
![Référence CLI et calculateur CIDR](docs/screenshots/04-reference-cli.png)

---

## Parcours Pédagogique

### 6 Niveaux de Difficulté Progressifs
1. **Niveau 1 — Assemblage complet (de 0)** : Assembler les mots dispersés dans le bon ordre du PC au switch, au routeur et au serveur.
2. **Niveau 2 — Détection d’intrus** : Des mots pièges (syntaxe ou paramètres invalides) sont injectés parmi les jetons dispersés.
3. **Niveau 3 — Configurations à trous** : Une partie de la configuration est masquée ; il faut compléter les éléments manquants à partir des jetons proposés.
4. **Niveau 4 — Dépannage (Troubleshooting)** : Topologies volontairement en panne ; l’apprenant exécute les commandes de diagnostic (`ping`, `show`, `ip`, `ss`), identifie la cause racine puis applique le correctif.
5. **Niveau 5 — Automatisation & NetDevOps** : Orchestration multi-équipements via scripts **Python (Netmiko / Paramiko)**, playbooks **Ansible** et requêtes **API / RESTCONF** exécutés sur la topologie simulée.
6. **Niveau 6 — Infrastructures Hybrides Complexes** : Architectures multi-technologies combinant VLANs, routage L3, OSPF, DHCP/NAT, serveurs applicatifs, pare-feu et contrôle d’accès.

### 3 Simulateurs Complémentaires (112 Scénarios)
| Simulateur | Scénarios | Répartition par niveau (Niv. 1 → 6) | Objectif |
| :--- | :---: | :--- | :--- |
| **Simulateur 1 · Parcours Progressif** | **70** | `12 · 12 · 12 · 12 · 10 · 12` | Maîtrise complète de zéro sur toutes les technologies fondamentales. |
| **Simulateur 2 · Complexité Renforcée** | **21** | `4 · 4 · 3 · 4 · 3 · 3` | Topologies multi-routeurs/switches, OSPF multi-aires, routes flottantes, PAT/ACL, Web Filter, DNS Filter & NAC. |
| **Simulateur 3 · Cas Réels Production** | **21** | `3 · 3 · 4 · 3 · 4 · 4` | Mises en situation d’entreprise (CHU hospitalier, Banque Zero-Trust, Usine IIoT, Cloud SaaS multi-régions, DMZ). |

---

## Technologies & Fonctionnalités Simulées

Le moteur de simulation (`src/engine/simulator.ts`) exécute et vérifie réellement les configurations entre équipements :

- **Commutation & VLAN** : VLANs, ports `access`/`trunk` 802.1Q, VLAN natif, `port-security`, PortFast/BPDU Guard, `switchport` L3.
- **Routage & IPv4** : Adressage CIDR, Router-on-a-Stick (`g0/0.x`), SVI (`interface vlan`), `ip routing`, routes statiques & flottantes, **OSPF** (Aire 0 & multi-aires).
- **Services IP & Linux** : Serveur DHCP Cisco (`pool`, `excluded-address`, `ip helper-address`), `dhclient`, DNS (`nslookup` / `dig`), Nginx HTTP (`80`), HTTPS (`443`), SSH v2, `ss -tuln`.
- **NAT & ACL** : NAT/PAT Overload (`ip nat inside/outside`), ACL standards numérotées et ACL étendues nommées.
- **Filtrage Internet, Pare-feu & NAC** :
  - **Web Filtering (L7)** : Modes `blacklist` et `whitelist` bloquant les requêtes HTTP/HTTPS ciblées avec réponse `403 Forbidden`.
  - **DNS Filter (RPZ / Sinkhole)** : Blocage de domaines malveillants résolus en `0.0.0.0`.
  - **Pare-feu L4/L7 & UFW** : Politiques `allow`/`deny` par protocole/port (`firewall policy`, `ufw enable/allow/deny`).
  - **Contrôle d’Accès Réseau (NAC)** : `dot1x system-auth-control`, mise en quarantaine VLAN, `ip dhcp snooping` & validation `trust` sur uplinks.
- **Tests & Diagnostic Temps Réel** : `ping`, `traceroute`, `curl` (HTTP/HTTPS), `ssh`, `telnet`, `show ip route`, `show running-config`, `show firewall policy`, `show web-filter`, `show dns filter`, `show dhcp snooping`, `show nac status` et inspecteur d’état en direct par équipement.
- **Suivi de Progression Local** : Score, erreurs, temps de résolution et maîtrise par domaine enregistrés dans `localStorage`.

---

## Stack Technique

- **Frontend** : React 19, TypeScript, Vite 8
- **Styles & Icônes** : Tailwind CSS v4, Lucide React
- **Moteur & Données** : Simulation déterministe 100 % côté client (aucun backend ni clé API requis)

---

## Structure du Projet

```text
├── docs/
│   └── screenshots/              # Captures d'écran de l'application
├── src/
│   ├── components/
│   │   ├── CliReferenceView.tsx  # Aide-mémoire CLI & calculateur CIDR/Wildcard
│   │   ├── LevelCatalogView.tsx  # Catalogue filtrable des 112 scénarios
│   │   ├── ProgressionView.tsx   # Tableau de bord de maîtrise & statistiques
│   │   ├── TerminalEmulator.tsx  # Console interactive Cisco IOS / Linux
│   │   ├── TopBar.tsx            # Navigation principale
│   │   ├── TopologyCanvas.tsx    # Schéma réseau SVG interactif
│   │   └── WordArena.tsx         # Arène de mots dispersés, trous & scripts L5
│   ├── data/
│   │   ├── levels/               # Scénarios du Simulateur 1 (Niveaux 1 à 6)
│   │   ├── sim2/                 # Scénarios du Simulateur 2
│   │   ├── sim3/                 # Scénarios du Simulateur 3
│   │   ├── securityScenarios.ts  # Scénarios Firewall, Web Filter, DNS RPZ & NAC
│   │   └── scenarios.ts          # Agrégateur global (112 scénarios)
│   ├── engine/
│   │   ├── progress.ts           # Persistance localStorage & métriques
│   │   └── simulator.ts          # Moteur CLI, routage, ACL/NAT, Firewall/NAC & scripts
│   ├── types/
│   │   └── network.ts            # Types TypeScript du réseau et des scénarios
│   ├── App.tsx                   # Orchestrateur principal de l'interface
│   ├── index.css                 # Configuration Tailwind CSS
│   └── main.tsx                  # Point d'entrée React
├── index.html
├── metadata.json
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Installation & Lancement en Local

### Prérequis
- **Node.js** 20+ (ou Bun)

### Démarrage rapide

```bash
# 1. Installer les dépendances
npm install

# 2. Lancer le serveur de développement (port 3000)
npm run dev
```

L’application est accessible sur `http://localhost:3000`.

### Scripts disponibles

```bash
npm run dev      # Serveur de développement Vite sur le port 3000
npm run build    # Compilation de production dans dist/
npm run preview  # Prévisualisation du build de production
npm run lint     # Vérification stricte TypeScript (tsc --noEmit)
```
