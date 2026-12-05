import { Scenario, SimulatorTrack } from '../types/network';
import { LEVEL1_SCENARIOS } from './levels/level1';
import { LEVEL2_SCENARIOS } from './levels/level2';
import { LEVEL3_SCENARIOS } from './levels/level3';
import { LEVEL4_SCENARIOS } from './levels/level4';
import { LEVEL5_SCENARIOS } from './levels/level5';
import { LEVEL6_SCENARIOS } from './levels/level6';
import { SIM2_SCENARIOS } from './sim2';
import { SIM3_SCENARIOS } from './sim3';

export const SIM1_SCENARIOS: Scenario[] = [
  ...LEVEL1_SCENARIOS,
  ...LEVEL2_SCENARIOS,
  ...LEVEL3_SCENARIOS,
  ...LEVEL4_SCENARIOS,
  ...LEVEL5_SCENARIOS,
  ...LEVEL6_SCENARIOS,
].map((s) => ({ ...s, track: 1 as const }));

export { SIM2_SCENARIOS, SIM3_SCENARIOS };

export const SCENARIOS: Scenario[] = [
  ...SIM1_SCENARIOS,
  ...SIM2_SCENARIOS,
  ...SIM3_SCENARIOS,
];

export function getScenariosForTrack(track: SimulatorTrack): Scenario[] {
  if (track === 2) return SIM2_SCENARIOS;
  if (track === 3) return SIM3_SCENARIOS;
  return SIM1_SCENARIOS;
}

export const SIMULATOR_TRACK_INFO: Record<
  SimulatorTrack,
  { label: string; shortLabel: string; tagline: string; description: string }
> = {
  1: {
    label: 'Simulateur 1 · Parcours Progressif',
    shortLabel: 'Simulateur 1',
    tagline: '70 scénarios fondamentaux (Niveaux 1 à 6)',
    description:
      'Maîtrise progressive complète de zéro à travers 70 exercices couvrant chaque technologie du Niveau 1 au Niveau 6.',
  },
  2: {
    label: 'Simulateur 2 · Complexité Renforcée',
    shortLabel: 'Simulateur 2',
    tagline: '21 scénarios multi-équipements, Firewall, Web Filter & NAC',
    description:
      'Exercices enrichis avec davantage de routeurs, switches L3, VLANs multiples, OSPF multi-aires, routes flottantes, PAT/ACL, Web Filter, DNS Filter et NAC 802.1X.',
  },
  3: {
    label: 'Simulateur 3 · Cas Réels Production',
    shortLabel: 'Simulateur 3',
    tagline: '21 cas réels d’entreprise (Cliniques, Banque Zero-Trust, Usine, Cloud)',
    description:
      'Mises en situation réelles de production : déploiements multi-sites, DMZ e-commerce, CHU hospitalier, Zero-Trust bancaire (Firewall L7, DNS RPZ, NAC) et pipelines NetDevOps.',
  },
};

export const LEVEL_INFO: Record<number, { title: string; badge: string; description: string }> = {
  1: {
    title: 'Niveau 1 · Assemblage complet (de 0)',
    badge: 'Ordre des mots',
    description:
      'Scénarios complets configurés de zéro (PC → Switch → Routeur → Serveur) couvrant CLI, VLAN, ROAS, routage statique, OSPF, DHCP, NAT, ACL, Linux/DNS et sécurité.',
  },
  2: {
    title: 'Niveau 2 · Détection d’intrus (de 0)',
    badge: 'Filtrage syntaxique',
    description:
      'Scénarios configurés de zéro avec des mots pièges glissés dans la zone dispersée pour détecter chaque erreur syntaxique avant d’exécuter.',
  },
  3: {
    title: 'Niveau 3 · Complétion 50% (de 0)',
    badge: 'Textes à trous',
    description:
      'Scénarios configurés de zéro où la moitié de chaque configuration est masquée : complétez les masques, wildcards, ports, ACL et scripts manquants.',
  },
  4: {
    title: 'Niveau 4 · Dépannage (Diagnostic d’abord)',
    badge: 'Troubleshooting',
    description:
      'Infrastructures volontairement en panne : choisissez les bons outils de diagnostic, identifiez la cause racine et réparez le réseau.',
  },
  5: {
    title: 'Niveau 5 · Automatisation (de 0)',
    badge: 'Python · Ansible · RESTCONF',
    description:
      'Scénarios d’automatisation de zéro avec Netmiko, Paramiko, playbooks Ansible et API RESTCONF déployés en temps réel sur des flottes d’équipements.',
  },
  6: {
    title: 'Niveau 6 · Infrastructures Hybrides (de 0)',
    badge: 'Multi-technologies',
    description:
      'Architectures d’entreprise complètes de zéro combinant VLAN, OSPF multi-routeurs, DHCP relais, NAT, ACL, Linux/DNS, sécurité et Ansible.',
  },
};
