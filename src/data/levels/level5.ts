import { Scenario } from '../../types/network';
import { blankPc, blankRouter, blankServer, blankSwitch, makeDevice } from './helpers';

export const LEVEL5_SCENARIOS: Scenario[] = [
  // 5.1 Netmiko : VLANs & Trunks sur 3 Switches (de 0)
  {
    id: 'lvl5-netmiko-vlans',
    level: 5,
    orderInLevel: 1,
    title: '5.1 Netmiko : VLANs & Trunks 3 Switches (de 0)',
    subtitle: 'Déployer VLANs 10/20/30 et trunks sur SW1, SW2, SW3 via Python Netmiko',
    domains: ['Automatisation Python/Ansible', 'VLAN & Trunking'],
    difficultyLabel: 'Niveau 5 · Automatisation Python',
    estimatedMinutes: 8,
    briefing:
      'Les 3 switches (SW1, SW2, SW3) et les 2 PC partent de zéro. Assemblez le script Python Netmiko pour créer les VLANs et trunks sur les 3 switches, puis raccordez PC1 et PC2.',
    createInitialTopology: () => ({
      devices: {
        AUTO: makeDevice('AUTO', 'AUTO-CTL', 'automation', 400, 75, 'Contrôleur Python', {
          eth0: { name: 'eth0', ip: '10.255.0.10', mask: '255.255.255.0', shutdown: false },
        }),
        PC1: blankPc('PC1', 'PC1', 80, 275),
        SW1: blankSwitch('SW1', 'SW1', 230, 275, 'Switch Accès A', ['f0/1', 'g0/1']),
        SW2: blankSwitch('SW2', 'SW2', 400, 275, 'Switch Cœur', ['g0/1', 'g0/2']),
        SW3: blankSwitch('SW3', 'SW3', 570, 275, 'Switch Accès B', ['g0/1', 'f0/1']),
        PC2: blankPc('PC2', 'PC2', 720, 275),
      },
      links: [
        { id: 'l1', fromDevice: 'AUTO', fromInterface: 'eth0', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l2', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l4', fromDevice: 'SW2', fromInterface: 'g0_2', toDevice: 'SW3', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'SW3', fromInterface: 'f0_1', toDevice: 'PC2', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Déployer VLAN 10/20/30 et trunks sur 3 switches via Netmiko',
        targetDeviceId: 'AUTO',
        scriptKind: 'python-netmiko',
        instruction: 'Assemblez le script Netmiko ciblant SW1, SW2 et SW3 pour créer VLAN 10 (DATA), 20 (VOIX), 30 (ADMIN) et activer le trunk sur g0/1 et g0/2.',
        hint: 'from netmiko → # target: switches → for sw → ConnectHandler → send_config_set → disconnect',
        expectedCommands: [
          'from netmiko import ConnectHandler',
          '# target: switches',
          'for sw in ["SW1", "SW2", "SW3"]:',
          '  conn = ConnectHandler(**sw)',
          '  conn.send_config_set(["vlan 10", "name DATA", "vlan 20", "name VOIX", "vlan 30", "name ADMIN", "interface g0/1", "switchport mode trunk", "interface g0/2", "switchport mode trunk"])',
          '  conn.disconnect()',
        ],
        stepTokens: [
          'from netmiko import ConnectHandler',
          '# target: switches',
          'for sw in ["SW1", "SW2", "SW3"]:',
          '  conn = ConnectHandler(**sw)',
          '  conn.send_config_set(["vlan 10", "name DATA", "vlan 20", "name VOIX", "vlan 30", "name ADMIN", "interface g0/1", "switchport mode trunk", "interface g0/2", "switchport mode trunk"])',
          '  conn.disconnect()',
        ],
        verifyState: (devs) =>
          devs.SW1.vlans[10] === 'DATA' &&
          devs.SW2.vlans[20] === 'VOIX' &&
          devs.SW3.vlans[30] === 'ADMIN' &&
          devs.SW1.interfaces.g0_1?.switchportMode === 'trunk' &&
          devs.SW2.interfaces.g0_2?.switchportMode === 'trunk'
            ? { passed: true, message: 'VLANs et trunks déployés sur les 3 switches !' }
            : { passed: false, message: 'Exécutez le script Netmiko sur SW1, SW2 et SW3.' },
      },
      {
        id: 's2',
        title: 'Affecter f0/1 au VLAN 10 sur SW1 et SW3',
        targetDeviceId: 'AUTO',
        scriptKind: 'python-netmiko',
        instruction: 'Déployez le port d’accès f0/1 en VLAN 10 sur SW1 et SW3 via Netmiko.',
        hint: '# target: SW1,SW3 → send_config_set(["interface f0/1", "switchport mode access", "switchport access vlan 10"])',
        expectedCommands: [
          '# target: SW1,SW3',
          'conn = ConnectHandler(**sw)',
          'conn.send_config_set(["interface f0/1", "switchport mode access", "switchport access vlan 10"])',
        ],
        stepTokens: [
          '# target: SW1,SW3',
          'conn = ConnectHandler(**sw)',
          'conn.send_config_set(["interface f0/1", "switchport mode access", "switchport access vlan 10"])',
        ],
        verifyState: (devs) =>
          devs.SW1.interfaces.f0_1?.accessVlan === 10 && devs.SW3.interfaces.f0_1?.accessVlan === 10
            ? { passed: true, message: 'Ports d’accès f0/1 passés en VLAN 10.' }
            : { passed: false, message: 'Configurez f0/1 en VLAN 10 sur SW1 et SW3.' },
      },
      {
        id: 's3',
        title: 'Adresser PC1 (10.10.0.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez l’adresse 10.10.0.10/24 sur PC1.',
        hint: 'ip addr add 10.10.0.10/24 dev eth0',
        expectedCommands: ['ip addr add 10.10.0.10/24 dev eth0'],
        stepTokens: ['ip', 'addr', 'add', '10.10.0.10/24', 'dev', 'eth0'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '10.10.0.10'
            ? { passed: true, message: 'PC1 configuré.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's4',
        title: 'Adresser PC2 (10.10.0.20/24)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez l’adresse 10.10.0.20/24 sur PC2.',
        hint: 'ip addr add 10.10.0.20/24 dev eth0',
        expectedCommands: ['ip addr add 10.10.0.20/24 dev eth0'],
        stepTokens: ['ip', 'addr', 'add', '10.10.0.20/24', 'dev', 'eth0'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '10.10.0.20'
            ? { passed: true, message: 'PC2 configuré.' }
            : { passed: false, message: 'Configurez PC2.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping L2 VLAN 10 (3 switches) : PC1 -> PC2', fromDeviceId: 'PC1', targetIpOrHost: '10.10.0.20', expectedReachable: true },
    ],
  },

  // 5.2 Netmiko : Durcissement & Activation Interfaces Multi-Équipements (de 0)
  {
    id: 'lvl5-netmiko-audit',
    level: 5,
    orderInLevel: 2,
    title: '5.2 Netmiko : Durcissement & Liens Multi-Nœuds (de 0)',
    subtitle: 'Sécuriser SW1, SW2, R1 et R2 puis configurer le lien IP par Python',
    domains: ['Automatisation Python/Ansible', 'ACL & Sécurité', 'Bases CLI & Adressage'],
    difficultyLabel: 'Niveau 5 · Netmiko Multi-Cibles',
    estimatedMinutes: 7,
    briefing:
      'SW1, SW2, R1 et R2 sont vierges. Utilisez Netmiko pour déployer la politique de sécurité globale sur les 4 nœuds, puis montez l’interconnexion R1—R2.',
    createInitialTopology: () => ({
      devices: {
        AUTO: makeDevice('AUTO', 'AUTO-CTL', 'automation', 400, 75, 'Contrôleur Python', {
          eth0: { name: 'eth0', ip: '10.255.0.10', mask: '255.255.255.0', shutdown: false },
        }),
        SW1: blankSwitch('SW1', 'SW1', 120, 275, 'Switch 1', ['f0/1', 'g0/1']),
        R1: blankRouter('R1', 'R1', 310, 275, 'Routeur 1', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 500, 275, 'Routeur 2', ['g0/1', 'g0/0']),
        SW2: blankSwitch('SW2', 'SW2', 680, 275, 'Switch 2', ['g0/1', 'f0/1']),
      },
      links: [
        { id: 'l1', fromDevice: 'AUTO', fromInterface: 'eth0', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l2', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l3', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l4', fromDevice: 'R2', fromInterface: 'g0_0', toDevice: 'SW2', toInterface: 'g0_1' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Durcir les 4 équipements IOS via Netmiko',
        targetDeviceId: 'AUTO',
        scriptKind: 'python-netmiko',
        instruction: 'Déployez enable secret SecNet26, service password-encryption et no ip domain-lookup sur all.',
        hint: '# target: all → send_config_set(["enable secret SecNet26", "service password-encryption", "no ip domain-lookup"])',
        expectedCommands: [
          'from netmiko import ConnectHandler',
          '# target: all',
          'conn.send_config_set(["enable secret SecNet26", "service password-encryption", "no ip domain-lookup"])',
          'conn.disconnect()',
        ],
        stepTokens: [
          'from netmiko import ConnectHandler',
          '# target: all',
          'conn.send_config_set(["enable secret SecNet26", "service password-encryption", "no ip domain-lookup"])',
          'conn.disconnect()',
        ],
        verifyState: (devs) =>
          devs.SW1.security.enableSecret === 'SecNet26' &&
          devs.R1.security.enableSecret === 'SecNet26' &&
          devs.R2.security.noIpDomainLookup &&
          devs.SW2.security.servicePasswordEncryption
            ? { passed: true, message: 'Durcissement appliqué aux 4 équipements !' }
            : { passed: false, message: 'Exécutez le script Netmiko sur all.' },
      },
      {
        id: 's2',
        title: 'Configurer R1 et R2 g0/1 via Netmiko',
        targetDeviceId: 'AUTO',
        scriptKind: 'python-netmiko',
        instruction: 'Configurez R1 g0/1 (10.0.12.1/30) et R2 g0/1 (10.0.12.2/30) dans le même script Netmiko.',
        hint: '# target: R1 puis # target: R2',
        expectedCommands: [
          '# target: R1',
          'conn.send_config_set(["interface g0/1", "ip address 10.0.12.1 255.255.255.252", "no shutdown"])',
          '# target: R2',
          'conn.send_config_set(["interface g0/1", "ip address 10.0.12.2 255.255.255.252", "no shutdown"])',
        ],
        stepTokens: [
          '# target: R1',
          'conn.send_config_set(["interface g0/1", "ip address 10.0.12.1 255.255.255.252", "no shutdown"])',
          '# target: R2',
          'conn.send_config_set(["interface g0/1", "ip address 10.0.12.2 255.255.255.252", "no shutdown"])',
        ],
        verifyState: (devs) =>
          devs.R1.interfaces.g0_1?.ip === '10.0.12.1' &&
          !devs.R1.interfaces.g0_1?.shutdown &&
          devs.R2.interfaces.g0_1?.ip === '10.0.12.2' &&
          !devs.R2.interfaces.g0_1?.shutdown
            ? { passed: true, message: 'Interconnexion R1-R2 active !' }
            : { passed: false, message: 'Configurez R1 et R2 g0/1.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping WAN : R1 -> R2', fromDeviceId: 'R1', targetIpOrHost: '10.0.12.2', expectedReachable: true },
    ],
  },

  // 5.3 Ansible : Routage Statique R1 & R2 + PCs (de 0)
  {
    id: 'lvl5-ansible-static',
    level: 5,
    orderInLevel: 3,
    title: '5.3 Ansible : Routage Statique R1 & R2 (de 0)',
    subtitle: 'Configurer PC1, PC2 et déployer interfaces + routes statiques via Ansible',
    domains: ['Automatisation Python/Ansible', 'Routage Statique'],
    difficultyLabel: 'Niveau 5 · Ansible YAML',
    estimatedMinutes: 8,
    briefing:
      'Tout part de zéro : configurez PC1 et PC2, puis exécutez un playbook Ansible multi-hôtes pour configurer les interfaces et routes statiques sur R1 et R2.',
    createInitialTopology: () => ({
      devices: {
        AUTO: makeDevice('AUTO', 'AUTO-CTL', 'automation', 400, 75, 'Contrôleur Ansible', {
          eth0: { name: 'eth0', ip: '10.255.0.10', mask: '255.255.255.0', shutdown: false },
        }),
        PC1: blankPc('PC1', 'PC1', 100, 275),
        R1: blankRouter('R1', 'R1', 290, 275, 'Site 1', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 510, 275, 'Site 2', ['g0/1', 'g0/0']),
        PC2: blankPc('PC2', 'PC2', 700, 275),
      },
      links: [
        { id: 'l1', fromDevice: 'AUTO', fromInterface: 'eth0', toDevice: 'R1', toInterface: 'g0_1' },
        { id: 'l2', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l3', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l4', fromDevice: 'R2', fromInterface: 'g0_0', toDevice: 'PC2', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer PC1 (10.10.0.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez PC1 : 10.10.0.10/24 et passerelle 10.10.0.1.',
        hint: 'ip addr add 10.10.0.10/24 dev eth0 → ip route add default via 10.10.0.1',
        expectedCommands: ['ip addr add 10.10.0.10/24 dev eth0', 'ip route add default via 10.10.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.10.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.0.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '10.10.0.10' && devs.PC1.defaultGateway === '10.10.0.1'
            ? { passed: true, message: 'PC1 prêt.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'Configurer PC2 (10.20.0.10/24)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez PC2 : 10.20.0.10/24 et passerelle 10.20.0.1.',
        hint: 'ip addr add 10.20.0.10/24 dev eth0 → ip route add default via 10.20.0.1',
        expectedCommands: ['ip addr add 10.20.0.10/24 dev eth0', 'ip route add default via 10.20.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.20.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.20.0.1'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '10.20.0.10' && devs.PC2.defaultGateway === '10.20.0.1'
            ? { passed: true, message: 'PC2 prêt.' }
            : { passed: false, message: 'Configurez PC2.' },
      },
      {
        id: 's3',
        title: 'Playbook Ansible : Interfaces & Routes Statiques R1/R2',
        targetDeviceId: 'AUTO',
        scriptKind: 'ansible',
        instruction: 'Assemblez le playbook Ansible à 2 blocs (- hosts: R1 puis - hosts: R2) et exécutez-le.',
        hint: '- hosts: R1 → lines R1 → - hosts: R2 → lines R2',
        expectedCommands: [
          '- hosts: R1',
          '  cisco.ios.ios_config:',
          '    lines: ["interface g0/0", "ip address 10.10.0.1 255.255.255.0", "no shutdown", "interface g0/1", "ip address 10.0.12.1 255.255.255.252", "no shutdown", "ip route 10.20.0.0 255.255.255.0 10.0.12.2"]',
          '- hosts: R2',
          '    lines: ["interface g0/0", "ip address 10.20.0.1 255.255.255.0", "no shutdown", "interface g0/1", "ip address 10.0.12.2 255.255.255.252", "no shutdown", "ip route 10.10.0.0 255.255.255.0 10.0.12.1"]',
        ],
        stepTokens: [
          '- hosts: R1',
          '  cisco.ios.ios_config:',
          '    lines: ["interface g0/0", "ip address 10.10.0.1 255.255.255.0", "no shutdown", "interface g0/1", "ip address 10.0.12.1 255.255.255.252", "no shutdown", "ip route 10.20.0.0 255.255.255.0 10.0.12.2"]',
          '- hosts: R2',
          '    lines: ["interface g0/0", "ip address 10.20.0.1 255.255.255.0", "no shutdown", "interface g0/1", "ip address 10.0.12.2 255.255.255.252", "no shutdown", "ip route 10.10.0.0 255.255.255.0 10.0.12.1"]',
        ],
        verifyState: (devs) =>
          devs.R1.staticRoutes.some((r) => r.network === '10.20.0.0' && r.nextHop === '10.0.12.2') &&
          devs.R2.staticRoutes.some((r) => r.network === '10.10.0.0' && r.nextHop === '10.0.12.1')
            ? { passed: true, message: 'R1 et R2 configurés via Ansible !' }
            : { passed: false, message: 'Exécutez le playbook Ansible complet.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping Statique Ansible : PC1 -> PC2', fromDeviceId: 'PC1', targetIpOrHost: '10.20.0.10', expectedReachable: true },
    ],
  },

  // 5.4 Ansible : Backbone OSPF 3 Routeurs (de 0)
  {
    id: 'lvl5-ansible-ospf',
    level: 5,
    orderInLevel: 4,
    title: '5.4 Ansible : Backbone OSPF 3 Routeurs (de 0)',
    subtitle: 'Configurer PC1, PC2 et déployer OSPF Aire 0 sur R1, R2, R3',
    domains: ['Automatisation Python/Ansible', 'OSPF & Dynamique'],
    difficultyLabel: 'Niveau 5 · Ansible OSPF',
    estimatedMinutes: 9,
    briefing:
      'Backbone à 3 routeurs (R1, R2, R3) et 2 PC entièrement vierges. Configurez PC1/PC2, déployez les interfaces par Ansible puis activez OSPF Aire 0 sur la flotte.',
    createInitialTopology: () => ({
      devices: {
        AUTO: makeDevice('AUTO', 'AUTO-CTL', 'automation', 400, 75, 'Contrôleur Ansible', {
          eth0: { name: 'eth0', ip: '10.255.0.10', mask: '255.255.255.0', shutdown: false },
        }),
        PC1: blankPc('PC1', 'PC1', 75, 275),
        R1: blankRouter('R1', 'R1', 225, 275, 'Site 1', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 400, 275, 'Core R2', ['g0/1', 'g0/2']),
        R3: blankRouter('R3', 'R3', 575, 275, 'Site 3', ['g0/1', 'g0/0']),
        PC2: blankPc('PC2', 'PC2', 725, 275),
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
        id: 's1',
        title: 'Configurer PC1 (10.1.0.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez PC1 : 10.1.0.10/24 et GW 10.1.0.1.',
        hint: 'ip addr add 10.1.0.10/24 dev eth0 → ip route add default via 10.1.0.1',
        expectedCommands: ['ip addr add 10.1.0.10/24 dev eth0', 'ip route add default via 10.1.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.1.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.1.0.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '10.1.0.10' && devs.PC1.defaultGateway === '10.1.0.1'
            ? { passed: true, message: 'PC1 OK.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'Configurer PC2 (10.3.0.10/24)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez PC2 : 10.3.0.10/24 et GW 10.3.0.1.',
        hint: 'ip addr add 10.3.0.10/24 dev eth0 → ip route add default via 10.3.0.1',
        expectedCommands: ['ip addr add 10.3.0.10/24 dev eth0', 'ip route add default via 10.3.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.3.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.3.0.1'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '10.3.0.10' && devs.PC2.defaultGateway === '10.3.0.1'
            ? { passed: true, message: 'PC2 OK.' }
            : { passed: false, message: 'Configurez PC2.' },
      },
      {
        id: 's3',
        title: 'Playbook Ansible : Adresser R1, R2 et R3',
        targetDeviceId: 'AUTO',
        scriptKind: 'ansible',
        instruction: 'Déployez les adresses IP et no shutdown sur R1, R2 et R3 via Ansible.',
        hint: '- hosts: R1 → - hosts: R2 → - hosts: R3',
        expectedCommands: [
          '- hosts: R1',
          '  lines: ["interface g0/0", "ip address 10.1.0.1 255.255.255.0", "no shutdown", "interface g0/1", "ip address 10.0.12.1 255.255.255.252", "no shutdown"]',
          '- hosts: R2',
          '  lines: ["interface g0/1", "ip address 10.0.12.2 255.255.255.252", "no shutdown", "interface g0/2", "ip address 10.0.23.1 255.255.255.252", "no shutdown"]',
          '- hosts: R3',
          '  lines: ["interface g0/1", "ip address 10.0.23.2 255.255.255.252", "no shutdown", "interface g0/0", "ip address 10.3.0.1 255.255.255.0", "no shutdown"]',
        ],
        stepTokens: [
          '- hosts: R1',
          '  lines: ["interface g0/0", "ip address 10.1.0.1 255.255.255.0", "no shutdown", "interface g0/1", "ip address 10.0.12.1 255.255.255.252", "no shutdown"]',
          '- hosts: R2',
          '  lines: ["interface g0/1", "ip address 10.0.12.2 255.255.255.252", "no shutdown", "interface g0/2", "ip address 10.0.23.1 255.255.255.252", "no shutdown"]',
          '- hosts: R3',
          '  lines: ["interface g0/1", "ip address 10.0.23.2 255.255.255.252", "no shutdown", "interface g0/0", "ip address 10.3.0.1 255.255.255.0", "no shutdown"]',
        ],
        verifyState: (devs) =>
          devs.R1.interfaces.g0_1?.ip === '10.0.12.1' &&
          devs.R2.interfaces.g0_2?.ip === '10.0.23.1' &&
          devs.R3.interfaces.g0_0?.ip === '10.3.0.1'
            ? { passed: true, message: 'Interfaces R1, R2 et R3 montées !' }
            : { passed: false, message: 'Exécutez le playbook d’adressage R1/R2/R3.' },
      },
      {
        id: 's4',
        title: 'Playbook Ansible : Déployer OSPF Aire 0 sur routers',
        targetDeviceId: 'AUTO',
        scriptKind: 'ansible',
        instruction: 'Assemblez le playbook OSPF Aire 0 ciblant le groupe routers.',
        hint: '- hosts: routers → cisco.ios.ios_config: → parents: router ospf 1 → lines OSPF',
        expectedCommands: [
          '- hosts: routers',
          'cisco.ios.ios_config:',
          '  parents: router ospf 1',
          '  lines: ["network 10.1.0.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0", "network 10.0.23.0 0.0.0.3 area 0", "network 10.3.0.0 0.0.0.255 area 0"]',
        ],
        stepTokens: [
          '- hosts: routers',
          'cisco.ios.ios_config:',
          '  parents: router ospf 1',
          '  lines: ["network 10.1.0.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0", "network 10.0.23.0 0.0.0.3 area 0", "network 10.3.0.0 0.0.0.255 area 0"]',
        ],
        verifyState: (devs) =>
          (devs.R1.ospf?.networks.length ?? 0) >= 2 &&
          (devs.R2.ospf?.networks.length ?? 0) >= 2 &&
          (devs.R3.ospf?.networks.length ?? 0) >= 2
            ? { passed: true, message: 'OSPF Aire 0 actif sur les 3 routeurs !' }
            : { passed: false, message: 'Exécutez le playbook OSPF.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping OSPF Ansible : PC1 -> PC2', fromDeviceId: 'PC1', targetIpOrHost: '10.3.0.10', expectedReachable: true },
    ],
  },

  // 5.5 Ansible : Serveur DHCP Central & Relais (de 0)
  {
    id: 'lvl5-ansible-dhcp',
    level: 5,
    orderInLevel: 5,
    title: '5.5 Ansible : DHCP Multi-Sites & Relais (de 0)',
    subtitle: 'Déployer R1 (relais) et R2 (pool DHCP) par Ansible puis obtenir un bail sur PC1',
    domains: ['Automatisation Python/Ansible', 'DHCP & Services IP'],
    difficultyLabel: 'Niveau 5 · Ansible DHCP',
    estimatedMinutes: 8,
    briefing:
      'Déployez entièrement le service DHCP avec relais ip helper-address via Ansible entre R1 et R2 (tous deux vierges), puis demandez un bail sur PC1.',
    createInitialTopology: () => ({
      devices: {
        AUTO: makeDevice('AUTO', 'AUTO-CTL', 'automation', 400, 75, 'Contrôleur Ansible', {
          eth0: { name: 'eth0', ip: '10.255.0.10', mask: '255.255.255.0', shutdown: false },
        }),
        PC1: blankPc('PC1', 'PC1', 85, 275, 'Client DHCP'),
        SW1: blankSwitch('SW1', 'SW1', 225, 275, 'Switch LAN', ['f0/1', 'g0/1']),
        R1: blankRouter('R1', 'R1', 390, 275, 'Relais DHCP', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 565, 275, 'Serveur DHCP', ['g0/1', 'g0/0']),
        PC2: blankPc('PC2', 'PC2', 725, 275, 'Hôte distant'),
      },
      links: [
        { id: 'l1', fromDevice: 'AUTO', fromInterface: 'eth0', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l2', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'R2', fromInterface: 'g0_0', toDevice: 'PC2', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Playbook Ansible : Relais R1 & Serveur DHCP R2',
        targetDeviceId: 'AUTO',
        scriptKind: 'ansible',
        instruction: 'Déployez R1 (g0/0 + ip helper-address 10.0.12.2 + route) et R2 (pool LAN_10 + route) via Ansible.',
        hint: '- hosts: R1 → - hosts: R2',
        expectedCommands: [
          '- hosts: R1',
          '  lines: ["interface g0/0", "ip address 192.168.10.1 255.255.255.0", "ip helper-address 10.0.12.2", "no shutdown", "interface g0/1", "ip address 10.0.12.1 255.255.255.252", "no shutdown", "ip route 192.168.20.0 255.255.255.0 10.0.12.2"]',
          '- hosts: R2',
          '  lines: ["interface g0/1", "ip address 10.0.12.2 255.255.255.252", "no shutdown", "interface g0/0", "ip address 192.168.20.1 255.255.255.0", "no shutdown", "ip route 192.168.10.0 255.255.255.0 10.0.12.1", "ip dhcp excluded-address 192.168.10.1 192.168.10.9", "ip dhcp pool LAN_10", "network 192.168.10.0 255.255.255.0", "default-router 192.168.10.1"]',
        ],
        stepTokens: [
          '- hosts: R1',
          '  lines: ["interface g0/0", "ip address 192.168.10.1 255.255.255.0", "ip helper-address 10.0.12.2", "no shutdown", "interface g0/1", "ip address 10.0.12.1 255.255.255.252", "no shutdown", "ip route 192.168.20.0 255.255.255.0 10.0.12.2"]',
          '- hosts: R2',
          '  lines: ["interface g0/1", "ip address 10.0.12.2 255.255.255.252", "no shutdown", "interface g0/0", "ip address 192.168.20.1 255.255.255.0", "no shutdown", "ip route 192.168.10.0 255.255.255.0 10.0.12.1", "ip dhcp excluded-address 192.168.10.1 192.168.10.9", "ip dhcp pool LAN_10", "network 192.168.10.0 255.255.255.0", "default-router 192.168.10.1"]',
        ],
        verifyState: (devs) =>
          devs.R1.interfaces.g0_0?.helperAddress === '10.0.12.2' &&
          devs.R2.dhcpPools.LAN_10?.network === '192.168.10.0'
            ? { passed: true, message: 'Relais et pool DHCP déployés !' }
            : { passed: false, message: 'Exécutez le playbook DHCP.' },
      },
      {
        id: 's2',
        title: 'Obtenir le bail DHCP sur PC1',
        targetDeviceId: 'PC1',
        instruction: 'Exécutez dhclient eth0 sur PC1.',
        hint: 'dhclient eth0',
        expectedCommands: ['dhclient eth0'],
        stepTokens: ['dhclient', 'eth0'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '192.168.10.10' && devs.PC1.defaultGateway === '192.168.10.1'
            ? { passed: true, message: 'PC1 a reçu 192.168.10.10 via relais DHCP !' }
            : { passed: false, message: 'Lancez dhclient eth0 sur PC1.' },
      },
      {
        id: 's3',
        title: 'Configurer PC2 (192.168.20.10/24)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez PC2 : 192.168.20.10/24 et passerelle 192.168.20.1.',
        hint: 'ip addr add 192.168.20.10/24 dev eth0 → ip route add default via 192.168.20.1',
        expectedCommands: ['ip addr add 192.168.20.10/24 dev eth0', 'ip route add default via 192.168.20.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.20.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.20.1'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '192.168.20.10'
            ? { passed: true, message: 'PC2 prêt.' }
            : { passed: false, message: 'Configurez PC2.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping DHCP Relay : PC1 -> PC2', fromDeviceId: 'PC1', targetIpOrHost: '192.168.20.10', expectedReachable: true },
    ],
  },

  // 5.6 Ansible : ACL & NAT Overload (de 0)
  {
    id: 'lvl5-ansible-nat-acl',
    level: 5,
    orderInLevel: 6,
    title: '5.6 Ansible : ACL & NAT Overload (de 0)',
    subtitle: 'Configurer PC1, SRV-WEB et déployer PAT sur R1 + FAI via Ansible',
    domains: ['Automatisation Python/Ansible', 'NAT / PAT', 'ACL & Sécurité'],
    difficultyLabel: 'Niveau 5 · Ansible NAT/ACL',
    estimatedMinutes: 8,
    briefing:
      'Tout part de zéro : configurez PC1, SRV-WEB et déployez la translation PAT (NAT Overload + ACL 1) sur R1 ainsi que le routeur FAI via Ansible.',
    createInitialTopology: () => ({
      devices: {
        AUTO: makeDevice('AUTO', 'AUTO-CTL', 'automation', 400, 75, 'Contrôleur Ansible', {
          eth0: { name: 'eth0', ip: '10.255.0.10', mask: '255.255.255.0', shutdown: false },
        }),
        PC1: blankPc('PC1', 'PC1', 80, 275),
        SW1: blankSwitch('SW1', 'SW1', 215, 275, 'Switch LAN', ['f0/1', 'g0/1']),
        R1: blankRouter('R1', 'R1', 375, 275, 'Passerelle NAT', ['g0/0', 'g0/1']),
        ISP: blankRouter('ISP', 'ISP', 550, 275, 'Routeur FAI', ['g0/1', 'g0/0']),
        SRVWEB: blankServer('SRVWEB', 'SRV-WEB', 725, 275),
      },
      links: [
        { id: 'l1', fromDevice: 'AUTO', fromInterface: 'eth0', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l2', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'ISP', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'ISP', fromInterface: 'g0_0', toDevice: 'SRVWEB', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer PC1 (192.168.1.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez PC1 : 192.168.1.10/24 et passerelle 192.168.1.1.',
        hint: 'ip addr add 192.168.1.10/24 dev eth0 → ip route add default via 192.168.1.1',
        expectedCommands: ['ip addr add 192.168.1.10/24 dev eth0', 'ip route add default via 192.168.1.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.1.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.1.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '192.168.1.10' && devs.PC1.defaultGateway === '192.168.1.1'
            ? { passed: true, message: 'PC1 prêt.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'Configurer SRV-WEB (8.8.8.8/24 + Nginx)',
        targetDeviceId: 'SRVWEB',
        instruction: 'Configurez SRV-WEB : 8.8.8.8/24, GW 8.8.8.1 et démarrez nginx.',
        hint: 'ip addr add 8.8.8.8/24 dev eth0 → ip route add default via 8.8.8.1 → systemctl start nginx',
        expectedCommands: ['ip addr add 8.8.8.8/24 dev eth0', 'ip route add default via 8.8.8.1', 'systemctl start nginx'],
        stepTokens: ['ip', 'addr', 'add', '8.8.8.8/24', 'dev', 'eth0', 'route', 'default', 'via', '8.8.8.1', 'systemctl', 'start', 'nginx'],
        verifyState: (devs) =>
          devs.SRVWEB.interfaces.eth0?.ip === '8.8.8.8' && devs.SRVWEB.linux?.httpActive
            ? { passed: true, message: 'SRV-WEB actif.' }
            : { passed: false, message: 'Configurez SRV-WEB.' },
      },
      {
        id: 's3',
        title: 'Playbook Ansible : NAT Overload sur R1 & FAI ISP',
        targetDeviceId: 'AUTO',
        scriptKind: 'ansible',
        instruction: 'Déployez les interfaces inside/outside, ACL 1, PAT overload sur R1 et le routeur ISP.',
        hint: '- hosts: R1 → - hosts: ISP',
        expectedCommands: [
          '- hosts: R1',
          '  lines: ["interface g0/0", "ip address 192.168.1.1 255.255.255.0", "ip nat inside", "no shutdown", "interface g0/1", "ip address 203.0.113.1 255.255.255.252", "ip nat outside", "no shutdown", "exit", "ip route 0.0.0.0 0.0.0.0 203.0.113.2", "access-list 1 permit 192.168.1.0 0.0.0.255", "ip nat inside source list 1 interface g0/1 overload"]',
          '- hosts: ISP',
          '  lines: ["interface g0/1", "ip address 203.0.113.2 255.255.255.252", "no shutdown", "interface g0/0", "ip address 8.8.8.1 255.255.255.0", "no shutdown"]',
        ],
        stepTokens: [
          '- hosts: R1',
          '  lines: ["interface g0/0", "ip address 192.168.1.1 255.255.255.0", "ip nat inside", "no shutdown", "interface g0/1", "ip address 203.0.113.1 255.255.255.252", "ip nat outside", "no shutdown", "exit", "ip route 0.0.0.0 0.0.0.0 203.0.113.2", "access-list 1 permit 192.168.1.0 0.0.0.255", "ip nat inside source list 1 interface g0/1 overload"]',
          '- hosts: ISP',
          '  lines: ["interface g0/1", "ip address 203.0.113.2 255.255.255.252", "no shutdown", "interface g0/0", "ip address 8.8.8.1 255.255.255.0", "no shutdown"]',
        ],
        verifyState: (devs) =>
          devs.R1.natRules.some((n) => n.type === 'overload' && n.aclId === '1') &&
          !devs.ISP.interfaces.g0_0?.shutdown
            ? { passed: true, message: 'NAT Overload et ISP opérationnels !' }
            : { passed: false, message: 'Exécutez le playbook NAT/ISP.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTP PAT via Ansible : PC1 -> 8.8.8.8', fromDeviceId: 'PC1', targetIpOrHost: '8.8.8.8', expectedReachable: true, protocol: 'http' },
    ],
  },

  // 5.7 Paramiko : Provisioning SSH v2 & RSA 2048 (de 0)
  {
    id: 'lvl5-paramiko-ssh',
    level: 5,
    orderInLevel: 7,
    title: '5.7 Paramiko : Provisioning SSH v2 & RSA (de 0)',
    subtitle: 'Déployer domaine, RSA 2048, compte netops et VTY SSH sur 4 nœuds via Paramiko',
    domains: ['Automatisation Python/Ansible', 'ACL & Sécurité'],
    difficultyLabel: 'Niveau 5 · Python Paramiko',
    estimatedMinutes: 7,
    briefing:
      'Aucun des 4 équipements (SW1, SW2, R1, R2) ne possède SSH. Utilisez Python Paramiko pour déployer domaine, clé RSA 2048 bits, compte netops et VTY SSH seul.',
    createInitialTopology: () => ({
      devices: {
        AUTO: makeDevice('AUTO', 'AUTO-CTL', 'automation', 400, 75, 'Contrôleur Python', {
          eth0: { name: 'eth0', ip: '10.255.0.10', mask: '255.255.255.0', shutdown: false },
        }),
        SW1: blankSwitch('SW1', 'SW1', 120, 275, 'Switch 1', ['f0/1', 'g0/1']),
        SW2: blankSwitch('SW2', 'SW2', 300, 275, 'Switch 2', ['g0/1', 'g0/2']),
        R1: blankRouter('R1', 'R1', 500, 275, 'Routeur 1', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 680, 275, 'Routeur 2', ['g0/1', 'g0/0']),
      },
      links: [
        { id: 'l1', fromDevice: 'AUTO', fromInterface: 'eth0', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l2', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l3', fromDevice: 'SW2', fromInterface: 'g0_2', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Déployer la stack SSH v2 via Paramiko',
        targetDeviceId: 'AUTO',
        scriptKind: 'python-paramiko',
        instruction: 'Assemblez le script Python Paramiko pour activer SSH v2, RSA 2048, netops et VTY ssh sur all.',
        hint: 'import paramiko → # target: all → SSHClient() → cmds → close()',
        expectedCommands: [
          'import paramiko',
          '# target: all',
          'ssh = paramiko.SSHClient()',
          'cmds = ["ip domain-name auto.local", "crypto key generate rsa modulus 2048", "username netops privilege 15 secret Auto2026!", "ip ssh version 2", "line vty 0 15", "login local", "transport input ssh"]',
          'ssh.close()',
        ],
        stepTokens: [
          'import paramiko',
          '# target: all',
          'ssh = paramiko.SSHClient()',
          'cmds = ["ip domain-name auto.local", "crypto key generate rsa modulus 2048", "username netops privilege 15 secret Auto2026!", "ip ssh version 2", "line vty 0 15", "login local", "transport input ssh"]',
          'ssh.close()',
        ],
        verifyState: (devs) =>
          devs.SW1.security.sshVersion === 2 &&
          devs.SW2.security.rsaModulus === 2048 &&
          devs.R1.security.vtyLoginLocal &&
          devs.R2.security.vtyTransportInput?.includes('ssh') &&
          devs.R2.security.users.some((u) => u.username === 'netops')
            ? { passed: true, message: 'SSH v2 provisionné sur les 4 équipements !' }
            : { passed: false, message: 'Exécutez le script Paramiko complet.' },
      },
    ],
    connectivityTests: [],
  },

  // 5.8 RESTCONF : Configuration Interface WAN via API JSON (de 0)
  {
    id: 'lvl5-restconf-api',
    level: 5,
    orderInLevel: 8,
    title: '5.8 RESTCONF : Interface & API JSON (de 0)',
    subtitle: 'Configurer PC1, R1, R2 et SRV-APP dont l’interface g0/1 par appel RESTCONF PUT',
    domains: ['Automatisation Python/Ansible', 'Bases CLI & Adressage'],
    difficultyLabel: 'Niveau 5 · RESTCONF API',
    estimatedMinutes: 8,
    briefing:
      'Tout démarre à zéro : configurez PC1, SRV-APP, poussez la configuration JSON de l’interface g0/1 via RESTCONF PUT, puis activez LAN et OSPF par Ansible.',
    createInitialTopology: () => ({
      devices: {
        AUTO: makeDevice('AUTO', 'AUTO-CTL', 'automation', 400, 75, 'Client Python RESTCONF', {
          eth0: { name: 'eth0', ip: '10.255.0.10', mask: '255.255.255.0', shutdown: false },
        }),
        PC1: blankPc('PC1', 'PC1', 90, 275),
        R1: blankRouter('R1', 'R1', 285, 275, 'API IOS-XE 1', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 515, 275, 'API IOS-XE 2', ['g0/1', 'g0/0']),
        SRVAPP: blankServer('SRVAPP', 'SRV-APP', 710, 275),
      },
      links: [
        { id: 'l1', fromDevice: 'AUTO', fromInterface: 'eth0', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l2', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l3', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l4', fromDevice: 'R2', fromInterface: 'g0_0', toDevice: 'SRVAPP', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer PC1 (10.10.0.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez PC1 : 10.10.0.10/24 et passerelle 10.10.0.1.',
        hint: 'ip addr add 10.10.0.10/24 dev eth0 → ip route add default via 10.10.0.1',
        expectedCommands: ['ip addr add 10.10.0.10/24 dev eth0', 'ip route add default via 10.10.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.10.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.0.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '10.10.0.10'
            ? { passed: true, message: 'PC1 prêt.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'Configurer SRV-APP (172.16.0.10/24 + Nginx)',
        targetDeviceId: 'SRVAPP',
        instruction: 'Configurez SRV-APP : 172.16.0.10/24, GW 172.16.0.1 et démarrez nginx.',
        hint: 'ip addr add 172.16.0.10/24 dev eth0 → ip route add default via 172.16.0.1 → systemctl start nginx',
        expectedCommands: ['ip addr add 172.16.0.10/24 dev eth0', 'ip route add default via 172.16.0.1', 'systemctl start nginx'],
        stepTokens: ['ip', 'addr', 'add', '172.16.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '172.16.0.1', 'systemctl', 'start', 'nginx'],
        verifyState: (devs) =>
          devs.SRVAPP.interfaces.eth0?.ip === '172.16.0.10' && devs.SRVAPP.linux?.httpActive
            ? { passed: true, message: 'SRV-APP prêt.' }
            : { passed: false, message: 'Configurez SRV-APP.' },
      },
      {
        id: 's3',
        title: 'Pousser le WAN g0/1 via RESTCONF JSON PUT',
        targetDeviceId: 'AUTO',
        scriptKind: 'restconf',
        instruction: 'Assemblez la requête Python requests.put RESTCONF pour R1 g0/1 (10.0.12.1) et R2 g0/1 (10.0.12.2).',
        hint: '# target: R1 + payload g0/1 10.0.12.1 → # target: R2 + payload g0/1 10.0.12.2',
        expectedCommands: [
          '# target: R1',
          'requests.put(url_r1, json={"interface": "g0/1", "ip": "10.0.12.1", "mask": "255.255.255.252"})',
          '# target: R2',
          'requests.put(url_r2, json={"interface": "g0/1", "ip": "10.0.12.2", "mask": "255.255.255.252"})',
        ],
        stepTokens: [
          '# target: R1',
          'requests.put(url_r1, json={"interface": "g0/1", "ip": "10.0.12.1", "mask": "255.255.255.252"})',
          '# target: R2',
          'requests.put(url_r2, json={"interface": "g0/1", "ip": "10.0.12.2", "mask": "255.255.255.252"})',
        ],
        verifyState: (devs) =>
          devs.R1.interfaces.g0_1?.ip === '10.0.12.1' && devs.R2.interfaces.g0_1?.ip === '10.0.12.2'
            ? { passed: true, message: 'Liens WAN déployés via RESTCONF !' }
            : { passed: false, message: 'Exécutez les requêtes RESTCONF.' },
      },
      {
        id: 's4',
        title: 'Déployer LAN & OSPF R1/R2 par Ansible',
        targetDeviceId: 'AUTO',
        scriptKind: 'ansible',
        instruction: 'Complétez R1 g0/0 (10.10.0.1), R2 g0/0 (172.16.0.1) et OSPF Aire 0 via Ansible.',
        hint: '- hosts: R1 → - hosts: R2',
        expectedCommands: [
          '- hosts: R1',
          '  lines: ["interface g0/0", "ip address 10.10.0.1 255.255.255.0", "no shutdown", "router ospf 1", "network 10.10.0.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0"]',
          '- hosts: R2',
          '  lines: ["interface g0/0", "ip address 172.16.0.1 255.255.255.0", "no shutdown", "router ospf 1", "network 172.16.0.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0"]',
        ],
        stepTokens: [
          '- hosts: R1',
          '  lines: ["interface g0/0", "ip address 10.10.0.1 255.255.255.0", "no shutdown", "router ospf 1", "network 10.10.0.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0"]',
          '- hosts: R2',
          '  lines: ["interface g0/0", "ip address 172.16.0.1 255.255.255.0", "no shutdown", "router ospf 1", "network 172.16.0.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0"]',
        ],
        verifyState: (devs) =>
          devs.R1.interfaces.g0_0?.ip === '10.10.0.1' &&
          devs.R2.interfaces.g0_0?.ip === '172.16.0.1' &&
          Boolean(devs.R1.ospf && devs.R2.ospf)
            ? { passed: true, message: 'Infrastructure RESTCONF + Ansible complète !' }
            : { passed: false, message: 'Exécutez le playbook Ansible.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTP bout-en-bout : PC1 -> SRV-APP', fromDeviceId: 'PC1', targetIpOrHost: '172.16.0.10', expectedReachable: true, protocol: 'http' },
    ],
  },

  // 5.9 Pipeline Netmiko Switches + Ansible Routeurs (de 0)
  {
    id: 'lvl5-pipeline-netmiko-ansible',
    level: 5,
    orderInLevel: 9,
    title: '5.9 Pipeline : Netmiko Switches + Ansible Routeurs (de 0)',
    subtitle: 'Automatiser L2 (SW1, SW2), L3 ROAS/OSPF (R1, R2) et connecter PC1 à PC2',
    domains: ['Automatisation Python/Ansible', 'Routage Inter-VLAN', 'OSPF & Dynamique'],
    difficultyLabel: 'Niveau 5 · Pipeline CI/CD',
    estimatedMinutes: 10,
    briefing:
      'Chaîne d’automatisation complète depuis zéro : Netmiko provisionne SW1 et SW2, puis Ansible déploie ROAS et OSPF sur R1 et R2.',
    createInitialTopology: () => ({
      devices: {
        AUTO: makeDevice('AUTO', 'AUTO-CTL', 'automation', 400, 75, 'Pipeline NetDevOps', {
          eth0: { name: 'eth0', ip: '10.255.0.10', mask: '255.255.255.0', shutdown: false },
        }),
        PC1: blankPc('PC1', 'PC1', 70, 275, 'VLAN 10'),
        SW1: blankSwitch('SW1', 'SW1', 195, 275, 'Switch A', ['f0/1', 'g0/1']),
        R1: blankRouter('R1', 'R1', 330, 275, 'ROAS + OSPF', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 475, 275, 'OSPF Site B', ['g0/0', 'g0/1']),
        SW2: blankSwitch('SW2', 'SW2', 605, 275, 'Switch B', ['g0/1', 'f0/1']),
        PC2: blankPc('PC2', 'PC2', 735, 275, 'VLAN 20'),
      },
      links: [
        { id: 'l1', fromDevice: 'AUTO', fromInterface: 'eth0', toDevice: 'R1', toInterface: 'g0_1' },
        { id: 'l2', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'R2', fromInterface: 'g0_0', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l6', fromDevice: 'SW2', fromInterface: 'f0_1', toDevice: 'PC2', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Netmiko : Provisionner SW1 (VLAN 10) et SW2 (VLAN 20)',
        targetDeviceId: 'AUTO',
        scriptKind: 'python-netmiko',
        instruction: 'Déployez les VLANs et trunks sur SW1 et SW2 via Netmiko.',
        hint: '# target: SW1 ... # target: SW2 ...',
        expectedCommands: [
          '# target: SW1',
          'conn.send_config_set(["vlan 10", "name CORP", "interface f0/1", "switchport mode access", "switchport access vlan 10", "interface g0/1", "switchport mode trunk", "switchport trunk allowed vlan 10"])',
          '# target: SW2',
          'conn.send_config_set(["vlan 20", "name PROD", "interface f0/1", "switchport mode access", "switchport access vlan 20", "interface g0/1", "switchport mode trunk", "switchport trunk allowed vlan 20"])',
        ],
        stepTokens: [
          '# target: SW1',
          'conn.send_config_set(["vlan 10", "name CORP", "interface f0/1", "switchport mode access", "switchport access vlan 10", "interface g0/1", "switchport mode trunk", "switchport trunk allowed vlan 10"])',
          '# target: SW2',
          'conn.send_config_set(["vlan 20", "name PROD", "interface f0/1", "switchport mode access", "switchport access vlan 20", "interface g0/1", "switchport mode trunk", "switchport trunk allowed vlan 20"])',
        ],
        verifyState: (devs) =>
          devs.SW1.interfaces.f0_1?.accessVlan === 10 &&
          devs.SW1.interfaces.g0_1?.switchportMode === 'trunk' &&
          devs.SW2.interfaces.f0_1?.accessVlan === 20 &&
          devs.SW2.interfaces.g0_1?.switchportMode === 'trunk'
            ? { passed: true, message: 'Switches SW1 et SW2 provisionnés par Netmiko.' }
            : { passed: false, message: 'Exécutez le script Netmiko.' },
      },
      {
        id: 's2',
        title: 'Ansible : ROAS + OSPF sur R1 et R2',
        targetDeviceId: 'AUTO',
        scriptKind: 'ansible',
        instruction: 'Déployez les sous-interfaces dot1Q, les liens /30 et OSPF Aire 0 sur R1 et R2.',
        hint: '- hosts: R1 → - hosts: R2',
        expectedCommands: [
          '- hosts: R1',
          '  lines: ["interface g0/0", "no shutdown", "interface g0/0.10", "encapsulation dot1Q 10", "ip address 10.10.0.1 255.255.255.0", "no shutdown", "interface g0/1", "ip address 10.0.12.1 255.255.255.252", "no shutdown", "router ospf 1", "network 10.10.0.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0"]',
          '- hosts: R2',
          '  lines: ["interface g0/0", "no shutdown", "interface g0/0.20", "encapsulation dot1Q 20", "ip address 10.20.0.1 255.255.255.0", "no shutdown", "interface g0/1", "ip address 10.0.12.2 255.255.255.252", "no shutdown", "router ospf 1", "network 10.20.0.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0"]',
        ],
        stepTokens: [
          '- hosts: R1',
          '  lines: ["interface g0/0", "no shutdown", "interface g0/0.10", "encapsulation dot1Q 10", "ip address 10.10.0.1 255.255.255.0", "no shutdown", "interface g0/1", "ip address 10.0.12.1 255.255.255.252", "no shutdown", "router ospf 1", "network 10.10.0.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0"]',
          '- hosts: R2',
          '  lines: ["interface g0/0", "no shutdown", "interface g0/0.20", "encapsulation dot1Q 20", "ip address 10.20.0.1 255.255.255.0", "no shutdown", "interface g0/1", "ip address 10.0.12.2 255.255.255.252", "no shutdown", "router ospf 1", "network 10.20.0.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0"]',
        ],
        verifyState: (devs) =>
          devs.R1.interfaces['g0/0.10']?.ip === '10.10.0.1' &&
          devs.R2.interfaces['g0/0.20']?.ip === '10.20.0.1' &&
          Boolean(devs.R1.ospf && devs.R2.ospf)
            ? { passed: true, message: 'R1 et R2 configurés via Ansible !' }
            : { passed: false, message: 'Exécutez le playbook Ansible.' },
      },
      {
        id: 's3',
        title: 'Configurer PC1 (10.10.0.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez PC1 : 10.10.0.10/24 et passerelle 10.10.0.1.',
        hint: 'ip addr add 10.10.0.10/24 dev eth0 → ip route add default via 10.10.0.1',
        expectedCommands: ['ip addr add 10.10.0.10/24 dev eth0', 'ip route add default via 10.10.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.10.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.0.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '10.10.0.10'
            ? { passed: true, message: 'PC1 OK.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's4',
        title: 'Configurer PC2 (10.20.0.10/24)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez PC2 : 10.20.0.10/24 et passerelle 10.20.0.1.',
        hint: 'ip addr add 10.20.0.10/24 dev eth0 → ip route add default via 10.20.0.1',
        expectedCommands: ['ip addr add 10.20.0.10/24 dev eth0', 'ip route add default via 10.20.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.20.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.20.0.1'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '10.20.0.10'
            ? { passed: true, message: 'PC2 OK.' }
            : { passed: false, message: 'Configurez PC2.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping Pipeline Complet : PC1 -> PC2', fromDeviceId: 'PC1', targetIpOrHost: '10.20.0.10', expectedReachable: true },
    ],
  },

  // 5.10 Automatisation Datacenter : 4 Routeurs · 3 Switches · 2 Serveurs (de 0)
  {
    id: 'lvl5-datacenter-automation',
    level: 5,
    orderInLevel: 10,
    title: '5.10 Automatisation Datacenter : 4 Routeurs · 3 Switches (de 0)',
    subtitle: 'Déployer une dorsale complète de 11 équipements par Netmiko, Ansible et Linux',
    domains: ['Automatisation Python/Ansible', 'OSPF & Dynamique', 'VLAN & Trunking', 'Services Linux & DNS/Web'],
    difficultyLabel: 'Niveau 5 · Datacenter Orchestré',
    estimatedMinutes: 12,
    briefing:
      'Grand déploiement automatisé de zéro sur 11 équipements (AUTO, PC1, 3 Switches, 4 Routeurs, SRV-DNS, SRV-WEB). Orchestrez L2, OSPF sur 4 routeurs puis les serveurs Linux.',
    createInitialTopology: () => ({
      devices: {
        AUTO: makeDevice('AUTO', 'AUTO-CTL', 'automation', 400, 65, 'Orchestrateur', {
          eth0: { name: 'eth0', ip: '10.255.0.10', mask: '255.255.255.0', shutdown: false },
        }),
        PC1: blankPc('PC1', 'PC1', 60, 265),
        SW1: blankSwitch('SW1', 'SW1', 145, 265, 'Sw Accès', ['f0/1', 'g0/1']),
        SW2: blankSwitch('SW2', 'SW2', 230, 265, 'Sw Distrib', ['g0/1', 'g0/2']),
        R1: blankRouter('R1', 'R1', 320, 265, 'Edge R1', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 410, 265, 'Core R2', ['g0/1', 'g0/2']),
        R3: blankRouter('R3', 'R3', 500, 265, 'Core R3', ['g0/1', 'g0/2']),
        R4: blankRouter('R4', 'R4', 590, 265, 'DC R4', ['g0/1', 'g0/0']),
        SW3: blankSwitch('SW3', 'SW3', 675, 265, 'Sw DC', ['g0/1', 'f0/1', 'f0/2']),
        SRVDNS: blankServer('SRVDNS', 'SRV-DNS', 755, 160, 'DNS DC'),
        SRVWEB: blankServer('SRVWEB', 'SRV-WEB', 755, 370, 'Web DC'),
      },
      links: [
        { id: 'l1', fromDevice: 'AUTO', fromInterface: 'eth0', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l2', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l4', fromDevice: 'SW2', fromInterface: 'g0_2', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l5', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l6', fromDevice: 'R2', fromInterface: 'g0_2', toDevice: 'R3', toInterface: 'g0_1' },
        { id: 'l7', fromDevice: 'R3', fromInterface: 'g0_2', toDevice: 'R4', toInterface: 'g0_1' },
        { id: 'l8', fromDevice: 'R4', fromInterface: 'g0_0', toDevice: 'SW3', toInterface: 'g0_1' },
        { id: 'l9', fromDevice: 'SW3', fromInterface: 'f0_1', toDevice: 'SRVDNS', toInterface: 'eth0' },
        { id: 'l10', fromDevice: 'SW3', fromInterface: 'f0_2', toDevice: 'SRVWEB', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Netmiko : Déployer VLAN 10 sur SW1/SW2 et VLAN 50 sur SW3',
        targetDeviceId: 'AUTO',
        scriptKind: 'python-netmiko',
        instruction: 'Provisionnez les ports d’accès et trunks sur les 3 switches via Netmiko.',
        hint: '# target: SW1,SW2 ... # target: SW3 ...',
        expectedCommands: [
          '# target: SW1,SW2',
          'conn.send_config_set(["vlan 10", "name USERS", "interface f0/1", "switchport access vlan 10", "interface g0/1", "switchport mode trunk", "interface g0/2", "switchport mode trunk"])',
          '# target: SW3',
          'conn.send_config_set(["vlan 50", "name DC", "interface f0/1", "switchport access vlan 50", "interface f0/2", "switchport access vlan 50", "interface g0/1", "switchport mode trunk"])',
        ],
        stepTokens: [
          '# target: SW1,SW2',
          'conn.send_config_set(["vlan 10", "name USERS", "interface f0/1", "switchport access vlan 10", "interface g0/1", "switchport mode trunk", "interface g0/2", "switchport mode trunk"])',
          '# target: SW3',
          'conn.send_config_set(["vlan 50", "name DC", "interface f0/1", "switchport access vlan 50", "interface f0/2", "switchport access vlan 50", "interface g0/1", "switchport mode trunk"])',
        ],
        verifyState: (devs) =>
          devs.SW1.vlans[10] === 'USERS' &&
          devs.SW2.interfaces.g0_2?.switchportMode === 'trunk' &&
          devs.SW3.interfaces.f0_2?.accessVlan === 50
            ? { passed: true, message: '3 Switches configurés !' }
            : { passed: false, message: 'Exécutez le script Netmiko sur SW1, SW2 et SW3.' },
      },
      {
        id: 's2',
        title: 'Ansible : Déployer les 4 Routeurs + OSPF Aire 0',
        targetDeviceId: 'AUTO',
        scriptKind: 'ansible',
        instruction: 'Configurez R1, R2, R3 et R4 (interfaces + OSPF Aire 0) via Ansible.',
        hint: '- hosts: R1 → - hosts: R2 → - hosts: R3 → - hosts: R4',
        expectedCommands: [
          '- hosts: R1',
          '  lines: ["interface g0/0", "no shutdown", "interface g0/0.10", "encapsulation dot1Q 10", "ip address 10.10.0.1 255.255.255.0", "no shutdown", "interface g0/1", "ip address 10.0.12.1 255.255.255.252", "no shutdown", "router ospf 1", "network 10.10.0.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0"]',
          '- hosts: R2',
          '  lines: ["interface g0/1", "ip address 10.0.12.2 255.255.255.252", "no shutdown", "interface g0/2", "ip address 10.0.23.1 255.255.255.252", "no shutdown", "router ospf 1", "network 10.0.12.0 0.0.0.3 area 0", "network 10.0.23.0 0.0.0.3 area 0"]',
          '- hosts: R3',
          '  lines: ["interface g0/1", "ip address 10.0.23.2 255.255.255.252", "no shutdown", "interface g0/2", "ip address 10.0.34.1 255.255.255.252", "no shutdown", "router ospf 1", "network 10.0.23.0 0.0.0.3 area 0", "network 10.0.34.0 0.0.0.3 area 0"]',
          '- hosts: R4',
          '  lines: ["interface g0/1", "ip address 10.0.34.2 255.255.255.252", "no shutdown", "interface g0/0", "no shutdown", "interface g0/0.50", "encapsulation dot1Q 50", "ip address 172.30.0.1 255.255.255.0", "no shutdown", "router ospf 1", "network 10.0.34.0 0.0.0.3 area 0", "network 172.30.0.0 0.0.0.255 area 0"]',
        ],
        stepTokens: [
          '- hosts: R1',
          '  lines: ["interface g0/0", "no shutdown", "interface g0/0.10", "encapsulation dot1Q 10", "ip address 10.10.0.1 255.255.255.0", "no shutdown", "interface g0/1", "ip address 10.0.12.1 255.255.255.252", "no shutdown", "router ospf 1", "network 10.10.0.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0"]',
          '- hosts: R2',
          '  lines: ["interface g0/1", "ip address 10.0.12.2 255.255.255.252", "no shutdown", "interface g0/2", "ip address 10.0.23.1 255.255.255.252", "no shutdown", "router ospf 1", "network 10.0.12.0 0.0.0.3 area 0", "network 10.0.23.0 0.0.0.3 area 0"]',
          '- hosts: R3',
          '  lines: ["interface g0/1", "ip address 10.0.23.2 255.255.255.252", "no shutdown", "interface g0/2", "ip address 10.0.34.1 255.255.255.252", "no shutdown", "router ospf 1", "network 10.0.23.0 0.0.0.3 area 0", "network 10.0.34.0 0.0.0.3 area 0"]',
          '- hosts: R4',
          '  lines: ["interface g0/1", "ip address 10.0.34.2 255.255.255.252", "no shutdown", "interface g0/0", "no shutdown", "interface g0/0.50", "encapsulation dot1Q 50", "ip address 172.30.0.1 255.255.255.0", "no shutdown", "router ospf 1", "network 10.0.34.0 0.0.0.3 area 0", "network 172.30.0.0 0.0.0.255 area 0"]',
        ],
        verifyState: (devs) =>
          Boolean(devs.R1.ospf && devs.R2.ospf && devs.R3.ospf && devs.R4.ospf) &&
          devs.R4.interfaces['g0/0.50']?.ip === '172.30.0.1'
            ? { passed: true, message: '4 Routeurs OSPF déployés !' }
            : { passed: false, message: 'Exécutez le playbook R1..R4.' },
      },
      {
        id: 's3',
        title: 'Configurer PC1 (10.10.0.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez PC1 : 10.10.0.10/24 et passerelle 10.10.0.1.',
        hint: 'ip addr add 10.10.0.10/24 dev eth0 → ip route add default via 10.10.0.1',
        expectedCommands: ['ip addr add 10.10.0.10/24 dev eth0', 'ip route add default via 10.10.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.10.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.0.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '10.10.0.10'
            ? { passed: true, message: 'PC1 OK.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's4',
        title: 'Configurer SRV-DNS (portal.dc -> 172.30.0.80)',
        targetDeviceId: 'SRVDNS',
        instruction: 'Configurez SRV-DNS : 172.30.0.53/24, GW 172.30.0.1 et enregistrement portal.dc.',
        hint: 'ip addr add 172.30.0.53/24 dev eth0 → ip route add default via 172.30.0.1 → dns add portal.dc 172.30.0.80',
        expectedCommands: ['ip addr add 172.30.0.53/24 dev eth0', 'ip route add default via 172.30.0.1', 'dns add portal.dc 172.30.0.80'],
        stepTokens: ['ip', 'addr', 'add', '172.30.0.53/24', 'dev', 'eth0', 'route', 'default', 'via', '172.30.0.1', 'dns', 'portal.dc', '172.30.0.80'],
        verifyState: (devs) =>
          devs.SRVDNS.linux?.dnsRecords?.['portal.dc'] === '172.30.0.80'
            ? { passed: true, message: 'DNS DC prêt.' }
            : { passed: false, message: 'Configurez SRV-DNS.' },
      },
      {
        id: 's5',
        title: 'Configurer SRV-WEB (Nginx + UFW 80/tcp)',
        targetDeviceId: 'SRVWEB',
        instruction: 'Configurez SRV-WEB : 172.30.0.80/24, GW 172.30.0.1, nginx, ufw enable et ufw allow 80/tcp.',
        hint: 'ip addr add 172.30.0.80/24 dev eth0 → ip route add default via 172.30.0.1 → systemctl start nginx → ufw enable → ufw allow 80/tcp',
        expectedCommands: [
          'ip addr add 172.30.0.80/24 dev eth0',
          'ip route add default via 172.30.0.1',
          'systemctl start nginx',
          'ufw enable',
          'ufw allow 80/tcp',
        ],
        stepTokens: [
          'ip', 'addr', 'add', '172.30.0.80/24', 'dev', 'eth0',
          'route', 'default', 'via', '172.30.0.1',
          'systemctl', 'start', 'nginx', 'ufw', 'enable', 'allow', '80/tcp',
        ],
        verifyState: (devs) =>
          devs.SRVWEB.linux?.httpActive && devs.SRVWEB.linux?.firewallRules?.includes('80/tcp')
            ? { passed: true, message: 'Datacenter 11 équipements 100% déployé !' }
            : { passed: false, message: 'Configurez SRV-WEB.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'DNS Datacenter : PC1 -> portal.dc', fromDeviceId: 'PC1', targetIpOrHost: 'portal.dc', expectedReachable: true, protocol: 'dns' },
      { id: 't2', label: 'HTTP 4 Routeurs : PC1 -> portal.dc', fromDeviceId: 'PC1', targetIpOrHost: 'portal.dc', expectedReachable: true, protocol: 'http' },
    ],
  },
];
