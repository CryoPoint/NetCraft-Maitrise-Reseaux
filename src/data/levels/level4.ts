import { Scenario } from '../../types/network';
import { makeDevice } from './helpers';

export const LEVEL4_SCENARIOS: Scenario[] = [
  // 4.1 Panne Adressage CIDR & Passerelle
  {
    id: 'lvl4-diag-addressing',
    level: 4,
    orderInLevel: 1,
    title: '4.1 Panne Adressage CIDR & Passerelle',
    subtitle: 'Diagnostiquer PC1, R1 et R2 puis corriger l’IP et l’interface coupée',
    domains: ['Dépannage', 'Bases CLI & Adressage'],
    difficultyLabel: 'Niveau 4 · Diagnostic L3',
    estimatedMinutes: 7,
    briefing:
      'PC1 (192.168.10.10) ne parvient pas à joindre PC2 (192.168.20.10). Le réseau est en panne : commencez par inspecter PC1 avec les mots dispersés puis réparez les deux anomalies.',
    createInitialTopology: () => ({
      devices: {
        PC1: makeDevice('PC1', 'PC1', 'pc', 90, 230, 'Client bloqué', {
          eth0: { name: 'eth0', ip: '192.168.10.10', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '192.168.10.254' }),
        SW1: makeDevice('SW1', 'SW1', 'switch', 235, 230, 'Switch LAN 1', {
          f0_1: { name: 'f0/1', shutdown: false, switchportMode: 'access', accessVlan: 1 },
          g0_1: { name: 'g0/1', shutdown: false, switchportMode: 'access', accessVlan: 1 },
        }),
        R1: makeDevice('R1', 'R1', 'router', 400, 230, 'Routeur Site A', {
          g0_0: { name: 'g0/0', ip: '192.168.10.1', mask: '255.255.255.0', shutdown: false },
          g0_1: { name: 'g0/1', ip: '10.0.12.1', mask: '255.255.255.252', shutdown: false },
        }, {
          staticRoutes: [{ network: '192.168.20.0', mask: '255.255.255.0', nextHop: '10.0.12.2' }],
        }),
        R2: makeDevice('R2', 'R2', 'router', 575, 230, 'Routeur Site B', {
          g0_1: { name: 'g0/1', ip: '10.0.12.2', mask: '255.255.255.252', shutdown: false },
          g0_0: { name: 'g0/0', ip: '192.168.20.1', mask: '255.255.255.0', shutdown: true },
        }, {
          staticRoutes: [{ network: '192.168.10.0', mask: '255.255.255.0', nextHop: '10.0.12.1' }],
        }),
        PC2: makeDevice('PC2', 'PC2', 'pc', 730, 230, 'Client Site B', {
          eth0: { name: 'eth0', ip: '192.168.20.10', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '192.168.20.1' }),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l3', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l4', fromDevice: 'R2', fromInterface: 'g0_0', toDevice: 'PC2', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 'diag1',
        title: 'Enquête sur PC1 : inspecter la config IP & ping',
        targetDeviceId: 'PC1',
        isDiagnosticStep: true,
        instruction:
          'Assemblez une commande de diagnostic sur PC1 (ip addr ou ping 192.168.20.10), observez l’erreur puis identifiez la cause.',
        hint: 'ip addr → puis ping 192.168.20.10',
        expectedCommands: ['ip addr', 'ping 192.168.20.10'],
        expectedDiagnosticKeywords: ['ip addr', 'ping'],
        stepTokens: ['ip', 'addr', 'ping', '192.168.20.10'],
        distractorTokens: ['dhcp', 'vlan', 'ospf'],
        diagnosticChoices: [
          {
            id: 'c1',
            label: 'PC1 a une passerelle erronée (192.168.10.254 au lieu de 192.168.10.1) et R2 g0/0 est shutdown',
            isCorrect: true,
            explanation: 'Exact ! PC1 pointe vers .254 au lieu de .1 et R2 g0/0 est administrativement down.',
          },
          {
            id: 'c2',
            label: 'SW1 bloque le trafic ICMP par une ACL étendue',
            isCorrect: false,
            explanation: 'SW1 est un switch L2 transparent sans ACL.',
          },
          {
            id: 'c3',
            label: 'R1 n’a aucune route vers 192.168.20.0/24',
            isCorrect: false,
            explanation: 'R1 possède déjà la route statique vers 192.168.20.0/24.',
          },
        ],
        verifyState: () => ({ passed: true, message: 'Diagnostic validé.' }),
      },
      {
        id: 's1',
        title: 'Corriger la passerelle sur PC1',
        targetDeviceId: 'PC1',
        instruction: 'Définissez la bonne passerelle par défaut 192.168.10.1 sur PC1.',
        hint: 'ip route add default via 192.168.10.1',
        expectedCommands: ['ip route add default via 192.168.10.1'],
        stepTokens: ['ip', 'route', 'add', 'default', 'via', '192.168.10.1'],
        verifyState: (devs) =>
          devs.PC1.defaultGateway === '192.168.10.1'
            ? { passed: true, message: 'Passerelle de PC1 corrigée.' }
            : { passed: false, message: 'Passerelle toujours incorrecte sur PC1.' },
      },
      {
        id: 's2',
        title: 'Réactiver g0/0 sur R2',
        targetDeviceId: 'R2',
        instruction: 'Passez en mode interface g0/0 sur R2 et activez le port avec no shutdown.',
        hint: 'configure terminal → interface g0/0 → no shutdown',
        expectedCommands: ['configure terminal', 'interface g0/0', 'no shutdown'],
        stepTokens: ['configure', 'terminal', 'interface', 'g0/0', 'no', 'shutdown'],
        verifyState: (devs) =>
          !devs.R2.interfaces.g0_0?.shutdown
            ? { passed: true, message: 'Interface R2 g0/0 réactivée !' }
            : { passed: false, message: 'R2 g0/0 est encore shutdown.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping PC1 -> PC2', fromDeviceId: 'PC1', targetIpOrHost: '192.168.20.10', expectedReachable: true },
    ],
  },

  // 4.2 Panne L2 : Native VLAN Mismatch & Port Shutdown sur 3 Switches
  {
    id: 'lvl4-troubleshoot-vlan',
    level: 4,
    orderInLevel: 2,
    title: '4.2 Panne L2 : Native VLAN & Port Shutdown (3 Switches)',
    subtitle: 'Diagnostiquer SW1, SW2, SW3 et 4 PC puis restaurer la commutation VLAN',
    domains: ['Dépannage', 'VLAN & Trunking'],
    difficultyLabel: 'Niveau 4 · Diagnostic L2',
    estimatedMinutes: 8,
    briefing:
      'Topologie à 3 switches (SW1, SW2, SW3) et 4 PC : PC1 (VLAN 10) ne joint pas PC3 (VLAN 10), et PC4 (VLAN 20) est coupé. Inspectez d’abord les trunks pour trouver les erreurs.',
    createInitialTopology: () => ({
      devices: {
        PC1: makeDevice('PC1', 'PC1', 'pc', 70, 120, 'VLAN 10', {
          eth0: { name: 'eth0', ip: '10.10.0.11', mask: '255.255.255.0', shutdown: false },
        }),
        PC2: makeDevice('PC2', 'PC2', 'pc', 70, 340, 'VLAN 20', {
          eth0: { name: 'eth0', ip: '10.20.0.12', mask: '255.255.255.0', shutdown: false },
        }),
        SW1: makeDevice('SW1', 'SW1', 'switch', 235, 230, 'Switch Accès A', {
          f0_1: { name: 'f0/1', shutdown: false, switchportMode: 'access', accessVlan: 10 },
          f0_2: { name: 'f0/2', shutdown: false, switchportMode: 'access', accessVlan: 20 },
          g0_1: { name: 'g0/1', shutdown: false, switchportMode: 'trunk', trunkNativeVlan: 1, trunkAllowedVlans: [10, 20] },
        }, { vlans: { 1: 'default', 10: 'IT', 20: 'RH' } }),
        SW2: makeDevice('SW2', 'SW2', 'switch', 415, 230, 'Switch Distribution', {
          g0_1: { name: 'g0/1', shutdown: false, switchportMode: 'trunk', trunkNativeVlan: 99, trunkAllowedVlans: [10, 20] },
          g0_2: { name: 'g0/2', shutdown: false, switchportMode: 'trunk', trunkNativeVlan: 1, trunkAllowedVlans: [10, 20] },
        }, { vlans: { 1: 'default', 10: 'IT', 20: 'RH' } }),
        SW3: makeDevice('SW3', 'SW3', 'switch', 595, 230, 'Switch Accès B', {
          g0_1: { name: 'g0/1', shutdown: false, switchportMode: 'trunk', trunkNativeVlan: 1, trunkAllowedVlans: [10, 20] },
          f0_1: { name: 'f0/1', shutdown: false, switchportMode: 'access', accessVlan: 10 },
          f0_2: { name: 'f0/2', shutdown: true, switchportMode: 'access', accessVlan: 1 },
        }, { vlans: { 1: 'default', 10: 'IT', 20: 'RH' } }),
        PC3: makeDevice('PC3', 'PC3', 'pc', 745, 120, 'VLAN 10', {
          eth0: { name: 'eth0', ip: '10.10.0.13', mask: '255.255.255.0', shutdown: false },
        }),
        PC4: makeDevice('PC4', 'PC4', 'pc', 745, 340, 'VLAN 20', {
          eth0: { name: 'eth0', ip: '10.20.0.14', mask: '255.255.255.0', shutdown: false },
        }),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l4', fromDevice: 'SW2', fromInterface: 'g0_2', toDevice: 'SW3', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'SW3', fromInterface: 'f0_1', toDevice: 'PC3', toInterface: 'eth0' },
        { id: 'l6', fromDevice: 'SW3', fromInterface: 'f0_2', toDevice: 'PC4', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 'diag1',
        title: 'Enquête sur SW2 : analyser le trunk',
        targetDeviceId: 'SW2',
        isDiagnosticStep: true,
        instruction: 'Lancez show interfaces trunk sur SW2 pour comparer le VLAN natif avec SW1.',
        hint: 'show interfaces trunk',
        expectedCommands: ['show interfaces trunk'],
        expectedDiagnosticKeywords: ['show interfaces trunk', 'sh int trunk'],
        stepTokens: ['show', 'interfaces', 'trunk'],
        distractorTokens: ['ospf', 'nat', 'acl'],
        diagnosticChoices: [
          {
            id: 'c1',
            label: 'SW2 g0/1 a un Native VLAN 99 (mismatch avec SW1) et SW3 f0/2 est shutdown/VLAN 1',
            isCorrect: true,
            explanation: 'Bien vu ! Native VLAN 99 sur SW2 g0/1 coupe le lien avec SW1, et SW3 f0/2 est éteint en VLAN 1.',
          },
          {
            id: 'c2',
            label: 'Il manque un routeur entre SW1 et SW3 pour le même VLAN 10',
            isCorrect: false,
            explanation: 'Un même VLAN communique en couche 2 sans routeur.',
          },
        ],
        verifyState: () => ({ passed: true, message: 'Diagnostic L2 validé.' }),
      },
      {
        id: 's1',
        title: 'Corriger Native VLAN sur SW2 g0/1',
        targetDeviceId: 'SW2',
        instruction: 'Passez le VLAN natif de g0/1 à 1 sur SW2.',
        hint: 'configure terminal → interface g0/1 → switchport trunk native vlan 1',
        expectedCommands: ['configure terminal', 'interface g0/1', 'switchport trunk native vlan 1'],
        stepTokens: ['configure', 'terminal', 'interface', 'g0/1', 'switchport', 'trunk', 'native', 'vlan', '1'],
        verifyState: (devs) =>
          (devs.SW2.interfaces.g0_1?.trunkNativeVlan ?? 1) === 1
            ? { passed: true, message: 'Trunk SW2 g0/1 aligné sur Native VLAN 1.' }
            : { passed: false, message: 'SW2 g0/1 a encore un mauvais Native VLAN.' },
      },
      {
        id: 's2',
        title: 'Réparer f0/2 sur SW3 (VLAN 20 + no shut)',
        targetDeviceId: 'SW3',
        instruction: 'Affectez f0/2 au VLAN 20 et réactivez le port sur SW3.',
        hint: 'configure terminal → interface f0/2 → switchport access vlan 20 → no shutdown',
        expectedCommands: ['configure terminal', 'interface f0/2', 'switchport access vlan 20', 'no shutdown'],
        stepTokens: ['configure', 'terminal', 'interface', 'f0/2', 'switchport', 'access', 'vlan', '20', 'no', 'shutdown'],
        verifyState: (devs) =>
          devs.SW3.interfaces.f0_2?.accessVlan === 20 && !devs.SW3.interfaces.f0_2?.shutdown
            ? { passed: true, message: 'SW3 f0/2 restauré en VLAN 20 !' }
            : { passed: false, message: 'Vérifiez VLAN 20 et no shutdown sur SW3 f0/2.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping L2 VLAN 10 : PC1 -> PC3', fromDeviceId: 'PC1', targetIpOrHost: '10.10.0.13', expectedReachable: true },
      { id: 't2', label: 'Ping L2 VLAN 20 : PC2 -> PC4', fromDeviceId: 'PC2', targetIpOrHost: '10.20.0.14', expectedReachable: true },
    ],
  },

  // 4.3 Panne Inter-VLAN ROAS : Dot1Q manquant & Trunk bloqué
  {
    id: 'lvl4-diag-roas',
    level: 4,
    orderInLevel: 3,
    title: '4.3 Panne Inter-VLAN ROAS : Dot1Q & Trunk Bloqué',
    subtitle: 'Diagnostiquer SW1 et R1 puis corriger la liste autorisée et g0/0.20',
    domains: ['Dépannage', 'Routage Inter-VLAN', 'VLAN & Trunking'],
    difficultyLabel: 'Niveau 4 · Diagnostic ROAS',
    estimatedMinutes: 7,
    briefing:
      'PC1 (VLAN 10) joint sa passerelle, mais PC2 (VLAN 20) n’atteint ni sa passerelle ni PC1. Enquêtez sur le trunk de SW1 et les sous-interfaces de R1.',
    createInitialTopology: () => ({
      devices: {
        PC1: makeDevice('PC1', 'PC1', 'pc', 95, 130, 'VLAN 10', {
          eth0: { name: 'eth0', ip: '192.168.10.10', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '192.168.10.1' }),
        PC2: makeDevice('PC2', 'PC2', 'pc', 95, 330, 'VLAN 20', {
          eth0: { name: 'eth0', ip: '192.168.20.10', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '192.168.20.1' }),
        SW1: makeDevice('SW1', 'SW1', 'switch', 340, 230, 'Switch Trunk', {
          f0_1: { name: 'f0/1', shutdown: false, switchportMode: 'access', accessVlan: 10 },
          f0_2: { name: 'f0/2', shutdown: false, switchportMode: 'access', accessVlan: 20 },
          g0_1: { name: 'g0/1', shutdown: false, switchportMode: 'trunk', trunkNativeVlan: 1, trunkAllowedVlans: [10] },
        }, { vlans: { 1: 'default', 10: 'USERS', 20: 'SERVERS' } }),
        R1: makeDevice('R1', 'R1', 'router', 610, 230, 'Router-on-a-Stick', {
          g0_0: { name: 'g0/0', shutdown: false },
          'g0/0.10': { name: 'g0/0.10', encapsulationDot1Q: 10, ip: '192.168.10.1', mask: '255.255.255.0', shutdown: false },
          'g0/0.20': { name: 'g0/0.20', encapsulationDot1Q: 99, ip: '192.168.20.1', mask: '255.255.255.0', shutdown: false },
        }),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
      ],
    }),
    steps: [
      {
        id: 'diag1',
        title: 'Enquête sur SW1 : inspecter les VLANs sur le trunk',
        targetDeviceId: 'SW1',
        isDiagnosticStep: true,
        instruction: 'Vérifiez quels VLANs sont autorisés sur le trunk g0/1 de SW1.',
        hint: 'show interfaces trunk',
        expectedCommands: ['show interfaces trunk'],
        expectedDiagnosticKeywords: ['show interfaces trunk', 'show running-config'],
        stepTokens: ['show', 'interfaces', 'trunk', 'running-config'],
        distractorTokens: ['ospf', 'nat'],
        diagnosticChoices: [
          {
            id: 'c1',
            label: 'Le trunk SW1 n’autorise que le VLAN 10 et R1 g0/0.20 encapsule le VLAN 99 au lieu de 20',
            isCorrect: true,
            explanation: 'Exact : double blocage VLAN 20 sur le trunk SW1 et mauvais tag dot1Q 99 sur R1 g0/0.20.',
          },
          {
            id: 'c2',
            label: 'L’interface physique g0/0 de R1 est en mode shutdown',
            isCorrect: false,
            explanation: 'g0/0 est active sur R1 (PC1 VLAN 10 fonctionne).',
          },
        ],
        verifyState: () => ({ passed: true, message: 'Diagnostic ROAS validé.' }),
      },
      {
        id: 's1',
        title: 'Autoriser VLAN 10 et 20 sur SW1 g0/1',
        targetDeviceId: 'SW1',
        instruction: 'Autorisez les VLANs 10 et 20 sur le trunk g0/1 de SW1.',
        hint: 'configure terminal → interface g0/1 → switchport trunk allowed vlan 10,20',
        expectedCommands: ['configure terminal', 'interface g0/1', 'switchport trunk allowed vlan 10,20'],
        stepTokens: ['configure', 'terminal', 'interface', 'g0/1', 'switchport', 'trunk', 'allowed', 'vlan', '10,20'],
        verifyState: (devs) =>
          devs.SW1.interfaces.g0_1?.trunkAllowedVlans?.includes(20) &&
          devs.SW1.interfaces.g0_1?.trunkAllowedVlans?.includes(10)
            ? { passed: true, message: 'VLAN 10 et 20 autorisés sur SW1.' }
            : { passed: false, message: 'VLAN 20 manque encore sur le trunk g0/1.' },
      },
      {
        id: 's2',
        title: 'Corriger encapsulation dot1Q 20 sur R1',
        targetDeviceId: 'R1',
        instruction: 'Passez sous g0/0.20 sur R1 et corrigez encapsulation dot1Q 20.',
        hint: 'configure terminal → interface g0/0.20 → encapsulation dot1Q 20',
        expectedCommands: ['configure terminal', 'interface g0/0.20', 'encapsulation dot1Q 20'],
        stepTokens: ['configure', 'terminal', 'interface', 'g0/0.20', 'encapsulation', 'dot1Q', '20'],
        verifyState: (devs) =>
          devs.R1.interfaces['g0/0.20']?.encapsulationDot1Q === 20
            ? { passed: true, message: 'Sous-interface g0/0.20 corrigée !' }
            : { passed: false, message: 'g0/0.20 doit avoir encapsulation dot1Q 20.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Inter-VLAN : PC1 -> PC2', fromDeviceId: 'PC1', targetIpOrHost: '192.168.20.10', expectedReachable: true },
    ],
  },

  // 4.4 Panne Routage Statique sur 3 Routeurs
  {
    id: 'lvl4-diag-static',
    level: 4,
    orderInLevel: 4,
    title: '4.4 Panne Routage Statique (3 Routeurs)',
    subtitle: 'Diagnostiquer R1, R2 et R3 puis corriger next-hop erroné et lien coupé',
    domains: ['Dépannage', 'Routage Statique'],
    difficultyLabel: 'Niveau 4 · Routage Statique',
    estimatedMinutes: 8,
    briefing:
      'Chaine R1 — R2 — R3 reliant 3 sites (10.10.0.0/24, 10.20.0.0/24, 10.30.0.0/24). PC1 ne joint pas PC3 (10.30.0.10). Diagnostiquez R1 puis réparez R1 et R3.',
    createInitialTopology: () => ({
      devices: {
        PC1: makeDevice('PC1', 'PC1', 'pc', 70, 230, 'LAN 1', {
          eth0: { name: 'eth0', ip: '10.10.0.10', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '10.10.0.1' }),
        R1: makeDevice('R1', 'R1', 'router', 225, 230, 'Routeur 1', {
          g0_0: { name: 'g0/0', ip: '10.10.0.1', mask: '255.255.255.0', shutdown: false },
          g0_1: { name: 'g0/1', ip: '10.0.12.1', mask: '255.255.255.252', shutdown: false },
        }, {
          staticRoutes: [
            { network: '10.20.0.0', mask: '255.255.255.0', nextHop: '10.0.12.2' },
            { network: '10.30.0.0', mask: '255.255.255.0', nextHop: '10.0.12.99' },
          ],
        }),
        R2: makeDevice('R2', 'R2', 'router', 400, 230, 'Transit R2', {
          g0_0: { name: 'g0/0', ip: '10.20.0.1', mask: '255.255.255.0', shutdown: false },
          g0_1: { name: 'g0/1', ip: '10.0.12.2', mask: '255.255.255.252', shutdown: false },
          g0_2: { name: 'g0/2', ip: '10.0.23.1', mask: '255.255.255.252', shutdown: false },
        }, {
          staticRoutes: [
            { network: '10.10.0.0', mask: '255.255.255.0', nextHop: '10.0.12.1' },
            { network: '10.30.0.0', mask: '255.255.255.0', nextHop: '10.0.23.2' },
          ],
        }),
        PC2: makeDevice('PC2', 'PC2', 'pc', 400, 385, 'LAN 2', {
          eth0: { name: 'eth0', ip: '10.20.0.10', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '10.20.0.1' }),
        R3: makeDevice('R3', 'R3', 'router', 575, 230, 'Routeur 3', {
          g0_1: { name: 'g0/1', ip: '10.0.23.2', mask: '255.255.255.252', shutdown: true },
          g0_0: { name: 'g0/0', ip: '10.30.0.1', mask: '255.255.255.0', shutdown: false },
        }, {
          staticRoutes: [
            { network: '10.10.0.0', mask: '255.255.255.0', nextHop: '10.0.23.1' },
            { network: '10.20.0.0', mask: '255.255.255.0', nextHop: '10.0.23.1' },
          ],
        }),
        PC3: makeDevice('PC3', 'PC3', 'pc', 730, 230, 'LAN 3', {
          eth0: { name: 'eth0', ip: '10.30.0.10', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '10.30.0.1' }),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l2', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l3', fromDevice: 'R2', fromInterface: 'g0_0', toDevice: 'PC2', toInterface: 'eth0' },
        { id: 'l4', fromDevice: 'R2', fromInterface: 'g0_2', toDevice: 'R3', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'R3', fromInterface: 'g0_0', toDevice: 'PC3', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 'diag1',
        title: 'Enquête sur R1 : contrôler la table de routage',
        targetDeviceId: 'R1',
        isDiagnosticStep: true,
        instruction: 'Exécutez show ip route sur R1 et observez le next-hop configuré vers 10.30.0.0.',
        hint: 'show ip route',
        expectedCommands: ['show ip route'],
        expectedDiagnosticKeywords: ['show ip route', 'traceroute'],
        stepTokens: ['show', 'ip', 'route', 'traceroute', '10.30.0.10'],
        distractorTokens: ['vlan', 'dhcp'],
        diagnosticChoices: [
          {
            id: 'c1',
            label: 'R1 pointe 10.30.0.0 vers un next-hop inexistant (10.0.12.99) et R3 g0/1 est shutdown',
            isCorrect: true,
            explanation: 'Exact ! Il faut corriger le next-hop vers 10.0.12.2 sur R1 et lever le shutdown sur R3 g0/1.',
          },
          {
            id: 'c2',
            label: 'PC2 bloque le transit vers R3',
            isCorrect: false,
            explanation: 'PC2 est un hôte feuille connecté à R2 g0/0.',
          },
        ],
        verifyState: () => ({ passed: true, message: 'Diagnostic routage statique validé.' }),
      },
      {
        id: 's1',
        title: 'Corriger la route vers 10.30.0.0 sur R1',
        targetDeviceId: 'R1',
        instruction: 'Ajoutez la route valide ip route 10.30.0.0 255.255.255.0 10.0.12.2 sur R1.',
        hint: 'configure terminal → ip route 10.30.0.0 255.255.255.0 10.0.12.2',
        expectedCommands: ['configure terminal', 'ip route 10.30.0.0 255.255.255.0 10.0.12.2'],
        stepTokens: ['configure', 'terminal', 'ip', 'route', '10.30.0.0', '255.255.255.0', '10.0.12.2'],
        verifyState: (devs) =>
          devs.R1.staticRoutes.some((r) => r.network === '10.30.0.0' && r.nextHop === '10.0.12.2')
            ? { passed: true, message: 'Route R1 corrigée vers 10.0.12.2.' }
            : { passed: false, message: 'R1 doit router 10.30.0.0 via 10.0.12.2.' },
      },
      {
        id: 's2',
        title: 'Réactiver l’interface WAN g0/1 sur R3',
        targetDeviceId: 'R3',
        instruction: 'Activez g0/1 sur R3 pour rétablir la liaison avec R2.',
        hint: 'configure terminal → interface g0/1 → no shutdown',
        expectedCommands: ['configure terminal', 'interface g0/1', 'no shutdown'],
        stepTokens: ['configure', 'terminal', 'interface', 'g0/1', 'no', 'shutdown'],
        verifyState: (devs) =>
          !devs.R3.interfaces.g0_1?.shutdown
            ? { passed: true, message: 'Lien R2-R3 rétabli !' }
            : { passed: false, message: 'R3 g0/1 est encore down.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping PC1 -> PC2', fromDeviceId: 'PC1', targetIpOrHost: '10.20.0.10', expectedReachable: true },
      { id: 't2', label: 'Ping PC1 -> PC3', fromDeviceId: 'PC1', targetIpOrHost: '10.30.0.10', expectedReachable: true },
    ],
  },

  // 4.5 Panne OSPF 3 Routeurs : Area Mismatch & Passive-Interface
  {
    id: 'lvl4-troubleshoot-ospf',
    level: 4,
    orderInLevel: 5,
    title: '4.5 Panne OSPF 3 Routeurs : Area & Passive-Interface',
    subtitle: 'Diagnostiquer R1, R2 et R3 (4 PC · 2 Switches) puis restaurer les adjacences',
    domains: ['Dépannage', 'OSPF & Dynamique'],
    difficultyLabel: 'Niveau 4 · Diagnostic OSPF',
    estimatedMinutes: 9,
    briefing:
      'Backbone OSPF à 3 routeurs (R1-R2-R3), 2 switches et 4 PC. Aucune adjacence OSPF ne monte entre R1, R2 et R3. Inspectez les voisins OSPF sur R2 puis corrigez R1 et R2.',
    createInitialTopology: () => ({
      devices: {
        PC1: makeDevice('PC1', 'PC1', 'pc', 60, 120, 'LAN A1', {
          eth0: { name: 'eth0', ip: '10.1.0.10', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '10.1.0.1' }),
        PC2: makeDevice('PC2', 'PC2', 'pc', 60, 340, 'LAN A2', {
          eth0: { name: 'eth0', ip: '10.1.0.11', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '10.1.0.1' }),
        SW1: makeDevice('SW1', 'SW1', 'switch', 180, 230, 'Switch A', {
          f0_1: { name: 'f0/1', shutdown: false, switchportMode: 'access', accessVlan: 1 },
          f0_2: { name: 'f0/2', shutdown: false, switchportMode: 'access', accessVlan: 1 },
          g0_1: { name: 'g0/1', shutdown: false, switchportMode: 'access', accessVlan: 1 },
        }),
        R1: makeDevice('R1', 'R1', 'router', 310, 230, 'OSPF R1', {
          g0_0: { name: 'g0/0', ip: '10.1.0.1', mask: '255.255.255.0', shutdown: false },
          g0_1: { name: 'g0/1', ip: '10.0.12.1', mask: '255.255.255.252', shutdown: false },
        }, {
          ospf: {
            processId: 1,
            routerId: '1.1.1.1',
            networks: [
              { network: '10.1.0.0', wildcard: '0.0.0.255', area: 0 },
              { network: '10.0.12.0', wildcard: '0.0.0.3', area: 1 },
            ],
            passiveInterfaces: [],
          },
        }),
        R2: makeDevice('R2', 'R2', 'router', 440, 230, 'OSPF Core R2', {
          g0_1: { name: 'g0/1', ip: '10.0.12.2', mask: '255.255.255.252', shutdown: false },
          g0_2: { name: 'g0/2', ip: '10.0.23.1', mask: '255.255.255.252', shutdown: false },
        }, {
          ospf: {
            processId: 1,
            routerId: '2.2.2.2',
            networks: [
              { network: '10.0.12.0', wildcard: '0.0.0.3', area: 0 },
              { network: '10.0.23.0', wildcard: '0.0.0.3', area: 0 },
            ],
            passiveInterfaces: ['g0/2'],
          },
        }),
        R3: makeDevice('R3', 'R3', 'router', 570, 230, 'OSPF R3', {
          g0_1: { name: 'g0/1', ip: '10.0.23.2', mask: '255.255.255.252', shutdown: false },
          g0_0: { name: 'g0/0', ip: '10.3.0.1', mask: '255.255.255.0', shutdown: false },
        }, {
          ospf: {
            processId: 1,
            routerId: '3.3.3.3',
            networks: [
              { network: '10.0.23.0', wildcard: '0.0.0.3', area: 0 },
              { network: '10.3.0.0', wildcard: '0.0.0.255', area: 0 },
            ],
            passiveInterfaces: [],
          },
        }),
        SW2: makeDevice('SW2', 'SW2', 'switch', 680, 230, 'Switch B', {
          g0_1: { name: 'g0/1', shutdown: false, switchportMode: 'access', accessVlan: 1 },
          f0_1: { name: 'f0/1', shutdown: false, switchportMode: 'access', accessVlan: 1 },
          f0_2: { name: 'f0/2', shutdown: false, switchportMode: 'access', accessVlan: 1 },
        }),
        PC3: makeDevice('PC3', 'PC3', 'pc', 760, 120, 'LAN B1', {
          eth0: { name: 'eth0', ip: '10.3.0.10', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '10.3.0.1' }),
        PC4: makeDevice('PC4', 'PC4', 'pc', 760, 340, 'LAN B2', {
          eth0: { name: 'eth0', ip: '10.3.0.11', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '10.3.0.1' }),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'R2', fromInterface: 'g0_2', toDevice: 'R3', toInterface: 'g0_1' },
        { id: 'l6', fromDevice: 'R3', fromInterface: 'g0_0', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l7', fromDevice: 'SW2', fromInterface: 'f0_1', toDevice: 'PC3', toInterface: 'eth0' },
        { id: 'l8', fromDevice: 'SW2', fromInterface: 'f0_2', toDevice: 'PC4', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 'diag1',
        title: 'Enquête sur R2 : inspecter les voisins & protocoles OSPF',
        targetDeviceId: 'R2',
        isDiagnosticStep: true,
        instruction: 'Exécutez show ip ospf neighbor puis show ip protocols sur R2.',
        hint: 'show ip ospf neighbor → show ip protocols',
        expectedCommands: ['show ip ospf neighbor', 'show ip protocols'],
        expectedDiagnosticKeywords: ['show ip ospf neighbor', 'show ip protocols'],
        stepTokens: ['show', 'ip', 'ospf', 'neighbor', 'protocols'],
        distractorTokens: ['nat', 'vlan'],
        diagnosticChoices: [
          {
            id: 'c1',
            label: 'R1 annonce 10.0.12.0 en Area 1 (mismatch) et R2 bloque les Hello sur g0/2 via passive-interface',
            isCorrect: true,
            explanation: 'Parfait ! Area mismatch côté R1 et passive-interface g0/2 côté R2 bloquent les deux adjacences.',
          },
          {
            id: 'c2',
            label: 'SW1 et SW2 doivent avoir router ospf 1',
            isCorrect: false,
            explanation: 'SW1 et SW2 sont des switches d’accès L2.',
          },
        ],
        verifyState: () => ({ passed: true, message: 'Diagnostic OSPF validé.' }),
      },
      {
        id: 's1',
        title: 'Basculer 10.0.12.0 en Area 0 sur R1',
        targetDeviceId: 'R1',
        instruction: 'Dans router ospf 1 sur R1, déclarez 10.0.12.0 0.0.0.3 dans area 0.',
        hint: 'configure terminal → router ospf 1 → network 10.0.12.0 0.0.0.3 area 0',
        expectedCommands: ['configure terminal', 'router ospf 1', 'network 10.0.12.0 0.0.0.3 area 0'],
        stepTokens: ['configure', 'terminal', 'router', 'ospf', '1', 'network', '10.0.12.0', '0.0.0.3', 'area', '0'],
        verifyState: (devs) =>
          devs.R1.ospf?.networks.some((n) => n.network === '10.0.12.0' && n.area === 0)
            ? { passed: true, message: 'Adjacence R1-R2 corrigée sur Area 0.' }
            : { passed: false, message: '10.0.12.0 doit être en area 0 sur R1.' },
      },
      {
        id: 's2',
        title: 'Réactiver les Hello sur R2 g0/2',
        targetDeviceId: 'R2',
        instruction: 'Supprimez passive-interface g0/2 sur R2.',
        hint: 'configure terminal → router ospf 1 → no passive-interface g0/2',
        expectedCommands: ['configure terminal', 'router ospf 1', 'no passive-interface g0/2'],
        stepTokens: ['configure', 'terminal', 'router', 'ospf', '1', 'no', 'passive-interface', 'g0/2'],
        verifyState: (devs) =>
          !devs.R2.ospf?.passiveInterfaces.includes('g0/2')
            ? { passed: true, message: 'Adjacence R2-R3 rétablie !' }
            : { passed: false, message: 'g0/2 est encore passive sur R2.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping OSPF : PC1 -> PC3', fromDeviceId: 'PC1', targetIpOrHost: '10.3.0.10', expectedReachable: true },
      { id: 't2', label: 'Ping OSPF : PC2 -> PC4', fromDeviceId: 'PC2', targetIpOrHost: '10.3.0.11', expectedReachable: true },
    ],
  },

  // 4.6 Panne DHCP & Relais ip helper-address manquant
  {
    id: 'lvl4-diag-dhcp',
    level: 4,
    orderInLevel: 6,
    title: '4.6 Panne DHCP & Relais Helper-Address',
    subtitle: 'Diagnostiquer l’échec de bail sur PC1/PC2 et réparer R1 + R2',
    domains: ['Dépannage', 'DHCP & Services IP'],
    difficultyLabel: 'Niveau 4 · Diagnostic DHCP',
    estimatedMinutes: 8,
    briefing:
      'Le serveur DHCP centralisé est sur R2 (10.0.12.2). PC1 et PC2 n’obtiennent aucun bail IP via dhclient eth0. Trouvez pourquoi le relais et le pool échouent puis réparez.',
    createInitialTopology: () => ({
      devices: {
        PC1: makeDevice('PC1', 'PC1', 'pc', 90, 140, 'Client DHCP 1', {
          eth0: { name: 'eth0', shutdown: false },
        }),
        PC2: makeDevice('PC2', 'PC2', 'pc', 90, 320, 'Client DHCP 2', {
          eth0: { name: 'eth0', shutdown: false },
        }),
        SW1: makeDevice('SW1', 'SW1', 'switch', 260, 230, 'Switch LAN', {
          f0_1: { name: 'f0/1', shutdown: false, switchportMode: 'access', accessVlan: 1 },
          f0_2: { name: 'f0/2', shutdown: false, switchportMode: 'access', accessVlan: 1 },
          g0_1: { name: 'g0/1', shutdown: false, switchportMode: 'access', accessVlan: 1 },
        }),
        R1: makeDevice('R1', 'R1', 'router', 450, 230, 'Relais DHCP R1', {
          g0_0: { name: 'g0/0', ip: '192.168.10.1', mask: '255.255.255.0', shutdown: false },
          g0_1: { name: 'g0/1', ip: '10.0.12.1', mask: '255.255.255.252', shutdown: false },
        }, {
          staticRoutes: [{ network: '192.168.50.0', mask: '255.255.255.0', nextHop: '10.0.12.2' }],
        }),
        R2: makeDevice('R2', 'R2', 'router', 670, 230, 'Serveur DHCP R2', {
          g0_1: { name: 'g0/1', ip: '10.0.12.2', mask: '255.255.255.252', shutdown: false },
          g0_0: { name: 'g0/0', ip: '192.168.50.1', mask: '255.255.255.0', shutdown: false },
        }, {
          staticRoutes: [{ network: '192.168.10.0', mask: '255.255.255.0', nextHop: '10.0.12.1' }],
          dhcpExcluded: [{ start: '192.168.10.1', end: '192.168.10.9' }],
          dhcpPools: {
            LAN_CLIENTS: {
              name: 'LAN_CLIENTS',
              network: '192.168.10.0',
              mask: '255.255.255.0',
              defaultRouter: '192.168.99.1',
            },
          },
        }),
        SRVAPP: makeDevice('SRVAPP', 'SRV-APP', 'server', 760, 360, 'Serveur Cible', {
          eth0: { name: 'eth0', ip: '192.168.50.10', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '192.168.50.1', linux: { httpActive: true, httpPort: 80 } }),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'R2', fromInterface: 'g0_0', toDevice: 'SRVAPP', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 'diag1',
        title: 'Enquête sur PC1 : tester le bail DHCP',
        targetDeviceId: 'PC1',
        isDiagnosticStep: true,
        instruction: 'Lancez dhclient eth0 sur PC1 pour identifier pourquoi aucun bail n’est attribué.',
        hint: 'dhclient eth0',
        expectedCommands: ['dhclient eth0'],
        expectedDiagnosticKeywords: ['dhclient', 'ip dhcp'],
        stepTokens: ['dhclient', 'eth0', 'ip', 'addr'],
        distractorTokens: ['ospf', 'nat'],
        diagnosticChoices: [
          {
            id: 'c1',
            label: 'R1 g0/0 n’a pas d’ip helper-address vers 10.0.12.2 et le pool R2 donne une fausse passerelle (.99.1)',
            isCorrect: true,
            explanation: 'Exact ! Sans ip helper-address, les broadcasts DHCP ne traversent pas R1, et R2 annonce .99.1 au lieu de .10.1.',
          },
          {
            id: 'c2',
            label: 'SW1 bloque les requêtes UDP sur les ports d’accès',
            isCorrect: false,
            explanation: 'SW1 laisse passer les trames DHCP broadcast sur VLAN 1.',
          },
        ],
        verifyState: () => ({ passed: true, message: 'Diagnostic DHCP validé.' }),
      },
      {
        id: 's1',
        title: 'Configurer le relais DHCP sur R1 g0/0',
        targetDeviceId: 'R1',
        instruction: 'Ajoutez ip helper-address 10.0.12.2 sur l’interface g0/0 de R1.',
        hint: 'configure terminal → interface g0/0 → ip helper-address 10.0.12.2',
        expectedCommands: ['configure terminal', 'interface g0/0', 'ip helper-address 10.0.12.2'],
        stepTokens: ['configure', 'terminal', 'interface', 'g0/0', 'ip', 'helper-address', '10.0.12.2'],
        verifyState: (devs) =>
          devs.R1.interfaces.g0_0?.helperAddress === '10.0.12.2'
            ? { passed: true, message: 'Relais helper-address activé sur R1.' }
            : { passed: false, message: 'Configurez ip helper-address 10.0.12.2 sur R1 g0/0.' },
      },
      {
        id: 's2',
        title: 'Corriger default-router sur le pool LAN_CLIENTS de R2',
        targetDeviceId: 'R2',
        instruction: 'Mettez default-router 192.168.10.1 dans le pool LAN_CLIENTS de R2.',
        hint: 'configure terminal → ip dhcp pool LAN_CLIENTS → default-router 192.168.10.1',
        expectedCommands: ['configure terminal', 'ip dhcp pool LAN_CLIENTS', 'default-router 192.168.10.1'],
        stepTokens: ['configure', 'terminal', 'ip', 'dhcp', 'pool', 'LAN_CLIENTS', 'default-router', '192.168.10.1'],
        verifyState: (devs) =>
          devs.R2.dhcpPools.LAN_CLIENTS?.defaultRouter === '192.168.10.1'
            ? { passed: true, message: 'Passerelle DHCP corrigée sur R2.' }
            : { passed: false, message: 'default-router doit valoir 192.168.10.1.' },
      },
      {
        id: 's3',
        title: 'Obtenir un bail valide sur PC1 et PC2',
        targetDeviceId: 'PC1',
        instruction: 'Lancez dhclient eth0 sur PC1 pour recevoir une IP (192.168.10.10).',
        hint: 'dhclient eth0',
        expectedCommands: ['dhclient eth0'],
        stepTokens: ['dhclient', 'eth0'],
        verifyState: (devs) =>
          Boolean(devs.PC1.interfaces.eth0?.ip?.startsWith('192.168.10.')) &&
          devs.PC1.defaultGateway === '192.168.10.1'
            ? { passed: true, message: 'Bail DHCP reçu par PC1 !' }
            : { passed: false, message: 'Exécutez dhclient eth0 sur PC1.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping PC1 -> SRV-APP (192.168.50.10)', fromDeviceId: 'PC1', targetIpOrHost: '192.168.50.10', expectedReachable: true },
    ],
  },

  // 4.7 Panne NAT/PAT Inversé & ACL Erronée
  {
    id: 'lvl4-diag-nat',
    level: 4,
    orderInLevel: 7,
    title: '4.7 Panne NAT/PAT Inversé & ACL Erronée',
    subtitle: 'Diagnostiquer R1 puis corriger inside/outside et l’ACL NAT 1',
    domains: ['Dépannage', 'NAT / PAT'],
    difficultyLabel: 'Niveau 4 · Diagnostic NAT',
    estimatedMinutes: 8,
    briefing:
      'Les postes LAN (192.168.1.0/24) n’accèdent pas au serveur Web public via PAT sur R1. Inspectez la configuration NAT sur R1 et corrigez les directions inside/outside ainsi que l’ACL 1.',
    createInitialTopology: () => ({
      devices: {
        PC1: makeDevice('PC1', 'PC1', 'pc', 70, 120, 'Client 1', {
          eth0: { name: 'eth0', ip: '192.168.1.10', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '192.168.1.1' }),
        PC2: makeDevice('PC2', 'PC2', 'pc', 70, 235, 'Client 2', {
          eth0: { name: 'eth0', ip: '192.168.1.11', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '192.168.1.1' }),
        PC3: makeDevice('PC3', 'PC3', 'pc', 70, 350, 'Client 3', {
          eth0: { name: 'eth0', ip: '192.168.1.12', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '192.168.1.1' }),
        SW1: makeDevice('SW1', 'SW1', 'switch', 230, 235, 'Switch LAN', {
          f0_1: { name: 'f0/1', shutdown: false, switchportMode: 'access', accessVlan: 1 },
          f0_2: { name: 'f0/2', shutdown: false, switchportMode: 'access', accessVlan: 1 },
          f0_3: { name: 'f0/3', shutdown: false, switchportMode: 'access', accessVlan: 1 },
          g0_1: { name: 'g0/1', shutdown: false, switchportMode: 'access', accessVlan: 1 },
        }),
        R1: makeDevice('R1', 'R1', 'router', 410, 235, 'Passerelle NAT', {
          g0_0: { name: 'g0/0', ip: '192.168.1.1', mask: '255.255.255.0', shutdown: false, natDirection: 'outside' },
          g0_1: { name: 'g0/1', ip: '203.0.113.1', mask: '255.255.255.252', shutdown: false, natDirection: 'inside' },
        }, {
          staticRoutes: [{ network: '0.0.0.0', mask: '0.0.0.0', nextHop: '203.0.113.2' }],
          acls: [{ id: '1', type: 'standard', action: 'permit', source: '172.16.0.0', sourceWildcard: '0.0.255.255' }],
          natRules: [{ type: 'overload', aclId: '1', outsideInterface: 'g0/1' }],
        }),
        ISP: makeDevice('ISP', 'ISP', 'router', 580, 235, 'Routeur FAI', {
          g0_1: { name: 'g0/1', ip: '203.0.113.2', mask: '255.255.255.252', shutdown: false },
          g0_0: { name: 'g0/0', ip: '8.8.8.1', mask: '255.255.255.0', shutdown: false },
        }),
        SRVWEB: makeDevice('SRVWEB', 'SRV-WEB', 'server', 740, 235, 'Web Public', {
          eth0: { name: 'eth0', ip: '8.8.8.8', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '8.8.8.1', linux: { httpActive: true, httpPort: 80 } }),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'PC3', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_3' },
        { id: 'l4', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l5', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'ISP', toInterface: 'g0_1' },
        { id: 'l6', fromDevice: 'ISP', fromInterface: 'g0_0', toDevice: 'SRVWEB', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 'diag1',
        title: 'Enquête sur R1 : inspecter NAT & ACL',
        targetDeviceId: 'R1',
        isDiagnosticStep: true,
        instruction: 'Inspectez la configuration NAT et ACL sur R1.',
        hint: 'show running-config → show access-lists',
        expectedCommands: ['show running-config', 'show access-lists'],
        expectedDiagnosticKeywords: ['show running-config', 'show access-lists', 'show ip nat translations'],
        stepTokens: ['show', 'running-config', 'access-lists', 'ip', 'nat', 'translations'],
        distractorTokens: ['ospf', 'trunk'],
        diagnosticChoices: [
          {
            id: 'c1',
            label: 'g0/0 et g0/1 ont inside/outside inversés et l’ACL 1 autorise 172.16.0.0 au lieu de 192.168.1.0',
            isCorrect: true,
            explanation: 'Bien détecté ! Il faut remettre g0/0 en inside, g0/1 en outside, et remplacer l’ACL 1.',
          },
          {
            id: 'c2',
            label: 'La route par défaut de R1 est incorrecte',
            isCorrect: false,
            explanation: 'R1 possède déjà ip route 0.0.0.0 0.0.0.0 203.0.113.2.',
          },
        ],
        verifyState: () => ({ passed: true, message: 'Diagnostic NAT validé.' }),
      },
      {
        id: 's1',
        title: 'Corriger inside/outside et ACL 1 sur R1',
        targetDeviceId: 'R1',
        instruction: 'Sur R1, configurez g0/0 en ip nat inside, g0/1 en ip nat outside, puis remplacez access-list 1 par permit 192.168.1.0 0.0.0.255.',
        hint: 'interface g0/0 → ip nat inside → interface g0/1 → ip nat outside → exit → no access-list 1 → access-list 1 permit 192.168.1.0 0.0.0.255',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip nat inside',
          'interface g0/1', 'ip nat outside',
          'exit',
          'no access-list 1',
          'access-list 1 permit 192.168.1.0 0.0.0.255',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'nat', 'inside', 'outside',
          'exit', 'no', 'access-list', '1', 'permit', '192.168.1.0', '0.0.0.255',
        ],
        verifyState: (devs) =>
          devs.R1.interfaces.g0_0?.natDirection === 'inside' &&
          devs.R1.interfaces.g0_1?.natDirection === 'outside' &&
          devs.R1.acls.some((a) => a.id === '1' && a.source === '192.168.1.0')
            ? { passed: true, message: 'NAT/PAT et ACL 1 réparés sur R1 !' }
            : { passed: false, message: 'Vérifiez inside (g0/0), outside (g0/1) et ACL 1 (192.168.1.0).' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTP PAT : PC1 -> 8.8.8.8', fromDeviceId: 'PC1', targetIpOrHost: '8.8.8.8', expectedReachable: true, protocol: 'http' },
      { id: 't2', label: 'Ping PAT : PC3 -> 8.8.8.8', fromDeviceId: 'PC3', targetIpOrHost: '8.8.8.8', expectedReachable: true },
    ],
  },

  // 4.8 Panne ACL Étendue : Implicit Deny & Port Bloqué
  {
    id: 'lvl4-troubleshoot-acl',
    level: 4,
    orderInLevel: 8,
    title: '4.8 Panne ACL Étendue : Implicit Deny',
    subtitle: 'Diagnostiquer l’ACL WEB_GUARD sur R1 et débloquer PC1 (Admin)',
    domains: ['Dépannage', 'ACL & Sécurité'],
    difficultyLabel: 'Niveau 4 · Diagnostic ACL',
    estimatedMinutes: 7,
    briefing:
      'L’ACL étendue WEB_GUARD appliquée sur R1 g0/0 (in) doit bloquer uniquement le trafic HTTP de PC2 (10.10.0.20) tout en laissant PC1 (10.10.0.10) accéder à SRV-WEB. Actuellement tout est bloqué !',
    createInitialTopology: () => ({
      devices: {
        PC1: makeDevice('PC1', 'PC1', 'pc', 95, 130, 'Admin autorisé', {
          eth0: { name: 'eth0', ip: '10.10.0.10', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '10.10.0.1' }),
        PC2: makeDevice('PC2', 'PC2', 'pc', 95, 330, 'Invité HTTP bloqué', {
          eth0: { name: 'eth0', ip: '10.10.0.20', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '10.10.0.1' }),
        SW1: makeDevice('SW1', 'SW1', 'switch', 265, 230, 'Switch LAN', {
          f0_1: { name: 'f0/1', shutdown: false, switchportMode: 'access', accessVlan: 1 },
          f0_2: { name: 'f0/2', shutdown: false, switchportMode: 'access', accessVlan: 1 },
          g0_1: { name: 'g0/1', shutdown: false, switchportMode: 'access', accessVlan: 1 },
        }),
        R1: makeDevice('R1', 'R1', 'router', 485, 230, 'Pare-feu ACL', {
          g0_0: { name: 'g0/0', ip: '10.10.0.1', mask: '255.255.255.0', shutdown: false, accessGroupIn: 'WEB_GUARD' },
          g0_1: { name: 'g0/1', ip: '172.16.0.1', mask: '255.255.255.0', shutdown: false },
        }, {
          acls: [
            { id: 'WEB_GUARD', type: 'extended', action: 'deny', protocol: 'tcp', source: '10.10.0.20', sourceWildcard: '0.0.0.0', destination: 'any', eqPort: '80' },
          ],
        }),
        SRVWEB: makeDevice('SRVWEB', 'SRV-WEB', 'server', 715, 230, 'Serveur Web', {
          eth0: { name: 'eth0', ip: '172.16.0.10', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '172.16.0.1', linux: { httpActive: true, httpPort: 80 } }),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'SRVWEB', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 'diag1',
        title: 'Enquête sur R1 : lister les entrées de l’ACL',
        targetDeviceId: 'R1',
        isDiagnosticStep: true,
        instruction: 'Affichez les règles ACL présentes sur R1 avec show access-lists.',
        hint: 'show access-lists',
        expectedCommands: ['show access-lists'],
        expectedDiagnosticKeywords: ['show access-lists'],
        stepTokens: ['show', 'access-lists', 'running-config'],
        distractorTokens: ['ospf', 'dhcp'],
        diagnosticChoices: [
          {
            id: 'c1',
            label: 'L’ACL ne contient qu’un deny sans "permit ip any any", donc le deny implicite bloque tout le reste',
            isCorrect: true,
            explanation: 'Exact ! Sur Cisco IOS, une ACL terminant sans règle permit rejette tout trafic via l’implicit deny any.',
          },
          {
            id: 'c2',
            label: 'Nginx est arrêté sur SRV-WEB',
            isCorrect: false,
            explanation: 'SRV-WEB écoute déjà sur le port 80.',
          },
        ],
        verifyState: () => ({ passed: true, message: 'Diagnostic ACL validé.' }),
      },
      {
        id: 's1',
        title: 'Ajouter permit ip any any à WEB_GUARD',
        targetDeviceId: 'R1',
        instruction: 'Ouvrez ip access-list extended WEB_GUARD sur R1 et ajoutez permit ip any any.',
        hint: 'configure terminal → ip access-list extended WEB_GUARD → permit ip any any',
        expectedCommands: ['configure terminal', 'ip access-list extended WEB_GUARD', 'permit ip any any'],
        stepTokens: ['configure', 'terminal', 'ip', 'access-list', 'extended', 'WEB_GUARD', 'permit', 'any'],
        verifyState: (devs) =>
          devs.R1.acls.some((a) => a.id === 'WEB_GUARD' && a.action === 'permit' && a.source === 'any')
            ? { passed: true, message: 'Règle permit ip any any ajoutée !' }
            : { passed: false, message: 'Ajoutez permit ip any any dans WEB_GUARD.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTP autorisé : PC1 -> SRV-WEB', fromDeviceId: 'PC1', targetIpOrHost: '172.16.0.10', expectedReachable: true, protocol: 'http' },
      { id: 't2', label: 'HTTP bloqué : PC2 -> SRV-WEB', fromDeviceId: 'PC2', targetIpOrHost: '172.16.0.10', expectedReachable: false, protocol: 'http' },
    ],
  },

  // 4.9 Panne Sécurité : VTY Telnet seul & RSA manquant
  {
    id: 'lvl4-diag-ssh',
    level: 4,
    orderInLevel: 9,
    title: '4.9 Panne Sécurité : SSH Inactif & Telnet Exposé',
    subtitle: 'Auditer R1 et migrer la gestion VTY vers SSH v2 avec RSA 2048',
    domains: ['Dépannage', 'ACL & Sécurité'],
    difficultyLabel: 'Niveau 4 · Audit Sécurité',
    estimatedMinutes: 7,
    briefing:
      'L’audit de sécurité signale que R1 n’accepte que Telnet en clair et échoue lors des connexions SSH. Auditez la running-config de R1 puis sécurisez SSH v2.',
    createInitialTopology: () => ({
      devices: {
        PC1: makeDevice('PC1', 'PC1', 'pc', 130, 230, 'Station Admin', {
          eth0: { name: 'eth0', ip: '192.168.10.10', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '192.168.10.1' }),
        SW1: makeDevice('SW1', 'SW1', 'switch', 380, 230, 'Switch Admin', {
          f0_1: { name: 'f0/1', shutdown: false, switchportMode: 'access', accessVlan: 1 },
          g0_1: { name: 'g0/1', shutdown: false, switchportMode: 'access', accessVlan: 1 },
        }),
        R1: makeDevice('R1', 'R1', 'router', 630, 230, 'Routeur à sécuriser', {
          g0_0: { name: 'g0/0', ip: '192.168.10.1', mask: '255.255.255.0', shutdown: false },
        }, {
          security: {
            users: [{ username: 'admin', privilege: 15, secret: 'Secur3!' }],
            vtyTransportInput: ['telnet'],
            vtyLoginLocal: false,
          },
        }),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
      ],
    }),
    steps: [
      {
        id: 'diag1',
        title: 'Audit sur R1 : inspecter VTY et paramètres SSH',
        targetDeviceId: 'R1',
        isDiagnosticStep: true,
        instruction: 'Affichez la running-config de R1 pour repérer les failles sur les lignes VTY et SSH.',
        hint: 'show running-config',
        expectedCommands: ['show running-config'],
        expectedDiagnosticKeywords: ['show running-config', 'sh run'],
        stepTokens: ['show', 'running-config'],
        distractorTokens: ['ospf', 'dhcp'],
        diagnosticChoices: [
          {
            id: 'c1',
            label: 'Telnet seul est actif sur line vty, sans domaine, sans clé RSA ni login local / SSH v2',
            isCorrect: true,
            explanation: 'Exact ! Il faut un domaine, des clés RSA, ip ssh version 2, login local et transport input ssh.',
          },
          {
            id: 'c2',
            label: 'Aucun utilisateur local n’existe sur R1',
            isCorrect: false,
            explanation: 'L’utilisateur admin est déjà créé ; il manque le reste de la chaîne SSH.',
          },
        ],
        verifyState: () => ({ passed: true, message: 'Audit SSH validé.' }),
      },
      {
        id: 's1',
        title: 'Activer SSH v2 et verrouiller VTY sur R1',
        targetDeviceId: 'R1',
        instruction: 'Configurez domaine corp.local, RSA 2048, ip ssh version 2, et line vty 0 15 (login local + transport input ssh).',
        hint: 'ip domain-name corp.local → crypto key generate rsa modulus 2048 → ip ssh version 2 → line vty 0 15 → login local → transport input ssh',
        expectedCommands: [
          'configure terminal',
          'ip domain-name corp.local',
          'crypto key generate rsa modulus 2048',
          'ip ssh version 2',
          'line vty 0 15',
          'login local',
          'transport input ssh',
        ],
        stepTokens: [
          'configure', 'terminal', 'ip', 'domain-name', 'corp.local', 'crypto', 'key', 'generate', 'rsa', 'modulus', '2048',
          'ssh', 'version', '2', 'line', 'vty', '0', '15', 'login', 'local', 'transport', 'input',
        ],
        verifyState: (devs) =>
          devs.R1.security.domainName === 'corp.local' &&
          (devs.R1.security.rsaModulus ?? 0) >= 1024 &&
          devs.R1.security.sshVersion === 2 &&
          devs.R1.security.vtyLoginLocal &&
          devs.R1.security.vtyTransportInput?.includes('ssh') &&
          !devs.R1.security.vtyTransportInput?.includes('telnet')
            ? { passed: true, message: 'SSH v2 activé et Telnet désactivé sur R1 !' }
            : { passed: false, message: 'Vérifiez domaine, RSA, SSH v2, login local et transport input ssh.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping gestion : PC1 -> R1', fromDeviceId: 'PC1', targetIpOrHost: '192.168.10.1', expectedReachable: true },
    ],
  },

  // 4.10 Panne Linux : DNS manquant, UFW bloquant 80/tcp & Nginx arrêté
  {
    id: 'lvl4-diag-linux',
    level: 4,
    orderInLevel: 10,
    title: '4.10 Panne Linux : DNS, UFW & Nginx Coupés',
    subtitle: 'Diagnostiquer SRV-WEB et SRV-DNS puis rétablir curl portal.corp',
    domains: ['Dépannage', 'Services Linux & DNS/Web'],
    difficultyLabel: 'Niveau 4 · Diagnostic Linux',
    estimatedMinutes: 8,
    briefing:
      'curl portal.corp depuis PC1 échoue. Inspectez d’abord SRV-WEB (ports en écoute et pare-feu UFW), puis réparez SRV-WEB et l’enregistrement manquant sur SRV-DNS.',
    createInitialTopology: () => ({
      devices: {
        PC1: makeDevice('PC1', 'PC1', 'pc', 80, 230, 'Client HTTP', {
          eth0: { name: 'eth0', ip: '192.168.10.10', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '192.168.10.1' }),
        SW1: makeDevice('SW1', 'SW1', 'switch', 235, 230, 'Switch LAN', {
          f0_1: { name: 'f0/1', shutdown: false, switchportMode: 'access', accessVlan: 1 },
          g0_1: { name: 'g0/1', shutdown: false, switchportMode: 'access', accessVlan: 1 },
        }),
        R1: makeDevice('R1', 'R1', 'router', 410, 230, 'Passerelle', {
          g0_0: { name: 'g0/0', ip: '192.168.10.1', mask: '255.255.255.0', shutdown: false },
          g0_1: { name: 'g0/1', ip: '172.16.10.1', mask: '255.255.255.0', shutdown: false },
        }),
        SW2: makeDevice('SW2', 'SW2', 'switch', 565, 230, 'Switch Serveurs', {
          g0_1: { name: 'g0/1', shutdown: false, switchportMode: 'access', accessVlan: 1 },
          f0_1: { name: 'f0/1', shutdown: false, switchportMode: 'access', accessVlan: 1 },
          f0_2: { name: 'f0/2', shutdown: false, switchportMode: 'access', accessVlan: 1 },
        }),
        SRVDNS: makeDevice('SRVDNS', 'SRV-DNS', 'server', 725, 130, 'Serveur DNS', {
          eth0: { name: 'eth0', ip: '172.16.10.53', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '172.16.10.1', linux: { dnsRecords: {} } }),
        SRVWEB: makeDevice('SRVWEB', 'SRV-WEB', 'server', 725, 330, 'Serveur Web', {
          eth0: { name: 'eth0', ip: '172.16.10.80', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '172.16.10.1', linux: { httpActive: false, httpPort: 80, ufwEnabled: true, firewallRules: [] } }),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l3', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l4', fromDevice: 'SW2', fromInterface: 'f0_1', toDevice: 'SRVDNS', toInterface: 'eth0' },
        { id: 'l5', fromDevice: 'SW2', fromInterface: 'f0_2', toDevice: 'SRVWEB', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 'diag1',
        title: 'Enquête sur SRV-WEB : ports & pare-feu UFW',
        targetDeviceId: 'SRVWEB',
        isDiagnosticStep: true,
        instruction: 'Inspectez les services en écoute et UFW sur SRV-WEB.',
        hint: 'ss -tuln → ufw status',
        expectedCommands: ['ss -tuln', 'ufw status'],
        expectedDiagnosticKeywords: ['ss -tuln', 'ufw status'],
        stepTokens: ['ss', '-tuln', 'ufw', 'status'],
        distractorTokens: ['nginx', 'dns'],
        diagnosticChoices: [
          {
            id: 'c1',
            label: 'Nginx est arrêté, UFW est actif sans règle 80/tcp, et portal.corp manque sur SRV-DNS',
            isCorrect: true,
            explanation: 'Triple panne identifiée : démarrer nginx, ouvrir 80/tcp sur UFW et enregistrer portal.corp dans SRV-DNS.',
          },
          {
            id: 'c2',
            label: 'R1 n’a pas les deux sous-réseaux directement connectés',
            isCorrect: false,
            explanation: 'R1 route déjà 192.168.10.0 et 172.16.10.0.',
          },
        ],
        verifyState: () => ({ passed: true, message: 'Diagnostic Linux validé.' }),
      },
      {
        id: 's1',
        title: 'Démarrer Nginx et ouvrir 80/tcp sur SRV-WEB',
        targetDeviceId: 'SRVWEB',
        instruction: 'Démarrez nginx et autorisez 80/tcp dans UFW sur SRV-WEB.',
        hint: 'systemctl start nginx → ufw allow 80/tcp',
        expectedCommands: ['systemctl start nginx', 'ufw allow 80/tcp'],
        stepTokens: ['systemctl', 'start', 'nginx', 'ufw', 'allow', '80/tcp'],
        verifyState: (devs) =>
          devs.SRVWEB.linux?.httpActive && devs.SRVWEB.linux?.firewallRules?.includes('80/tcp')
            ? { passed: true, message: 'Nginx actif et port 80/tcp ouvert !' }
            : { passed: false, message: 'Vérifiez nginx et ufw allow 80/tcp.' },
      },
      {
        id: 's2',
        title: 'Ajouter portal.corp sur SRV-DNS',
        targetDeviceId: 'SRVDNS',
        instruction: 'Ajoutez l’enregistrement DNS portal.corp -> 172.16.10.80 sur SRV-DNS.',
        hint: 'dns add portal.corp 172.16.10.80',
        expectedCommands: ['dns add portal.corp 172.16.10.80'],
        stepTokens: ['dns', 'add', 'portal.corp', '172.16.10.80'],
        verifyState: (devs) =>
          devs.SRVDNS.linux?.dnsRecords?.['portal.corp'] === '172.16.10.80'
            ? { passed: true, message: 'Enregistrement DNS ajouté !' }
            : { passed: false, message: 'Ajoutez portal.corp -> 172.16.10.80.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'DNS : PC1 résout portal.corp', fromDeviceId: 'PC1', targetIpOrHost: 'portal.corp', expectedReachable: true, protocol: 'dns' },
      { id: 't2', label: 'HTTP : PC1 curl portal.corp', fromDeviceId: 'PC1', targetIpOrHost: 'portal.corp', expectedReachable: true, protocol: 'http' },
    ],
  },

  // 4.11 Panne Backbone 3 Routeurs + Correction OSPF par Ansible
  {
    id: 'lvl4-diag-ansible',
    level: 4,
    orderInLevel: 11,
    title: '4.11 Panne Backbone OSPF + Correction Ansible',
    subtitle: 'Diagnostiquer R2 en Area 5 puis corriger via playbook Ansible',
    domains: ['Dépannage', 'OSPF & Dynamique', 'Automatisation Python/Ansible'],
    difficultyLabel: 'Niveau 4 · Dépannage Automatisé',
    estimatedMinutes: 8,
    briefing:
      'Backbone R1 — R2 — R3 : R2 a été déployé par erreur dans l’Area 5 au lieu de l’Area 0. Diagnostiquez R2 puis corrigez son processus OSPF avec un playbook Ansible depuis AUTO.',
    createInitialTopology: () => ({
      devices: {
        AUTO: makeDevice('AUTO', 'AUTO-CTL', 'automation', 400, 75, 'Contrôleur Ansible', {
          eth0: { name: 'eth0', ip: '10.255.0.10', mask: '255.255.255.0', shutdown: false },
        }),
        PC1: makeDevice('PC1', 'PC1', 'pc', 75, 270, 'Site 1', {
          eth0: { name: 'eth0', ip: '10.1.0.10', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '10.1.0.1' }),
        R1: makeDevice('R1', 'R1', 'router', 225, 270, 'Routeur 1', {
          g0_0: { name: 'g0/0', ip: '10.1.0.1', mask: '255.255.255.0', shutdown: false },
          g0_1: { name: 'g0/1', ip: '10.0.12.1', mask: '255.255.255.252', shutdown: false },
        }, {
          ospf: {
            processId: 1,
            networks: [
              { network: '10.1.0.0', wildcard: '0.0.0.255', area: 0 },
              { network: '10.0.12.0', wildcard: '0.0.0.3', area: 0 },
            ],
            passiveInterfaces: [],
          },
        }),
        R2: makeDevice('R2', 'R2', 'router', 400, 270, 'Routeur 2 (Area 5)', {
          g0_1: { name: 'g0/1', ip: '10.0.12.2', mask: '255.255.255.252', shutdown: false },
          g0_2: { name: 'g0/2', ip: '10.0.23.1', mask: '255.255.255.252', shutdown: false },
        }, {
          ospf: {
            processId: 1,
            networks: [
              { network: '10.0.12.0', wildcard: '0.0.0.3', area: 5 },
              { network: '10.0.23.0', wildcard: '0.0.0.3', area: 5 },
            ],
            passiveInterfaces: [],
          },
        }),
        R3: makeDevice('R3', 'R3', 'router', 575, 270, 'Routeur 3', {
          g0_1: { name: 'g0/1', ip: '10.0.23.2', mask: '255.255.255.252', shutdown: false },
          g0_0: { name: 'g0/0', ip: '10.3.0.1', mask: '255.255.255.0', shutdown: false },
        }, {
          ospf: {
            processId: 1,
            networks: [
              { network: '10.0.23.0', wildcard: '0.0.0.3', area: 0 },
              { network: '10.3.0.0', wildcard: '0.0.0.255', area: 0 },
            ],
            passiveInterfaces: [],
          },
        }),
        PC2: makeDevice('PC2', 'PC2', 'pc', 725, 270, 'Site 3', {
          eth0: { name: 'eth0', ip: '10.3.0.10', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '10.3.0.1' }),
      },
      links: [
        { id: 'l1', fromDevice: 'AUTO', fromInterface: 'eth0', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l2', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l3', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l4', fromDevice: 'R2', fromInterface: 'g0_2', toDevice: 'R3', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'R3', fromInterface: 'g0_0', toDevice: 'PC2', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 'diag1',
        title: 'Enquête sur R2 : inspecter le protocole OSPF',
        targetDeviceId: 'R2',
        isDiagnosticStep: true,
        instruction: 'Exécutez show ip protocols sur R2 pour découvrir dans quelle Area il annonce ses réseaux.',
        hint: 'show ip protocols',
        expectedCommands: ['show ip protocols'],
        expectedDiagnosticKeywords: ['show ip protocols', 'show ip ospf neighbor'],
        stepTokens: ['show', 'ip', 'protocols', 'ospf', 'neighbor'],
        distractorTokens: ['vlan', 'nat'],
        diagnosticChoices: [
          {
            id: 'c1',
            label: 'R2 annonce 10.0.12.0 et 10.0.23.0 en Area 5 alors que R1 et R3 sont en Area 0',
            isCorrect: true,
            explanation: 'Exact ! Il faut basculer les deux réseaux de R2 vers area 0 via Ansible.',
          },
          {
            id: 'c2',
            label: 'Les masques /30 sont erronés entre R1, R2 et R3',
            isCorrect: false,
            explanation: 'Les interfaces /30 sont bien configurées et up.',
          },
        ],
        verifyState: () => ({ passed: true, message: 'Diagnostic Area 5 validé.' }),
      },
      {
        id: 's1',
        title: 'Déployer le correctif OSPF Area 0 sur R2 via Ansible',
        targetDeviceId: 'AUTO',
        scriptKind: 'ansible',
        instruction: 'Assemblez le playbook Ansible pour migrer R2 en Area 0 puis cliquez « Exécuter le script ».',
        hint: '- hosts: R2 → tasks: → cisco.ios.ios_config: → parents: router ospf 1 → lines: ...',
        expectedCommands: [
          '- hosts: R2',
          'tasks:',
          '  - name: Fix OSPF Area 0',
          '    cisco.ios.ios_config:',
          '      parents: router ospf 1',
          '      lines: ["network 10.0.12.0 0.0.0.3 area 0", "network 10.0.23.0 0.0.0.3 area 0"]',
        ],
        stepTokens: [
          '- hosts: R2',
          'tasks:',
          '  - name: Fix OSPF Area 0',
          '    cisco.ios.ios_config:',
          '      parents: router ospf 1',
          '      lines: ["network 10.0.12.0 0.0.0.3 area 0", "network 10.0.23.0 0.0.0.3 area 0"]',
        ],
        verifyState: (devs) =>
          devs.R2.ospf?.networks.some((n) => n.network === '10.0.12.0' && n.area === 0) &&
          devs.R2.ospf?.networks.some((n) => n.network === '10.0.23.0' && n.area === 0)
            ? { passed: true, message: 'Correctif Ansible OSPF appliqué sur R2 !' }
            : { passed: false, message: 'Exécutez le playbook Ansible pour passer R2 en Area 0.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping OSPF : PC1 -> PC2', fromDeviceId: 'PC1', targetIpOrHost: '10.3.0.10', expectedReachable: true },
    ],
  },

  // 4.12 Incident Majeur Multi-Couches (3 Switches · 3 Routeurs · 2 Serveurs)
  {
    id: 'lvl4-diag-major-incident',
    level: 4,
    orderInLevel: 12,
    title: '4.12 Incident Majeur Multi-Couches (10 Équipements)',
    subtitle: '3 Switches · 3 Routeurs · 2 PC · 2 Serveurs — diagnostiquer et réparer L2, L3 et Nginx',
    domains: ['Dépannage', 'VLAN & Trunking', 'OSPF & Dynamique', 'Services Linux & DNS/Web'],
    difficultyLabel: 'Niveau 4 · Incident Majeur',
    estimatedMinutes: 12,
    briefing:
      'Panne générale sur le datacenter (10 équipements) : PC1 (VLAN 10) ne charge pas le portail app.corp sur SRV-WEB. Enquêtez sur R2 puis réparez 3 pannes : trunk SW1, lien R2 g0/1, et service Nginx sur SRV-WEB.',
    createInitialTopology: () => ({
      devices: {
        PC1: makeDevice('PC1', 'PC1', 'pc', 60, 140, 'Client VLAN 10', {
          eth0: { name: 'eth0', ip: '10.10.0.10', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '10.10.0.1' }),
        PC2: makeDevice('PC2', 'PC2', 'pc', 60, 320, 'Client VLAN 20', {
          eth0: { name: 'eth0', ip: '10.20.0.10', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '10.20.0.1' }),
        SW1: makeDevice('SW1', 'SW1', 'switch', 175, 230, 'Switch Accès', {
          f0_1: { name: 'f0/1', shutdown: false, switchportMode: 'access', accessVlan: 10 },
          f0_2: { name: 'f0/2', shutdown: false, switchportMode: 'access', accessVlan: 20 },
          g0_1: { name: 'g0/1', shutdown: false, switchportMode: 'trunk', trunkNativeVlan: 1, trunkAllowedVlans: [20] },
        }, { vlans: { 1: 'default', 10: 'CORP', 20: 'DEV' } }),
        SW2: makeDevice('SW2', 'SW2', 'switch', 280, 230, 'Switch Agrég.', {
          g0_1: { name: 'g0/1', shutdown: false, switchportMode: 'trunk', trunkNativeVlan: 1, trunkAllowedVlans: [10, 20] },
          g0_2: { name: 'g0/2', shutdown: false, switchportMode: 'trunk', trunkNativeVlan: 1, trunkAllowedVlans: [10, 20] },
        }, { vlans: { 1: 'default', 10: 'CORP', 20: 'DEV' } }),
        R1: makeDevice('R1', 'R1', 'router', 385, 230, 'ROAS + OSPF', {
          g0_0: { name: 'g0/0', shutdown: false },
          'g0/0.10': { name: 'g0/0.10', encapsulationDot1Q: 10, ip: '10.10.0.1', mask: '255.255.255.0', shutdown: false },
          'g0/0.20': { name: 'g0/0.20', encapsulationDot1Q: 20, ip: '10.20.0.1', mask: '255.255.255.0', shutdown: false },
          g0_1: { name: 'g0/1', ip: '10.0.12.1', mask: '255.255.255.252', shutdown: false },
        }, {
          ospf: {
            processId: 1,
            networks: [
              { network: '10.10.0.0', wildcard: '0.0.0.255', area: 0 },
              { network: '10.20.0.0', wildcard: '0.0.0.255', area: 0 },
              { network: '10.0.12.0', wildcard: '0.0.0.3', area: 0 },
            ],
            passiveInterfaces: [],
          },
        }),
        R2: makeDevice('R2', 'R2', 'router', 490, 230, 'Core R2', {
          g0_0: { name: 'g0/0', ip: '10.0.12.2', mask: '255.255.255.252', shutdown: false },
          g0_1: { name: 'g0/1', ip: '10.0.23.1', mask: '255.255.255.252', shutdown: true },
        }, {
          ospf: {
            processId: 1,
            networks: [
              { network: '10.0.12.0', wildcard: '0.0.0.3', area: 0 },
              { network: '10.0.23.0', wildcard: '0.0.0.3', area: 0 },
            ],
            passiveInterfaces: [],
          },
        }),
        R3: makeDevice('R3', 'R3', 'router', 595, 230, 'DC Router R3', {
          g0_1: { name: 'g0/1', ip: '10.0.23.2', mask: '255.255.255.252', shutdown: false },
          g0_0: { name: 'g0/0', ip: '172.20.0.1', mask: '255.255.255.0', shutdown: false },
        }, {
          ospf: {
            processId: 1,
            networks: [
              { network: '10.0.23.0', wildcard: '0.0.0.3', area: 0 },
              { network: '172.20.0.0', wildcard: '0.0.0.255', area: 0 },
            ],
            passiveInterfaces: [],
          },
        }),
        SW3: makeDevice('SW3', 'SW3', 'switch', 685, 230, 'Switch DC', {
          g0_1: { name: 'g0/1', shutdown: false, switchportMode: 'access', accessVlan: 1 },
          f0_1: { name: 'f0/1', shutdown: false, switchportMode: 'access', accessVlan: 1 },
          f0_2: { name: 'f0/2', shutdown: false, switchportMode: 'access', accessVlan: 1 },
        }),
        SRVDNS: makeDevice('SRVDNS', 'SRV-DNS', 'server', 765, 130, 'DNS Corp', {
          eth0: { name: 'eth0', ip: '172.20.0.53', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '172.20.0.1', linux: { dnsRecords: { 'app.corp': '172.20.0.80' } } }),
        SRVWEB: makeDevice('SRVWEB', 'SRV-WEB', 'server', 765, 330, 'App Web', {
          eth0: { name: 'eth0', ip: '172.20.0.80', mask: '255.255.255.0', shutdown: false },
        }, { defaultGateway: '172.20.0.1', linux: { httpActive: false, httpPort: 80 } }),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l4', fromDevice: 'SW2', fromInterface: 'g0_2', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l5', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_0' },
        { id: 'l6', fromDevice: 'R2', fromInterface: 'g0_1', toDevice: 'R3', toInterface: 'g0_1' },
        { id: 'l7', fromDevice: 'R3', fromInterface: 'g0_0', toDevice: 'SW3', toInterface: 'g0_1' },
        { id: 'l8', fromDevice: 'SW3', fromInterface: 'f0_1', toDevice: 'SRVDNS', toInterface: 'eth0' },
        { id: 'l9', fromDevice: 'SW3', fromInterface: 'f0_2', toDevice: 'SRVWEB', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 'diag1',
        title: 'Enquête sur R2 : contrôler l’état des liens',
        targetDeviceId: 'R2',
        isDiagnosticStep: true,
        instruction: 'Lancez show ip interface brief sur R2 pour vérifier le cœur de réseau.',
        hint: 'show ip interface brief',
        expectedCommands: ['show ip interface brief'],
        expectedDiagnosticKeywords: ['show ip interface brief', 'sh ip int br'],
        stepTokens: ['show', 'ip', 'interface', 'brief'],
        distractorTokens: ['dhcp', 'nat'],
        diagnosticChoices: [
          {
            id: 'c1',
            label: 'R2 g0/1 est down, SW1 g0/1 exclut le VLAN 10, et Nginx est arrêté sur SRV-WEB',
            isCorrect: true,
            explanation: 'Diagnostic complet : 3 pannes simultanées (L2 SW1, L3 R2, Applicatif SRV-WEB).',
          },
          {
            id: 'c2',
            label: 'SRV-DNS ne connaît pas app.corp',
            isCorrect: false,
            explanation: 'app.corp -> 172.20.0.80 est déjà enregistré sur SRV-DNS.',
          },
        ],
        verifyState: () => ({ passed: true, message: 'Incident multi-couches diagnostiqué.' }),
      },
      {
        id: 's1',
        title: 'Autoriser VLAN 10 et 20 sur SW1 g0/1',
        targetDeviceId: 'SW1',
        instruction: 'Autorisez les VLANs 10 et 20 sur SW1 g0/1.',
        hint: 'configure terminal → interface g0/1 → switchport trunk allowed vlan 10,20',
        expectedCommands: ['configure terminal', 'interface g0/1', 'switchport trunk allowed vlan 10,20'],
        stepTokens: ['configure', 'terminal', 'interface', 'g0/1', 'switchport', 'trunk', 'allowed', 'vlan', '10,20'],
        verifyState: (devs) =>
          devs.SW1.interfaces.g0_1?.trunkAllowedVlans?.includes(10)
            ? { passed: true, message: 'VLAN 10 débloqué sur SW1.' }
            : { passed: false, message: 'Autorisez VLAN 10,20 sur SW1 g0/1.' },
      },
      {
        id: 's2',
        title: 'Réactiver g0/1 sur R2',
        targetDeviceId: 'R2',
        instruction: 'Levez le shutdown sur R2 g0/1.',
        hint: 'configure terminal → interface g0/1 → no shutdown',
        expectedCommands: ['configure terminal', 'interface g0/1', 'no shutdown'],
        stepTokens: ['configure', 'terminal', 'interface', 'g0/1', 'no', 'shutdown'],
        verifyState: (devs) =>
          !devs.R2.interfaces.g0_1?.shutdown
            ? { passed: true, message: 'Lien R2-R3 rétabli.' }
            : { passed: false, message: 'R2 g0/1 est encore down.' },
      },
      {
        id: 's3',
        title: 'Redémarrer Nginx sur SRV-WEB',
        targetDeviceId: 'SRVWEB',
        instruction: 'Démarrez le service nginx sur SRV-WEB.',
        hint: 'systemctl start nginx',
        expectedCommands: ['systemctl start nginx'],
        stepTokens: ['systemctl', 'start', 'nginx'],
        verifyState: (devs) =>
          devs.SRVWEB.linux?.httpActive
            ? { passed: true, message: 'Incident majeur résolu !' }
            : { passed: false, message: 'Nginx doit être actif sur SRV-WEB.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTP PC1 (VLAN 10) -> app.corp', fromDeviceId: 'PC1', targetIpOrHost: 'app.corp', expectedReachable: true, protocol: 'http' },
      { id: 't2', label: 'HTTP PC2 (VLAN 20) -> app.corp', fromDeviceId: 'PC2', targetIpOrHost: 'app.corp', expectedReachable: true, protocol: 'http' },
    ],
  },
];
