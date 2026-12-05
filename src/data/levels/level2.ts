import { Scenario } from '../../types/network';
import { blankPc, blankRouter, blankServer, blankSwitch } from './helpers';

export const LEVEL2_SCENARIOS: Scenario[] = [
  // 2.1 Bases CLI, MOTD & Console avec intrus (de 0)
  {
    id: 'lvl2-cli-hardening',
    level: 2,
    orderInLevel: 1,
    title: '2.1 Bases CLI & Durcissement de 0 (Intrus)',
    subtitle: 'Configurer PC1, SW1 et R1 depuis zéro en écartant les faux mots-clés IOS',
    domains: ['Bases CLI & Adressage'],
    difficultyLabel: 'Niveau 2 · Détection d’intrus',
    estimatedMinutes: 6,
    briefing:
      'Des mots intrus ont été mélangés dans la liste ! Adressez PC1 (192.168.5.10/24), activez le secret et la bannière sur SW1, puis configurez R1 (hostname, console logging synchronous, g0/0 192.168.5.1/24).',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 120, 230),
        SW1: blankSwitch('SW1', 'SW1', 370, 230, 'Switch vierge', ['f0/1', 'g0/1']),
        R1: blankRouter('R1', 'Router', 630, 230, 'Routeur vierge', ['g0/0']),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer PC1 (192.168.5.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez 192.168.5.10/24 et la passerelle 192.168.5.1 sans cliquer sur les mots Cisco pièges.',
        hint: 'ip addr add 192.168.5.10/24 dev eth0 → ip route add default via 192.168.5.1',
        expectedCommands: ['ip addr add 192.168.5.10/24 dev eth0', 'ip route add default via 192.168.5.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.5.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.5.1'],
        distractorTokens: ['address', 'gateway', 'no-shutdown'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '192.168.5.10' && devs.PC1.defaultGateway === '192.168.5.1'
            ? { passed: true, message: 'PC1 OK.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'Bannière MOTD et Secret sur SW1',
        targetDeviceId: 'SW1',
        instruction: 'Configurez hostname SW1-ACCES, enable secret admin123 et banner motd #Acces_Interdit#.',
        hint: 'configure terminal → hostname SW1-ACCES → enable secret admin123 → banner motd #Acces_Interdit#',
        expectedCommands: ['configure terminal', 'hostname SW1-ACCES', 'enable secret admin123', 'banner motd #Acces_Interdit#'],
        stepTokens: ['configure', 'terminal', 'hostname', 'SW1-ACCES', 'enable', 'secret', 'admin123', 'banner', 'motd', '#Acces_Interdit#'],
        distractorTokens: ['password-hash', 'welcome', 'router-id'],
        verifyState: (devs) => {
          const sw = devs.SW1;
          if (sw.hostname !== 'SW1-ACCES' || sw.security.enableSecret !== 'admin123' || !sw.security.bannerMotd) {
            return { passed: false, message: 'Complétez hostname, enable secret et banner motd sur SW1.' };
          }
          return { passed: true, message: 'SW1 configuré.' };
        },
      },
      {
        id: 's3',
        title: 'Console & g0/0 sur R1',
        targetDeviceId: 'R1',
        instruction: 'Nommez R1-EDGE, configurez line console 0 (logging synchronous), puis activez g0/0 (192.168.5.1/24).',
        hint: 'hostname R1-EDGE → line console 0 → logging synchronous → interface g0/0 → ip address 192.168.5.1 255.255.255.0 → no shutdown',
        expectedCommands: [
          'configure terminal', 'hostname R1-EDGE', 'line console 0', 'logging synchronous',
          'interface g0/0', 'ip address 192.168.5.1 255.255.255.0', 'no shutdown',
        ],
        stepTokens: [
          'configure', 'terminal', 'hostname', 'R1-EDGE', 'line', 'console', '0', 'logging', 'synchronous',
          'interface', 'g0/0', 'ip', 'address', '192.168.5.1', '255.255.255.0', 'no', 'shutdown',
        ],
        distractorTokens: ['vty', 'async', '255.255.0.0'],
        verifyState: (devs) => {
          const r1 = devs.R1;
          if (r1.hostname !== 'R1-EDGE' || !r1.security.consoleLoggingSync || r1.interfaces.g0_0?.shutdown) {
            return { passed: false, message: 'Complétez hostname, logging synchronous et g0/0 sur R1.' };
          }
          return { passed: true, message: 'Durcissement CLI validé.' };
        },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping PC1 -> R1-EDGE (192.168.5.1)', fromDeviceId: 'PC1', targetIpOrHost: '192.168.5.1', expectedReachable: true },
    ],
  },

  // 2.2 Sous-réseaux /25 & /27 avec intrus (de 0)
  {
    id: 'lvl2-subnets-intruders',
    level: 2,
    orderInLevel: 2,
    title: '2.2 Sous-réseaux /25 & /27 de 0 (Intrus)',
    subtitle: 'Éviter les mauvais masques décimaux sur PC1, PC2, R1 et R2',
    domains: ['Bases CLI & Adressage', 'Routage Statique'],
    difficultyLabel: 'Niveau 2 · Détection d’intrus',
    estimatedMinutes: 7,
    briefing:
      'Reliez le LAN A (/25 = 255.255.255.128) et le LAN B (/27 = 255.255.255.224) via un lien /30. Attention aux masques pièges glissés dans les mots dispersés !',
    scenarioValues: [
      { label: 'LAN A (/25)', value: '172.20.1.0/25 (GW .1, PC1 .10)' },
      { label: 'LAN B (/27)', value: '172.20.2.32/27 (GW .33, PC2 .40)' },
      { label: 'WAN (/30)', value: '10.1.1.0/30 (.1 <-> .2)' },
    ],
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 100, 230),
        R1: blankRouter('R1', 'R1', 310, 230, 'Routeur A', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 540, 230, 'Routeur B', ['g0/1', 'g0/0']),
        PC2: blankPc('PC2', 'PC2', 750, 230),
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
        title: 'Configurer PC1 (/25)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez 172.20.1.10/25 et GW 172.20.1.1 sur PC1.',
        hint: 'ip addr add 172.20.1.10/25 dev eth0 → ip route add default via 172.20.1.1',
        expectedCommands: ['ip addr add 172.20.1.10/25 dev eth0', 'ip route add default via 172.20.1.1'],
        stepTokens: ['ip', 'addr', 'add', '172.20.1.10/25', 'dev', 'eth0', 'route', 'default', 'via', '172.20.1.1'],
        distractorTokens: ['172.20.1.10/24', '172.20.1.10/27'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '172.20.1.10' && devs.PC1.interfaces.eth0?.mask === '255.255.255.128'
            ? { passed: true, message: 'PC1 /25 OK.' }
            : { passed: false, message: 'Configurez 172.20.1.10/25 sur PC1.' },
      },
      {
        id: 's2',
        title: 'Configurer PC2 (/27)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez 172.20.2.40/27 et GW 172.20.2.33 sur PC2.',
        hint: 'ip addr add 172.20.2.40/27 dev eth0 → ip route add default via 172.20.2.33',
        expectedCommands: ['ip addr add 172.20.2.40/27 dev eth0', 'ip route add default via 172.20.2.33'],
        stepTokens: ['ip', 'addr', 'add', '172.20.2.40/27', 'dev', 'eth0', 'route', 'default', 'via', '172.20.2.33'],
        distractorTokens: ['172.20.2.40/24', '172.20.2.40/26'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '172.20.2.40' && devs.PC2.interfaces.eth0?.mask === '255.255.255.224'
            ? { passed: true, message: 'PC2 /27 OK.' }
            : { passed: false, message: 'Configurez 172.20.2.40/27 sur PC2.' },
      },
      {
        id: 's3',
        title: 'Interfaces et Route sur R1',
        targetDeviceId: 'R1',
        instruction: 'Configurez g0/0 (.1 /25), g0/1 (10.1.1.1 /30) et la route vers 172.20.2.32/27 via 10.1.1.2.',
        hint: 'Attention : /25 = 255.255.255.128, /27 = 255.255.255.224, /30 = 255.255.255.252.',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 172.20.1.1 255.255.255.128', 'no shutdown',
          'interface g0/1', 'ip address 10.1.1.1 255.255.255.252', 'no shutdown',
          'exit', 'ip route 172.20.2.32 255.255.255.224 10.1.1.2',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address',
          '172.20.1.1', '255.255.255.128', '10.1.1.1', '255.255.255.252', 'no', 'shutdown',
          'exit', 'route', '172.20.2.32', '255.255.255.224', '10.1.1.2',
        ],
        distractorTokens: ['255.255.255.192', '255.255.255.240', 'ospf'],
        verifyState: (devs) => {
          const r1 = devs.R1;
          if (r1.interfaces.g0_0?.mask !== '255.255.255.128' || r1.interfaces.g0_1?.shutdown) return { passed: false, message: 'Vérifiez g0/0 (/25) et g0/1 sur R1.' };
          if (!r1.staticRoutes.some((r) => r.network === '172.20.2.32' && r.mask === '255.255.255.224')) return { passed: false, message: 'Ajoutez ip route 172.20.2.32 255.255.255.224 10.1.1.2.' };
          return { passed: true, message: 'R1 prêt.' };
        },
      },
      {
        id: 's4',
        title: 'Interfaces et Route de retour sur R2',
        targetDeviceId: 'R2',
        instruction: 'Configurez g0/0 (172.20.2.33 /27), g0/1 (10.1.1.2 /30) et la route vers 172.20.1.0/25 via 10.1.1.1.',
        hint: 'g0/0 255.255.255.224 → g0/1 255.255.255.252 → ip route 172.20.1.0 255.255.255.128 10.1.1.1',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 172.20.2.33 255.255.255.224', 'no shutdown',
          'interface g0/1', 'ip address 10.1.1.2 255.255.255.252', 'no shutdown',
          'exit', 'ip route 172.20.1.0 255.255.255.128 10.1.1.1',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address',
          '172.20.2.33', '255.255.255.224', '10.1.1.2', '255.255.255.252', 'no', 'shutdown',
          'exit', 'route', '172.20.1.0', '255.255.255.128', '10.1.1.1',
        ],
        distractorTokens: ['255.255.255.0', '255.255.255.248'],
        verifyState: (devs) => {
          const r2 = devs.R2;
          if (r2.interfaces.g0_0?.mask !== '255.255.255.224' || r2.interfaces.g0_1?.shutdown) return { passed: false, message: 'Vérifiez g0/0 et g0/1 sur R2.' };
          if (!r2.staticRoutes.some((r) => r.network === '172.20.1.0' && r.mask === '255.255.255.128')) return { passed: false, message: 'Ajoutez ip route 172.20.1.0 255.255.255.128 10.1.1.1.' };
          return { passed: true, message: 'Sous-réseaux VLSM opérationnels.' };
        },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping /25 -> /27 : PC1 -> PC2', fromDeviceId: 'PC1', targetIpOrHost: '172.20.2.40', expectedReachable: true },
    ],
  },

  // 2.3 VLAN & Native VLAN 99 sur 3 Switches de 0 (Intrus)
  {
    id: 'lvl2-vlan-native-3sw',
    level: 2,
    orderInLevel: 3,
    title: '2.3 Native VLAN 99 sur 3 Switches de 0 (Intrus)',
    subtitle: 'Configurer PC1, PC2, SW1, SW2 et SW3 avec trunk Native VLAN 99',
    domains: ['VLAN & Trunking'],
    difficultyLabel: 'Niveau 2 · 3 Switches',
    estimatedMinutes: 8,
    briefing:
      'Chaîne de 3 switches vierges (SW1 - SW2 - SW3) reliant PC1 et PC2 sur le VLAN 30 (DATA). Configurez les PCs et déployez les trunks avec switchport trunk native vlan 99 sans tomber dans les pièges.',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 80, 230),
        SW1: blankSwitch('SW1', 'SW1', 250, 230, 'Switch 1', ['f0/1', 'g0/1']),
        SW2: blankSwitch('SW2', 'SW2', 440, 230, 'Switch 2 Transit', ['g0/1', 'g0/2']),
        SW3: blankSwitch('SW3', 'SW3', 630, 230, 'Switch 3', ['g0/1', 'f0/1']),
        PC2: blankPc('PC2', 'PC2', 800, 230),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l3', fromDevice: 'SW2', fromInterface: 'g0_2', toDevice: 'SW3', toInterface: 'g0_1' },
        { id: 'l4', fromDevice: 'SW3', fromInterface: 'f0_1', toDevice: 'PC2', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Adresser PC1 (10.30.0.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Attribuez 10.30.0.10/24 à PC1.',
        hint: 'ip addr add 10.30.0.10/24 dev eth0',
        expectedCommands: ['ip addr add 10.30.0.10/24 dev eth0'],
        stepTokens: ['ip', 'addr', 'add', '10.30.0.10/24', 'dev', 'eth0'],
        distractorTokens: ['vlan', 'trunk'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '10.30.0.10'
            ? { passed: true, message: 'PC1 OK.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'Adresser PC2 (10.30.0.20/24)',
        targetDeviceId: 'PC2',
        instruction: 'Attribuez 10.30.0.20/24 à PC2.',
        hint: 'ip addr add 10.30.0.20/24 dev eth0',
        expectedCommands: ['ip addr add 10.30.0.20/24 dev eth0'],
        stepTokens: ['ip', 'addr', 'add', '10.30.0.20/24', 'dev', 'eth0'],
        distractorTokens: ['ip-address', 'mask'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '10.30.0.20'
            ? { passed: true, message: 'PC2 OK.' }
            : { passed: false, message: 'Configurez PC2.' },
      },
      {
        id: 's3',
        title: 'SW1 : VLAN 30 & Trunk Native 99',
        targetDeviceId: 'SW1',
        instruction: 'Créez VLAN 30 et 99, placez f0/1 en access VLAN 30, puis g0/1 en trunk (native 99, allowed 30,99).',
        hint: 'vlan 30 → vlan 99 → f0/1 access 30 → g0/1 trunk + native vlan 99 + allowed 30,99',
        expectedCommands: [
          'configure terminal', 'vlan 30', 'vlan 99',
          'interface f0/1', 'switchport access vlan 30',
          'interface g0/1', 'switchport mode trunk', 'switchport trunk native vlan 99', 'switchport trunk allowed vlan 30,99',
        ],
        stepTokens: [
          'configure', 'terminal', 'vlan', '30', '99', 'interface', 'f0/1', 'g0/1',
          'switchport', 'access', 'mode', 'trunk', 'native', 'allowed', '30,99',
        ],
        distractorTokens: ['encapsulation', 'dot1q', 'default-vlan'],
        verifyState: (devs) => {
          const sw = devs.SW1;
          if (sw.interfaces.f0_1?.accessVlan !== 30 || sw.interfaces.g0_1?.trunkNativeVlan !== 99) {
            return { passed: false, message: 'Vérifiez f0/1 (VLAN 30) et g0/1 (trunk native 99) sur SW1.' };
          }
          return { passed: true, message: 'SW1 prêt.' };
        },
      },
      {
        id: 's4',
        title: 'SW2 (Transit) : Trunks g0/1 & g0/2 Native 99',
        targetDeviceId: 'SW2',
        instruction: 'Passez g0/1 et g0/2 en trunk avec native vlan 99 et allowed vlan 30,99.',
        hint: 'interface g0/1 → switchport mode trunk → native vlan 99 → allowed 30,99 → g0/2 idem',
        expectedCommands: [
          'configure terminal',
          'interface g0/1', 'switchport mode trunk', 'switchport trunk native vlan 99', 'switchport trunk allowed vlan 30,99',
          'interface g0/2', 'switchport mode trunk', 'switchport trunk native vlan 99', 'switchport trunk allowed vlan 30,99',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/1', 'g0/2', 'switchport', 'mode',
          'trunk', 'native', 'vlan', '99', 'allowed', '30,99',
        ],
        distractorTokens: ['access', 'routed'],
        verifyState: (devs) => {
          const sw = devs.SW2;
          if (sw.interfaces.g0_1?.trunkNativeVlan !== 99 || sw.interfaces.g0_2?.trunkNativeVlan !== 99) {
            return { passed: false, message: 'Configurez g0/1 et g0/2 en trunk native 99 sur SW2.' };
          }
          return { passed: true, message: 'SW2 prêt.' };
        },
      },
      {
        id: 's5',
        title: 'SW3 : VLAN 30 & Trunk Native 99',
        targetDeviceId: 'SW3',
        instruction: 'Placez f0/1 en access VLAN 30 et g0/1 en trunk (native 99, allowed 30,99).',
        hint: 'interface f0/1 → switchport access vlan 30 → interface g0/1 → switchport mode trunk → native 99 → allowed 30,99',
        expectedCommands: [
          'configure terminal', 'vlan 30', 'vlan 99',
          'interface f0/1', 'switchport access vlan 30',
          'interface g0/1', 'switchport mode trunk', 'switchport trunk native vlan 99', 'switchport trunk allowed vlan 30,99',
        ],
        stepTokens: [
          'configure', 'terminal', 'vlan', '30', '99', 'interface', 'f0/1', 'g0/1',
          'switchport', 'access', 'mode', 'trunk', 'native', 'allowed', '30,99',
        ],
        distractorTokens: ['ip', 'routing'],
        verifyState: (devs) => {
          const sw = devs.SW3;
          if (sw.interfaces.f0_1?.accessVlan !== 30 || sw.interfaces.g0_1?.trunkNativeVlan !== 99) {
            return { passed: false, message: 'Configurez f0/1 et g0/1 sur SW3.' };
          }
          return { passed: true, message: 'Chaîne 3 switches validée.' };
        },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping traversant 3 switches : PC1 -> PC2', fromDeviceId: 'PC1', targetIpOrHost: '10.30.0.20', expectedReachable: true },
    ],
  },

  // 2.4 Inter-VLAN ROAS avec intrus (de 0)
  {
    id: 'lvl2-roas-intruders',
    level: 2,
    orderInLevel: 4,
    title: '2.4 Inter-VLAN ROAS de 0 (Intrus)',
    subtitle: 'Configurer PC1, PC2, SW1 et R1 dot1Q avec pièges syntaxiques',
    domains: ['Routage Inter-VLAN', 'VLAN & Trunking'],
    difficultyLabel: 'Niveau 2 · Détection d’intrus',
    estimatedMinutes: 8,
    briefing:
      'Établissez le routage Inter-VLAN entre VLAN 10 (10.1.1.0/24) et VLAN 20 (10.1.2.0/24) depuis zéro tout en évitant les faux mots-clés dot1Q / ISL.',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 110, 120),
        PC2: blankPc('PC2', 'PC2', 110, 340),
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
        title: 'Adresser PC1 (10.1.1.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez 10.1.1.10/24 et GW 10.1.1.1 sur PC1.',
        hint: 'ip addr add 10.1.1.10/24 dev eth0 → ip route add default via 10.1.1.1',
        expectedCommands: ['ip addr add 10.1.1.10/24 dev eth0', 'ip route add default via 10.1.1.1'],
        stepTokens: ['ip', 'addr', 'add', '10.1.1.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.1.1.1'],
        distractorTokens: ['encapsulation', 'gateway'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '10.1.1.10' && devs.PC1.defaultGateway === '10.1.1.1'
            ? { passed: true, message: 'PC1 OK.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'Adresser PC2 (10.1.2.10/24)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez 10.1.2.10/24 et GW 10.1.2.1 sur PC2.',
        hint: 'ip addr add 10.1.2.10/24 dev eth0 → ip route add default via 10.1.2.1',
        expectedCommands: ['ip addr add 10.1.2.10/24 dev eth0', 'ip route add default via 10.1.2.1'],
        stepTokens: ['ip', 'addr', 'add', '10.1.2.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.1.2.1'],
        distractorTokens: ['dot1Q', 'vlan'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '10.1.2.10' && devs.PC2.defaultGateway === '10.1.2.1'
            ? { passed: true, message: 'PC2 OK.' }
            : { passed: false, message: 'Configurez PC2.' },
      },
      {
        id: 's3',
        title: 'SW1 : VLANs 10/20 et Trunk g0/1',
        targetDeviceId: 'SW1',
        instruction: 'Affectez f0/1 (VLAN 10), f0/2 (VLAN 20) et g0/1 en mode trunk (allowed 10,20).',
        hint: 'Évitez "isl" et "dot1Q" qui ne s’utilisent pas sur les ports access/trunk Cisco modernes.',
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
        distractorTokens: ['isl', 'dot1Q', 'encapsulation'],
        verifyState: (devs) =>
          devs.SW1.interfaces.f0_1?.accessVlan === 10 && devs.SW1.interfaces.f0_2?.accessVlan === 20 && devs.SW1.interfaces.g0_1?.switchportMode === 'trunk'
            ? { passed: true, message: 'SW1 OK.' }
            : { passed: false, message: 'Complétez SW1.' },
      },
      {
        id: 's4',
        title: 'R1 : Sous-interfaces dot1Q 10 et 20',
        targetDeviceId: 'R1',
        instruction: 'Activez g0/0, créez g0/0.10 (10.1.1.1) et g0/0.20 (10.1.2.1).',
        hint: 'Attention à bien choisir dot1Q et non isl ou vlan-id.',
        expectedCommands: [
          'configure terminal', 'interface g0/0', 'no shutdown',
          'interface g0/0.10', 'encapsulation dot1Q 10', 'ip address 10.1.1.1 255.255.255.0', 'no shutdown',
          'interface g0/0.20', 'encapsulation dot1Q 20', 'ip address 10.1.2.1 255.255.255.0', 'no shutdown',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/0.10', 'g0/0.20', 'encapsulation',
          'dot1Q', '10', '20', 'ip', 'address', '10.1.1.1', '10.1.2.1', '255.255.255.0', 'no', 'shutdown',
        ],
        distractorTokens: ['isl', 'switchport', 'trunk'],
        verifyState: (devs) => {
          const r1 = devs.R1;
          if (r1.interfaces.g0_0?.shutdown || !r1.interfaces['g0/0.10']?.ip || !r1.interfaces['g0/0.20']?.ip) {
            return { passed: false, message: 'Activez g0/0 et configurez g0/0.10 et g0/0.20.' };
          }
          return { passed: true, message: 'ROAS validé sans erreur syntaxique.' };
        },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Inter-VLAN : PC1 -> PC2', fromDeviceId: 'PC1', targetIpOrHost: '10.1.2.10', expectedReachable: true },
    ],
  },

  // 2.5 Routage Statique + Route par défaut 0.0.0.0 sur 3 Routeurs de 0 (Intrus)
  {
    id: 'lvl2-static-3routers',
    level: 2,
    orderInLevel: 5,
    title: '2.5 Routage Statique 3 Routeurs & 0.0.0.0 de 0 (Intrus)',
    subtitle: 'Configurer PC1, PC2 et 3 routeurs (R1, R2, R3) avec route par défaut',
    domains: ['Routage Statique'],
    difficultyLabel: 'Niveau 2 · 3 Routeurs',
    estimatedMinutes: 10,
    briefing:
      'Topologie à 3 routeurs (R1-R2-R3) entièrement vierge : configurez PC1, PC2, puis les interfaces et routes statiques (dont route par défaut 0.0.0.0 sur R1 et R3) en évitant les protocoles dynamiques intrus.',
    scenarioValues: [
      { label: 'Site 1 / Site 3', value: '192.168.1.0/24 (PC1 .10) · 192.168.3.0/24 (PC2 .10)' },
      { label: 'Liens WAN', value: '10.0.12.0/30 (R1-R2) · 10.0.23.0/30 (R2-R3)' },
    ],
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 80, 230),
        R1: blankRouter('R1', 'R1', 250, 230, 'Edge 1', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 440, 230, 'Cœur Transit', ['g0/0', 'g0/1']),
        R3: blankRouter('R3', 'R3', 630, 230, 'Edge 3', ['g0/1', 'g0/0']),
        PC2: blankPc('PC2', 'PC2', 800, 230),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l2', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_0' },
        { id: 'l3', fromDevice: 'R2', fromInterface: 'g0_1', toDevice: 'R3', toInterface: 'g0_1' },
        { id: 'l4', fromDevice: 'R3', fromInterface: 'g0_0', toDevice: 'PC2', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer PC1 & PC2',
        targetDeviceId: 'PC1',
        instruction: 'Configurez 192.168.1.10/24 et GW 192.168.1.1 sur PC1.',
        hint: 'ip addr add 192.168.1.10/24 dev eth0 → ip route add default via 192.168.1.1',
        expectedCommands: ['ip addr add 192.168.1.10/24 dev eth0', 'ip route add default via 192.168.1.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.1.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.1.1'],
        distractorTokens: ['ospf', 'rip'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '192.168.1.10' && devs.PC1.defaultGateway === '192.168.1.1'
            ? { passed: true, message: 'PC1 OK.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'Configurer PC2 (192.168.3.10/24)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez 192.168.3.10/24 et GW 192.168.3.1 sur PC2.',
        hint: 'ip addr add 192.168.3.10/24 dev eth0 → ip route add default via 192.168.3.1',
        expectedCommands: ['ip addr add 192.168.3.10/24 dev eth0', 'ip route add default via 192.168.3.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.3.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.3.1'],
        distractorTokens: ['gateway', 'nat'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '192.168.3.10' && devs.PC2.defaultGateway === '192.168.3.1'
            ? { passed: true, message: 'PC2 OK.' }
            : { passed: false, message: 'Configurez PC2.' },
      },
      {
        id: 's3',
        title: 'R1 : Interfaces & Route par défaut 0.0.0.0',
        targetDeviceId: 'R1',
        instruction: 'Configurez g0/0 (192.168.1.1/24), g0/1 (10.0.12.1/30) et ip route 0.0.0.0 0.0.0.0 10.0.12.2.',
        hint: 'Évitez ospf ou static-route !',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 192.168.1.1 255.255.255.0', 'no shutdown',
          'interface g0/1', 'ip address 10.0.12.1 255.255.255.252', 'no shutdown',
          'exit', 'ip route 0.0.0.0 0.0.0.0 10.0.12.2',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address', '192.168.1.1',
          '255.255.255.0', '10.0.12.1', '255.255.255.252', 'no', 'shutdown', 'exit', 'route', '0.0.0.0', '10.0.12.2',
        ],
        distractorTokens: ['ospf', 'static-route', 'area'],
        verifyState: (devs) =>
          !devs.R1.interfaces.g0_0?.shutdown && !devs.R1.interfaces.g0_1?.shutdown && devs.R1.staticRoutes.some((r) => r.network === '0.0.0.0')
            ? { passed: true, message: 'R1 OK.' }
            : { passed: false, message: 'Complétez R1.' },
      },
      {
        id: 's4',
        title: 'R2 : Transit 10.0.12.2 / 10.0.23.1 & 2 Routes',
        targetDeviceId: 'R2',
        instruction: 'Configurez g0/0 (10.0.12.2/30), g0/1 (10.0.23.1/30), et les routes vers 192.168.1.0 (via 10.0.12.1) et 192.168.3.0 (via 10.0.23.2).',
        hint: 'g0/0 & g0/1 → no shutdown → deux ip route.',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 10.0.12.2 255.255.255.252', 'no shutdown',
          'interface g0/1', 'ip address 10.0.23.1 255.255.255.252', 'no shutdown',
          'exit',
          'ip route 192.168.1.0 255.255.255.0 10.0.12.1',
          'ip route 192.168.3.0 255.255.255.0 10.0.23.2',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address', '10.0.12.2',
          '10.0.23.1', '255.255.255.252', 'no', 'shutdown', 'exit', 'route', '192.168.1.0',
          '192.168.3.0', '255.255.255.0', '10.0.12.1', '10.0.23.2',
        ],
        distractorTokens: ['rip', 'default-router'],
        verifyState: (devs) =>
          !devs.R2.interfaces.g0_0?.shutdown && !devs.R2.interfaces.g0_1?.shutdown && devs.R2.staticRoutes.length >= 2
            ? { passed: true, message: 'R2 OK.' }
            : { passed: false, message: 'Configurez interfaces et 2 routes sur R2.' },
      },
      {
        id: 's5',
        title: 'R3 : Interfaces & Route par défaut 0.0.0.0',
        targetDeviceId: 'R3',
        instruction: 'Configurez g0/0 (192.168.3.1/24), g0/1 (10.0.23.2/30) et ip route 0.0.0.0 0.0.0.0 10.0.23.1.',
        hint: 'g0/0 & g0/1 → no shutdown → ip route 0.0.0.0 0.0.0.0 10.0.23.1',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 192.168.3.1 255.255.255.0', 'no shutdown',
          'interface g0/1', 'ip address 10.0.23.2 255.255.255.252', 'no shutdown',
          'exit', 'ip route 0.0.0.0 0.0.0.0 10.0.23.1',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address', '192.168.3.1',
          '255.255.255.0', '10.0.23.2', '255.255.255.252', 'no', 'shutdown', 'exit', 'route', '0.0.0.0', '10.0.23.1',
        ],
        distractorTokens: ['eigrp', 'network'],
        verifyState: (devs) =>
          !devs.R3.interfaces.g0_0?.shutdown && !devs.R3.interfaces.g0_1?.shutdown && devs.R3.staticRoutes.some((r) => r.network === '0.0.0.0')
            ? { passed: true, message: 'Backbone statique 3 routeurs validé.' }
            : { passed: false, message: 'Complétez R3.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Multi-sauts 3 routeurs : PC1 -> PC2', fromDeviceId: 'PC1', targetIpOrHost: '192.168.3.10', expectedReachable: true },
    ],
  },

  // 2.6 OSPF 3 Routeurs (R1 · R2 · R3 · 3 Switches · 4 PC) de 0 (Intrus)
  {
    id: 'lvl2-3routers-ospf',
    level: 2,
    orderInLevel: 6,
    title: '2.6 Backbone 3 Routeurs OSPF de 0 (Intrus)',
    subtitle: 'Tout configurer de zéro sur 4 PC, R1, R2 et R3 en évitant les faux wildcards',
    domains: ['OSPF & Dynamique'],
    difficultyLabel: 'Niveau 2 · 3 Routeurs',
    estimatedMinutes: 12,
    briefing:
      '4 PCs répartis derrière 3 switches et 3 routeurs (R1-R2-R3) partent de zéro. Adressez les PCs, activez toutes les interfaces des 3 routeurs puis déployez router ospf 1 area 0 sans cliquer sur les sous-réseaux pièges.',
    scenarioValues: [
      { label: 'Sites 1 / 2 / 3', value: '192.168.1.0/24 · 192.168.2.0/24 · 192.168.3.0/24' },
      { label: 'Liens OSPF', value: '10.0.12.0/30 · 10.0.23.0/30 (Area 0)' },
    ],
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 80, 130),
        PC2: blankPc('PC2', 'PC2', 80, 340),
        SW1: blankSwitch('SW1', 'SW1', 210, 235, 'Switch Site 1', ['f0/1', 'f0/2', 'g0/1']),
        R1: blankRouter('R1', 'R1', 340, 235, 'Site 1', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 475, 110, 'Transit + Site 2', ['g0/0', 'g0/1', 'g0/2']),
        SW2: blankSwitch('SW2', 'SW2', 475, 290, 'Switch Site 2', ['g0/1', 'f0/1']),
        PC3: blankPc('PC3', 'PC3', 475, 420),
        R3: blankRouter('R3', 'R3', 625, 235, 'Site 3', ['g0/1', 'g0/0']),
        SW3: blankSwitch('SW3', 'SW3', 745, 235, 'Switch Site 3', ['g0/1', 'f0/1']),
        PC4: blankPc('PC4', 'PC4', 835, 235),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_0' },
        { id: 'l5', fromDevice: 'R2', fromInterface: 'g0_2', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l6', fromDevice: 'SW2', fromInterface: 'f0_1', toDevice: 'PC3', toInterface: 'eth0' },
        { id: 'l7', fromDevice: 'R2', fromInterface: 'g0_1', toDevice: 'R3', toInterface: 'g0_1' },
        { id: 'l8', fromDevice: 'R3', fromInterface: 'g0_0', toDevice: 'SW3', toInterface: 'g0_1' },
        { id: 'l9', fromDevice: 'SW3', fromInterface: 'f0_1', toDevice: 'PC4', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Adresser PC1 (192.168.1.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez 192.168.1.10/24 et GW 192.168.1.1 sur PC1.',
        hint: 'ip addr add 192.168.1.10/24 dev eth0 → ip route add default via 192.168.1.1',
        expectedCommands: ['ip addr add 192.168.1.10/24 dev eth0', 'ip route add default via 192.168.1.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.1.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.1.1'],
        distractorTokens: ['ospf'],
        verifyState: (devs) => devs.PC1.interfaces.eth0?.ip === '192.168.1.10' && devs.PC1.defaultGateway === '192.168.1.1' ? { passed: true, message: 'PC1 OK.' } : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'Adresser PC2 (192.168.1.11/24)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez 192.168.1.11/24 et GW 192.168.1.1 sur PC2.',
        hint: 'ip addr add 192.168.1.11/24 dev eth0 → ip route add default via 192.168.1.1',
        expectedCommands: ['ip addr add 192.168.1.11/24 dev eth0', 'ip route add default via 192.168.1.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.1.11/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.1.1'],
        distractorTokens: ['wildcard'],
        verifyState: (devs) => devs.PC2.interfaces.eth0?.ip === '192.168.1.11' && devs.PC2.defaultGateway === '192.168.1.1' ? { passed: true, message: 'PC2 OK.' } : { passed: false, message: 'Configurez PC2.' },
      },
      {
        id: 's3',
        title: 'Adresser PC3 (192.168.2.10/24)',
        targetDeviceId: 'PC3',
        instruction: 'Configurez 192.168.2.10/24 et GW 192.168.2.1 sur PC3.',
        hint: 'ip addr add 192.168.2.10/24 dev eth0 → ip route add default via 192.168.2.1',
        expectedCommands: ['ip addr add 192.168.2.10/24 dev eth0', 'ip route add default via 192.168.2.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.2.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.2.1'],
        distractorTokens: ['gateway'],
        verifyState: (devs) => devs.PC3.interfaces.eth0?.ip === '192.168.2.10' && devs.PC3.defaultGateway === '192.168.2.1' ? { passed: true, message: 'PC3 OK.' } : { passed: false, message: 'Configurez PC3.' },
      },
      {
        id: 's4',
        title: 'Adresser PC4 (192.168.3.10/24)',
        targetDeviceId: 'PC4',
        instruction: 'Configurez 192.168.3.10/24 et GW 192.168.3.1 sur PC4.',
        hint: 'ip addr add 192.168.3.10/24 dev eth0 → ip route add default via 192.168.3.1',
        expectedCommands: ['ip addr add 192.168.3.10/24 dev eth0', 'ip route add default via 192.168.3.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.3.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.3.1'],
        distractorTokens: ['area'],
        verifyState: (devs) => devs.PC4.interfaces.eth0?.ip === '192.168.3.10' && devs.PC4.defaultGateway === '192.168.3.1' ? { passed: true, message: 'PC4 OK.' } : { passed: false, message: 'Configurez PC4.' },
      },
      {
        id: 's5',
        title: 'Configurer R1 (Interfaces + OSPF Area 0)',
        targetDeviceId: 'R1',
        instruction: 'Activez g0/0 (192.168.1.1/24), g0/1 (10.0.12.1/30) et router ospf 1 (192.168.1.0 + 10.0.12.0 en area 0).',
        hint: 'Évitez 255.255.255.252 dans la commande network OSPF !',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 192.168.1.1 255.255.255.0', 'no shutdown',
          'interface g0/1', 'ip address 10.0.12.1 255.255.255.252', 'no shutdown',
          'router ospf 1', 'network 192.168.1.0 0.0.0.255 area 0', 'network 10.0.12.0 0.0.0.3 area 0',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address', '192.168.1.1',
          '255.255.255.0', '10.0.12.1', '255.255.255.252', 'no', 'shutdown', 'router', 'ospf', '1',
          'network', '192.168.1.0', '0.0.0.255', '10.0.12.0', '0.0.0.3', 'area', '0',
        ],
        distractorTokens: ['rip', 'eigrp', 'auto-summary'],
        verifyState: (devs) =>
          !devs.R1.interfaces.g0_0?.shutdown && !devs.R1.interfaces.g0_1?.shutdown && (devs.R1.ospf?.networks.length ?? 0) >= 2
            ? { passed: true, message: 'R1 OK.' }
            : { passed: false, message: 'Complétez R1.' },
      },
      {
        id: 's6',
        title: 'Configurer R2 (3 Interfaces + OSPF Area 0)',
        targetDeviceId: 'R2',
        instruction: 'Activez g0/0 (10.0.12.2/30), g0/1 (10.0.23.1/30), g0/2 (192.168.2.1/24) et annoncez les 3 réseaux en OSPF area 0.',
        hint: 'router ospf 1 → network 10.0.12.0 0.0.0.3 area 0 → network 10.0.23.0 0.0.0.3 area 0 → network 192.168.2.0 0.0.0.255 area 0',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 10.0.12.2 255.255.255.252', 'no shutdown',
          'interface g0/1', 'ip address 10.0.23.1 255.255.255.252', 'no shutdown',
          'interface g0/2', 'ip address 192.168.2.1 255.255.255.0', 'no shutdown',
          'router ospf 1', 'network 10.0.12.0 0.0.0.3 area 0', 'network 10.0.23.0 0.0.0.3 area 0', 'network 192.168.2.0 0.0.0.255 area 0',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'g0/2', 'ip', 'address', '10.0.12.2',
          '10.0.23.1', '255.255.255.252', '192.168.2.1', '255.255.255.0', 'no', 'shutdown', 'router', 'ospf', '1',
          'network', '10.0.12.0', '10.0.23.0', '0.0.0.3', '192.168.2.0', '0.0.0.255', 'area', '0',
        ],
        distractorTokens: ['bgp', 'version'],
        verifyState: (devs) =>
          !devs.R2.interfaces.g0_0?.shutdown && !devs.R2.interfaces.g0_1?.shutdown && !devs.R2.interfaces.g0_2?.shutdown && (devs.R2.ospf?.networks.length ?? 0) >= 3
            ? { passed: true, message: 'R2 OK.' }
            : { passed: false, message: 'Complétez les 3 interfaces et 3 réseaux OSPF sur R2.' },
      },
      {
        id: 's7',
        title: 'Configurer R3 (Interfaces + OSPF Area 0)',
        targetDeviceId: 'R3',
        instruction: 'Activez g0/1 (10.0.23.2/30), g0/0 (192.168.3.1/24) et annoncez 10.0.23.0 et 192.168.3.0 en OSPF area 0.',
        hint: 'Évitez les protocoles intrus.',
        expectedCommands: [
          'configure terminal',
          'interface g0/1', 'ip address 10.0.23.2 255.255.255.252', 'no shutdown',
          'interface g0/0', 'ip address 192.168.3.1 255.255.255.0', 'no shutdown',
          'router ospf 1', 'network 10.0.23.0 0.0.0.3 area 0', 'network 192.168.3.0 0.0.0.255 area 0',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/1', 'g0/0', 'ip', 'address', '10.0.23.2',
          '255.255.255.252', '192.168.3.1', '255.255.255.0', 'no', 'shutdown', 'router', 'ospf', '1',
          'network', '10.0.23.0', '0.0.0.3', '192.168.3.0', '0.0.0.255', 'area', '0',
        ],
        distractorTokens: ['passive-interface', 'bgp'],
        verifyState: (devs) =>
          !devs.R3.interfaces.g0_0?.shutdown && !devs.R3.interfaces.g0_1?.shutdown && (devs.R3.ospf?.networks.length ?? 0) >= 2
            ? { passed: true, message: 'Backbone OSPF 3 routeurs validé.' }
            : { passed: false, message: 'Complétez R3.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Multi-sauts : PC1 -> PC4', fromDeviceId: 'PC1', targetIpOrHost: '192.168.3.10', expectedReachable: true },
      { id: 't2', label: 'Transit : PC2 -> PC3', fromDeviceId: 'PC2', targetIpOrHost: '192.168.2.10', expectedReachable: true },
    ],
  },

  // 2.7 DHCP Multi-VLAN & Relais ip helper-address de 0 (Intrus)
  {
    id: 'lvl2-dhcp-relay',
    level: 2,
    orderInLevel: 7,
    title: '2.7 Relais DHCP (ip helper-address) de 0 (Intrus)',
    subtitle: 'Configurer R1 (Relais), R2 (Serveur DHCP central) et baux PC1/PC2',
    domains: ['DHCP & Services IP', 'Routage Statique'],
    difficultyLabel: 'Niveau 2 · Détection d’intrus',
    estimatedMinutes: 9,
    briefing:
      'Le serveur DHCP centralisé se trouve sur R2 (10.0.0.2). Configurez R1 (g0/0 192.168.10.1/24 avec ip helper-address 10.0.0.2), R2 (pool LAN10 + route de retour) puis obtenez une IP par DHCP sur PC1 et PC2.',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 90, 120, 'Client DHCP'),
        PC2: blankPc('PC2', 'PC2', 90, 340, 'Client DHCP'),
        SW1: blankSwitch('SW1', 'SW1', 260, 230, 'Switch LAN', ['f0/1', 'f0/2', 'g0/1']),
        R1: blankRouter('R1', 'R1', 460, 230, 'Relais DHCP', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 680, 230, 'Serveur DHCP', ['g0/1']),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'R1 : Interfaces & ip helper-address',
        targetDeviceId: 'R1',
        instruction: 'Configurez g0/0 (192.168.10.1/24) avec ip helper-address 10.0.0.2, et g0/1 (10.0.0.1/30).',
        hint: 'Attention aux intrus comme "dhcp-relay" ou "forward-address".',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 192.168.10.1 255.255.255.0', 'ip helper-address 10.0.0.2', 'no shutdown',
          'interface g0/1', 'ip address 10.0.0.1 255.255.255.252', 'no shutdown',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address', '192.168.10.1',
          '255.255.255.0', 'helper-address', '10.0.0.2', '10.0.0.1', '255.255.255.252', 'no', 'shutdown',
        ],
        distractorTokens: ['dhcp-relay', 'forward-address'],
        verifyState: (devs) => {
          const r1 = devs.R1;
          if (r1.interfaces.g0_0?.helperAddress !== '10.0.0.2' || r1.interfaces.g0_1?.shutdown) {
            return { passed: false, message: 'Configurez helper-address 10.0.0.2 et activez g0/0 et g0/1 sur R1.' };
          }
          return { passed: true, message: 'Relais R1 OK.' };
        },
      },
      {
        id: 's2',
        title: 'R2 : Interface, Route & Pool DHCP central',
        targetDeviceId: 'R2',
        instruction: 'Configurez g0/1 (10.0.0.2/30), la route de retour 192.168.10.0/24 via 10.0.0.1, puis ip dhcp pool LAN10 (network 192.168.10.0, default-router 192.168.10.1).',
        hint: 'g0/1 → ip route 192.168.10.0 ... → ip dhcp excluded-address 192.168.10.1 → ip dhcp pool LAN10 → network ... → default-router ...',
        expectedCommands: [
          'configure terminal',
          'interface g0/1', 'ip address 10.0.0.2 255.255.255.252', 'no shutdown', 'exit',
          'ip route 192.168.10.0 255.255.255.0 10.0.0.1',
          'ip dhcp excluded-address 192.168.10.1',
          'ip dhcp pool LAN10', 'network 192.168.10.0 255.255.255.0', 'default-router 192.168.10.1',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/1', 'ip', 'address', '10.0.0.2', '255.255.255.252',
          'no', 'shutdown', 'exit', 'route', '192.168.10.0', '255.255.255.0', '10.0.0.1', 'dhcp',
          'excluded-address', '192.168.10.1', 'pool', 'LAN10', 'network', 'default-router',
        ],
        distractorTokens: ['subnet-mask', 'gateway'],
        verifyState: (devs) => {
          const r2 = devs.R2;
          if (r2.interfaces.g0_1?.shutdown || !r2.staticRoutes.length || !r2.dhcpPools.LAN10?.defaultRouter) {
            return { passed: false, message: 'Activez g0/1, ajoutez la route de retour et le pool LAN10 sur R2.' };
          }
          return { passed: true, message: 'Serveur DHCP R2 prêt.' };
        },
      },
      {
        id: 's3',
        title: 'Obtenir baux DHCP sur PC1 & PC2',
        targetDeviceId: 'PC1',
        instruction: 'Exécutez dhclient eth0 sur PC1 pour recevoir une IP via le relais R1.',
        hint: 'dhclient eth0',
        expectedCommands: ['dhclient eth0'],
        stepTokens: ['dhclient', 'eth0'],
        distractorTokens: ['ipconfig-renew'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip?.startsWith('192.168.10.')
            ? { passed: true, message: `PC1 a reçu ${devs.PC1.interfaces.eth0.ip}.` }
            : { passed: false, message: 'Lancez dhclient eth0 sur PC1.' },
      },
      {
        id: 's4',
        title: 'Obtenir bail DHCP sur PC2',
        targetDeviceId: 'PC2',
        instruction: 'Exécutez dhclient eth0 sur PC2.',
        hint: 'dhclient eth0',
        expectedCommands: ['dhclient eth0'],
        stepTokens: ['dhclient', 'eth0'],
        distractorTokens: ['dhcp-request'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip?.startsWith('192.168.10.')
            ? { passed: true, message: `PC2 a reçu ${devs.PC2.interfaces.eth0.ip}.` }
            : { passed: false, message: 'Lancez dhclient eth0 sur PC2.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'PC1 joint le serveur DHCP R2 (10.0.0.2)', fromDeviceId: 'PC1', targetIpOrHost: '10.0.0.2', expectedReachable: true },
    ],
  },

  // 2.8 NAT Statique 1:1 & PAT avec intrus (de 0)
  {
    id: 'lvl2-nat-static-pat',
    level: 2,
    orderInLevel: 8,
    title: '2.8 NAT Statique & PAT Overload de 0 (Intrus)',
    subtitle: 'Configurer PC1, SRV-WEB, R1 (Static NAT + PAT) et R2 en écartant les intrus',
    domains: ['NAT / PAT', 'Routage Statique'],
    difficultyLabel: 'Niveau 2 · Détection d’intrus',
    estimatedMinutes: 9,
    briefing:
      'Publiez SRV-WEB (192.168.1.50 -> 203.0.113.50) via NAT statique tout en activant PAT Overload pour le LAN (192.168.1.0/24). Tous les équipements partent de zéro.',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 90, 120),
        SRVWEB: blankServer('SRVWEB', 'SRV-WEB', 90, 340, 'Web Interne'),
        SW1: blankSwitch('SW1', 'SW1', 250, 230, 'Switch LAN', ['f0/1', 'f0/2', 'g0/1']),
        R1: blankRouter('R1', 'R1', 440, 230, 'Routeur NAT', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 640, 230, 'Routeur FAI', ['g0/1', 'g0/0']),
        PC2: blankPc('PC2', 'PC2', 810, 230, 'Client Externe'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'SRVWEB', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'R2', fromInterface: 'g0_0', toDevice: 'PC2', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer PC1 & SRV-WEB',
        targetDeviceId: 'PC1',
        instruction: 'Configurez 192.168.1.10/24 et GW 192.168.1.1 sur PC1.',
        hint: 'ip addr add 192.168.1.10/24 dev eth0 → ip route add default via 192.168.1.1',
        expectedCommands: ['ip addr add 192.168.1.10/24 dev eth0', 'ip route add default via 192.168.1.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.1.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.1.1'],
        distractorTokens: ['nat'],
        verifyState: (devs) => devs.PC1.interfaces.eth0?.ip === '192.168.1.10' ? { passed: true, message: 'PC1 OK.' } : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'Configurer SRV-WEB (192.168.1.50/24 + Nginx)',
        targetDeviceId: 'SRVWEB',
        instruction: 'Configurez 192.168.1.50/24, GW 192.168.1.1 et démarrez nginx sur SRV-WEB.',
        hint: 'ip addr add 192.168.1.50/24 dev eth0 → ip route add default via 192.168.1.1 → systemctl start nginx',
        expectedCommands: ['ip addr add 192.168.1.50/24 dev eth0', 'ip route add default via 192.168.1.1', 'systemctl start nginx'],
        stepTokens: ['ip', 'addr', 'add', '192.168.1.50/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.1.1', 'systemctl', 'start', 'nginx'],
        distractorTokens: ['apache'],
        verifyState: (devs) => devs.SRVWEB.interfaces.eth0?.ip === '192.168.1.50' && devs.SRVWEB.linux?.httpActive ? { passed: true, message: 'SRV-WEB OK.' } : { passed: false, message: 'Configurez SRV-WEB.' },
      },
      {
        id: 's3',
        title: 'Configurer PC2 Externe (198.51.100.10/24)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez 198.51.100.10/24 et GW 198.51.100.1 sur PC2.',
        hint: 'ip addr add 198.51.100.10/24 dev eth0 → ip route add default via 198.51.100.1',
        expectedCommands: ['ip addr add 198.51.100.10/24 dev eth0', 'ip route add default via 198.51.100.1'],
        stepTokens: ['ip', 'addr', 'add', '198.51.100.10/24', 'dev', 'eth0', 'route', 'default', 'via', '198.51.100.1'],
        distractorTokens: ['inside'],
        verifyState: (devs) => devs.PC2.interfaces.eth0?.ip === '198.51.100.10' ? { passed: true, message: 'PC2 OK.' } : { passed: false, message: 'Configurez PC2.' },
      },
      {
        id: 's4',
        title: 'NAT Statique + PAT Overload sur R1',
        targetDeviceId: 'R1',
        instruction: 'Activez g0/0 (192.168.1.1, inside), g0/1 (203.0.113.1/30, outside), ip nat inside source static 192.168.1.50 203.0.113.50, PAT et route 0.0.0.0.',
        hint: 'Évitez "outbound" et "dynamic-nat".',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 192.168.1.1 255.255.255.0', 'ip nat inside', 'no shutdown',
          'interface g0/1', 'ip address 203.0.113.1 255.255.255.252', 'ip nat outside', 'no shutdown',
          'exit', 'access-list 1 permit 192.168.1.0 0.0.0.255',
          'ip nat inside source static 192.168.1.50 203.0.113.50',
          'ip nat inside source list 1 interface g0/1 overload',
          'ip route 0.0.0.0 0.0.0.0 203.0.113.2',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address', '192.168.1.1',
          '255.255.255.0', '203.0.113.1', '255.255.255.252', 'nat', 'inside', 'outside', 'no', 'shutdown',
          'exit', 'access-list', '1', 'permit', '192.168.1.0', '0.0.0.255', 'source', 'static',
          '192.168.1.50', '203.0.113.50', 'list', 'overload', 'route', '0.0.0.0', '203.0.113.2',
        ],
        distractorTokens: ['outbound', 'dynamic-nat'],
        verifyState: (devs) => {
          const r1 = devs.R1;
          if (!r1.natRules.some((n) => n.type === 'static') || !r1.natRules.some((n) => n.type === 'overload')) {
            return { passed: false, message: 'Ajoutez la règle NAT statique et la règle PAT overload sur R1.' };
          }
          return { passed: true, message: 'R1 NAT configuré.' };
        },
      },
      {
        id: 's5',
        title: 'Configurer R2 (FAI)',
        targetDeviceId: 'R2',
        instruction: 'Configurez g0/1 (203.0.113.2/30), g0/0 (198.51.100.1/24) et la route de retour 192.168.1.0 via 203.0.113.1.',
        hint: 'g0/1 & g0/0 → no shutdown → ip route 192.168.1.0 255.255.255.0 203.0.113.1',
        expectedCommands: [
          'configure terminal',
          'interface g0/1', 'ip address 203.0.113.2 255.255.255.252', 'no shutdown',
          'interface g0/0', 'ip address 198.51.100.1 255.255.255.0', 'no shutdown',
          'exit', 'ip route 192.168.1.0 255.255.255.0 203.0.113.1',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/1', 'g0/0', 'ip', 'address', '203.0.113.2',
          '255.255.255.252', '198.51.100.1', '255.255.255.0', 'no', 'shutdown', 'exit', 'route', '192.168.1.0', '203.0.113.1',
        ],
        distractorTokens: ['overload'],
        verifyState: (devs) =>
          !devs.R2.interfaces.g0_0?.shutdown && !devs.R2.interfaces.g0_1?.shutdown && devs.R2.staticRoutes.length > 0
            ? { passed: true, message: 'NAT Statique + PAT validé.' }
            : { passed: false, message: 'Complétez R2.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'PC1 -> PC2 Externe', fromDeviceId: 'PC1', targetIpOrHost: '198.51.100.10', expectedReachable: true },
      { id: 't2', label: 'HTTP PC2 -> SRV-WEB (192.168.1.50)', fromDeviceId: 'PC2', targetIpOrHost: '192.168.1.50', expectedReachable: true, protocol: 'http' },
    ],
  },

  // 2.9 ACL Étendue TCP/80 & Implicit Deny de 0 (Intrus)
  {
    id: 'lvl2-acl-intruders',
    level: 2,
    orderInLevel: 9,
    title: '2.9 ACL Étendue HTTP & Sécurité de 0 (Intrus)',
    subtitle: 'Monter PC1, PC2, R1, SRV-WEB et filtrer avec ip access-list extended',
    domains: ['ACL & Sécurité'],
    difficultyLabel: 'Niveau 2 · Détection d’intrus',
    estimatedMinutes: 8,
    briefing:
      'Autorisez uniquement HTTP (tcp any any eq 80) depuis 10.10.0.0/24 vers SRV-WEB (172.16.10.50), tout en bloquant ICMP. Évitez les mots pièges comme "drop" ou "allow".',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 100, 230),
        R1: blankRouter('R1', 'R1', 380, 230, 'Routeur Pare-feu', ['g0/0', 'g0/1']),
        SRVWEB: blankServer('SRVWEB', 'SRV-WEB', 700, 230, 'Web · 172.16.10.50'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l2', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'SRVWEB', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer PC1 (10.10.0.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez 10.10.0.10/24 et GW 10.10.0.1 sur PC1.',
        hint: 'ip addr add 10.10.0.10/24 dev eth0 → ip route add default via 10.10.0.1',
        expectedCommands: ['ip addr add 10.10.0.10/24 dev eth0', 'ip route add default via 10.10.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.10.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.0.1'],
        distractorTokens: ['permit'],
        verifyState: (devs) => devs.PC1.interfaces.eth0?.ip === '10.10.0.10' ? { passed: true, message: 'PC1 OK.' } : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'Configurer SRV-WEB (172.16.10.50/24 + Nginx)',
        targetDeviceId: 'SRVWEB',
        instruction: 'Configurez 172.16.10.50/24, GW 172.16.10.1 et démarrez nginx.',
        hint: 'ip addr add 172.16.10.50/24 dev eth0 → ip route add default via 172.16.10.1 → systemctl start nginx',
        expectedCommands: ['ip addr add 172.16.10.50/24 dev eth0', 'ip route add default via 172.16.10.1', 'systemctl start nginx'],
        stepTokens: ['ip', 'addr', 'add', '172.16.10.50/24', 'dev', 'eth0', 'route', 'default', 'via', '172.16.10.1', 'systemctl', 'start', 'nginx'],
        distractorTokens: ['deny'],
        verifyState: (devs) => devs.SRVWEB.interfaces.eth0?.ip === '172.16.10.50' && devs.SRVWEB.linux?.httpActive ? { passed: true, message: 'SRV-WEB OK.' } : { passed: false, message: 'Configurez SRV-WEB.' },
      },
      {
        id: 's3',
        title: 'Interfaces et ACL HTTP_ONLY sur R1',
        targetDeviceId: 'R1',
        instruction: 'Activez g0/0 (10.10.0.1/24), g0/1 (172.16.10.1/24), créez ip access-list extended HTTP_ONLY (permit tcp any any eq 80) et appliquez-la en out sur g0/1.',
        hint: 'En Cisco IOS on utilise permit/deny, jamais allow/drop !',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 10.10.0.1 255.255.255.0', 'no shutdown',
          'interface g0/1', 'ip address 172.16.10.1 255.255.255.0', 'no shutdown',
          'exit',
          'ip access-list extended HTTP_ONLY', 'permit tcp any any eq 80',
          'interface g0/1', 'ip access-group HTTP_ONLY out',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address', '10.10.0.1',
          '172.16.10.1', '255.255.255.0', 'no', 'shutdown', 'exit', 'access-list', 'extended',
          'HTTP_ONLY', 'permit', 'tcp', 'any', 'eq', '80', 'access-group', 'out',
        ],
        distractorTokens: ['allow', 'drop', 'http'],
        verifyState: (devs) =>
          !devs.R1.interfaces.g0_0?.shutdown && devs.R1.interfaces.g0_1?.accessGroupOut === 'HTTP_ONLY'
            ? { passed: true, message: 'ACL HTTP_ONLY appliquée.' }
            : { passed: false, message: 'Activez les interfaces et appliquez HTTP_ONLY out sur g0/1.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTP autorisé : PC1 -> SRV-WEB', fromDeviceId: 'PC1', targetIpOrHost: '172.16.10.50', expectedReachable: true, protocol: 'http' },
      { id: 't2', label: 'ICMP bloqué par implicit deny : PC1 -> SRV-WEB', fromDeviceId: 'PC1', targetIpOrHost: '172.16.10.50', expectedReachable: false },
    ],
  },

  // 2.10 Port-Security, BPDU Guard & SSH v2 de 0 (Intrus)
  {
    id: 'lvl2-portsec-bpdu-ssh',
    level: 2,
    orderInLevel: 10,
    title: '2.10 PortFast, BPDU Guard & SSH v2 de 0 (Intrus)',
    subtitle: 'Sécuriser SW1 (Spanning-Tree + Port-Security) et R1 (SSH v2)',
    domains: ['ACL & Sécurité', 'VLAN & Trunking'],
    difficultyLabel: 'Niveau 2 · Détection d’intrus',
    estimatedMinutes: 7,
    briefing:
      'Activez PortFast, BPDU Guard et Port-Security sur SW1, adressez PC1 et déployez SSH v2 sur R1 depuis zéro en écartant les intrus.',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 120, 230),
        SW1: blankSwitch('SW1', 'SW1', 380, 230, 'Switch Sécurisé', ['f0/1', 'g0/1']),
        R1: blankRouter('R1', 'R1', 650, 230, 'Routeur SSH', ['g0/0']),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer PC1 (192.168.99.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez 192.168.99.10/24 et GW 192.168.99.1 sur PC1.',
        hint: 'ip addr add 192.168.99.10/24 dev eth0 → ip route add default via 192.168.99.1',
        expectedCommands: ['ip addr add 192.168.99.10/24 dev eth0', 'ip route add default via 192.168.99.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.99.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.99.1'],
        distractorTokens: ['bpduguard'],
        verifyState: (devs) => devs.PC1.interfaces.eth0?.ip === '192.168.99.10' ? { passed: true, message: 'PC1 OK.' } : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'PortFast, BPDU Guard & Port-Security sur SW1',
        targetDeviceId: 'SW1',
        instruction: 'Sur SW1 f0/1 : activez spanning-tree portfast, spanning-tree bpduguard enable et switchport port-security.',
        hint: 'Attention aux intrus : stp-fast ou loopguard-off.',
        expectedCommands: [
          'configure terminal', 'interface f0/1', 'switchport mode access',
          'spanning-tree portfast', 'spanning-tree bpduguard enable', 'switchport port-security',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'f0/1', 'switchport', 'mode', 'access',
          'spanning-tree', 'portfast', 'bpduguard', 'enable', 'port-security',
        ],
        distractorTokens: ['stp-fast', 'rootguard-disable'],
        verifyState: (devs) => {
          const f = devs.SW1.interfaces.f0_1;
          if (!f?.portfast || !f.bpduguard || !f.portSecurity) return { passed: false, message: 'Activez portfast, bpduguard et port-security sur SW1 f0/1.' };
          return { passed: true, message: 'SW1 protégé.' };
        },
      },
      {
        id: 's3',
        title: 'SSH v2 & g0/0 sur R1',
        targetDeviceId: 'R1',
        instruction: 'Configurez g0/0 (192.168.99.1/24), domain-name sec.corp, username netadmin secret p4ss, RSA 2048, ip ssh version 2 et transport input ssh.',
        hint: 'Évitez telnet dans transport input !',
        expectedCommands: [
          'configure terminal', 'interface g0/0', 'ip address 192.168.99.1 255.255.255.0', 'no shutdown', 'exit',
          'ip domain-name sec.corp', 'username netadmin secret p4ss', 'crypto key generate rsa modulus 2048',
          'ip ssh version 2', 'line vty 0 15', 'login local', 'transport input ssh',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'ip', 'address', '192.168.99.1', '255.255.255.0',
          'no', 'shutdown', 'exit', 'domain-name', 'sec.corp', 'username', 'netadmin', 'secret', 'p4ss',
          'crypto', 'key', 'generate', 'rsa', 'modulus', '2048', 'ssh', 'version', '2', 'line', 'vty', '0', '15',
          'login', 'local', 'transport', 'input',
        ],
        distractorTokens: ['telnet', 'aes'],
        verifyState: (devs) =>
          !devs.R1.interfaces.g0_0?.shutdown && devs.R1.security.sshVersion === 2 && devs.R1.security.vtyTransportInput?.includes('ssh')
            ? { passed: true, message: 'SSH v2 et L2 Security validés.' }
            : { passed: false, message: 'Complétez R1.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping PC1 -> R1 (192.168.99.1)', fromDeviceId: 'PC1', targetIpOrHost: '192.168.99.1', expectedReachable: true },
    ],
  },

  // 2.11 Linux Pare-feu UFW, Bind9 DNS & Nginx de 0 (Intrus)
  {
    id: 'lvl2-linux-intruders',
    level: 2,
    orderInLevel: 11,
    title: '2.11 Linux UFW, DNS & Nginx de 0 (Intrus)',
    subtitle: 'Configurer PC1, R1, SRV-DNS et SRV-WEB avec pare-feu UFW actif',
    domains: ['Services Linux & DNS/Web'],
    difficultyLabel: 'Niveau 2 · Détection d’intrus',
    estimatedMinutes: 8,
    briefing:
      'Déployez http://app.lan depuis zéro sur PC1, R1, SRV-DNS et SRV-WEB (avec UFW activé : il faut autoriser 80/tcp). Évitez les commandes système inexistantes !',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 90, 230),
        R1: blankRouter('R1', 'R1', 350, 230, 'Routeur Services', ['g0/0', 'g0/1']),
        SRVDNS: blankServer('SRVDNS', 'SRV-DNS', 660, 120, 'Serveur DNS'),
        SRVWEB: blankServer('SRVWEB', 'SRV-WEB', 660, 340, 'Serveur Nginx + UFW'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l2', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'SRVDNS', toInterface: 'eth0' },
        { id: 'l3', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'SRVWEB', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer PC1 (192.168.1.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez 192.168.1.10/24 et GW 192.168.1.1 sur PC1.',
        hint: 'ip addr add 192.168.1.10/24 dev eth0 → ip route add default via 192.168.1.1',
        expectedCommands: ['ip addr add 192.168.1.10/24 dev eth0', 'ip route add default via 192.168.1.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.1.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.1.1'],
        distractorTokens: ['ifconfig-set'],
        verifyState: (devs) => devs.PC1.interfaces.eth0?.ip === '192.168.1.10' ? { passed: true, message: 'PC1 OK.' } : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'Configurer R1 (g0/0 & g0/1)',
        targetDeviceId: 'R1',
        instruction: 'Configurez g0/0 (192.168.1.1/24) et g0/1 (10.5.0.1/24) sur R1.',
        hint: 'interfaces g0/0 et g0/1 → no shutdown',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 192.168.1.1 255.255.255.0', 'no shutdown',
          'interface g0/1', 'ip address 10.5.0.1 255.255.255.0', 'no shutdown',
        ],
        stepTokens: ['configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address', '192.168.1.1', '10.5.0.1', '255.255.255.0', 'no', 'shutdown'],
        distractorTokens: ['ufw'],
        verifyState: (devs) => !devs.R1.interfaces.g0_0?.shutdown && devs.R1.interfaces.g0_1?.ip === '10.5.0.1' ? { passed: true, message: 'R1 OK.' } : { passed: false, message: 'Activez g0/0 et g0/1 sur R1.' },
      },
      {
        id: 's3',
        title: 'Configurer SRV-DNS (app.lan -> 10.5.0.80)',
        targetDeviceId: 'SRVDNS',
        instruction: 'Adressez SRV-DNS (10.5.0.5/24, GW 10.5.0.1) et ajoutez dns add app.lan 10.5.0.80.',
        hint: 'Évitez "bind-add" ou "dns-record".',
        expectedCommands: ['ip addr add 10.5.0.5/24 dev eth0', 'ip route add default via 10.5.0.1', 'dns add app.lan 10.5.0.80'],
        stepTokens: ['ip', 'addr', 'add', '10.5.0.5/24', 'dev', 'eth0', 'route', 'default', 'via', '10.5.0.1', 'dns', 'app.lan', '10.5.0.80'],
        distractorTokens: ['bind-add', 'zone-create'],
        verifyState: (devs) => devs.SRVDNS.interfaces.eth0?.ip === '10.5.0.5' && devs.SRVDNS.linux?.dnsRecords?.['app.lan'] === '10.5.0.80' ? { passed: true, message: 'DNS OK.' } : { passed: false, message: 'Complétez SRV-DNS.' },
      },
      {
        id: 's4',
        title: 'Configurer SRV-WEB (IP + Nginx + UFW)',
        targetDeviceId: 'SRVWEB',
        instruction: 'Adressez SRV-WEB (10.5.0.80/24, GW 10.5.0.1), démarrez nginx, activez ufw (ufw enable) et autorisez 80/tcp.',
        hint: 'systemctl start nginx → ufw enable → ufw allow 80/tcp',
        expectedCommands: ['ip addr add 10.5.0.80/24 dev eth0', 'ip route add default via 10.5.0.1', 'systemctl start nginx', 'ufw enable', 'ufw allow 80/tcp'],
        stepTokens: ['ip', 'addr', 'add', '10.5.0.80/24', 'dev', 'eth0', 'route', 'default', 'via', '10.5.0.1', 'systemctl', 'start', 'nginx', 'ufw', 'enable', 'allow', '80/tcp'],
        distractorTokens: ['service-on', 'iptables-open'],
        verifyState: (devs) => {
          const w = devs.SRVWEB;
          if (w.interfaces.eth0?.ip !== '10.5.0.80' || !w.linux?.httpActive || !w.linux.ufwEnabled) return { passed: false, message: 'Configurez IP, nginx et ufw enable sur SRV-WEB.' };
          if (!(w.linux.firewallRules ?? []).some((r) => r.includes('80'))) return { passed: false, message: 'Ouvrez 80/tcp avec ufw allow.' };
          return { passed: true, message: 'Services Linux sécurisés validés.' };
        },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTP + DNS : PC1 -> http://app.lan', fromDeviceId: 'PC1', targetIpOrHost: 'app.lan', expectedReachable: true, protocol: 'http' },
    ],
  },

  // 2.12 Infrastructure Combinée Niveau 2 de 0 (Intrus)
  {
    id: 'lvl2-combined-infra',
    level: 2,
    orderInLevel: 12,
    title: '2.12 Synthèse Niveau 2 de 0 (VLAN + OSPF + Web)',
    subtitle: '4 équipements configurés de zéro avec détection d’intrus',
    domains: ['VLAN & Trunking', 'Routage Inter-VLAN', 'OSPF & Dynamique', 'Services Linux & DNS/Web'],
    difficultyLabel: 'Niveau 2 · Synthèse',
    estimatedMinutes: 11,
    briefing:
      'Combinez VLAN 10, Router-on-a-Stick, OSPF entre R1 et R2 et serveur Web Linux SRV-WEB entièrement depuis zéro tout en évitant les intrus syntaxiques.',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 80, 230),
        SW1: blankSwitch('SW1', 'SW1', 230, 230, 'Switch VLAN 10', ['f0/1', 'g0/1']),
        R1: blankRouter('R1', 'R1', 400, 230, 'ROAS + OSPF', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 580, 230, 'OSPF + Web GW', ['g0/1', 'g0/0']),
        SRVWEB: blankServer('SRVWEB', 'SRV-WEB', 780, 230, 'Serveur Web'),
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
        title: 'Configurer PC1 (192.168.10.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez 192.168.10.10/24 et GW 192.168.10.1 sur PC1.',
        hint: 'ip addr add 192.168.10.10/24 dev eth0 → ip route add default via 192.168.10.1',
        expectedCommands: ['ip addr add 192.168.10.10/24 dev eth0', 'ip route add default via 192.168.10.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.10.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.10.1'],
        distractorTokens: ['vlan'],
        verifyState: (devs) => devs.PC1.interfaces.eth0?.ip === '192.168.10.10' ? { passed: true, message: 'PC1 OK.' } : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'SW1 : VLAN 10 & Trunk g0/1',
        targetDeviceId: 'SW1',
        instruction: 'Créez VLAN 10, placez f0/1 en access VLAN 10 et g0/1 en trunk (10).',
        hint: 'vlan 10 → interface f0/1 → access 10 → g0/1 trunk allowed 10',
        expectedCommands: ['configure terminal', 'vlan 10', 'interface f0/1', 'switchport access vlan 10', 'interface g0/1', 'switchport mode trunk', 'switchport trunk allowed vlan 10'],
        stepTokens: ['configure', 'terminal', 'vlan', '10', 'interface', 'f0/1', 'g0/1', 'switchport', 'access', 'mode', 'trunk', 'allowed'],
        distractorTokens: ['dot1Q'],
        verifyState: (devs) => devs.SW1.interfaces.f0_1?.accessVlan === 10 && devs.SW1.interfaces.g0_1?.switchportMode === 'trunk' ? { passed: true, message: 'SW1 OK.' } : { passed: false, message: 'Configurez SW1.' },
      },
      {
        id: 's3',
        title: 'R1 : ROAS + WAN + OSPF',
        targetDeviceId: 'R1',
        instruction: 'Activez g0/0, créez g0/0.10 (192.168.10.1/24), g0/1 (10.0.0.1/30) et router ospf 1 (192.168.10.0 & 10.0.0.0 en area 0).',
        hint: 'g0/0 no shut → g0/0.10 dot1Q 10 → g0/1 → router ospf 1',
        expectedCommands: [
          'configure terminal', 'interface g0/0', 'no shutdown',
          'interface g0/0.10', 'encapsulation dot1Q 10', 'ip address 192.168.10.1 255.255.255.0', 'no shutdown',
          'interface g0/1', 'ip address 10.0.0.1 255.255.255.252', 'no shutdown',
          'router ospf 1', 'network 192.168.10.0 0.0.0.255 area 0', 'network 10.0.0.0 0.0.0.3 area 0',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/0.10', 'g0/1', 'encapsulation', 'dot1Q', '10',
          'ip', 'address', '192.168.10.1', '255.255.255.0', '10.0.0.1', '255.255.255.252', 'no', 'shutdown',
          'router', 'ospf', '1', 'network', '192.168.10.0', '0.0.0.255', '10.0.0.0', '0.0.0.3', 'area', '0',
        ],
        distractorTokens: ['isl', 'rip'],
        verifyState: (devs) =>
          !devs.R1.interfaces.g0_0?.shutdown && devs.R1.interfaces['g0/0.10']?.ip === '192.168.10.1' && (devs.R1.ospf?.networks.length ?? 0) >= 2
            ? { passed: true, message: 'R1 OK.' }
            : { passed: false, message: 'Complétez R1.' },
      },
      {
        id: 's4',
        title: 'R2 & SRV-WEB',
        targetDeviceId: 'R2',
        instruction: 'Sur R2, configurez g0/1 (10.0.0.2/30), g0/0 (172.16.0.1/24) et OSPF Aire 0.',
        hint: 'g0/1 & g0/0 → router ospf 1 → network 10.0.0.0 0.0.0.3 area 0 → network 172.16.0.0 0.0.0.255 area 0',
        expectedCommands: [
          'configure terminal',
          'interface g0/1', 'ip address 10.0.0.2 255.255.255.252', 'no shutdown',
          'interface g0/0', 'ip address 172.16.0.1 255.255.255.0', 'no shutdown',
          'router ospf 1', 'network 10.0.0.0 0.0.0.3 area 0', 'network 172.16.0.0 0.0.0.255 area 0',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/1', 'g0/0', 'ip', 'address', '10.0.0.2', '255.255.255.252',
          '172.16.0.1', '255.255.255.0', 'no', 'shutdown', 'router', 'ospf', '1', 'network', '10.0.0.0', '0.0.0.3',
          '172.16.0.0', '0.0.0.255', 'area', '0',
        ],
        distractorTokens: ['static'],
        verifyState: (devs) =>
          !devs.R2.interfaces.g0_0?.shutdown && (devs.R2.ospf?.networks.length ?? 0) >= 2
            ? { passed: true, message: 'R2 OK.' }
            : { passed: false, message: 'Complétez R2.' },
      },
      {
        id: 's5',
        title: 'Configurer et démarrer SRV-WEB',
        targetDeviceId: 'SRVWEB',
        instruction: 'Configurez 172.16.0.50/24, GW 172.16.0.1 et démarrez nginx.',
        hint: 'ip addr add 172.16.0.50/24 dev eth0 → ip route add default via 172.16.0.1 → systemctl start nginx',
        expectedCommands: ['ip addr add 172.16.0.50/24 dev eth0', 'ip route add default via 172.16.0.1', 'systemctl start nginx'],
        stepTokens: ['ip', 'addr', 'add', '172.16.0.50/24', 'dev', 'eth0', 'route', 'default', 'via', '172.16.0.1', 'systemctl', 'start', 'nginx'],
        distractorTokens: ['ufw'],
        verifyState: (devs) => devs.SRVWEB.interfaces.eth0?.ip === '172.16.0.50' && devs.SRVWEB.linux?.httpActive ? { passed: true, message: 'Synthèse Niveau 2 validée !' } : { passed: false, message: 'Configurez SRV-WEB.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTP bout-en-bout : PC1 -> SRV-WEB', fromDeviceId: 'PC1', targetIpOrHost: '172.16.0.50', expectedReachable: true, protocol: 'http' },
    ],
  },
];
