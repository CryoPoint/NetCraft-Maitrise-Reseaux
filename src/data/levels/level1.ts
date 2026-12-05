import { Scenario } from '../../types/network';
import { blankPc, blankRouter, blankServer, blankSwitch } from './helpers';

export const LEVEL1_SCENARIOS: Scenario[] = [
  // 1.1 Bases CLI & Adressage de 0
  {
    id: 'lvl1-basics',
    level: 1,
    orderInLevel: 1,
    title: '1.1 Bases CLI & Adressage de 0',
    subtitle: 'Configurer PC1, SW1 et R1 depuis zéro (modes IOS, secret, IP)',
    domains: ['Bases CLI & Adressage'],
    difficultyLabel: 'Niveau 1 · Assemblage',
    estimatedMinutes: 5,
    briefing:
      'Tous les équipements partent à zéro ! Configurez l’adresse IP et la passerelle sur PC1, sécurisez SW1 en CLI, puis nommez R1 en R1-CORE et activez son interface g0/0 (192.168.1.1/24).',
    scenarioValues: [
      { label: 'PC1', value: '192.168.1.10/24 (gw 192.168.1.1)' },
      { label: 'R1 g0/0', value: '192.168.1.1 / 255.255.255.0' },
      { label: 'Secret', value: 'cisco123' },
    ],
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 140, 320, 'Client 0 (à adresser)'),
        SW1: blankSwitch('SW1', 'SW1', 380, 230, 'Switch vierge', ['f0/1', 'g0/1'], { mode: 'user' }),
        R1: blankRouter('R1', 'Router', 630, 140, 'Routeur vierge', ['g0/0'], { mode: 'user' }),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Adressage complet de PC1',
        targetDeviceId: 'PC1',
        instruction: 'Configurez 192.168.1.10/24 et la passerelle 192.168.1.1 sur PC1.',
        hint: 'ip addr add 192.168.1.10/24 dev eth0 → ip route add default via 192.168.1.1',
        expectedCommands: ['ip addr add 192.168.1.10/24 dev eth0', 'ip route add default via 192.168.1.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.1.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.1.1'],
        verifyState: (devs) => {
          const pc = devs.PC1;
          if (pc.interfaces.eth0?.ip !== '192.168.1.10') return { passed: false, message: 'Attribuez 192.168.1.10/24 à PC1.' };
          if (pc.defaultGateway !== '192.168.1.1') return { passed: false, message: 'Définissez la passerelle 192.168.1.1 sur PC1.' };
          return { passed: true, message: 'PC1 adressé.' };
        },
      },
      {
        id: 's2',
        title: 'Sécurisation de base sur SW1',
        targetDeviceId: 'SW1',
        instruction: 'Passez en mode privilégié sur SW1, entrez en configuration et définissez enable secret cisco123.',
        hint: 'enable → configure terminal → enable secret cisco123',
        expectedCommands: ['enable', 'configure terminal', 'enable secret cisco123'],
        stepTokens: ['enable', 'configure', 'terminal', 'secret', 'cisco123'],
        verifyState: (devs) => {
          if (devs.SW1.security.enableSecret !== 'cisco123') return { passed: false, message: 'Configurez enable secret cisco123 sur SW1.' };
          return { passed: true, message: 'SW1 sécurisé.' };
        },
      },
      {
        id: 's3',
        title: 'Configuration de R1-CORE et activation de g0/0',
        targetDeviceId: 'R1',
        instruction:
          'Passez sur R1 : enable, configure terminal, hostname R1-CORE, no ip domain-lookup, puis configurez g0/0 avec 192.168.1.1 255.255.255.0 et no shutdown.',
        hint: 'enable → configure terminal → hostname R1-CORE → no ip domain-lookup → interface g0/0 → ip address 192.168.1.1 255.255.255.0 → no shutdown',
        expectedCommands: [
          'enable',
          'configure terminal',
          'hostname R1-CORE',
          'no ip domain-lookup',
          'interface g0/0',
          'ip address 192.168.1.1 255.255.255.0',
          'no shutdown',
        ],
        stepTokens: [
          'enable', 'configure', 'terminal', 'hostname', 'R1-CORE', 'no', 'ip',
          'domain-lookup', 'interface', 'g0/0', 'address', '192.168.1.1', '255.255.255.0', 'shutdown',
        ],
        verifyState: (devs) => {
          const r1 = devs.R1;
          if (r1.hostname !== 'R1-CORE') return { passed: false, message: 'Renommez R1 en R1-CORE.' };
          if (!r1.security.noIpDomainLookup) return { passed: false, message: 'Désactivez no ip domain-lookup.' };
          if (r1.interfaces.g0_0?.shutdown || r1.interfaces.g0_0?.ip !== '192.168.1.1') {
            return { passed: false, message: 'Configurez et activez g0/0 (192.168.1.1) sur R1.' };
          }
          return { passed: true, message: 'Infrastructure de base opérationnelle.' };
        },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping PC1 -> R1-CORE (192.168.1.1)', fromDeviceId: 'PC1', targetIpOrHost: '192.168.1.1', expectedReachable: true },
    ],
  },

  // 1.2 Découpage CIDR /26 & /30 de 0
  {
    id: 'lvl1-cidr-subnets',
    level: 1,
    orderInLevel: 2,
    title: '1.2 Sous-réseaux CIDR (/26 & /30) de 0',
    subtitle: 'Plan d’adressage complet sur PC1, PC2, R1 et R2',
    domains: ['Bases CLI & Adressage', 'Routage Statique'],
    difficultyLabel: 'Niveau 1 · Assemblage',
    estimatedMinutes: 7,
    briefing:
      'Concevez deux sous-réseaux /26 (255.255.255.192) reliés par un lien /30 (255.255.255.252) entre R1 et R2. Aucun équipement n’est adressé : configurez PC1, PC2, R1 et R2 de zéro.',
    scenarioValues: [
      { label: 'LAN A (/26)', value: '10.10.0.0/26 (GW .1, PC1 .10)' },
      { label: 'LAN B (/26)', value: '10.10.0.64/26 (GW .65, PC2 .70)' },
      { label: 'WAN (/30)', value: '172.16.0.0/30 (.1 <-> .2)' },
    ],
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 100, 230, 'Site A · /26'),
        R1: blankRouter('R1', 'R1', 310, 230, 'Routeur Site A', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 530, 230, 'Routeur Site B', ['g0/1', 'g0/0']),
        PC2: blankPc('PC2', 'PC2', 740, 230, 'Site B · /26'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l2', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l3', fromDevice: 'R2', fromInterface: 'g0_0', toDevice: 'PC2', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Adressage /26 de PC1',
        targetDeviceId: 'PC1',
        instruction: 'Configurez 10.10.0.10/26 et la passerelle 10.10.0.1 sur PC1.',
        hint: 'ip addr add 10.10.0.10/26 dev eth0 → ip route add default via 10.10.0.1',
        expectedCommands: ['ip addr add 10.10.0.10/26 dev eth0', 'ip route add default via 10.10.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.10.0.10/26', 'dev', 'eth0', 'route', 'default', 'via', '10.10.0.1'],
        verifyState: (devs) => {
          if (devs.PC1.interfaces.eth0?.ip !== '10.10.0.10' || devs.PC1.defaultGateway !== '10.10.0.1') {
            return { passed: false, message: 'Configurez 10.10.0.10/26 et la passerelle 10.10.0.1 sur PC1.' };
          }
          return { passed: true, message: 'PC1 configuré en /26.' };
        },
      },
      {
        id: 's2',
        title: 'Adressage /26 de PC2',
        targetDeviceId: 'PC2',
        instruction: 'Configurez 10.10.0.70/26 et la passerelle 10.10.0.65 sur PC2.',
        hint: 'ip addr add 10.10.0.70/26 dev eth0 → ip route add default via 10.10.0.65',
        expectedCommands: ['ip addr add 10.10.0.70/26 dev eth0', 'ip route add default via 10.10.0.65'],
        stepTokens: ['ip', 'addr', 'add', '10.10.0.70/26', 'dev', 'eth0', 'route', 'default', 'via', '10.10.0.65'],
        verifyState: (devs) => {
          if (devs.PC2.interfaces.eth0?.ip !== '10.10.0.70' || devs.PC2.defaultGateway !== '10.10.0.65') {
            return { passed: false, message: 'Configurez 10.10.0.70/26 et la passerelle 10.10.0.65 sur PC2.' };
          }
          return { passed: true, message: 'PC2 configuré en /26.' };
        },
      },
      {
        id: 's3',
        title: 'Interfaces et route statique sur R1',
        targetDeviceId: 'R1',
        instruction:
          'Configurez g0/0 (10.10.0.1 255.255.255.192), g0/1 (172.16.0.1 255.255.255.252) et la route vers 10.10.0.64 via 172.16.0.2.',
        hint: 'configure terminal → interface g0/0 → ip address ... → no shutdown → interface g0/1 → ip address ... → no shutdown → exit → ip route 10.10.0.64 255.255.255.192 172.16.0.2',
        expectedCommands: [
          'configure terminal',
          'interface g0/0',
          'ip address 10.10.0.1 255.255.255.192',
          'no shutdown',
          'interface g0/1',
          'ip address 172.16.0.1 255.255.255.252',
          'no shutdown',
          'exit',
          'ip route 10.10.0.64 255.255.255.192 172.16.0.2',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address',
          '10.10.0.1', '255.255.255.192', '172.16.0.1', '255.255.255.252', 'no', 'shutdown',
          'exit', 'route', '10.10.0.64', '172.16.0.2',
        ],
        verifyState: (devs) => {
          const r1 = devs.R1;
          if (r1.interfaces.g0_0?.shutdown || r1.interfaces.g0_0?.ip !== '10.10.0.1') return { passed: false, message: 'Activez g0/0 (10.10.0.1) sur R1.' };
          if (r1.interfaces.g0_1?.shutdown || r1.interfaces.g0_1?.ip !== '172.16.0.1') return { passed: false, message: 'Activez g0/1 (172.16.0.1) sur R1.' };
          if (!r1.staticRoutes.some((r) => r.network === '10.10.0.64')) return { passed: false, message: 'Ajoutez ip route 10.10.0.64 255.255.255.192 172.16.0.2 sur R1.' };
          return { passed: true, message: 'R1 prêt.' };
        },
      },
      {
        id: 's4',
        title: 'Interfaces et route statique sur R2',
        targetDeviceId: 'R2',
        instruction:
          'Configurez g0/0 (10.10.0.65 255.255.255.192), g0/1 (172.16.0.2 255.255.255.252) et la route de retour vers 10.10.0.0 via 172.16.0.1.',
        hint: 'configure terminal → interfaces g0/0 et g0/1 → no shutdown → ip route 10.10.0.0 255.255.255.192 172.16.0.1',
        expectedCommands: [
          'configure terminal',
          'interface g0/0',
          'ip address 10.10.0.65 255.255.255.192',
          'no shutdown',
          'interface g0/1',
          'ip address 172.16.0.2 255.255.255.252',
          'no shutdown',
          'exit',
          'ip route 10.10.0.0 255.255.255.192 172.16.0.1',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address',
          '10.10.0.65', '255.255.255.192', '172.16.0.2', '255.255.255.252', 'no', 'shutdown',
          'exit', 'route', '10.10.0.0', '172.16.0.1',
        ],
        verifyState: (devs) => {
          const r2 = devs.R2;
          if (r2.interfaces.g0_0?.shutdown || r2.interfaces.g0_0?.ip !== '10.10.0.65') return { passed: false, message: 'Activez g0/0 (10.10.0.65) sur R2.' };
          if (r2.interfaces.g0_1?.shutdown || r2.interfaces.g0_1?.ip !== '172.16.0.2') return { passed: false, message: 'Activez g0/1 (172.16.0.2) sur R2.' };
          if (!r2.staticRoutes.some((r) => r.network === '10.10.0.0')) return { passed: false, message: 'Ajoutez ip route 10.10.0.0 255.255.255.192 172.16.0.1 sur R2.' };
          return { passed: true, message: 'Plan d’adressage CIDR validé.' };
        },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping inter-sous-réseaux /26 : PC1 -> PC2', fromDeviceId: 'PC1', targetIpOrHost: '10.10.0.70', expectedReachable: true },
    ],
  },

  // 1.3 VLAN & Trunk 802.1Q de 0
  {
    id: 'lvl1-vlan-trunk',
    level: 1,
    orderInLevel: 3,
    title: '1.3 VLAN & Trunk 802.1Q de 0 (4 PC · 2 Switches)',
    subtitle: 'Adressage des 4 PCs, création des VLAN 10/20 et Trunk inter-switches',
    domains: ['VLAN & Trunking'],
    difficultyLabel: 'Niveau 1 · Assemblage',
    estimatedMinutes: 8,
    briefing:
      'Les 4 PC et les 2 switches sont entièrement vierges. Adressez PC1..PC4, créez les VLAN 10 (RH) et 20 (TECH) sur SW1 et SW2, puis montez le lien Trunk g0/1.',
    scenarioValues: [
      { label: 'VLAN 10 (RH)', value: 'PC1 .1 / PC3 .2 (10.10.10.0/24)' },
      { label: 'VLAN 20 (TECH)', value: 'PC2 .1 / PC4 .2 (10.10.20.0/24)' },
    ],
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 90, 110, 'VLAN 10 · 10.10.10.1'),
        PC2: blankPc('PC2', 'PC2', 90, 340, 'VLAN 20 · 10.10.20.1'),
        SW1: blankSwitch('SW1', 'SW1', 285, 225, 'Switch A vierge', ['f0/1', 'f0/2', 'g0/1']),
        SW2: blankSwitch('SW2', 'SW2', 505, 225, 'Switch B vierge', ['f0/1', 'f0/2', 'g0/1']),
        PC3: blankPc('PC3', 'PC3', 705, 110, 'VLAN 10 · 10.10.10.2'),
        PC4: blankPc('PC4', 'PC4', 705, 340, 'VLAN 20 · 10.10.20.2'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l4', fromDevice: 'SW2', fromInterface: 'f0_1', toDevice: 'PC3', toInterface: 'eth0' },
        { id: 'l5', fromDevice: 'SW2', fromInterface: 'f0_2', toDevice: 'PC4', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Adresser PC1 (10.10.10.1/24)',
        targetDeviceId: 'PC1',
        instruction: 'Attribuez l’adresse 10.10.10.1/24 à eth0 sur PC1.',
        hint: 'ip addr add 10.10.10.1/24 dev eth0',
        expectedCommands: ['ip addr add 10.10.10.1/24 dev eth0'],
        stepTokens: ['ip', 'addr', 'add', '10.10.10.1/24', 'dev', 'eth0'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '10.10.10.1'
            ? { passed: true, message: 'PC1 adressé.' }
            : { passed: false, message: 'Configurez 10.10.10.1/24 sur PC1.' },
      },
      {
        id: 's2',
        title: 'Adresser PC2 (10.10.20.1/24)',
        targetDeviceId: 'PC2',
        instruction: 'Attribuez l’adresse 10.10.20.1/24 à eth0 sur PC2.',
        hint: 'ip addr add 10.10.20.1/24 dev eth0',
        expectedCommands: ['ip addr add 10.10.20.1/24 dev eth0'],
        stepTokens: ['ip', 'addr', 'add', '10.10.20.1/24', 'dev', 'eth0'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '10.10.20.1'
            ? { passed: true, message: 'PC2 adressé.' }
            : { passed: false, message: 'Configurez 10.10.20.1/24 sur PC2.' },
      },
      {
        id: 's3',
        title: 'Adresser PC3 (10.10.10.2/24)',
        targetDeviceId: 'PC3',
        instruction: 'Attribuez l’adresse 10.10.10.2/24 à eth0 sur PC3.',
        hint: 'ip addr add 10.10.10.2/24 dev eth0',
        expectedCommands: ['ip addr add 10.10.10.2/24 dev eth0'],
        stepTokens: ['ip', 'addr', 'add', '10.10.10.2/24', 'dev', 'eth0'],
        verifyState: (devs) =>
          devs.PC3.interfaces.eth0?.ip === '10.10.10.2'
            ? { passed: true, message: 'PC3 adressé.' }
            : { passed: false, message: 'Configurez 10.10.10.2/24 sur PC3.' },
      },
      {
        id: 's4',
        title: 'Adresser PC4 (10.10.20.2/24)',
        targetDeviceId: 'PC4',
        instruction: 'Attribuez l’adresse 10.10.20.2/24 à eth0 sur PC4.',
        hint: 'ip addr add 10.10.20.2/24 dev eth0',
        expectedCommands: ['ip addr add 10.10.20.2/24 dev eth0'],
        stepTokens: ['ip', 'addr', 'add', '10.10.20.2/24', 'dev', 'eth0'],
        verifyState: (devs) =>
          devs.PC4.interfaces.eth0?.ip === '10.10.20.2'
            ? { passed: true, message: 'PC4 adressé.' }
            : { passed: false, message: 'Configurez 10.10.20.2/24 sur PC4.' },
      },
      {
        id: 's5',
        title: 'VLANs, ports Access et Trunk sur SW1',
        targetDeviceId: 'SW1',
        instruction: 'Créez VLAN 10 (RH) et 20 (TECH), affectez f0/1 (VLAN 10) et f0/2 (VLAN 20), puis passez g0/1 en trunk (10,20).',
        hint: 'configure terminal → vlan 10 → name RH → vlan 20 → name TECH → interfaces f0/1, f0/2 → g0/1 trunk',
        expectedCommands: [
          'configure terminal', 'vlan 10', 'name RH', 'vlan 20', 'name TECH',
          'interface f0/1', 'switchport mode access', 'switchport access vlan 10',
          'interface f0/2', 'switchport mode access', 'switchport access vlan 20',
          'interface g0/1', 'switchport mode trunk', 'switchport trunk allowed vlan 10,20',
        ],
        stepTokens: [
          'configure', 'terminal', 'vlan', '10', '20', 'name', 'RH', 'TECH',
          'interface', 'f0/1', 'f0/2', 'g0/1', 'switchport', 'mode', 'access', 'trunk', 'allowed', '10,20',
        ],
        verifyState: (devs) => {
          const sw = devs.SW1;
          if (!sw.vlans[10] || !sw.vlans[20]) return { passed: false, message: 'Créez les VLAN 10 et 20 sur SW1.' };
          if (sw.interfaces.f0_1?.accessVlan !== 10 || sw.interfaces.f0_2?.accessVlan !== 20) return { passed: false, message: 'Affectez f0/1 (10) et f0/2 (20).' };
          if (sw.interfaces.g0_1?.switchportMode !== 'trunk') return { passed: false, message: 'Passez g0/1 en trunk sur SW1.' };
          return { passed: true, message: 'SW1 configuré.' };
        },
      },
      {
        id: 's6',
        title: 'VLANs, ports Access et Trunk sur SW2',
        targetDeviceId: 'SW2',
        instruction: 'Configurez de même SW2 : VLAN 10 (RH), VLAN 20 (TECH), f0/1 en VLAN 10, f0/2 en VLAN 20 et g0/1 en trunk.',
        hint: 'Mêmes commandes sur SW2.',
        expectedCommands: [
          'configure terminal', 'vlan 10', 'name RH', 'vlan 20', 'name TECH',
          'interface f0/1', 'switchport mode access', 'switchport access vlan 10',
          'interface f0/2', 'switchport mode access', 'switchport access vlan 20',
          'interface g0/1', 'switchport mode trunk', 'switchport trunk allowed vlan 10,20',
        ],
        stepTokens: [
          'configure', 'terminal', 'vlan', '10', '20', 'name', 'RH', 'TECH',
          'interface', 'f0/1', 'f0/2', 'g0/1', 'switchport', 'mode', 'access', 'trunk', 'allowed', '10,20',
        ],
        verifyState: (devs) => {
          const sw = devs.SW2;
          if (sw.interfaces.f0_1?.accessVlan !== 10 || sw.interfaces.f0_2?.accessVlan !== 20) return { passed: false, message: 'Affectez f0/1 (10) et f0/2 (20) sur SW2.' };
          if (sw.interfaces.g0_1?.switchportMode !== 'trunk') return { passed: false, message: 'Activez le trunk g0/1 sur SW2.' };
          return { passed: true, message: 'Trunk inter-switch opérationnel.' };
        },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Même VLAN 10 : PC1 -> PC3', fromDeviceId: 'PC1', targetIpOrHost: '10.10.10.2', expectedReachable: true },
      { id: 't2', label: 'Même VLAN 20 : PC2 -> PC4', fromDeviceId: 'PC2', targetIpOrHost: '10.10.20.2', expectedReachable: true },
      { id: 't3', label: 'Isolation L2 : PC1 (VLAN 10) != PC4 (VLAN 20)', fromDeviceId: 'PC1', targetIpOrHost: '10.10.20.2', expectedReachable: false },
    ],
  },

  // 1.4 Routage Inter-VLAN (Router-on-a-Stick) de 0
  {
    id: 'lvl1-roas',
    level: 1,
    orderInLevel: 4,
    title: '1.4 Routage Inter-VLAN (Router-on-a-Stick) de 0',
    subtitle: 'Configurer PC1, PC2, SW1 (VLANs + Trunk) et R1 (sous-interfaces dot1Q)',
    domains: ['Routage Inter-VLAN', 'VLAN & Trunking'],
    difficultyLabel: 'Niveau 1 · Assemblage',
    estimatedMinutes: 8,
    briefing:
      'Reliez PC1 (VLAN 10) et PC2 (VLAN 20) en partant de zéro : adressez les PC, configurez SW1 (VLANs + trunk g0/1), puis créez les sous-interfaces g0/0.10 et g0/0.20 sur R1.',
    scenarioValues: [
      { label: 'VLAN 10', value: '192.168.10.10/24 · GW 192.168.10.1' },
      { label: 'VLAN 20', value: '192.168.20.10/24 · GW 192.168.20.1' },
    ],
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 110, 120, 'VLAN 10'),
        PC2: blankPc('PC2', 'PC2', 110, 340, 'VLAN 20'),
        SW1: blankSwitch('SW1', 'SW1', 350, 230, 'Switch Accès', ['f0/1', 'f0/2', 'g0/1']),
        R1: blankRouter('R1', 'R1', 620, 230, 'Routeur ROAS', ['g0/0']),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer PC1 (VLAN 10)',
        targetDeviceId: 'PC1',
        instruction: 'Attribuez 192.168.10.10/24 et la passerelle 192.168.10.1 sur PC1.',
        hint: 'ip addr add 192.168.10.10/24 dev eth0 → ip route add default via 192.168.10.1',
        expectedCommands: ['ip addr add 192.168.10.10/24 dev eth0', 'ip route add default via 192.168.10.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.10.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.10.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '192.168.10.10' && devs.PC1.defaultGateway === '192.168.10.1'
            ? { passed: true, message: 'PC1 prêt.' }
            : { passed: false, message: 'Configurez IP et passerelle sur PC1.' },
      },
      {
        id: 's2',
        title: 'Configurer PC2 (VLAN 20)',
        targetDeviceId: 'PC2',
        instruction: 'Attribuez 192.168.20.10/24 et la passerelle 192.168.20.1 sur PC2.',
        hint: 'ip addr add 192.168.20.10/24 dev eth0 → ip route add default via 192.168.20.1',
        expectedCommands: ['ip addr add 192.168.20.10/24 dev eth0', 'ip route add default via 192.168.20.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.20.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.20.1'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '192.168.20.10' && devs.PC2.defaultGateway === '192.168.20.1'
            ? { passed: true, message: 'PC2 prêt.' }
            : { passed: false, message: 'Configurez IP et passerelle sur PC2.' },
      },
      {
        id: 's3',
        title: 'VLANs et Trunk vers R1 sur SW1',
        targetDeviceId: 'SW1',
        instruction: 'Créez VLAN 10 et 20, assignez f0/1 (10), f0/2 (20), et passez g0/1 en trunk (10,20).',
        hint: 'vlan 10 → vlan 20 → f0/1 access 10 → f0/2 access 20 → g0/1 trunk',
        expectedCommands: [
          'configure terminal', 'vlan 10', 'vlan 20',
          'interface f0/1', 'switchport access vlan 10',
          'interface f0/2', 'switchport access vlan 20',
          'interface g0/1', 'switchport mode trunk', 'switchport trunk allowed vlan 10,20',
        ],
        stepTokens: [
          'configure', 'terminal', 'vlan', '10', '20', 'interface', 'f0/1', 'f0/2', 'g0/1',
          'switchport', 'access', 'mode', 'trunk', 'allowed', '10,20',
        ],
        verifyState: (devs) => {
          const sw = devs.SW1;
          if (sw.interfaces.f0_1?.accessVlan !== 10 || sw.interfaces.f0_2?.accessVlan !== 20) return { passed: false, message: 'Assignez f0/1 (10) et f0/2 (20).' };
          if (sw.interfaces.g0_1?.switchportMode !== 'trunk') return { passed: false, message: 'Passez g0/1 en trunk.' };
          return { passed: true, message: 'SW1 configuré.' };
        },
      },
      {
        id: 's4',
        title: 'Sous-interfaces dot1Q sur R1',
        targetDeviceId: 'R1',
        instruction: 'Activez g0/0 (no shutdown), puis créez g0/0.10 (dot1Q 10, 192.168.10.1) et g0/0.20 (dot1Q 20, 192.168.20.1).',
        hint: 'interface g0/0 → no shutdown → interface g0/0.10 → encapsulation dot1Q 10 → ip address ... → no shutdown → g0/0.20...',
        expectedCommands: [
          'configure terminal', 'interface g0/0', 'no shutdown',
          'interface g0/0.10', 'encapsulation dot1Q 10', 'ip address 192.168.10.1 255.255.255.0', 'no shutdown',
          'interface g0/0.20', 'encapsulation dot1Q 20', 'ip address 192.168.20.1 255.255.255.0', 'no shutdown',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/0.10', 'g0/0.20', 'encapsulation',
          'dot1Q', '10', '20', 'ip', 'address', '192.168.10.1', '192.168.20.1', '255.255.255.0', 'no', 'shutdown',
        ],
        verifyState: (devs) => {
          const r1 = devs.R1;
          if (r1.interfaces.g0_0?.shutdown) return { passed: false, message: 'Activez l’interface physique g0/0.' };
          const s10 = r1.interfaces['g0/0.10'];
          const s20 = r1.interfaces['g0/0.20'];
          if (!s10 || s10.encapsulationDot1Q !== 10 || s10.ip !== '192.168.10.1' || s10.shutdown) return { passed: false, message: 'Configurez et activez g0/0.10.' };
          if (!s20 || s20.encapsulationDot1Q !== 20 || s20.ip !== '192.168.20.1' || s20.shutdown) return { passed: false, message: 'Configurez et activez g0/0.20.' };
          return { passed: true, message: 'Routage Inter-VLAN ROAS actif.' };
        },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Inter-VLAN : PC1 (VLAN 10) -> PC2 (VLAN 20)', fromDeviceId: 'PC1', targetIpOrHost: '192.168.20.10', expectedReachable: true },
    ],
  },

  // 1.5 Routage Statique de 0 (4 PC · 2 Switches · 2 Routeurs)
  {
    id: 'lvl1-static-routing',
    level: 1,
    orderInLevel: 5,
    title: '1.5 Routage Statique de 0 (4 PC · 2 Switches · 2 Routeurs)',
    subtitle: 'Tout configurer de zéro : PC1..PC4, SW1, SW2, R1 et R2',
    domains: ['Routage Statique'],
    difficultyLabel: 'Niveau 1 · Assemblage',
    estimatedMinutes: 10,
    briefing:
      'Exercice complet depuis zéro : adressez les 4 postes (PC1, PC2 sur SW1 en 192.168.1.0/24 ; PC3, PC4 sur SW2 en 192.168.2.0/24), activez les interfaces de R1 et R2 puis ajoutez les routes statiques.',
    scenarioValues: [
      { label: 'LAN 1', value: '192.168.1.0/24 (GW .1, PC1 .10, PC2 .11)' },
      { label: 'WAN', value: '10.0.0.0/30 (R1 .1 <-> R2 .2)' },
      { label: 'LAN 2', value: '192.168.2.0/24 (GW .1, PC3 .10, PC4 .11)' },
    ],
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 75, 110),
        PC2: blankPc('PC2', 'PC2', 75, 340),
        SW1: blankSwitch('SW1', 'SW1', 210, 225, 'Switch Site 1', ['f0/1', 'f0/2', 'g0/1']),
        R1: blankRouter('R1', 'R1', 355, 225, 'Routeur 1', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 525, 225, 'Routeur 2', ['g0/1', 'g0/0']),
        SW2: blankSwitch('SW2', 'SW2', 665, 225, 'Switch Site 2', ['g0/1', 'f0/1', 'f0/2']),
        PC3: blankPc('PC3', 'PC3', 800, 110),
        PC4: blankPc('PC4', 'PC4', 800, 340),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'R2', fromInterface: 'g0_0', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l6', fromDevice: 'SW2', fromInterface: 'f0_1', toDevice: 'PC3', toInterface: 'eth0' },
        { id: 'l7', fromDevice: 'SW2', fromInterface: 'f0_2', toDevice: 'PC4', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer PC1 (192.168.1.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez 192.168.1.10/24 et la passerelle 192.168.1.1 sur PC1.',
        hint: 'ip addr add 192.168.1.10/24 dev eth0 → ip route add default via 192.168.1.1',
        expectedCommands: ['ip addr add 192.168.1.10/24 dev eth0', 'ip route add default via 192.168.1.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.1.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.1.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '192.168.1.10' && devs.PC1.defaultGateway === '192.168.1.1'
            ? { passed: true, message: 'PC1 OK.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'Configurer PC2 (192.168.1.11/24)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez 192.168.1.11/24 et la passerelle 192.168.1.1 sur PC2.',
        hint: 'ip addr add 192.168.1.11/24 dev eth0 → ip route add default via 192.168.1.1',
        expectedCommands: ['ip addr add 192.168.1.11/24 dev eth0', 'ip route add default via 192.168.1.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.1.11/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.1.1'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '192.168.1.11' && devs.PC2.defaultGateway === '192.168.1.1'
            ? { passed: true, message: 'PC2 OK.' }
            : { passed: false, message: 'Configurez PC2.' },
      },
      {
        id: 's3',
        title: 'Configurer PC3 (192.168.2.10/24)',
        targetDeviceId: 'PC3',
        instruction: 'Configurez 192.168.2.10/24 et la passerelle 192.168.2.1 sur PC3.',
        hint: 'ip addr add 192.168.2.10/24 dev eth0 → ip route add default via 192.168.2.1',
        expectedCommands: ['ip addr add 192.168.2.10/24 dev eth0', 'ip route add default via 192.168.2.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.2.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.2.1'],
        verifyState: (devs) =>
          devs.PC3.interfaces.eth0?.ip === '192.168.2.10' && devs.PC3.defaultGateway === '192.168.2.1'
            ? { passed: true, message: 'PC3 OK.' }
            : { passed: false, message: 'Configurez PC3.' },
      },
      {
        id: 's4',
        title: 'Configurer PC4 (192.168.2.11/24)',
        targetDeviceId: 'PC4',
        instruction: 'Configurez 192.168.2.11/24 et la passerelle 192.168.2.1 sur PC4.',
        hint: 'ip addr add 192.168.2.11/24 dev eth0 → ip route add default via 192.168.2.1',
        expectedCommands: ['ip addr add 192.168.2.11/24 dev eth0', 'ip route add default via 192.168.2.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.2.11/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.2.1'],
        verifyState: (devs) =>
          devs.PC4.interfaces.eth0?.ip === '192.168.2.11' && devs.PC4.defaultGateway === '192.168.2.1'
            ? { passed: true, message: 'PC4 OK.' }
            : { passed: false, message: 'Configurez PC4.' },
      },
      {
        id: 's5',
        title: 'Interfaces et route statique sur R1',
        targetDeviceId: 'R1',
        instruction: 'Configurez g0/0 (192.168.1.1/24), g0/1 (10.0.0.1/30), activez-les et ajoutez ip route 192.168.2.0 255.255.255.0 10.0.0.2.',
        hint: 'configure terminal → interface g0/0 → ... → interface g0/1 → ... → exit → ip route 192.168.2.0 255.255.255.0 10.0.0.2',
        expectedCommands: [
          'configure terminal', 'interface g0/0', 'ip address 192.168.1.1 255.255.255.0', 'no shutdown',
          'interface g0/1', 'ip address 10.0.0.1 255.255.255.252', 'no shutdown',
          'exit', 'ip route 192.168.2.0 255.255.255.0 10.0.0.2',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address',
          '192.168.1.1', '255.255.255.0', '10.0.0.1', '255.255.255.252', 'no', 'shutdown',
          'exit', 'route', '192.168.2.0', '10.0.0.2',
        ],
        verifyState: (devs) => {
          const r1 = devs.R1;
          if (r1.interfaces.g0_0?.shutdown || r1.interfaces.g0_0?.ip !== '192.168.1.1') return { passed: false, message: 'Configurez g0/0 sur R1.' };
          if (r1.interfaces.g0_1?.shutdown || r1.interfaces.g0_1?.ip !== '10.0.0.1') return { passed: false, message: 'Configurez g0/1 sur R1.' };
          if (!r1.staticRoutes.some((r) => r.network === '192.168.2.0' && r.nextHop === '10.0.0.2')) return { passed: false, message: 'Ajoutez la route statique sur R1.' };
          return { passed: true, message: 'R1 prêt.' };
        },
      },
      {
        id: 's6',
        title: 'Interfaces et route statique sur R2',
        targetDeviceId: 'R2',
        instruction: 'Configurez g0/0 (192.168.2.1/24), g0/1 (10.0.0.2/30), activez-les et ajoutez ip route 192.168.1.0 255.255.255.0 10.0.0.1.',
        hint: 'configure terminal → interface g0/0 → ... → interface g0/1 → ... → exit → ip route 192.168.1.0 255.255.255.0 10.0.0.1',
        expectedCommands: [
          'configure terminal', 'interface g0/0', 'ip address 192.168.2.1 255.255.255.0', 'no shutdown',
          'interface g0/1', 'ip address 10.0.0.2 255.255.255.252', 'no shutdown',
          'exit', 'ip route 192.168.1.0 255.255.255.0 10.0.0.1',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address',
          '192.168.2.1', '255.255.255.0', '10.0.0.2', '255.255.255.252', 'no', 'shutdown',
          'exit', 'route', '192.168.1.0', '10.0.0.1',
        ],
        verifyState: (devs) => {
          const r2 = devs.R2;
          if (r2.interfaces.g0_0?.shutdown || r2.interfaces.g0_0?.ip !== '192.168.2.1') return { passed: false, message: 'Configurez g0/0 sur R2.' };
          if (r2.interfaces.g0_1?.shutdown || r2.interfaces.g0_1?.ip !== '10.0.0.2') return { passed: false, message: 'Configurez g0/1 sur R2.' };
          if (!r2.staticRoutes.some((r) => r.network === '192.168.1.0' && r.nextHop === '10.0.0.1')) return { passed: false, message: 'Ajoutez la route statique sur R2.' };
          return { passed: true, message: 'Routage statique complet de zéro validé.' };
        },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping PC1 -> PC3', fromDeviceId: 'PC1', targetIpOrHost: '192.168.2.10', expectedReachable: true },
      { id: 't2', label: 'Ping PC2 -> PC4', fromDeviceId: 'PC2', targetIpOrHost: '192.168.2.11', expectedReachable: true },
    ],
  },

  // 1.6 Routage Dynamique OSPF Aire 0 de 0
  {
    id: 'lvl1-ospf-basics',
    level: 1,
    orderInLevel: 6,
    title: '1.6 Routage Dynamique OSPF Aire 0 de 0',
    subtitle: 'Adresser PC1, PC2, R1 et R2 et former la première adjacence OSPF',
    domains: ['OSPF & Dynamique'],
    difficultyLabel: 'Niveau 1 · Assemblage',
    estimatedMinutes: 8,
    briefing:
      'Initiez OSPF depuis zéro : adressez PC1 et PC2, configurez les interfaces sur R1 et R2 puis annoncez leurs réseaux respectifs dans router ospf 1 area 0 avec les masques génériques (wildcard).',
    scenarioValues: [
      { label: 'LAN 1', value: '192.168.10.0/24 (wildcard 0.0.0.255)' },
      { label: 'WAN', value: '10.0.0.0/30 (wildcard 0.0.0.3)' },
      { label: 'LAN 2', value: '192.168.20.0/24 (wildcard 0.0.0.255)' },
    ],
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 80, 225),
        SW1: blankSwitch('SW1', 'SW1', 210, 225, 'Switch 1', ['f0/1', 'g0/1']),
        R1: blankRouter('R1', 'R1', 355, 225, 'Routeur 1', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 525, 225, 'Routeur 2', ['g0/1', 'g0/0']),
        SW2: blankSwitch('SW2', 'SW2', 665, 225, 'Switch 2', ['g0/1', 'f0/1']),
        PC2: blankPc('PC2', 'PC2', 800, 225),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l3', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l4', fromDevice: 'R2', fromInterface: 'g0_0', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'SW2', fromInterface: 'f0_1', toDevice: 'PC2', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer PC1 (192.168.10.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez 192.168.10.10/24 et la passerelle 192.168.10.1 sur PC1.',
        hint: 'ip addr add 192.168.10.10/24 dev eth0 → ip route add default via 192.168.10.1',
        expectedCommands: ['ip addr add 192.168.10.10/24 dev eth0', 'ip route add default via 192.168.10.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.10.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.10.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '192.168.10.10' && devs.PC1.defaultGateway === '192.168.10.1'
            ? { passed: true, message: 'PC1 OK.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'Configurer PC2 (192.168.20.10/24)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez 192.168.20.10/24 et la passerelle 192.168.20.1 sur PC2.',
        hint: 'ip addr add 192.168.20.10/24 dev eth0 → ip route add default via 192.168.20.1',
        expectedCommands: ['ip addr add 192.168.20.10/24 dev eth0', 'ip route add default via 192.168.20.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.20.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.20.1'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '192.168.20.10' && devs.PC2.defaultGateway === '192.168.20.1'
            ? { passed: true, message: 'PC2 OK.' }
            : { passed: false, message: 'Configurez PC2.' },
      },
      {
        id: 's3',
        title: 'Interfaces et OSPF Aire 0 sur R1',
        targetDeviceId: 'R1',
        instruction: 'Configurez g0/0 (192.168.10.1/24), g0/1 (10.0.0.1/30) et router ospf 1 avec les 2 réseaux en area 0.',
        hint: 'configure terminal → interfaces → no shutdown → router ospf 1 → network 192.168.10.0 0.0.0.255 area 0 → network 10.0.0.0 0.0.0.3 area 0',
        expectedCommands: [
          'configure terminal', 'interface g0/0', 'ip address 192.168.10.1 255.255.255.0', 'no shutdown',
          'interface g0/1', 'ip address 10.0.0.1 255.255.255.252', 'no shutdown',
          'router ospf 1', 'network 192.168.10.0 0.0.0.255 area 0', 'network 10.0.0.0 0.0.0.3 area 0',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address',
          '192.168.10.1', '255.255.255.0', '10.0.0.1', '255.255.255.252', 'no', 'shutdown',
          'router', 'ospf', '1', 'network', '192.168.10.0', '0.0.0.255', '10.0.0.0', '0.0.0.3', 'area', '0',
        ],
        verifyState: (devs) => {
          const r1 = devs.R1;
          if (r1.interfaces.g0_0?.shutdown || r1.interfaces.g0_1?.shutdown) return { passed: false, message: 'Activez g0/0 et g0/1 sur R1.' };
          if (!r1.ospf || r1.ospf.networks.length < 2) return { passed: false, message: 'Annoncez les 2 réseaux OSPF sur R1.' };
          return { passed: true, message: 'R1 OSPF OK.' };
        },
      },
      {
        id: 's4',
        title: 'Interfaces et OSPF Aire 0 sur R2',
        targetDeviceId: 'R2',
        instruction: 'Configurez g0/0 (192.168.20.1/24), g0/1 (10.0.0.2/30) et router ospf 1 avec les 2 réseaux en area 0.',
        hint: 'configure terminal → interfaces → no shutdown → router ospf 1 → network 192.168.20.0 0.0.0.255 area 0 → network 10.0.0.0 0.0.0.3 area 0',
        expectedCommands: [
          'configure terminal', 'interface g0/0', 'ip address 192.168.20.1 255.255.255.0', 'no shutdown',
          'interface g0/1', 'ip address 10.0.0.2 255.255.255.252', 'no shutdown',
          'router ospf 1', 'network 192.168.20.0 0.0.0.255 area 0', 'network 10.0.0.0 0.0.0.3 area 0',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address',
          '192.168.20.1', '255.255.255.0', '10.0.0.2', '255.255.255.252', 'no', 'shutdown',
          'router', 'ospf', '1', 'network', '192.168.20.0', '0.0.0.255', '10.0.0.0', '0.0.0.3', 'area', '0',
        ],
        verifyState: (devs) => {
          const r2 = devs.R2;
          if (r2.interfaces.g0_0?.shutdown || r2.interfaces.g0_1?.shutdown) return { passed: false, message: 'Activez g0/0 et g0/1 sur R2.' };
          if (!r2.ospf || r2.ospf.networks.length < 2) return { passed: false, message: 'Annoncez les 2 réseaux OSPF sur R2.' };
          return { passed: true, message: 'Adjacence OSPF Aire 0 opérationnelle.' };
        },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping via OSPF : PC1 -> PC2', fromDeviceId: 'PC1', targetIpOrHost: '192.168.20.10', expectedReachable: true },
    ],
  },

  // 1.7 Serveur DHCP de 0 + Acquisition bail sur PC1/PC2
  {
    id: 'lvl1-dhcp-basics',
    level: 1,
    orderInLevel: 7,
    title: '1.7 Serveur DHCP sur Routeur de 0',
    subtitle: 'Configurer R1 en serveur DHCP et attribuer les baux réels à PC1 et PC2',
    domains: ['DHCP & Services IP'],
    difficultyLabel: 'Niveau 1 · Assemblage',
    estimatedMinutes: 7,
    briefing:
      'Aucun équipement n’est adressé : configurez le switch SW1 (VLAN 10), activez g0/0 sur R1 (192.168.10.1/24), créez le pool DHCP LAN_10 (en excluant .1 à .10) puis obtenez une IP dynamique sur PC1 et PC2 avec dhclient.',
    scenarioValues: [
      { label: 'Pool LAN_10', value: '192.168.10.0/24 · GW 192.168.10.1' },
      { label: 'Exclusions', value: '192.168.10.1 192.168.10.10' },
    ],
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 100, 120, 'Client DHCP'),
        PC2: blankPc('PC2', 'PC2', 100, 340, 'Client DHCP'),
        SW1: blankSwitch('SW1', 'SW1', 340, 230, 'Switch Accès', ['f0/1', 'f0/2', 'g0/1']),
        R1: blankRouter('R1', 'R1', 600, 230, 'Serveur DHCP', ['g0/0']),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer R1 (Interface + Pool DHCP)',
        targetDeviceId: 'R1',
        instruction:
          'Activez g0/0 (192.168.10.1 255.255.255.0), excluez 192.168.10.1 à 192.168.10.10 puis créez ip dhcp pool LAN_10.',
        hint: 'interface g0/0 → ip address ... → no shutdown → exit → ip dhcp excluded-address 192.168.10.1 192.168.10.10 → ip dhcp pool LAN_10 → network 192.168.10.0 255.255.255.0 → default-router 192.168.10.1',
        expectedCommands: [
          'configure terminal',
          'interface g0/0',
          'ip address 192.168.10.1 255.255.255.0',
          'no shutdown',
          'exit',
          'ip dhcp excluded-address 192.168.10.1 192.168.10.10',
          'ip dhcp pool LAN_10',
          'network 192.168.10.0 255.255.255.0',
          'default-router 192.168.10.1',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'ip', 'address', '192.168.10.1', '255.255.255.0',
          'no', 'shutdown', 'exit', 'dhcp', 'excluded-address', '192.168.10.10', 'pool', 'LAN_10',
          'network', '192.168.10.0', 'default-router',
        ],
        verifyState: (devs) => {
          const r1 = devs.R1;
          if (r1.interfaces.g0_0?.shutdown || r1.interfaces.g0_0?.ip !== '192.168.10.1') return { passed: false, message: 'Activez g0/0 (192.168.10.1) sur R1.' };
          const pool = r1.dhcpPools.LAN_10;
          if (!pool || !pool.network || !pool.defaultRouter) return { passed: false, message: 'Complétez le pool DHCP LAN_10 sur R1.' };
          if (!r1.dhcpExcluded.length) return { passed: false, message: 'Excluez les adresses .1 à .10.' };
          return { passed: true, message: 'Serveur DHCP prêt sur R1.' };
        },
      },
      {
        id: 's2',
        title: 'Obtenir une IP DHCP sur PC1',
        targetDeviceId: 'PC1',
        instruction: 'Lancez une requête DHCP réelle sur PC1 pour recevoir une IP du pool LAN_10.',
        hint: 'dhclient eth0',
        expectedCommands: ['dhclient eth0'],
        stepTokens: ['dhclient', 'eth0'],
        verifyState: (devs) => {
          const ip = devs.PC1.interfaces.eth0?.ip;
          if (!ip || !ip.startsWith('192.168.10.')) return { passed: false, message: 'Exécutez dhclient eth0 sur PC1.' };
          return { passed: true, message: `PC1 a reçu ${ip} par DHCP !` };
        },
      },
      {
        id: 's3',
        title: 'Obtenir une IP DHCP sur PC2',
        targetDeviceId: 'PC2',
        instruction: 'Lancez également dhclient eth0 sur PC2.',
        hint: 'dhclient eth0',
        expectedCommands: ['dhclient eth0'],
        stepTokens: ['dhclient', 'eth0'],
        verifyState: (devs) => {
          const ip = devs.PC2.interfaces.eth0?.ip;
          if (!ip || !ip.startsWith('192.168.10.')) return { passed: false, message: 'Exécutez dhclient eth0 sur PC2.' };
          return { passed: true, message: `PC2 a reçu ${ip} par DHCP !` };
        },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping PC1 -> Passerelle R1 (192.168.10.1)', fromDeviceId: 'PC1', targetIpOrHost: '192.168.10.1', expectedReachable: true },
    ],
  },

  // 1.8 NAT / PAT Overload de 0
  {
    id: 'lvl1-nat-pat',
    level: 1,
    orderInLevel: 8,
    title: '1.8 NAT / PAT Overload de 0',
    subtitle: 'Configurer PC1, R1 (NAT), R2 (FAI) et SRV-WEB depuis zéro',
    domains: ['NAT / PAT', 'Routage Statique'],
    difficultyLabel: 'Niveau 1 · Assemblage',
    estimatedMinutes: 8,
    briefing:
      'Construisez une sortie Internet par PAT Overload depuis zéro : adressez PC1 (LAN 192.168.1.0/24), configurez R1 (inside/outside, ACL 1, PAT overload, route par défaut), R2 (FAI) et démarrez SRV-WEB.',
    scenarioValues: [
      { label: 'LAN privé', value: '192.168.1.0/24 (PC1 .10, GW .1)' },
      { label: 'FAI / Public', value: '203.0.113.0/30 · SRV-WEB 198.51.100.10' },
    ],
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 80, 225),
        SW1: blankSwitch('SW1', 'SW1', 210, 225, 'Switch LAN', ['f0/1', 'g0/1']),
        R1: blankRouter('R1', 'R1', 355, 225, 'Routeur NAT', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 540, 225, 'Routeur FAI', ['g0/1', 'g0/0']),
        SRVWEB: blankServer('SRVWEB', 'SRV-WEB', 760, 225, 'Web · 198.51.100.10'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l3', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l4', fromDevice: 'R2', fromInterface: 'g0_0', toDevice: 'SRVWEB', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Adresser PC1 (192.168.1.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez 192.168.1.10/24 et la passerelle 192.168.1.1 sur PC1.',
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
        title: 'Interfaces, NAT Overload et route par défaut sur R1',
        targetDeviceId: 'R1',
        instruction:
          'Configurez g0/0 (192.168.1.1, ip nat inside), g0/1 (203.0.113.1/30, ip nat outside), ACL 1 pour 192.168.1.0, ip nat inside source list 1 interface g0/1 overload et route 0.0.0.0 via 203.0.113.2.',
        hint: 'g0/0 ip nat inside → g0/1 ip nat outside → access-list 1 permit 192.168.1.0 0.0.0.255 → ip nat inside source list 1 interface g0/1 overload → ip route 0.0.0.0 0.0.0.0 203.0.113.2',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 192.168.1.1 255.255.255.0', 'ip nat inside', 'no shutdown',
          'interface g0/1', 'ip address 203.0.113.1 255.255.255.252', 'ip nat outside', 'no shutdown',
          'exit',
          'access-list 1 permit 192.168.1.0 0.0.0.255',
          'ip nat inside source list 1 interface g0/1 overload',
          'ip route 0.0.0.0 0.0.0.0 203.0.113.2',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address', '192.168.1.1', '255.255.255.0',
          '203.0.113.1', '255.255.255.252', 'nat', 'inside', 'outside', 'no', 'shutdown', 'exit',
          'access-list', '1', 'permit', '192.168.1.0', '0.0.0.255', 'source', 'list', 'overload',
          'route', '0.0.0.0', '203.0.113.2',
        ],
        verifyState: (devs) => {
          const r1 = devs.R1;
          if (r1.interfaces.g0_0?.natDirection !== 'inside' || r1.interfaces.g0_1?.natDirection !== 'outside') return { passed: false, message: 'Configurez inside/outside sur R1.' };
          if (!r1.natRules.some((n) => n.type === 'overload')) return { passed: false, message: 'Ajoutez ip nat inside source list 1 interface g0/1 overload.' };
          if (!r1.staticRoutes.some((r) => r.network === '0.0.0.0')) return { passed: false, message: 'Ajoutez la route par défaut sur R1.' };
          return { passed: true, message: 'NAT Overload configuré sur R1.' };
        },
      },
      {
        id: 's3',
        title: 'Configurer le routeur FAI R2',
        targetDeviceId: 'R2',
        instruction: 'Configurez g0/1 (203.0.113.2/30), g0/0 (198.51.100.1/24) et la route de retour vers 192.168.1.0 via 203.0.113.1.',
        hint: 'interface g0/1 → ip address 203.0.113.2 255.255.255.252 → no shutdown → g0/0 ... → ip route 192.168.1.0 255.255.255.0 203.0.113.1',
        expectedCommands: [
          'configure terminal',
          'interface g0/1', 'ip address 203.0.113.2 255.255.255.252', 'no shutdown',
          'interface g0/0', 'ip address 198.51.100.1 255.255.255.0', 'no shutdown',
          'exit', 'ip route 192.168.1.0 255.255.255.0 203.0.113.1',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/1', 'g0/0', 'ip', 'address',
          '203.0.113.2', '255.255.255.252', '198.51.100.1', '255.255.255.0', 'no', 'shutdown',
          'exit', 'route', '192.168.1.0', '203.0.113.1',
        ],
        verifyState: (devs) => {
          const r2 = devs.R2;
          if (r2.interfaces.g0_0?.shutdown || r2.interfaces.g0_1?.shutdown) return { passed: false, message: 'Activez g0/0 et g0/1 sur R2.' };
          if (!r2.staticRoutes.length) return { passed: false, message: 'Ajoutez la route de retour sur R2.' };
          return { passed: true, message: 'R2 prêt.' };
        },
      },
      {
        id: 's4',
        title: 'Configurer et démarrer SRV-WEB',
        targetDeviceId: 'SRVWEB',
        instruction: 'Adressez SRV-WEB (198.51.100.10/24, GW 198.51.100.1) et démarrez nginx.',
        hint: 'ip addr add 198.51.100.10/24 dev eth0 → ip route add default via 198.51.100.1 → systemctl start nginx',
        expectedCommands: ['ip addr add 198.51.100.10/24 dev eth0', 'ip route add default via 198.51.100.1', 'systemctl start nginx'],
        stepTokens: ['ip', 'addr', 'add', '198.51.100.10/24', 'dev', 'eth0', 'route', 'default', 'via', '198.51.100.1', 'systemctl', 'start', 'nginx'],
        verifyState: (devs) =>
          devs.SRVWEB.interfaces.eth0?.ip === '198.51.100.10' && devs.SRVWEB.linux?.httpActive
            ? { passed: true, message: 'SRV-WEB prêt.' }
            : { passed: false, message: 'Adressez SRV-WEB et démarrez nginx.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTP NAT : PC1 -> http://198.51.100.10', fromDeviceId: 'PC1', targetIpOrHost: '198.51.100.10', expectedReachable: true, protocol: 'http' },
    ],
  },

  // 1.9 ACL Standard & Étendue de 0
  {
    id: 'lvl1-acl-basics',
    level: 1,
    orderInLevel: 9,
    title: '1.9 ACL Standard & Étendue de 0',
    subtitle: 'Monter le réseau et filtrer le trafic HTTP vs ICMP avec une ACL',
    domains: ['ACL & Sécurité'],
    difficultyLabel: 'Niveau 1 · Assemblage',
    estimatedMinutes: 8,
    briefing:
      'Configurez PC1, PC2, R1 et SRV-WEB depuis zéro, puis créez une ACL étendue WEB_FILTER sur R1 autorisant TCP/80 vers 172.16.0.10 mais bloquant ICMP depuis PC2 (192.168.1.20).',
    scenarioValues: [
      { label: 'PC1 / PC2', value: '192.168.1.10 et .20 /24 (GW .1)' },
      { label: 'SRV-WEB', value: '172.16.0.10/24 (GW .1)' },
    ],
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 90, 120),
        PC2: blankPc('PC2', 'PC2', 90, 340),
        SW1: blankSwitch('SW1', 'SW1', 260, 230, 'Switch LAN', ['f0/1', 'f0/2', 'g0/1']),
        R1: blankRouter('R1', 'R1', 475, 230, 'Routeur Pare-feu', ['g0/0', 'g0/1']),
        SRVWEB: blankServer('SRVWEB', 'SRV-WEB', 730, 230, 'Serveur Web'),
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
        id: 's1',
        title: 'Adresser PC1 (192.168.1.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez 192.168.1.10/24 et la passerelle 192.168.1.1 sur PC1.',
        hint: 'ip addr add 192.168.1.10/24 dev eth0 → ip route add default via 192.168.1.1',
        expectedCommands: ['ip addr add 192.168.1.10/24 dev eth0', 'ip route add default via 192.168.1.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.1.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.1.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '192.168.1.10' && devs.PC1.defaultGateway === '192.168.1.1'
            ? { passed: true, message: 'PC1 OK.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'Adresser PC2 (192.168.1.20/24)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez 192.168.1.20/24 et la passerelle 192.168.1.1 sur PC2.',
        hint: 'ip addr add 192.168.1.20/24 dev eth0 → ip route add default via 192.168.1.1',
        expectedCommands: ['ip addr add 192.168.1.20/24 dev eth0', 'ip route add default via 192.168.1.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.1.20/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.1.1'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '192.168.1.20' && devs.PC2.defaultGateway === '192.168.1.1'
            ? { passed: true, message: 'PC2 OK.' }
            : { passed: false, message: 'Configurez PC2.' },
      },
      {
        id: 's3',
        title: 'Adresser et démarrer SRV-WEB',
        targetDeviceId: 'SRVWEB',
        instruction: 'Configurez 172.16.0.10/24, GW 172.16.0.1 et démarrez nginx sur SRV-WEB.',
        hint: 'ip addr add 172.16.0.10/24 dev eth0 → ip route add default via 172.16.0.1 → systemctl start nginx',
        expectedCommands: ['ip addr add 172.16.0.10/24 dev eth0', 'ip route add default via 172.16.0.1', 'systemctl start nginx'],
        stepTokens: ['ip', 'addr', 'add', '172.16.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '172.16.0.1', 'systemctl', 'start', 'nginx'],
        verifyState: (devs) =>
          devs.SRVWEB.interfaces.eth0?.ip === '172.16.0.10' && devs.SRVWEB.linux?.httpActive
            ? { passed: true, message: 'SRV-WEB OK.' }
            : { passed: false, message: 'Configurez SRV-WEB et démarrez nginx.' },
      },
      {
        id: 's4',
        title: 'Interfaces et ACL WEB_FILTER sur R1',
        targetDeviceId: 'R1',
        instruction:
          'Activez g0/0 (192.168.1.1/24) et g0/1 (172.16.0.1/24), créez ip access-list extended WEB_FILTER (deny icmp host 192.168.1.20 any ; permit ip any any) et appliquez-la en in sur g0/0.',
        hint: 'interfaces g0/0 & g0/1 → ip access-list extended WEB_FILTER → deny icmp host 192.168.1.20 any → permit ip any any → interface g0/0 → ip access-group WEB_FILTER in',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 192.168.1.1 255.255.255.0', 'no shutdown',
          'interface g0/1', 'ip address 172.16.0.1 255.255.255.0', 'no shutdown',
          'exit',
          'ip access-list extended WEB_FILTER', 'deny icmp host 192.168.1.20 any', 'permit ip any any',
          'interface g0/0', 'ip access-group WEB_FILTER in',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address', '192.168.1.1',
          '172.16.0.1', '255.255.255.0', 'no', 'shutdown', 'exit', 'access-list', 'extended',
          'WEB_FILTER', 'deny', 'icmp', 'host', '192.168.1.20', 'any', 'permit', 'access-group', 'in',
        ],
        verifyState: (devs) => {
          const r1 = devs.R1;
          if (r1.interfaces.g0_0?.shutdown || r1.interfaces.g0_1?.shutdown) return { passed: false, message: 'Activez g0/0 et g0/1.' };
          if (r1.interfaces.g0_0?.accessGroupIn !== 'WEB_FILTER') return { passed: false, message: 'Appliquez WEB_FILTER en entrée sur g0/0.' };
          return { passed: true, message: 'ACL configurée sur R1.' };
        },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'PC1 autorisé (Ping) -> SRV-WEB', fromDeviceId: 'PC1', targetIpOrHost: '172.16.0.10', expectedReachable: true },
      { id: 't2', label: 'PC2 bloqué en ICMP -> SRV-WEB', fromDeviceId: 'PC2', targetIpOrHost: '172.16.0.10', expectedReachable: false },
      { id: 't3', label: 'PC2 autorisé en HTTP -> SRV-WEB', fromDeviceId: 'PC2', targetIpOrHost: '172.16.0.10', expectedReachable: true, protocol: 'http' },
    ],
  },

  // 1.10 Sécurité Switch & SSH Routeur de 0
  {
    id: 'lvl1-sec-ssh',
    level: 1,
    orderInLevel: 10,
    title: '1.10 Port-Security & SSH v2 de 0',
    subtitle: 'Durcissement complet de PC1, SW1 et R1 depuis zéro',
    domains: ['ACL & Sécurité', 'Bases CLI & Adressage'],
    difficultyLabel: 'Niveau 1 · Assemblage',
    estimatedMinutes: 7,
    briefing:
      'Sécurisez l’accès Switch et Routeur depuis zéro : adressez PC1, activez Port-Security sticky sur SW1 f0/1, puis configurez l’interface g0/0 et SSH v2 avec clés RSA 2048 sur R1.',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 120, 230),
        SW1: blankSwitch('SW1', 'SW1', 370, 230, 'Switch Sécurisé', ['f0/1', 'g0/1']),
        R1: blankRouter('R1', 'R1', 640, 230, 'Routeur SSH', ['g0/0']),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer PC1 (10.50.0.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez 10.50.0.10/24 et la passerelle 10.50.0.1 sur PC1.',
        hint: 'ip addr add 10.50.0.10/24 dev eth0 → ip route add default via 10.50.0.1',
        expectedCommands: ['ip addr add 10.50.0.10/24 dev eth0', 'ip route add default via 10.50.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.50.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.50.0.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '10.50.0.10' && devs.PC1.defaultGateway === '10.50.0.1'
            ? { passed: true, message: 'PC1 prêt.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'Port-Security sur SW1 f0/1',
        targetDeviceId: 'SW1',
        instruction: 'Activez switchport mode access, switchport port-security, maximum 1 et mac-address sticky sur f0/1.',
        hint: 'configure terminal → interface f0/1 → switchport mode access → switchport port-security → switchport port-security maximum 1 → switchport port-security mac-address sticky',
        expectedCommands: [
          'configure terminal', 'interface f0/1', 'switchport mode access',
          'switchport port-security', 'switchport port-security maximum 1', 'switchport port-security mac-address sticky',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'f0/1', 'switchport', 'mode', 'access',
          'port-security', 'maximum', '1', 'mac-address', 'sticky',
        ],
        verifyState: (devs) => {
          const f = devs.SW1.interfaces.f0_1;
          if (!f?.portSecurity || !f.portSecuritySticky || f.portSecurityMax !== 1) {
            return { passed: false, message: 'Activez Port-Security maximum 1 et sticky sur f0/1.' };
          }
          return { passed: true, message: 'SW1 protégé.' };
        },
      },
      {
        id: 's3',
        title: 'Interface & SSH v2 sur R1',
        targetDeviceId: 'R1',
        instruction:
          'Configurez g0/0 (10.50.0.1/24), ip domain-name corp.local, username admin secret cisco, crypto key generate rsa modulus 2048, ip ssh version 2 et line vty 0 15 (login local + transport input ssh).',
        hint: 'g0/0 → no shut → ip domain-name corp.local → username admin secret cisco → crypto key generate rsa modulus 2048 → ip ssh version 2 → line vty 0 15 → login local → transport input ssh',
        expectedCommands: [
          'configure terminal', 'interface g0/0', 'ip address 10.50.0.1 255.255.255.0', 'no shutdown', 'exit',
          'ip domain-name corp.local', 'username admin secret cisco', 'crypto key generate rsa modulus 2048',
          'ip ssh version 2', 'line vty 0 15', 'login local', 'transport input ssh',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'ip', 'address', '10.50.0.1', '255.255.255.0',
          'no', 'shutdown', 'exit', 'domain-name', 'corp.local', 'username', 'admin', 'secret', 'cisco',
          'crypto', 'key', 'generate', 'rsa', 'modulus', '2048', 'ssh', 'version', '2', 'line', 'vty', '0', '15',
          'login', 'local', 'transport', 'input',
        ],
        verifyState: (devs) => {
          const r1 = devs.R1;
          if (r1.interfaces.g0_0?.shutdown || r1.interfaces.g0_0?.ip !== '10.50.0.1') return { passed: false, message: 'Activez g0/0 sur R1.' };
          if (r1.security.sshVersion !== 2 || !r1.security.rsaModulus || !r1.security.vtyTransportInput?.includes('ssh')) {
            return { passed: false, message: 'Finalisez SSH v2, RSA et VTY sur R1.' };
          }
          return { passed: true, message: 'SSH v2 et Port-Security validés.' };
        },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping PC1 -> R1 (10.50.0.1)', fromDeviceId: 'PC1', targetIpOrHost: '10.50.0.1', expectedReachable: true },
    ],
  },

  // 1.11 Administration Linux, DNS & Nginx de 0
  {
    id: 'lvl1-linux-dns-web',
    level: 1,
    orderInLevel: 11,
    title: '1.11 Linux, DNS & Serveur Web de 0',
    subtitle: 'Configurer PC1, R1, SRV-DNS et SRV-WEB (Nginx + UFW) depuis zéro',
    domains: ['Services Linux & DNS/Web'],
    difficultyLabel: 'Niveau 1 · Assemblage',
    estimatedMinutes: 9,
    briefing:
      'Déployez un portail intranet complet depuis zéro : adressez PC1, configurez R1, créez l’enregistrement DNS "intranet.corp -> 10.20.0.80" sur SRV-DNS, puis adressez SRV-WEB, démarrez Nginx et ouvrez UFW 80/tcp.',
    scenarioValues: [
      { label: 'Client', value: 'PC1 192.168.10.10/24 (GW .1)' },
      { label: 'Serveurs', value: 'DNS 10.20.0.5 · WEB 10.20.0.80 (GW 10.20.0.1)' },
    ],
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 90, 230),
        SW1: blankSwitch('SW1', 'SW1', 260, 230, 'Switch Clients', ['f0/1', 'g0/1']),
        R1: blankRouter('R1', 'R1', 460, 230, 'Routeur Services', ['g0/0', 'g0/1']),
        SRVDNS: blankServer('SRVDNS', 'SRV-DNS', 690, 120, 'DNS vierge'),
        SRVWEB: blankServer('SRVWEB', 'SRV-WEB', 690, 340, 'Web vierge', {
          linux: { httpActive: false, httpPort: 80, ufwEnabled: true, firewallRules: [] },
        }),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l3', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'SRVDNS', toInterface: 'eth0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'SRVWEB', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer PC1',
        targetDeviceId: 'PC1',
        instruction: 'Configurez 192.168.10.10/24 et la passerelle 192.168.10.1 sur PC1.',
        hint: 'ip addr add 192.168.10.10/24 dev eth0 → ip route add default via 192.168.10.1',
        expectedCommands: ['ip addr add 192.168.10.10/24 dev eth0', 'ip route add default via 192.168.10.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.10.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.10.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '192.168.10.10' && devs.PC1.defaultGateway === '192.168.10.1'
            ? { passed: true, message: 'PC1 prêt.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'Interfaces sur R1',
        targetDeviceId: 'R1',
        instruction: 'Configurez g0/0 (192.168.10.1/24) et g0/1 (10.20.0.1/24) sur R1.',
        hint: 'interface g0/0 → ip address 192.168.10.1 255.255.255.0 → no shutdown → interface g0/1 → ip address 10.20.0.1 255.255.255.0 → no shutdown',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 192.168.10.1 255.255.255.0', 'no shutdown',
          'interface g0/1', 'ip address 10.20.0.1 255.255.255.0', 'no shutdown',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address',
          '192.168.10.1', '10.20.0.1', '255.255.255.0', 'no', 'shutdown',
        ],
        verifyState: (devs) =>
          !devs.R1.interfaces.g0_0?.shutdown && !devs.R1.interfaces.g0_1?.shutdown && devs.R1.interfaces.g0_1?.ip === '10.20.0.1'
            ? { passed: true, message: 'R1 prêt.' }
            : { passed: false, message: 'Activez g0/0 et g0/1 sur R1.' },
      },
      {
        id: 's3',
        title: 'Configurer SRV-DNS (IP + Zone intranet.corp)',
        targetDeviceId: 'SRVDNS',
        instruction: 'Adressez SRV-DNS (10.20.0.5/24, GW 10.20.0.1) et ajoutez l’enregistrement DNS intranet.corp -> 10.20.0.80.',
        hint: 'ip addr add 10.20.0.5/24 dev eth0 → ip route add default via 10.20.0.1 → dns add intranet.corp 10.20.0.80',
        expectedCommands: [
          'ip addr add 10.20.0.5/24 dev eth0',
          'ip route add default via 10.20.0.1',
          'dns add intranet.corp 10.20.0.80',
        ],
        stepTokens: ['ip', 'addr', 'add', '10.20.0.5/24', 'dev', 'eth0', 'route', 'default', 'via', '10.20.0.1', 'dns', 'intranet.corp', '10.20.0.80'],
        verifyState: (devs) =>
          devs.SRVDNS.interfaces.eth0?.ip === '10.20.0.5' && devs.SRVDNS.linux?.dnsRecords?.['intranet.corp'] === '10.20.0.80'
            ? { passed: true, message: 'SRV-DNS configuré.' }
            : { passed: false, message: 'Adressez SRV-DNS et ajoutez intranet.corp.' },
      },
      {
        id: 's4',
        title: 'Configurer SRV-WEB (IP + Nginx + UFW)',
        targetDeviceId: 'SRVWEB',
        instruction: 'Adressez SRV-WEB (10.20.0.80/24, GW 10.20.0.1), démarrez nginx et autorisez 80/tcp dans ufw.',
        hint: 'ip addr add 10.20.0.80/24 dev eth0 → ip route add default via 10.20.0.1 → systemctl start nginx → ufw allow 80/tcp',
        expectedCommands: [
          'ip addr add 10.20.0.80/24 dev eth0',
          'ip route add default via 10.20.0.1',
          'systemctl start nginx',
          'ufw allow 80/tcp',
        ],
        stepTokens: [
          'ip', 'addr', 'add', '10.20.0.80/24', 'dev', 'eth0', 'route', 'default', 'via', '10.20.0.1',
          'systemctl', 'start', 'nginx', 'ufw', 'allow', '80/tcp',
        ],
        verifyState: (devs) => {
          const w = devs.SRVWEB;
          if (w.interfaces.eth0?.ip !== '10.20.0.80' || !w.linux?.httpActive) return { passed: false, message: 'Adressez SRV-WEB et démarrez nginx.' };
          if (!(w.linux.firewallRules ?? []).some((r) => r.includes('80'))) return { passed: false, message: 'Ouvrez le port 80/tcp avec ufw.' };
          return { passed: true, message: 'Portail Linux opérationnel.' };
        },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTP + DNS : PC1 -> http://intranet.corp', fromDeviceId: 'PC1', targetIpOrHost: 'intranet.corp', expectedReachable: true, protocol: 'http' },
    ],
  },

  // 1.12 Grand Campus Multi-Équipements de 0 (6 PC · 3 Switches · 2 Routeurs)
  {
    id: 'lvl1-grand-campus',
    level: 1,
    orderInLevel: 12,
    title: '1.12 Grand Campus de 0 (6 PC · 3 Switches · 2 Routeurs)',
    subtitle: 'Topologie étendue entièrement configurée depuis zéro',
    domains: ['VLAN & Trunking', 'Routage Inter-VLAN', 'Routage Statique'],
    difficultyLabel: 'Niveau 1 · Grand Campus',
    estimatedMinutes: 14,
    briefing:
      'Grand exercice de synthèse Niveau 1 : 6 PCs, 3 switches (SW1, SW2, SW3) et 2 routeurs (R1, R2) entièrement vierges. Adressez les PCs (PC1/PC3 en VLAN 10, PC2 en VLAN 20, PC4..PC6 en 10.2.0.0/24), montez les VLANs/trunks et connectez R1 et R2.',
    scenarioValues: [
      { label: 'VLAN 10 / 20', value: '10.1.10.0/24 (PC1 .10, PC3 .11) · 10.1.20.0/24 (PC2 .10)' },
      { label: 'WAN / Annexe', value: '172.16.0.0/30 · Annexe 10.2.0.0/24 (PC4 .10, PC5 .11, PC6 .12)' },
    ],
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 70, 90, 'VLAN 10'),
        PC2: blankPc('PC2', 'PC2', 70, 240, 'VLAN 20'),
        PC3: blankPc('PC3', 'PC3', 70, 390, 'VLAN 10'),
        SW1: blankSwitch('SW1', 'SW1', 220, 165, 'Switch Nord', ['f0/1', 'f0/2', 'g0/1', 'g0/2']),
        SW2: blankSwitch('SW2', 'SW2', 220, 360, 'Switch Sud', ['f0/1', 'g0/1']),
        R1: blankRouter('R1', 'R1', 400, 165, 'Routeur Campus', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 560, 165, 'Routeur Annexe', ['g0/1', 'g0/0']),
        SW3: blankSwitch('SW3', 'SW3', 690, 260, 'Switch Annexe', ['g0/1', 'f0/1', 'f0/2', 'f0/3']),
        PC4: blankPc('PC4', 'PC4', 820, 110, 'Annexe'),
        PC5: blankPc('PC5', 'PC5', 820, 260, 'Annexe'),
        PC6: blankPc('PC6', 'PC6', 820, 410, 'Annexe'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'PC3', fromInterface: 'eth0', toDevice: 'SW2', toInterface: 'f0_1' },
        { id: 'l4', fromDevice: 'SW2', fromInterface: 'g0_1', toDevice: 'SW1', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'SW1', fromInterface: 'g0_2', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l6', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l7', fromDevice: 'R2', fromInterface: 'g0_0', toDevice: 'SW3', toInterface: 'g0_1' },
        { id: 'l8', fromDevice: 'SW3', fromInterface: 'f0_1', toDevice: 'PC4', toInterface: 'eth0' },
        { id: 'l9', fromDevice: 'SW3', fromInterface: 'f0_2', toDevice: 'PC5', toInterface: 'eth0' },
        { id: 'l10', fromDevice: 'SW3', fromInterface: 'f0_3', toDevice: 'PC6', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer PC1 (10.1.10.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Attribuez 10.1.10.10/24 et GW 10.1.10.1 à PC1.',
        hint: 'ip addr add 10.1.10.10/24 dev eth0 → ip route add default via 10.1.10.1',
        expectedCommands: ['ip addr add 10.1.10.10/24 dev eth0', 'ip route add default via 10.1.10.1'],
        stepTokens: ['ip', 'addr', 'add', '10.1.10.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.1.10.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '10.1.10.10' && devs.PC1.defaultGateway === '10.1.10.1'
            ? { passed: true, message: 'PC1 OK.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'Configurer PC2 (10.1.20.10/24)',
        targetDeviceId: 'PC2',
        instruction: 'Attribuez 10.1.20.10/24 et GW 10.1.20.1 à PC2.',
        hint: 'ip addr add 10.1.20.10/24 dev eth0 → ip route add default via 10.1.20.1',
        expectedCommands: ['ip addr add 10.1.20.10/24 dev eth0', 'ip route add default via 10.1.20.1'],
        stepTokens: ['ip', 'addr', 'add', '10.1.20.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.1.20.1'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '10.1.20.10' && devs.PC2.defaultGateway === '10.1.20.1'
            ? { passed: true, message: 'PC2 OK.' }
            : { passed: false, message: 'Configurez PC2.' },
      },
      {
        id: 's3',
        title: 'Configurer PC3 (10.1.10.11/24)',
        targetDeviceId: 'PC3',
        instruction: 'Attribuez 10.1.10.11/24 et GW 10.1.10.1 à PC3.',
        hint: 'ip addr add 10.1.10.11/24 dev eth0 → ip route add default via 10.1.10.1',
        expectedCommands: ['ip addr add 10.1.10.11/24 dev eth0', 'ip route add default via 10.1.10.1'],
        stepTokens: ['ip', 'addr', 'add', '10.1.10.11/24', 'dev', 'eth0', 'route', 'default', 'via', '10.1.10.1'],
        verifyState: (devs) =>
          devs.PC3.interfaces.eth0?.ip === '10.1.10.11' && devs.PC3.defaultGateway === '10.1.10.1'
            ? { passed: true, message: 'PC3 OK.' }
            : { passed: false, message: 'Configurez PC3.' },
      },
      {
        id: 's4',
        title: 'Configurer PC4, PC5, PC6 (Annexe 10.2.0.0/24)',
        targetDeviceId: 'PC4',
        instruction: 'Adressez PC4 en 10.2.0.10/24 (GW 10.2.0.1).',
        hint: 'ip addr add 10.2.0.10/24 dev eth0 → ip route add default via 10.2.0.1',
        expectedCommands: ['ip addr add 10.2.0.10/24 dev eth0', 'ip route add default via 10.2.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.2.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.2.0.1'],
        verifyState: (devs) =>
          devs.PC4.interfaces.eth0?.ip === '10.2.0.10' && devs.PC4.defaultGateway === '10.2.0.1'
            ? { passed: true, message: 'PC4 OK.' }
            : { passed: false, message: 'Configurez PC4.' },
      },
      {
        id: 's5',
        title: 'Configurer PC5 (10.2.0.11/24)',
        targetDeviceId: 'PC5',
        instruction: 'Adressez PC5 en 10.2.0.11/24 (GW 10.2.0.1).',
        hint: 'ip addr add 10.2.0.11/24 dev eth0 → ip route add default via 10.2.0.1',
        expectedCommands: ['ip addr add 10.2.0.11/24 dev eth0', 'ip route add default via 10.2.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.2.0.11/24', 'dev', 'eth0', 'route', 'default', 'via', '10.2.0.1'],
        verifyState: (devs) =>
          devs.PC5.interfaces.eth0?.ip === '10.2.0.11' && devs.PC5.defaultGateway === '10.2.0.1'
            ? { passed: true, message: 'PC5 OK.' }
            : { passed: false, message: 'Configurez PC5.' },
      },
      {
        id: 's6',
        title: 'Configurer PC6 (10.2.0.12/24)',
        targetDeviceId: 'PC6',
        instruction: 'Adressez PC6 en 10.2.0.12/24 (GW 10.2.0.1).',
        hint: 'ip addr add 10.2.0.12/24 dev eth0 → ip route add default via 10.2.0.1',
        expectedCommands: ['ip addr add 10.2.0.12/24 dev eth0', 'ip route add default via 10.2.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.2.0.12/24', 'dev', 'eth0', 'route', 'default', 'via', '10.2.0.1'],
        verifyState: (devs) =>
          devs.PC6.interfaces.eth0?.ip === '10.2.0.12' && devs.PC6.defaultGateway === '10.2.0.1'
            ? { passed: true, message: 'PC6 OK.' }
            : { passed: false, message: 'Configurez PC6.' },
      },
      {
        id: 's7',
        title: 'VLANs et Trunks sur SW1',
        targetDeviceId: 'SW1',
        instruction: 'Créez VLAN 10 et 20, assignez f0/1 (10) et f0/2 (20), et mettez g0/1 et g0/2 en trunk (10,20).',
        hint: 'vlan 10 → vlan 20 → f0/1 & f0/2 → g0/1 & g0/2 mode trunk',
        expectedCommands: [
          'configure terminal', 'vlan 10', 'vlan 20',
          'interface f0/1', 'switchport access vlan 10',
          'interface f0/2', 'switchport access vlan 20',
          'interface g0/1', 'switchport mode trunk', 'switchport trunk allowed vlan 10,20',
          'interface g0/2', 'switchport mode trunk', 'switchport trunk allowed vlan 10,20',
        ],
        stepTokens: [
          'configure', 'terminal', 'vlan', '10', '20', 'interface', 'f0/1', 'f0/2', 'g0/1', 'g0/2',
          'switchport', 'access', 'mode', 'trunk', 'allowed', '10,20',
        ],
        verifyState: (devs) => {
          const sw = devs.SW1;
          if (sw.interfaces.f0_1?.accessVlan !== 10 || sw.interfaces.f0_2?.accessVlan !== 20) return { passed: false, message: 'Assignez f0/1 (10) et f0/2 (20).' };
          if (sw.interfaces.g0_1?.switchportMode !== 'trunk' || sw.interfaces.g0_2?.switchportMode !== 'trunk') return { passed: false, message: 'Passez g0/1 et g0/2 en trunk.' };
          return { passed: true, message: 'SW1 configuré.' };
        },
      },
      {
        id: 's8',
        title: 'VLAN 10 et Trunk sur SW2',
        targetDeviceId: 'SW2',
        instruction: 'Créez VLAN 10 et 20, assignez f0/1 au VLAN 10 et mettez g0/1 en trunk (10,20).',
        hint: 'vlan 10 → vlan 20 → f0/1 access vlan 10 → g0/1 mode trunk allowed 10,20',
        expectedCommands: [
          'configure terminal', 'vlan 10', 'vlan 20',
          'interface f0/1', 'switchport access vlan 10',
          'interface g0/1', 'switchport mode trunk', 'switchport trunk allowed vlan 10,20',
        ],
        stepTokens: ['configure', 'terminal', 'vlan', '10', '20', 'interface', 'f0/1', 'g0/1', 'switchport', 'access', 'mode', 'trunk', 'allowed', '10,20'],
        verifyState: (devs) => {
          const sw = devs.SW2;
          if (sw.interfaces.f0_1?.accessVlan !== 10 || sw.interfaces.g0_1?.switchportMode !== 'trunk') {
            return { passed: false, message: 'Configurez f0/1 (VLAN 10) et g0/1 (trunk) sur SW2.' };
          }
          return { passed: true, message: 'SW2 configuré.' };
        },
      },
      {
        id: 's9',
        title: 'ROAS, WAN et Route Statique sur R1',
        targetDeviceId: 'R1',
        instruction: 'Activez g0/0, créez g0/0.10 (10.1.10.1/24) et g0/0.20 (10.1.20.1/24), configurez g0/1 (172.16.0.1/30) et la route vers 10.2.0.0 via 172.16.0.2.',
        hint: 'g0/0 no shut → g0/0.10 & .20 dot1Q → g0/1 172.16.0.1/30 → ip route 10.2.0.0 255.255.255.0 172.16.0.2',
        expectedCommands: [
          'configure terminal', 'interface g0/0', 'no shutdown',
          'interface g0/0.10', 'encapsulation dot1Q 10', 'ip address 10.1.10.1 255.255.255.0', 'no shutdown',
          'interface g0/0.20', 'encapsulation dot1Q 20', 'ip address 10.1.20.1 255.255.255.0', 'no shutdown',
          'interface g0/1', 'ip address 172.16.0.1 255.255.255.252', 'no shutdown',
          'exit', 'ip route 10.2.0.0 255.255.255.0 172.16.0.2',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/0.10', 'g0/0.20', 'g0/1', 'encapsulation',
          'dot1Q', '10', '20', 'ip', 'address', '10.1.10.1', '10.1.20.1', '255.255.255.0', '172.16.0.1',
          '255.255.255.252', 'no', 'shutdown', 'exit', 'route', '10.2.0.0', '172.16.0.2',
        ],
        verifyState: (devs) => {
          const r1 = devs.R1;
          if (!r1.interfaces['g0/0.10']?.ip || !r1.interfaces['g0/0.20']?.ip || r1.interfaces.g0_1?.shutdown) return { passed: false, message: 'Complétez ROAS et WAN sur R1.' };
          if (!r1.staticRoutes.some((r) => r.network === '10.2.0.0')) return { passed: false, message: 'Ajoutez ip route 10.2.0.0 sur R1.' };
          return { passed: true, message: 'R1 prêt.' };
        },
      },
      {
        id: 's10',
        title: 'WAN, LAN Annexe et Routes sur R2',
        targetDeviceId: 'R2',
        instruction: 'Configurez g0/1 (172.16.0.2/30), g0/0 (10.2.0.1/24) et les deux routes de retour (10.1.10.0 et 10.1.20.0 via 172.16.0.1).',
        hint: 'g0/1 & g0/0 → no shutdown → ip route 10.1.10.0 ... → ip route 10.1.20.0 ...',
        expectedCommands: [
          'configure terminal',
          'interface g0/1', 'ip address 172.16.0.2 255.255.255.252', 'no shutdown',
          'interface g0/0', 'ip address 10.2.0.1 255.255.255.0', 'no shutdown',
          'exit',
          'ip route 10.1.10.0 255.255.255.0 172.16.0.1',
          'ip route 10.1.20.0 255.255.255.0 172.16.0.1',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/1', 'g0/0', 'ip', 'address',
          '172.16.0.2', '255.255.255.252', '10.2.0.1', '255.255.255.0', 'no', 'shutdown',
          'exit', 'route', '10.1.10.0', '10.1.20.0', '172.16.0.1',
        ],
        verifyState: (devs) => {
          const r2 = devs.R2;
          if (r2.interfaces.g0_0?.shutdown || r2.interfaces.g0_1?.shutdown) return { passed: false, message: 'Activez g0/0 et g0/1 sur R2.' };
          if (r2.staticRoutes.length < 2) return { passed: false, message: 'Ajoutez les deux routes de retour sur R2.' };
          return { passed: true, message: 'Grand Campus 6 PC / 3 Switches / 2 Routeurs opérationnel.' };
        },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'PC3 (SW2 VLAN 10) -> PC6 (SW3 Annexe)', fromDeviceId: 'PC3', targetIpOrHost: '10.2.0.12', expectedReachable: true },
      { id: 't2', label: 'PC2 (SW1 VLAN 20) -> PC4 (SW3 Annexe)', fromDeviceId: 'PC2', targetIpOrHost: '10.2.0.10', expectedReachable: true },
    ],
  },
];
