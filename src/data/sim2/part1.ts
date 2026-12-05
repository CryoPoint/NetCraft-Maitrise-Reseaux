import { Scenario } from '../../types/network';
import { blankPc, blankRouter, blankServer, blankSwitch, makeDevice } from '../levels/helpers';

const tok = (text: string, isBlank = false) => ({ text, isBlank });

export const SIM2_PART1_SCENARIOS: Scenario[] = [
  // =========================================================================
  // NIVEAU 1 (SIMULATEUR 2) — ASSEMBLAGE RENFORCÉ (DE 0)
  // =========================================================================
  {
    id: 's2-lvl1-vlan-ssh',
    track: 2,
    level: 1,
    orderInLevel: 1,
    title: '1.1 Double Switch, 3 VLANs (10/20/30) & SSH v2 (de 0)',
    subtitle: 'Configurer 4 PCs, SW1, SW2 (Trunks + Native 99) et R1 (ROAS + SSH)',
    domains: ['VLAN & Trunking', 'Routage Inter-VLAN', 'ACL & Sécurité'],
    difficultyLabel: 'Sim 2 · Niveau 1',
    estimatedMinutes: 10,
    briefing:
      'Infrastructure vierge à 7 équipements : adressez PC1 (VLAN 10), PC2 (VLAN 20), PC3 (VLAN 30) et PC4 (VLAN 10), configurez les 3 VLANs et trunks (native 99) sur SW1 et SW2, puis montez le Router-on-a-Stick + SSH v2 sur R1.',
    scenarioValues: [
      { label: 'VLAN 10 IT', value: '10.10.10.0/24 (PC1 .11, PC4 .14)' },
      { label: 'VLAN 20 COMPTA', value: '10.10.20.0/24 (PC2 .22)' },
      { label: 'VLAN 30 INVITE', value: '10.10.30.0/24 (PC3 .33)' },
      { label: 'Native VLAN', value: '99' },
    ],
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 80, 110, 'IT · VLAN 10'),
        PC2: blankPc('PC2', 'PC2', 80, 240, 'Compta · VLAN 20'),
        PC3: blankPc('PC3', 'PC3', 80, 370, 'Invité · VLAN 30'),
        SW1: blankSwitch('SW1', 'SW1', 280, 240, 'Switch Accès A', ['f0/1', 'f0/2', 'f0/3', 'g0/1']),
        SW2: blankSwitch('SW2', 'SW2', 520, 240, 'Switch Accès B', ['f0/1', 'g0/1', 'g0/2']),
        PC4: blankPc('PC4', 'PC4', 750, 370, 'IT B · VLAN 10'),
        R1: blankRouter('R1', 'R1', 520, 90, 'Routeur ROAS + SSH', ['g0/0']),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'PC3', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_3' },
        { id: 'l4', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'SW2', fromInterface: 'f0_1', toDevice: 'PC4', toInterface: 'eth0' },
        { id: 'l6', fromDevice: 'SW2', fromInterface: 'g0_2', toDevice: 'R1', toInterface: 'g0_0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Adresser PC1, PC2 (VLAN 10 & 20)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez PC1 avec 10.10.10.11/24 et la passerelle 10.10.10.1.',
        hint: 'ip addr add 10.10.10.11/24 dev eth0 → ip route add default via 10.10.10.1',
        expectedCommands: ['ip addr add 10.10.10.11/24 dev eth0', 'ip route add default via 10.10.10.1'],
        stepTokens: ['ip', 'addr', 'add', '10.10.10.11/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.10.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '10.10.10.11' && devs.PC1.defaultGateway === '10.10.10.1'
            ? { passed: true, message: 'PC1 prêt.' }
            : { passed: false, message: 'Configurez PC1 (10.10.10.11/24, gw 10.10.10.1).' },
      },
      {
        id: 's2',
        title: 'Adresser PC2 (VLAN 20)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez PC2 avec 10.10.20.22/24 et la passerelle 10.10.20.1.',
        hint: 'ip addr add 10.10.20.22/24 dev eth0 → ip route add default via 10.10.20.1',
        expectedCommands: ['ip addr add 10.10.20.22/24 dev eth0', 'ip route add default via 10.10.20.1'],
        stepTokens: ['ip', 'addr', 'add', '10.10.20.22/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.20.1'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '10.10.20.22' && devs.PC2.defaultGateway === '10.10.20.1'
            ? { passed: true, message: 'PC2 prêt.' }
            : { passed: false, message: 'Configurez PC2 (10.10.20.22/24, gw 10.10.20.1).' },
      },
      {
        id: 's3',
        title: 'Adresser PC3 (VLAN 30) & PC4 (VLAN 10)',
        targetDeviceId: 'PC3',
        instruction: 'Configurez PC3 avec 10.10.30.33/24 et la passerelle 10.10.30.1.',
        hint: 'ip addr add 10.10.30.33/24 dev eth0 → ip route add default via 10.10.30.1',
        expectedCommands: ['ip addr add 10.10.30.33/24 dev eth0', 'ip route add default via 10.10.30.1'],
        stepTokens: ['ip', 'addr', 'add', '10.10.30.33/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.30.1'],
        verifyState: (devs) =>
          devs.PC3.interfaces.eth0?.ip === '10.10.30.33' && devs.PC3.defaultGateway === '10.10.30.1'
            ? { passed: true, message: 'PC3 prêt.' }
            : { passed: false, message: 'Configurez PC3 (10.10.30.33/24, gw 10.10.30.1).' },
      },
      {
        id: 's3b',
        title: 'Adresser PC4 (VLAN 10)',
        targetDeviceId: 'PC4',
        instruction: 'Configurez PC4 avec 10.10.10.14/24 et la passerelle 10.10.10.1.',
        hint: 'ip addr add 10.10.10.14/24 dev eth0 → ip route add default via 10.10.10.1',
        expectedCommands: ['ip addr add 10.10.10.14/24 dev eth0', 'ip route add default via 10.10.10.1'],
        stepTokens: ['ip', 'addr', 'add', '10.10.10.14/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.10.1'],
        verifyState: (devs) =>
          devs.PC4.interfaces.eth0?.ip === '10.10.10.14' && devs.PC4.defaultGateway === '10.10.10.1'
            ? { passed: true, message: 'PC4 prêt.' }
            : { passed: false, message: 'Configurez PC4 (10.10.10.14/24, gw 10.10.10.1).' },
      },
      {
        id: 's4',
        title: 'VLANs 10/20/30, Accès & Trunk Native 99 sur SW1',
        targetDeviceId: 'SW1',
        instruction:
          'Créez VLAN 10 (IT), 20 (COMPTA), 30 (INVITE), affectez f0/1->10, f0/2->20, f0/3->30, et passez g0/1 en trunk (allowed 10,20,30, native 99).',
        hint: 'configure terminal → vlan 10/20/30 → interface f0/1..3 → interface g0/1 → trunk allowed 10,20,30 + native 99',
        expectedCommands: [
          'configure terminal',
          'vlan 10', 'name IT',
          'vlan 20', 'name COMPTA',
          'vlan 30', 'name INVITE',
          'interface f0/1', 'switchport mode access', 'switchport access vlan 10',
          'interface f0/2', 'switchport mode access', 'switchport access vlan 20',
          'interface f0/3', 'switchport mode access', 'switchport access vlan 30',
          'interface g0/1', 'switchport mode trunk', 'switchport trunk allowed vlan 10,20,30', 'switchport trunk native vlan 99',
        ],
        stepTokens: [
          'configure', 'terminal', 'vlan', '10', 'name', 'IT', '20', 'COMPTA', '30', 'INVITE',
          'interface', 'f0/1', 'switchport', 'mode', 'access', 'f0/2', 'f0/3',
          'g0/1', 'trunk', 'allowed', '10,20,30', 'native', '99',
        ],
        verifyState: (devs) => {
          const sw = devs.SW1;
          if (sw.interfaces.f0_1?.accessVlan !== 10 || sw.interfaces.f0_2?.accessVlan !== 20 || sw.interfaces.f0_3?.accessVlan !== 30) {
            return { passed: false, message: 'Vérifiez les ports d’accès f0/1, f0/2 et f0/3 sur SW1.' };
          }
          if (sw.interfaces.g0_1?.switchportMode !== 'trunk' || sw.interfaces.g0_1?.trunkNativeVlan !== 99) {
            return { passed: false, message: 'Configurez g0/1 en trunk avec native vlan 99 sur SW1.' };
          }
          return { passed: true, message: 'SW1 configuré.' };
        },
      },
      {
        id: 's5',
        title: 'VLANs & Doubles Trunks sur SW2',
        targetDeviceId: 'SW2',
        instruction:
          'Sur SW2, créez les VLANs 10/20/30, mettez f0/1 en VLAN 10, et passez g0/1 (trunk native 99, allowed 10,20,30) et g0/2 (trunk allowed 10,20,30).',
        hint: 'vlan 10/20/30 → f0/1 access vlan 10 → g0/1 trunk native 99 allowed 10,20,30 → g0/2 trunk allowed 10,20,30',
        expectedCommands: [
          'configure terminal',
          'vlan 10', 'name IT',
          'vlan 20', 'name COMPTA',
          'vlan 30', 'name INVITE',
          'interface f0/1', 'switchport mode access', 'switchport access vlan 10',
          'interface g0/1', 'switchport mode trunk', 'switchport trunk allowed vlan 10,20,30', 'switchport trunk native vlan 99',
          'interface g0/2', 'switchport mode trunk', 'switchport trunk allowed vlan 10,20,30',
        ],
        stepTokens: [
          'configure', 'terminal', 'vlan', '10', 'name', 'IT', '20', 'COMPTA', '30', 'INVITE',
          'interface', 'f0/1', 'switchport', 'mode', 'access',
          'g0/1', 'trunk', 'allowed', '10,20,30', 'native', '99', 'g0/2',
        ],
        verifyState: (devs) => {
          const sw = devs.SW2;
          if (sw.interfaces.f0_1?.accessVlan !== 10) return { passed: false, message: 'f0/1 doit être en VLAN 10.' };
          if (sw.interfaces.g0_1?.trunkNativeVlan !== 99 || sw.interfaces.g0_2?.switchportMode !== 'trunk') {
            return { passed: false, message: 'Configurez g0/1 (native 99) et g0/2 en trunk sur SW2.' };
          }
          return { passed: true, message: 'SW2 configuré.' };
        },
      },
      {
        id: 's6',
        title: 'Router-on-a-Stick (3 sous-interfaces) + SSH v2 sur R1',
        targetDeviceId: 'R1',
        instruction:
          'Activez g0/0, créez g0/0.10 (10.10.10.1/24), g0/0.20 (10.10.20.1/24), g0/0.30 (10.10.30.1/24), puis configurez SSH v2 (domaine campus.local, RSA 2048, user netadmin).',
        hint: 'g0/0 no shutdown → g0/0.10/.20/.30 dot1q + ip → ip domain-name campus.local → username netadmin secret cisco → rsa 2048 → ssh version 2',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'no shutdown',
          'interface g0/0.10', 'encapsulation dot1q 10', 'ip address 10.10.10.1 255.255.255.0', 'no shutdown',
          'interface g0/0.20', 'encapsulation dot1q 20', 'ip address 10.10.20.1 255.255.255.0', 'no shutdown',
          'interface g0/0.30', 'encapsulation dot1q 30', 'ip address 10.10.30.1 255.255.255.0', 'no shutdown',
          'exit',
          'ip domain-name campus.local', 'username netadmin secret cisco', 'crypto key generate rsa modulus 2048', 'ip ssh version 2',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'no', 'shutdown',
          'g0/0.10', 'encapsulation', 'dot1q', '10', 'ip', 'address', '10.10.10.1', '255.255.255.0',
          'g0/0.20', '20', '10.10.20.1', 'g0/0.30', '30', '10.10.30.1', 'exit',
          'domain-name', 'campus.local', 'username', 'netadmin', 'secret', 'cisco',
          'crypto', 'key', 'generate', 'rsa', 'modulus', '2048', 'ssh', 'version', '2',
        ],
        verifyState: (devs) => {
          const r = devs.R1;
          const s10 = r.interfaces['g0/0.10'];
          const s20 = r.interfaces['g0/0.20'];
          const s30 = r.interfaces['g0/0.30'];
          if (!s10?.ip || !s20?.ip || !s30?.ip || r.interfaces.g0_0?.shutdown) {
            return { passed: false, message: 'Activez g0/0 et les 3 sous-interfaces .10, .20 et .30.' };
          }
          if (r.security.sshVersion !== 2 || !r.security.users.length) {
            return { passed: false, message: 'Activez SSH v2 et l’utilisateur netadmin sur R1.' };
          }
          return { passed: true, message: 'R1 ROAS + SSH v2 opérationnel.' };
        },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping PC1 (VLAN 10) -> PC4 (VLAN 10)', fromDeviceId: 'PC1', targetIpOrHost: '10.10.10.14', expectedReachable: true },
      { id: 't2', label: 'Ping PC1 (VLAN 10) -> PC2 (VLAN 20)', fromDeviceId: 'PC1', targetIpOrHost: '10.10.20.22', expectedReachable: true },
      { id: 't3', label: 'Ping PC2 (VLAN 20) -> PC3 (VLAN 30)', fromDeviceId: 'PC2', targetIpOrHost: '10.10.30.33', expectedReachable: true },
    ],
  },

  {
    id: 's2-lvl1-static-3r',
    track: 2,
    level: 1,
    orderInLevel: 2,
    title: '1.2 Routage Statique à 3 Routeurs & Route Flottante (de 0)',
    subtitle: 'Configurer PC1, PC2, R1, R2, R3 et SRV1 avec routes /25, /30 et secours AD 10',
    domains: ['Routage Statique', 'Bases CLI & Adressage'],
    difficultyLabel: 'Sim 2 · Niveau 1',
    estimatedMinutes: 11,
    briefing:
      'Reliez le LAN A (192.168.10.0/25) au LAN Serveurs (192.168.20.0/25) via R1 -> R2 -> R3, avec une liaison de secours directe R1 -> R3 (distance administrative 10). Tous les équipements partent à zéro.',
    scenarioValues: [
      { label: 'LAN A (/25)', value: '192.168.10.0/25 (GW .1, PC1 .10, PC2 .20)' },
      { label: 'LAN SRV (/25)', value: '192.168.20.0/25 (GW .1, SRV1 .50)' },
      { label: 'R1-R2', value: '10.0.12.0/30 (.1 <-> .2)' },
      { label: 'R2-R3', value: '10.0.23.0/30 (.1 <-> .2)' },
      { label: 'Backup R1-R3', value: '10.0.13.0/30 (.1 <-> .2, AD 10)' },
    ],
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 75, 170, 'Poste A1 (/25)'),
        PC2: blankPc('PC2', 'PC2', 75, 310, 'Poste A2 (/25)'),
        SW1: blankSwitch('SW1', 'SW1', 210, 240, 'Switch LAN A', ['f0/1', 'f0/2', 'g0/1']),
        R1: blankRouter('R1', 'R1', 370, 240, 'Routeur Site A', ['g0/0', 'g0/1', 'g0/2']),
        R2: blankRouter('R2', 'R2', 520, 115, 'Routeur Transit', ['g0/0', 'g0/1']),
        R3: blankRouter('R3', 'R3', 660, 240, 'Routeur Datacenter', ['g0/0', 'g0/1', 'g0/2']),
        SRV1: blankServer('SRV1', 'SRV1', 805, 240, 'Serveur Applicatif'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_0' },
        { id: 'l5', fromDevice: 'R2', fromInterface: 'g0_1', toDevice: 'R3', toInterface: 'g0_0' },
        { id: 'l6', fromDevice: 'R1', fromInterface: 'g0_2', toDevice: 'R3', toInterface: 'g0_2' },
        { id: 'l7', fromDevice: 'R3', fromInterface: 'g0_1', toDevice: 'SRV1', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Adresser PC1 (192.168.10.10/25)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez PC1 avec 192.168.10.10/25 et la passerelle 192.168.10.1.',
        hint: 'ip addr add 192.168.10.10/25 dev eth0 → ip route add default via 192.168.10.1',
        expectedCommands: ['ip addr add 192.168.10.10/25 dev eth0', 'ip route add default via 192.168.10.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.10.10/25', 'dev', 'eth0', 'route', 'default', 'via', '192.168.10.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '192.168.10.10' && devs.PC1.defaultGateway === '192.168.10.1'
            ? { passed: true, message: 'PC1 prêt.' }
            : { passed: false, message: 'Configurez PC1 (/25).' },
      },
      {
        id: 's2',
        title: 'Adresser PC2 & SRV1',
        targetDeviceId: 'PC2',
        instruction: 'Configurez PC2 avec 192.168.10.20/25 et passerelle 192.168.10.1.',
        hint: 'ip addr add 192.168.10.20/25 dev eth0 → ip route add default via 192.168.10.1',
        expectedCommands: ['ip addr add 192.168.10.20/25 dev eth0', 'ip route add default via 192.168.10.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.10.20/25', 'dev', 'eth0', 'route', 'default', 'via', '192.168.10.1'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '192.168.10.20'
            ? { passed: true, message: 'PC2 prêt.' }
            : { passed: false, message: 'Configurez PC2.' },
      },
      {
        id: 's3',
        title: 'Adresser SRV1 (192.168.20.50/25)',
        targetDeviceId: 'SRV1',
        instruction: 'Configurez SRV1 (192.168.20.50/25, GW 192.168.20.1) et démarrez nginx.',
        hint: 'ip addr add 192.168.20.50/25 dev eth0 → ip route add default via 192.168.20.1 → systemctl start nginx',
        expectedCommands: ['ip addr add 192.168.20.50/25 dev eth0', 'ip route add default via 192.168.20.1', 'systemctl start nginx'],
        stepTokens: ['ip', 'addr', 'add', '192.168.20.50/25', 'dev', 'eth0', 'route', 'default', 'via', '192.168.20.1', 'systemctl', 'start', 'nginx'],
        verifyState: (devs) =>
          devs.SRV1.interfaces.eth0?.ip === '192.168.20.50' && devs.SRV1.linux?.httpActive
            ? { passed: true, message: 'SRV1 prêt.' }
            : { passed: false, message: 'Configurez SRV1 et démarrez nginx.' },
      },
      {
        id: 's4',
        title: 'Interfaces & Routes statiques (primaire + flottante) sur R1',
        targetDeviceId: 'R1',
        instruction:
          'Configurez g0/0 (192.168.10.1/25), g0/1 (10.0.12.1/30), g0/2 (10.0.13.1/30), puis ajoutez la route vers 192.168.20.0/25 via 10.0.12.2 et la route de secours via 10.0.13.2 distance 10.',
        hint: 'g0/0, g0/1, g0/2 no shut → ip route 192.168.20.0 255.255.255.128 10.0.12.2 → ip route ... 10.0.13.2 10',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 192.168.10.1 255.255.255.128', 'no shutdown',
          'interface g0/1', 'ip address 10.0.12.1 255.255.255.252', 'no shutdown',
          'interface g0/2', 'ip address 10.0.13.1 255.255.255.252', 'no shutdown',
          'exit',
          'ip route 192.168.20.0 255.255.255.128 10.0.12.2',
          'ip route 192.168.20.0 255.255.255.128 10.0.13.2 10',
          'ip route 10.0.23.0 255.255.255.252 10.0.12.2',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'ip', 'address', '192.168.10.1', '255.255.255.128', 'no', 'shutdown',
          'g0/1', '10.0.12.1', '255.255.255.252', 'g0/2', '10.0.13.1', 'exit',
          'route', '192.168.20.0', '10.0.12.2', '10.0.13.2', '10', '10.0.23.0',
        ],
        verifyState: (devs) => {
          const r = devs.R1;
          const hasPrim = r.staticRoutes.some((sr) => sr.network === '192.168.20.0' && sr.nextHop === '10.0.12.2');
          const hasFloat = r.staticRoutes.some((sr) => sr.network === '192.168.20.0' && sr.nextHop === '10.0.13.2' && sr.distance === 10);
          return !r.interfaces.g0_0?.shutdown && !r.interfaces.g0_1?.shutdown && hasPrim && hasFloat
            ? { passed: true, message: 'R1 configuré avec route flottante.' }
            : { passed: false, message: 'Configurez toutes les interfaces et les 2 routes sur R1.' };
        },
      },
      {
        id: 's5',
        title: 'Configurer le routeur de transit R2',
        targetDeviceId: 'R2',
        instruction: 'Configurez g0/0 (10.0.12.2/30), g0/1 (10.0.23.1/30) et les routes statiques vers 192.168.10.0/25 et 192.168.20.0/25.',
        hint: 'g0/0 10.0.12.2, g0/1 10.0.23.1 → ip route vers .10.0 via 10.0.12.1 et .20.0 via 10.0.23.2',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 10.0.12.2 255.255.255.252', 'no shutdown',
          'interface g0/1', 'ip address 10.0.23.1 255.255.255.252', 'no shutdown',
          'exit',
          'ip route 192.168.10.0 255.255.255.128 10.0.12.1',
          'ip route 192.168.20.0 255.255.255.128 10.0.23.2',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'ip', 'address', '10.0.12.2', '255.255.255.252', 'no', 'shutdown',
          'g0/1', '10.0.23.1', 'exit', 'route', '192.168.10.0', '255.255.255.128', '10.0.12.1', '192.168.20.0', '10.0.23.2',
        ],
        verifyState: (devs) =>
          devs.R2.staticRoutes.length >= 2 && !devs.R2.interfaces.g0_0?.shutdown && !devs.R2.interfaces.g0_1?.shutdown
            ? { passed: true, message: 'R2 prêt.' }
            : { passed: false, message: 'Configurez g0/0, g0/1 et les 2 routes sur R2.' },
      },
      {
        id: 's6',
        title: 'Interfaces & Routes retour sur R3',
        targetDeviceId: 'R3',
        instruction:
          'Configurez g0/0 (10.0.23.2/30), g0/1 (192.168.20.1/25), g0/2 (10.0.13.2/30) et la route retour vers 192.168.10.0/25 via 10.0.23.1 (secours 10.0.13.1 AD 10).',
        hint: 'g0/0, g0/1, g0/2 + 2 routes vers 192.168.10.0/25',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 10.0.23.2 255.255.255.252', 'no shutdown',
          'interface g0/1', 'ip address 192.168.20.1 255.255.255.128', 'no shutdown',
          'interface g0/2', 'ip address 10.0.13.2 255.255.255.252', 'no shutdown',
          'exit',
          'ip route 192.168.10.0 255.255.255.128 10.0.23.1',
          'ip route 192.168.10.0 255.255.255.128 10.0.13.1 10',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'ip', 'address', '10.0.23.2', '255.255.255.252', 'no', 'shutdown',
          'g0/1', '192.168.20.1', '255.255.255.128', 'g0/2', '10.0.13.2', 'exit',
          'route', '192.168.10.0', '10.0.23.1', '10.0.13.1', '10',
        ],
        verifyState: (devs) =>
          !devs.R3.interfaces.g0_1?.shutdown && devs.R3.staticRoutes.some((sr) => sr.network === '192.168.10.0')
            ? { passed: true, message: 'R3 configuré.' }
            : { passed: false, message: 'Configurez g0/0, g0/1, g0/2 et la route retour sur R3.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTP PC1 -> SRV1 (192.168.20.50)', fromDeviceId: 'PC1', targetIpOrHost: '192.168.20.50', expectedReachable: true, protocol: 'http' },
      { id: 't2', label: 'Ping PC2 -> SRV1', fromDeviceId: 'PC2', targetIpOrHost: '192.168.20.50', expectedReachable: true },
    ],
  },

  {
    id: 's2-lvl1-ospf-dhcp-dns',
    track: 2,
    level: 1,
    orderInLevel: 3,
    title: '1.3 OSPF Multi-Aires + Relais DHCP + DNS/Nginx (de 0)',
    subtitle: 'Configurer 7 équipements avec OSPF Area 0/10, DHCP relay et serveur Web/DNS',
    domains: ['OSPF & Dynamique', 'DHCP & Services IP', 'Services Linux & DNS/Web'],
    difficultyLabel: 'Sim 2 · Niveau 1',
    estimatedMinutes: 12,
    briefing:
      'Déployez un réseau à 3 routeurs de zéro : OSPF Aire 0 entre R1-R2 et Aire 10 entre R2-R3, serveur DHCP central sur R2 pour le LAN R1 (via ip helper-address), DNS interne et Nginx protégé par UFW sur SRV1.',
    scenarioValues: [
      { label: 'LAN R1 (DHCP)', value: '192.168.100.0/24 (Exclu .1-.19)' },
      { label: 'OSPF Area 0', value: '10.1.12.0/30 + LAN 192.168.100.0/24' },
      { label: 'OSPF Area 10', value: '10.1.23.0/30 + LAN SRV 172.16.50.0/24' },
      { label: 'DNS', value: 'portal.sim2.local -> 172.16.50.80' },
    ],
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 80, 175, 'Client DHCP A'),
        PC2: blankPc('PC2', 'PC2', 80, 315, 'Client DHCP B'),
        SW1: blankSwitch('SW1', 'SW1', 215, 245, 'Switch LAN', ['f0/1', 'f0/2', 'g0/1']),
        R1: blankRouter('R1', 'R1', 370, 245, 'Relais DHCP + Area 0', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 530, 245, 'ABR + Serveur DHCP', ['g0/0', 'g0/1']),
        R3: blankRouter('R3', 'R3', 680, 245, 'Area 10 Serveurs', ['g0/0', 'g0/1']),
        SRV1: blankServer('SRV1', 'SRV1', 810, 245, 'DNS + Nginx + UFW'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_0' },
        { id: 'l5', fromDevice: 'R2', fromInterface: 'g0_1', toDevice: 'R3', toInterface: 'g0_0' },
        { id: 'l6', fromDevice: 'R3', fromInterface: 'g0_1', toDevice: 'SRV1', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer R1 (Relais DHCP + OSPF Area 0)',
        targetDeviceId: 'R1',
        instruction:
          'Configurez g0/0 (192.168.100.1/24 + ip helper-address 10.1.12.2), g0/1 (10.1.12.1/30) et OSPF 1 (router-id 1.1.1.1, passive-interface g0/0, réseaux en area 0).',
        hint: 'g0/0 ip + ip helper-address 10.1.12.2 → g0/1 → router ospf 1 → network ... area 0',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 192.168.100.1 255.255.255.0', 'ip helper-address 10.1.12.2', 'no shutdown',
          'interface g0/1', 'ip address 10.1.12.1 255.255.255.252', 'no shutdown',
          'exit',
          'router ospf 1', 'router-id 1.1.1.1', 'passive-interface g0/0',
          'network 192.168.100.0 0.0.0.255 area 0',
          'network 10.1.12.0 0.0.0.3 area 0',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'ip', 'address', '192.168.100.1', '255.255.255.0',
          'helper-address', '10.1.12.2', 'no', 'shutdown', 'g0/1', '10.1.12.1', '255.255.255.252', 'exit',
          'router', 'ospf', '1', 'router-id', '1.1.1.1', 'passive-interface',
          'network', '192.168.100.0', '0.0.0.255', 'area', '0', '10.1.12.0', '0.0.0.3',
        ],
        verifyState: (devs) =>
          devs.R1.interfaces.g0_0?.helperAddress === '10.1.12.2' && devs.R1.ospf?.networks.length === 2
            ? { passed: true, message: 'R1 relais + OSPF OK.' }
            : { passed: false, message: 'Configurez helper-address et OSPF sur R1.' },
      },
      {
        id: 's2',
        title: 'Configurer R2 (ABR Area 0/10 + Pool DHCP)',
        targetDeviceId: 'R2',
        instruction:
          'Configurez g0/0 (10.1.12.2/30), g0/1 (10.1.23.1/30), OSPF multi-aires (0 et 10) et le pool DHCP LAN_CLIENT (192.168.100.0/24, exclues .1-.19, dns 172.16.50.80).',
        hint: 'g0/0 & g0/1 → router ospf 1 (area 0 & area 10) → ip dhcp excluded-address + pool LAN_CLIENT',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 10.1.12.2 255.255.255.252', 'no shutdown',
          'interface g0/1', 'ip address 10.1.23.1 255.255.255.252', 'no shutdown',
          'exit',
          'router ospf 1', 'router-id 2.2.2.2',
          'network 10.1.12.0 0.0.0.3 area 0',
          'network 10.1.23.0 0.0.0.3 area 10',
          'exit',
          'ip dhcp excluded-address 192.168.100.1 192.168.100.19',
          'ip dhcp pool LAN_CLIENT',
          'network 192.168.100.0 255.255.255.0',
          'default-router 192.168.100.1',
          'dns-server 172.16.50.80',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'ip', 'address', '10.1.12.2', '255.255.255.252', 'no', 'shutdown',
          'g0/1', '10.1.23.1', 'exit', 'router', 'ospf', '1', 'router-id', '2.2.2.2',
          'network', '10.1.12.0', '0.0.0.3', 'area', '0', '10.1.23.0', '10',
          'dhcp', 'excluded-address', '192.168.100.1', '192.168.100.19', 'pool', 'LAN_CLIENT',
          '192.168.100.0', '255.255.255.0', 'default-router', 'dns-server', '172.16.50.80',
        ],
        verifyState: (devs) =>
          devs.R2.dhcpPools.LAN_CLIENT?.defaultRouter === '192.168.100.1' && devs.R2.ospf?.networks.length === 2
            ? { passed: true, message: 'R2 ABR + DHCP prêts.' }
            : { passed: false, message: 'Configurez OSPF multi-aires et le pool DHCP sur R2.' },
      },
      {
        id: 's3',
        title: 'Configurer R3 (OSPF Area 10)',
        targetDeviceId: 'R3',
        instruction: 'Configurez g0/0 (10.1.23.2/30), g0/1 (172.16.50.1/24) et OSPF Aire 10 sur R3.',
        hint: 'g0/0 + g0/1 → router ospf 1 → router-id 3.3.3.3 → area 10',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 10.1.23.2 255.255.255.252', 'no shutdown',
          'interface g0/1', 'ip address 172.16.50.1 255.255.255.0', 'no shutdown',
          'exit',
          'router ospf 1', 'router-id 3.3.3.3', 'passive-interface g0/1',
          'network 10.1.23.0 0.0.0.3 area 10',
          'network 172.16.50.0 0.0.0.255 area 10',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'ip', 'address', '10.1.23.2', '255.255.255.252', 'no', 'shutdown',
          'g0/1', '172.16.50.1', '255.255.255.0', 'exit', 'router', 'ospf', '1', 'router-id', '3.3.3.3',
          'passive-interface', 'network', '10.1.23.0', '0.0.0.3', 'area', '10', '172.16.50.0', '0.0.0.255',
        ],
        verifyState: (devs) =>
          !devs.R3.interfaces.g0_1?.shutdown && devs.R3.ospf?.networks.length === 2
            ? { passed: true, message: 'R3 Area 10 prêt.' }
            : { passed: false, message: 'Configurez R3 et OSPF Area 10.' },
      },
      {
        id: 's4',
        title: 'Configurer SRV1 (DNS + Nginx + UFW)',
        targetDeviceId: 'SRV1',
        instruction:
          'Adressez SRV1 (172.16.50.80/24, GW 172.16.50.1), ajoutez portal.sim2.local, démarrez nginx et ouvrez 80/tcp sur UFW.',
        hint: 'ip addr → ip route → dns add portal.sim2.local 172.16.50.80 → systemctl start nginx → ufw enable → ufw allow 80/tcp',
        expectedCommands: [
          'ip addr add 172.16.50.80/24 dev eth0',
          'ip route add default via 172.16.50.1',
          'dns add portal.sim2.local 172.16.50.80',
          'systemctl start nginx',
          'ufw enable',
          'ufw allow 80/tcp',
        ],
        stepTokens: [
          'ip', 'addr', 'add', '172.16.50.80/24', 'dev', 'eth0', 'route', 'default', 'via', '172.16.50.1',
          'dns', 'portal.sim2.local', '172.16.50.80', 'systemctl', 'start', 'nginx', 'ufw', 'enable', 'allow', '80/tcp',
        ],
        verifyState: (devs) =>
          devs.SRV1.linux?.httpActive && devs.SRV1.linux?.ufwEnabled && devs.SRV1.linux?.dnsRecords?.['portal.sim2.local'] === '172.16.50.80'
            ? { passed: true, message: 'SRV1 DNS + Web sécurisé prêt.' }
            : { passed: false, message: 'Configurez IP, DNS, Nginx et UFW sur SRV1.' },
      },
      {
        id: 's5',
        title: 'Obtenir les baux DHCP sur PC1 et PC2',
        targetDeviceId: 'PC1',
        instruction: 'Lancez dhclient eth0 sur PC1 pour recevoir une IP dynamique via le relais R1 -> R2.',
        hint: 'dhclient eth0',
        expectedCommands: ['dhclient eth0'],
        stepTokens: ['dhclient', 'eth0'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip?.startsWith('192.168.100.')
            ? { passed: true, message: `PC1 bail obtenu : ${devs.PC1.interfaces.eth0.ip}` }
            : { passed: false, message: 'Exécutez dhclient eth0 sur PC1.' },
      },
      {
        id: 's6',
        title: 'Obtenir le bail DHCP sur PC2',
        targetDeviceId: 'PC2',
        instruction: 'Lancez dhclient eth0 sur PC2.',
        hint: 'dhclient eth0',
        expectedCommands: ['dhclient eth0'],
        stepTokens: ['dhclient', 'eth0'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip?.startsWith('192.168.100.')
            ? { passed: true, message: `PC2 bail obtenu : ${devs.PC2.interfaces.eth0.ip}` }
            : { passed: false, message: 'Exécutez dhclient eth0 sur PC2.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTP + DNS PC1 -> portal.sim2.local', fromDeviceId: 'PC1', targetIpOrHost: 'portal.sim2.local', expectedReachable: true, protocol: 'http' },
      { id: 't2', label: 'Ping PC2 -> SRV1 (172.16.50.80)', fromDeviceId: 'PC2', targetIpOrHost: '172.16.50.80', expectedReachable: true },
    ],
  },

  // =========================================================================
  // NIVEAU 2 (SIMULATEUR 2) — DÉTECTION D'INTRUS RENFORCÉE (DE 0)
  // =========================================================================
  {
    id: 's2-lvl2-trunks-portsec',
    track: 2,
    level: 2,
    orderInLevel: 1,
    title: '2.1 Trunks Multi-Switchs, Native 99 & Port-Security (Intrus)',
    subtitle: 'Écarter les mots pièges sur une topologie double switch + ROAS + Port-Security',
    domains: ['VLAN & Trunking', 'ACL & Sécurité'],
    difficultyLabel: 'Sim 2 · Niveau 2 (Intrus)',
    estimatedMinutes: 10,
    briefing:
      'Des mots pièges (encapsulation isl, dynamic, bpdufilter, trunk-vlan...) ont été glissés dans chaque étape. Configurez PC1, PC2, SW1 (port-security + trunk), SW2 et R1 de zéro sans cliquer aucun intrus.',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 90, 160, 'VLAN 15'),
        PC2: blankPc('PC2', 'PC2', 90, 320, 'VLAN 25'),
        SW1: blankSwitch('SW1', 'SW1', 300, 240, 'Switch Accès', ['f0/1', 'f0/2', 'g0/1']),
        SW2: blankSwitch('SW2', 'SW2', 520, 240, 'Switch Distribution', ['g0/1', 'g0/2']),
        R1: blankRouter('R1', 'R1', 730, 240, 'Routeur ROAS', ['g0/0']),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l4', fromDevice: 'SW2', fromInterface: 'g0_2', toDevice: 'R1', toInterface: 'g0_0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Adresser PC1 (172.20.15.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez PC1 (172.20.15.10/24, GW 172.20.15.1) en ignorant les masques et commandes pièges.',
        hint: 'ip addr add 172.20.15.10/24 dev eth0 → ip route add default via 172.20.15.1',
        expectedCommands: ['ip addr add 172.20.15.10/24 dev eth0', 'ip route add default via 172.20.15.1'],
        stepTokens: ['ip', 'addr', 'add', '172.20.15.10/24', 'dev', 'eth0', 'route', 'default', 'via', '172.20.15.1'],
        distractorTokens: ['172.20.15.10/16', 'gateway', 'eth1', 'set'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '172.20.15.10' && devs.PC1.defaultGateway === '172.20.15.1'
            ? { passed: true, message: 'PC1 OK.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'Adresser PC2 (172.20.25.10/24)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez PC2 (172.20.25.10/24, GW 172.20.25.1).',
        hint: 'ip addr add 172.20.25.10/24 dev eth0 → ip route add default via 172.20.25.1',
        expectedCommands: ['ip addr add 172.20.25.10/24 dev eth0', 'ip route add default via 172.20.25.1'],
        stepTokens: ['ip', 'addr', 'add', '172.20.25.10/24', 'dev', 'eth0', 'route', 'default', 'via', '172.20.25.1'],
        distractorTokens: ['ipconfig', '172.20.15.1', 'wlan0', 'mask'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '172.20.25.10' && devs.PC2.defaultGateway === '172.20.25.1'
            ? { passed: true, message: 'PC2 OK.' }
            : { passed: false, message: 'Configurez PC2.' },
      },
      {
        id: 's3',
        title: 'VLANs, Port-Security & Trunk sur SW1',
        targetDeviceId: 'SW1',
        instruction:
          'Créez VLAN 15 et 25, sécurisez f0/1 (access 15 + port-security sticky + bpduguard), affectez f0/2 au VLAN 25 et passez g0/1 en trunk native 99 (allowed 15,25).',
        hint: 'Attention aux intrus dynamic, bpdufilter, isl et trunk-vlan.',
        expectedCommands: [
          'configure terminal',
          'vlan 15', 'vlan 25',
          'interface f0/1', 'switchport mode access', 'switchport access vlan 15',
          'switchport port-security', 'switchport port-security mac-address sticky', 'spanning-tree bpduguard enable',
          'interface f0/2', 'switchport mode access', 'switchport access vlan 25',
          'interface g0/1', 'switchport mode trunk', 'switchport trunk allowed vlan 15,25', 'switchport trunk native vlan 99',
        ],
        stepTokens: [
          'configure', 'terminal', 'vlan', '15', '25',
          'interface', 'f0/1', 'switchport', 'mode', 'access',
          'port-security', 'mac-address', 'sticky', 'spanning-tree', 'bpduguard', 'enable',
          'f0/2', 'g0/1', 'trunk', 'allowed', '15,25', 'native', '99',
        ],
        distractorTokens: ['dynamic', 'bpdufilter', 'isl', 'trunk-vlan'],
        verifyState: (devs) => {
          const sw = devs.SW1;
          return sw.interfaces.f0_1?.portSecuritySticky && sw.interfaces.f0_1?.bpduguard && sw.interfaces.g0_1?.trunkNativeVlan === 99
            ? { passed: true, message: 'SW1 sécurisé et trunk OK.' }
            : { passed: false, message: 'Vérifiez f0/1, f0/2 et g0/1 sur SW1.' };
        },
      },
      {
        id: 's4',
        title: 'Relais Trunk sur SW2',
        targetDeviceId: 'SW2',
        instruction: 'Créez VLAN 15 et 25 sur SW2, passez g0/1 (native 99, allowed 15,25) et g0/2 (allowed 15,25) en trunk.',
        hint: 'Évitez auto, desirable et encapsulation.',
        expectedCommands: [
          'configure terminal',
          'vlan 15', 'vlan 25',
          'interface g0/1', 'switchport mode trunk', 'switchport trunk allowed vlan 15,25', 'switchport trunk native vlan 99',
          'interface g0/2', 'switchport mode trunk', 'switchport trunk allowed vlan 15,25',
        ],
        stepTokens: [
          'configure', 'terminal', 'vlan', '15', '25',
          'interface', 'g0/1', 'switchport', 'mode', 'trunk', 'allowed', '15,25', 'native', '99', 'g0/2',
        ],
        distractorTokens: ['desirable', 'auto', 'encapsulation', 'dot1q'],
        verifyState: (devs) =>
          devs.SW2.interfaces.g0_1?.trunkNativeVlan === 99 && devs.SW2.interfaces.g0_2?.switchportMode === 'trunk'
            ? { passed: true, message: 'SW2 OK.' }
            : { passed: false, message: 'Configurez les 2 trunks sur SW2.' },
      },
      {
        id: 's5',
        title: 'ROAS sur R1 (sans intrus)',
        targetDeviceId: 'R1',
        instruction: 'Activez g0/0 et créez g0/0.15 (172.20.15.1/24) et g0/0.25 (172.20.25.1/24).',
        hint: 'encapsulation dot1q 15 / 25, ignorez isl et vlan-id.',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'no shutdown',
          'interface g0/0.15', 'encapsulation dot1q 15', 'ip address 172.20.15.1 255.255.255.0', 'no shutdown',
          'interface g0/0.25', 'encapsulation dot1q 25', 'ip address 172.20.25.1 255.255.255.0', 'no shutdown',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'no', 'shutdown',
          'g0/0.15', 'encapsulation', 'dot1q', '15', 'ip', 'address', '172.20.15.1', '255.255.255.0',
          'g0/0.25', '25', '172.20.25.1',
        ],
        distractorTokens: ['isl', 'vlan-id', 'switchport', '255.255.0.0'],
        verifyState: (devs) =>
          devs.R1.interfaces['g0/0.15']?.ip === '172.20.15.1' && devs.R1.interfaces['g0/0.25']?.ip === '172.20.25.1'
            ? { passed: true, message: 'R1 ROAS OK.' }
            : { passed: false, message: 'Configurez g0/0 et les sous-interfaces.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping PC1 (VLAN 15) -> PC2 (VLAN 25)', fromDeviceId: 'PC1', targetIpOrHost: '172.20.25.10', expectedReachable: true },
    ],
  },

  {
    id: 's2-lvl2-ospf-vlsm',
    track: 2,
    level: 2,
    orderInLevel: 2,
    title: '2.2 OSPF 3 Routeurs & Masques Wildcard VLSM /27 /30 (Intrus)',
    subtitle: 'Détecter les pièges de wildcard (/27 -> 0.0.0.31, /30 -> 0.0.0.3) sur R1, R2 et R3',
    domains: ['OSPF & Dynamique', 'Bases CLI & Adressage'],
    difficultyLabel: 'Sim 2 · Niveau 2 (Intrus)',
    estimatedMinutes: 10,
    briefing:
      'Configurez PC1, R1, R2, R3 et SRV1 de zéro avec des sous-réseaux /27 (255.255.255.224 -> wildcard 0.0.0.31) et /30 (wildcard 0.0.0.3). Méfiez-vous des wildcards pièges (0.0.0.32, 0.0.0.255, 255.255.255.224).',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 80, 240, 'Client /27'),
        R1: blankRouter('R1', 'R1', 260, 240, 'Routeur A', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 450, 240, 'Routeur Core', ['g0/0', 'g0/1']),
        R3: blankRouter('R3', 'R3', 640, 240, 'Routeur B', ['g0/0', 'g0/1']),
        SRV1: blankServer('SRV1', 'SRV1', 810, 240, 'Serveur /27'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l2', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_0' },
        { id: 'l3', fromDevice: 'R2', fromInterface: 'g0_1', toDevice: 'R3', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R3', fromInterface: 'g0_1', toDevice: 'SRV1', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Adresser PC1 (192.168.10.10/27)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez PC1 sur 192.168.10.10/27 (GW 192.168.10.1).',
        hint: 'Attention au préfixe /27 (non /24 ou /28).',
        expectedCommands: ['ip addr add 192.168.10.10/27 dev eth0', 'ip route add default via 192.168.10.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.10.10/27', 'dev', 'eth0', 'route', 'default', 'via', '192.168.10.1'],
        distractorTokens: ['192.168.10.10/28', '192.168.10.10/24', 'eth1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '192.168.10.10' && devs.PC1.interfaces.eth0?.mask === '255.255.255.224'
            ? { passed: true, message: 'PC1 /27 OK.' }
            : { passed: false, message: 'Configurez PC1 en /27.' },
      },
      {
        id: 's2',
        title: 'Configurer R1 (Wildcard 0.0.0.31 & 0.0.0.3)',
        targetDeviceId: 'R1',
        instruction: 'Configurez g0/0 (192.168.10.1/27), g0/1 (10.10.1.1/30) et OSPF Aire 0 sans cliquer les mauvais wildcards.',
        hint: 'Wildcard /27 = 0.0.0.31 ; Wildcard /30 = 0.0.0.3.',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 192.168.10.1 255.255.255.224', 'no shutdown',
          'interface g0/1', 'ip address 10.10.1.1 255.255.255.252', 'no shutdown',
          'exit',
          'router ospf 1', 'passive-interface g0/0',
          'network 192.168.10.0 0.0.0.31 area 0',
          'network 10.10.1.0 0.0.0.3 area 0',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'ip', 'address', '192.168.10.1', '255.255.255.224', 'no', 'shutdown',
          'g0/1', '10.10.1.1', '255.255.255.252', 'exit', 'router', 'ospf', '1', 'passive-interface',
          'network', '192.168.10.0', '0.0.0.31', 'area', '0', '10.10.1.0', '0.0.0.3',
        ],
        distractorTokens: ['0.0.0.32', '0.0.0.4', '255.255.255.240', 'ospfv3'],
        verifyState: (devs) =>
          devs.R1.ospf?.networks.some((n) => n.wildcard === '0.0.0.31') ? { passed: true, message: 'R1 OSPF OK.' } : { passed: false, message: 'Configurez R1.' },
      },
      {
        id: 's3',
        title: 'Configurer R2 (Transit OSPF Aire 0)',
        targetDeviceId: 'R2',
        instruction: 'Configurez g0/0 (10.10.1.2/30), g0/1 (10.10.2.1/30) et OSPF 1 (area 0).',
        hint: 'Attention : aucune interface de transit ne doit être en passive-interface.',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 10.10.1.2 255.255.255.252', 'no shutdown',
          'interface g0/1', 'ip address 10.10.2.1 255.255.255.252', 'no shutdown',
          'exit',
          'router ospf 1', 'network 10.10.1.0 0.0.0.3 area 0', 'network 10.10.2.0 0.0.0.3 area 0',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'ip', 'address', '10.10.1.2', '255.255.255.252', 'no', 'shutdown',
          'g0/1', '10.10.2.1', 'exit', 'router', 'ospf', '1', 'network', '10.10.1.0', '0.0.0.3', 'area', '0', '10.10.2.0',
        ],
        distractorTokens: ['passive-interface', '0.0.0.255', 'area1', 'rip'],
        verifyState: (devs) =>
          devs.R2.ospf?.networks.length === 2 && !devs.R2.interfaces.g0_0?.shutdown
            ? { passed: true, message: 'R2 OSPF OK.' }
            : { passed: false, message: 'Configurez R2.' },
      },
      {
        id: 's4',
        title: 'Configurer R3 (LAN 192.168.10.32/27 + OSPF)',
        targetDeviceId: 'R3',
        instruction: 'Configurez g0/0 (10.10.2.2/30), g0/1 (192.168.10.33/27) et OSPF Aire 0.',
        hint: 'Le réseau du deuxième /27 est 192.168.10.32 (wildcard 0.0.0.31).',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 10.10.2.2 255.255.255.252', 'no shutdown',
          'interface g0/1', 'ip address 192.168.10.33 255.255.255.224', 'no shutdown',
          'exit',
          'router ospf 1', 'passive-interface g0/1',
          'network 10.10.2.0 0.0.0.3 area 0',
          'network 192.168.10.32 0.0.0.31 area 0',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'ip', 'address', '10.10.2.2', '255.255.255.252', 'no', 'shutdown',
          'g0/1', '192.168.10.33', '255.255.255.224', 'exit', 'router', 'ospf', '1', 'passive-interface',
          'network', '10.10.2.0', '0.0.0.3', 'area', '0', '192.168.10.32', '0.0.0.31',
        ],
        distractorTokens: ['192.168.10.64', '0.0.0.30', '255.255.255.192'],
        verifyState: (devs) =>
          devs.R3.ospf?.networks.some((n) => n.network === '192.168.10.32' && n.wildcard === '0.0.0.31')
            ? { passed: true, message: 'R3 OK.' }
            : { passed: false, message: 'Configurez R3.' },
      },
      {
        id: 's5',
        title: 'Adresser SRV1 (192.168.10.40/27)',
        targetDeviceId: 'SRV1',
        instruction: 'Configurez SRV1 (192.168.10.40/27, GW 192.168.10.33).',
        hint: 'ip addr add 192.168.10.40/27 dev eth0 → ip route add default via 192.168.10.33',
        expectedCommands: ['ip addr add 192.168.10.40/27 dev eth0', 'ip route add default via 192.168.10.33'],
        stepTokens: ['ip', 'addr', 'add', '192.168.10.40/27', 'dev', 'eth0', 'route', 'default', 'via', '192.168.10.33'],
        distractorTokens: ['192.168.10.1', '192.168.10.40/24', 'systemctl'],
        verifyState: (devs) =>
          devs.SRV1.interfaces.eth0?.ip === '192.168.10.40' && devs.SRV1.defaultGateway === '192.168.10.33'
            ? { passed: true, message: 'SRV1 OK.' }
            : { passed: false, message: 'Configurez SRV1.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping PC1 -> SRV1 (192.168.10.40)', fromDeviceId: 'PC1', targetIpOrHost: '192.168.10.40', expectedReachable: true },
    ],
  },

  {
    id: 's2-lvl2-acl-nat-linux',
    track: 2,
    level: 2,
    orderInLevel: 3,
    title: '2.3 ACL Étendue + PAT Overload + UFW (Intrus)',
    subtitle: 'Filtrer le flux HTTP uniquement entre LAN et Serveur Web sans pièges syntaxiques',
    domains: ['ACL & Sécurité', 'NAT / PAT', 'Services Linux & DNS/Web'],
    difficultyLabel: 'Sim 2 · Niveau 2 (Intrus)',
    estimatedMinutes: 10,
    briefing:
      'Configurez PC1 (autorisé HTTP), PC2 (bloqué vers SRV1), R1 (NAT PAT + ACL étendue HTTP_ONLY), R2 (WAN) et SRV1 (Nginx + UFW). Repérez les mots intrus de syntaxe ACL/NAT/UFW.',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 80, 160, 'Client Web OK'),
        PC2: blankPc('PC2', 'PC2', 80, 320, 'Client Bloqué'),
        SW1: blankSwitch('SW1', 'SW1', 235, 240, 'Switch LAN', ['f0/1', 'f0/2', 'g0/1']),
        R1: blankRouter('R1', 'R1', 420, 240, 'Routeur NAT + ACL', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 620, 240, 'Routeur FAI / WAN', ['g0/0', 'g0/1']),
        SRV1: blankServer('SRV1', 'SRV1', 805, 240, 'Serveur Web Public'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_0' },
        { id: 'l5', fromDevice: 'R2', fromInterface: 'g0_1', toDevice: 'SRV1', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Adresser PC1 (192.168.1.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez PC1 (192.168.1.10/24, GW 192.168.1.1).',
        hint: 'ip addr add 192.168.1.10/24 dev eth0 → ip route add default via 192.168.1.1',
        expectedCommands: ['ip addr add 192.168.1.10/24 dev eth0', 'ip route add default via 192.168.1.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.1.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.1.1'],
        distractorTokens: ['192.168.1.10/32', 'nat', 'permit'],
        verifyState: (devs) => devs.PC1.interfaces.eth0?.ip === '192.168.1.10' ? { passed: true, message: 'PC1 OK.' } : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2',
        title: 'Adresser PC2 (192.168.1.20/24)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez PC2 (192.168.1.20/24, GW 192.168.1.1).',
        hint: 'ip addr add 192.168.1.20/24 dev eth0 → ip route add default via 192.168.1.1',
        expectedCommands: ['ip addr add 192.168.1.20/24 dev eth0', 'ip route add default via 192.168.1.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.1.20/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.1.1'],
        distractorTokens: ['dhcp', 'eth2', '192.168.2.1'],
        verifyState: (devs) => devs.PC2.interfaces.eth0?.ip === '192.168.1.20' ? { passed: true, message: 'PC2 OK.' } : { passed: false, message: 'Configurez PC2.' },
      },
      {
        id: 's3',
        title: 'PAT Overload + ACL Étendue HTTP_ONLY sur R1',
        targetDeviceId: 'R1',
        instruction:
          'Configurez g0/0 (inside, 192.168.1.1/24), g0/1 (outside, 200.1.1.1/30), route par défaut vers 200.1.1.2, PAT (ACL 1), ACL étendue HTTP_ONLY autorisant PC1 (192.168.1.10) en TCP 80 vers 198.51.100.80 et refusant PC2, appliquée en in sur g0/0.',
        hint: 'Évitez overloading, inbound, port et deny ip.',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 192.168.1.1 255.255.255.0', 'ip nat inside', 'ip access-group HTTP_ONLY in', 'no shutdown',
          'interface g0/1', 'ip address 200.1.1.1 255.255.255.252', 'ip nat outside', 'no shutdown',
          'exit',
          'ip route 0.0.0.0 0.0.0.0 200.1.1.2',
          'access-list 1 permit 192.168.1.0 0.0.0.255',
          'ip nat inside source list 1 interface g0/1 overload',
          'ip access-list extended HTTP_ONLY',
          'permit tcp host 192.168.1.10 host 198.51.100.80 eq 80',
          'deny ip host 192.168.1.20 any',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'ip', 'address', '192.168.1.1', '255.255.255.0',
          'nat', 'inside', 'access-group', 'HTTP_ONLY', 'in', 'no', 'shutdown',
          'g0/1', '200.1.1.1', '255.255.255.252', 'outside', 'exit',
          'route', '0.0.0.0', '200.1.1.2', 'access-list', '1', 'permit', '192.168.1.0', '0.0.0.255',
          'source', 'list', 'overload', 'extended', 'tcp', 'host', '192.168.1.10', '198.51.100.80', 'eq', '80',
          'deny', '192.168.1.20', 'any',
        ],
        distractorTokens: ['overloading', 'inbound', 'port', 'masquerade'],
        verifyState: (devs) => {
          const r = devs.R1;
          return r.natRules.some((n) => n.type === 'overload') && r.interfaces.g0_0?.accessGroupIn === 'HTTP_ONLY' && r.acls.some((a) => a.id === 'HTTP_ONLY' && a.eqPort === '80')
            ? { passed: true, message: 'R1 PAT + ACL HTTP_ONLY prêts.' }
            : { passed: false, message: 'Vérifiez NAT PAT et ACL HTTP_ONLY sur R1.' };
        },
      },
      {
        id: 's4',
        title: 'Configurer R2 (WAN FAI)',
        targetDeviceId: 'R2',
        instruction: 'Configurez g0/0 (200.1.1.2/30), g0/1 (198.51.100.1/24) et route retour vers 192.168.1.0/24 via 200.1.1.1.',
        hint: 'Attention aux masques /30 et /24.',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 200.1.1.2 255.255.255.252', 'no shutdown',
          'interface g0/1', 'ip address 198.51.100.1 255.255.255.0', 'no shutdown',
          'exit',
          'ip route 192.168.1.0 255.255.255.0 200.1.1.1',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'ip', 'address', '200.1.1.2', '255.255.255.252', 'no', 'shutdown',
          'g0/1', '198.51.100.1', '255.255.255.0', 'exit', 'route', '192.168.1.0', '200.1.1.1',
        ],
        distractorTokens: ['overload', 'inside', '0.0.0.255'],
        verifyState: (devs) =>
          !devs.R2.interfaces.g0_0?.shutdown && !devs.R2.interfaces.g0_1?.shutdown && devs.R2.staticRoutes.length > 0
            ? { passed: true, message: 'R2 prêt.' }
            : { passed: false, message: 'Configurez R2.' },
      },
      {
        id: 's5',
        title: 'Configurer SRV1 (Nginx + UFW 80/tcp)',
        targetDeviceId: 'SRV1',
        instruction: 'Configurez SRV1 (198.51.100.80/24, GW 198.51.100.1), démarrez nginx et ouvrez 80/tcp sur UFW.',
        hint: 'Ignorez allow-http et iptables.',
        expectedCommands: [
          'ip addr add 198.51.100.80/24 dev eth0',
          'ip route add default via 198.51.100.1',
          'systemctl start nginx',
          'ufw enable',
          'ufw allow 80/tcp',
        ],
        stepTokens: [
          'ip', 'addr', 'add', '198.51.100.80/24', 'dev', 'eth0', 'route', 'default', 'via', '198.51.100.1',
          'systemctl', 'start', 'nginx', 'ufw', 'enable', 'allow', '80/tcp',
        ],
        distractorTokens: ['allow-http', 'iptables', '8080/tcp', 'apache'],
        verifyState: (devs) =>
          devs.SRV1.linux?.httpActive && devs.SRV1.linux?.ufwEnabled
            ? { passed: true, message: 'SRV1 OK.' }
            : { passed: false, message: 'Configurez SRV1 et UFW.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTP PC1 -> SRV1 (Autorisé port 80)', fromDeviceId: 'PC1', targetIpOrHost: '198.51.100.80', expectedReachable: true, protocol: 'http' },
      { id: 't2', label: 'HTTP PC2 -> SRV1 (Bloqué par ACL)', fromDeviceId: 'PC2', targetIpOrHost: '198.51.100.80', expectedReachable: false, protocol: 'http' },
    ],
  },

  // =========================================================================
  // NIVEAU 3 (SIMULATEUR 2) — COMPLÉTION 50% AVANCÉE (DE 0)
  // =========================================================================
  {
    id: 's2-lvl3-svi-3vlans',
    track: 2,
    level: 3,
    orderInLevel: 1,
    title: '3.1 Switch L3 SVI (3 VLANs) + Port Routé & OSPF (à trous)',
    subtitle: 'Compléter 3 SVI, le routage L3 et l’OSPF vers R1 et SRV1 depuis zéro',
    domains: ['Routage Inter-VLAN', 'OSPF & Dynamique', 'VLAN & Trunking'],
    difficultyLabel: 'Sim 2 · Niveau 3 (50%)',
    estimatedMinutes: 10,
    briefing:
      'Complétez 50% des commandes pour déployer 3 VLANs sur SWL3 (VLAN 10, 20, 30), activer ip routing, configurer le port routé g0/1 vers R1 et annoncer l’ensemble en OSPF vers SRV1.',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 80, 120, 'VLAN 10'),
        PC2: blankPc('PC2', 'PC2', 80, 240, 'VLAN 20'),
        PC3: blankPc('PC3', 'PC3', 80, 360, 'VLAN 30'),
        SWL3: blankSwitch('SWL3', 'SW-L3', 310, 240, 'Switch Niveau 3', ['f0/1', 'f0/2', 'f0/3', 'g0/1']),
        R1: blankRouter('R1', 'R1', 550, 240, 'Routeur Datacenter', ['g0/0', 'g0/1']),
        SRV1: blankServer('SRV1', 'SRV1', 790, 240, 'Serveur ERP'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SWL3', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SWL3', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'PC3', fromInterface: 'eth0', toDevice: 'SWL3', toInterface: 'f0_3' },
        { id: 'l4', fromDevice: 'SWL3', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l5', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'SRV1', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Compléter PC1 (VLAN 10)',
        targetDeviceId: 'PC1',
        instruction: 'Complétez PC1 (10.10.1.10/24, GW 10.10.1.1).',
        hint: '10.10.1.10/24, 10.10.1.1',
        expectedCommands: ['ip addr add 10.10.1.10/24 dev eth0', 'ip route add default via 10.10.1.1'],
        templateLines: [
          { displayTokens: [tok('ip'), tok('addr'), tok('add'), tok('10.10.1.10/24', true), tok('dev'), tok('eth0')] },
          { displayTokens: [tok('ip'), tok('route'), tok('add'), tok('default'), tok('via'), tok('10.10.1.1', true)] },
        ],
        stepTokens: ['10.10.1.10/24', '10.10.1.1'],
        verifyState: (devs) => devs.PC1.interfaces.eth0?.ip === '10.10.1.10' ? { passed: true, message: 'PC1 OK.' } : { passed: false, message: 'Complétez PC1.' },
      },
      {
        id: 's2',
        title: 'Compléter PC2 & PC3 (VLAN 20 & 30)',
        targetDeviceId: 'PC2',
        instruction: 'Complétez PC2 (10.10.2.10/24, GW 10.10.2.1).',
        hint: '10.10.2.10/24, 10.10.2.1',
        expectedCommands: ['ip addr add 10.10.2.10/24 dev eth0', 'ip route add default via 10.10.2.1'],
        templateLines: [
          { displayTokens: [tok('ip'), tok('addr'), tok('add'), tok('10.10.2.10/24', true), tok('dev'), tok('eth0')] },
          { displayTokens: [tok('ip'), tok('route'), tok('add'), tok('default'), tok('via'), tok('10.10.2.1', true)] },
        ],
        stepTokens: ['10.10.2.10/24', '10.10.2.1'],
        verifyState: (devs) => devs.PC2.interfaces.eth0?.ip === '10.10.2.10' ? { passed: true, message: 'PC2 OK.' } : { passed: false, message: 'Complétez PC2.' },
      },
      {
        id: 's2b',
        title: 'Compléter PC3 (VLAN 30)',
        targetDeviceId: 'PC3',
        instruction: 'Complétez PC3 (10.10.3.10/24, GW 10.10.3.1).',
        hint: '10.10.3.10/24, 10.10.3.1',
        expectedCommands: ['ip addr add 10.10.3.10/24 dev eth0', 'ip route add default via 10.10.3.1'],
        templateLines: [
          { displayTokens: [tok('ip'), tok('addr'), tok('add'), tok('10.10.3.10/24', true), tok('dev'), tok('eth0')] },
          { displayTokens: [tok('ip'), tok('route'), tok('add'), tok('default'), tok('via'), tok('10.10.3.1', true)] },
        ],
        stepTokens: ['10.10.3.10/24', '10.10.3.1'],
        verifyState: (devs) => devs.PC3.interfaces.eth0?.ip === '10.10.3.10' ? { passed: true, message: 'PC3 OK.' } : { passed: false, message: 'Complétez PC3.' },
      },
      {
        id: 's3',
        title: 'Compléter les 3 SVI, ip routing et g0/1 sur SW-L3',
        targetDeviceId: 'SWL3',
        instruction: 'Complétez ip routing, les 3 SVI (10.10.1.1, 10.10.2.1, 10.10.3.1), l’uplink g0/1 (172.16.0.1/30) et la route par défaut vers 172.16.0.2.',
        hint: 'routing, 10, 20, 30, 10.10.1.1, 10.10.2.1, 10.10.3.1, 172.16.0.1, 172.16.0.2',
        expectedCommands: [
          'configure terminal',
          'ip routing',
          'vlan 10', 'vlan 20', 'vlan 30',
          'interface f0/1', 'switchport access vlan 10',
          'interface f0/2', 'switchport access vlan 20',
          'interface f0/3', 'switchport access vlan 30',
          'interface vlan 10', 'ip address 10.10.1.1 255.255.255.0', 'no shutdown',
          'interface vlan 20', 'ip address 10.10.2.1 255.255.255.0', 'no shutdown',
          'interface vlan 30', 'ip address 10.10.3.1 255.255.255.0', 'no shutdown',
          'interface g0/1', 'ip address 172.16.0.1 255.255.255.252', 'no shutdown',
          'exit',
          'ip route 0.0.0.0 0.0.0.0 172.16.0.2',
        ],
        templateLines: [
          { displayTokens: [tok('configure'), tok('terminal')] },
          { displayTokens: [tok('ip'), tok('routing', true)] },
          { displayTokens: [tok('vlan'), tok('10', true)] },
          { displayTokens: [tok('vlan'), tok('20', true)] },
          { displayTokens: [tok('vlan'), tok('30', true)] },
          { displayTokens: [tok('interface'), tok('f0/1')] },
          { displayTokens: [tok('switchport'), tok('access'), tok('vlan'), tok('10', true)] },
          { displayTokens: [tok('interface'), tok('f0/2')] },
          { displayTokens: [tok('switchport'), tok('access'), tok('vlan'), tok('20', true)] },
          { displayTokens: [tok('interface'), tok('f0/3')] },
          { displayTokens: [tok('switchport'), tok('access'), tok('vlan'), tok('30', true)] },
          { displayTokens: [tok('interface'), tok('vlan'), tok('10')] },
          { displayTokens: [tok('ip'), tok('address'), tok('10.10.1.1', true), tok('255.255.255.0')] },
          { displayTokens: [tok('no'), tok('shutdown')] },
          { displayTokens: [tok('interface'), tok('vlan'), tok('20')] },
          { displayTokens: [tok('ip'), tok('address'), tok('10.10.2.1', true), tok('255.255.255.0')] },
          { displayTokens: [tok('no'), tok('shutdown')] },
          { displayTokens: [tok('interface'), tok('vlan'), tok('30')] },
          { displayTokens: [tok('ip'), tok('address'), tok('10.10.3.1', true), tok('255.255.255.0')] },
          { displayTokens: [tok('no'), tok('shutdown')] },
          { displayTokens: [tok('interface'), tok('g0/1')] },
          { displayTokens: [tok('ip'), tok('address'), tok('172.16.0.1', true), tok('255.255.255.252')] },
          { displayTokens: [tok('no'), tok('shutdown')] },
          { displayTokens: [tok('exit')] },
          { displayTokens: [tok('ip'), tok('route'), tok('0.0.0.0'), tok('0.0.0.0'), tok('172.16.0.2', true)] },
        ],
        stepTokens: ['routing', '10', '20', '30', '10.10.1.1', '10.10.2.1', '10.10.3.1', '172.16.0.1', '172.16.0.2'],
        verifyState: (devs) => {
          const sw = devs.SWL3;
          return sw.ipRouting && sw.interfaces.vlan10?.ip === '10.10.1.1' && sw.interfaces.vlan20?.ip === '10.10.2.1' && sw.interfaces.vlan30?.ip === '10.10.3.1' && sw.interfaces.g0_1?.ip === '172.16.0.1'
            ? { passed: true, message: 'SW-L3 SVI + Uplink OK.' }
            : { passed: false, message: 'Complétez SW-L3.' };
        },
      },
      {
        id: 's4',
        title: 'Compléter R1 & SRV1',
        targetDeviceId: 'R1',
        instruction: 'Complétez R1 (g0/0 172.16.0.2/30, g0/1 10.50.0.1/24, route retour vers 10.10.0.0/16).',
        hint: '172.16.0.2, 10.50.0.1, 255.255.0.0, 172.16.0.1',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 172.16.0.2 255.255.255.252', 'no shutdown',
          'interface g0/1', 'ip address 10.50.0.1 255.255.255.0', 'no shutdown',
          'exit',
          'ip route 10.10.0.0 255.255.0.0 172.16.0.1',
        ],
        templateLines: [
          { displayTokens: [tok('configure'), tok('terminal')] },
          { displayTokens: [tok('interface'), tok('g0/0')] },
          { displayTokens: [tok('ip'), tok('address'), tok('172.16.0.2', true), tok('255.255.255.252')] },
          { displayTokens: [tok('no'), tok('shutdown')] },
          { displayTokens: [tok('interface'), tok('g0/1')] },
          { displayTokens: [tok('ip'), tok('address'), tok('10.50.0.1', true), tok('255.255.255.0')] },
          { displayTokens: [tok('no'), tok('shutdown')] },
          { displayTokens: [tok('exit')] },
          { displayTokens: [tok('ip'), tok('route'), tok('10.10.0.0'), tok('255.255.0.0', true), tok('172.16.0.1', true)] },
        ],
        stepTokens: ['172.16.0.2', '10.50.0.1', '255.255.0.0', '172.16.0.1'],
        verifyState: (devs) => devs.R1.staticRoutes.some((r) => r.network === '10.10.0.0') ? { passed: true, message: 'R1 OK.' } : { passed: false, message: 'Complétez R1.' },
      },
      {
        id: 's5',
        title: 'Compléter SRV1 (10.50.0.100/24)',
        targetDeviceId: 'SRV1',
        instruction: 'Complétez SRV1.',
        hint: '10.50.0.100/24, 10.50.0.1, nginx',
        expectedCommands: ['ip addr add 10.50.0.100/24 dev eth0', 'ip route add default via 10.50.0.1', 'systemctl start nginx'],
        templateLines: [
          { displayTokens: [tok('ip'), tok('addr'), tok('add'), tok('10.50.0.100/24', true), tok('dev'), tok('eth0')] },
          { displayTokens: [tok('ip'), tok('route'), tok('add'), tok('default'), tok('via'), tok('10.50.0.1', true)] },
          { displayTokens: [tok('systemctl'), tok('start'), tok('nginx', true)] },
        ],
        stepTokens: ['10.50.0.100/24', '10.50.0.1', 'nginx'],
        verifyState: (devs) => devs.SRV1.linux?.httpActive ? { passed: true, message: 'SRV1 OK.' } : { passed: false, message: 'Complétez SRV1.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping PC1 (VLAN 10) -> PC3 (VLAN 30)', fromDeviceId: 'PC1', targetIpOrHost: '10.10.3.10', expectedReachable: true },
      { id: 't2', label: 'HTTP PC2 (VLAN 20) -> SRV1', fromDeviceId: 'PC2', targetIpOrHost: '10.50.0.100', expectedReachable: true, protocol: 'http' },
    ],
  },

  {
    id: 's2-lvl3-dhcp-2pools-relay',
    track: 2,
    level: 3,
    orderInLevel: 2,
    title: '3.2 Relais DHCP Dual-Pool (VLAN 10 & 20) sur ROAS (à trous)',
    subtitle: 'Compléter SW1, ROAS + 2 helper-address sur R1 et 2 pools DHCP sur R-DHCP',
    domains: ['DHCP & Services IP', 'Routage Inter-VLAN', 'Routage Statique'],
    difficultyLabel: 'Sim 2 · Niveau 3 (50%)',
    estimatedMinutes: 10,
    briefing:
      'Complétez les deux pools DHCP distincts (VLAN 10 et VLAN 20) sur R-DHCP, le routage entre R1 et R-DHCP, les deux ip helper-address sur les sous-interfaces ROAS de R1, puis demandez les baux sur PC1 et PC2.',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 80, 160, 'Client VLAN 10'),
        PC2: blankPc('PC2', 'PC2', 80, 320, 'Client VLAN 20'),
        SW1: blankSwitch('SW1', 'SW1', 260, 240, 'Switch VLAN 10/20', ['f0/1', 'f0/2', 'g0/1']),
        R1: blankRouter('R1', 'R1', 490, 240, 'Relais DHCP ROAS', ['g0/0', 'g0/1']),
        RDHCP: blankRouter('RDHCP', 'R-DHCP', 730, 240, 'Serveur DHCP Dual-Pool', ['g0/0']),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'RDHCP', toInterface: 'g0_0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Compléter SW1 (VLAN 10, 20 & Trunk)',
        targetDeviceId: 'SW1',
        instruction: 'Complétez les VLANs et le trunk sur SW1.',
        hint: '10, 20, trunk',
        expectedCommands: [
          'configure terminal',
          'vlan 10', 'vlan 20',
          'interface f0/1', 'switchport access vlan 10',
          'interface f0/2', 'switchport access vlan 20',
          'interface g0/1', 'switchport mode trunk',
        ],
        templateLines: [
          { displayTokens: [tok('configure'), tok('terminal')] },
          { displayTokens: [tok('vlan'), tok('10', true)] },
          { displayTokens: [tok('vlan'), tok('20', true)] },
          { displayTokens: [tok('interface'), tok('f0/1')] },
          { displayTokens: [tok('switchport'), tok('access'), tok('vlan'), tok('10', true)] },
          { displayTokens: [tok('interface'), tok('f0/2')] },
          { displayTokens: [tok('switchport'), tok('access'), tok('vlan'), tok('20', true)] },
          { displayTokens: [tok('interface'), tok('g0/1')] },
          { displayTokens: [tok('switchport'), tok('mode'), tok('trunk', true)] },
        ],
        stepTokens: ['10', '20', 'trunk'],
        verifyState: (devs) =>
          devs.SW1.interfaces.f0_1?.accessVlan === 10 && devs.SW1.interfaces.f0_2?.accessVlan === 20 && devs.SW1.interfaces.g0_1?.switchportMode === 'trunk'
            ? { passed: true, message: 'SW1 OK.' }
            : { passed: false, message: 'Complétez SW1.' },
      },
      {
        id: 's2',
        title: 'Compléter R1 (ROAS + Double Relais 10.99.0.2)',
        targetDeviceId: 'R1',
        instruction: 'Complétez g0/0.10, g0/0.20 avec ip helper-address 10.99.0.2 et g0/1 (10.99.0.1/30).',
        hint: '192.168.10.1, 10.99.0.2, 192.168.20.1, 10.99.0.1',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'no shutdown',
          'interface g0/0.10', 'encapsulation dot1q 10', 'ip address 192.168.10.1 255.255.255.0', 'ip helper-address 10.99.0.2', 'no shutdown',
          'interface g0/0.20', 'encapsulation dot1q 20', 'ip address 192.168.20.1 255.255.255.0', 'ip helper-address 10.99.0.2', 'no shutdown',
          'interface g0/1', 'ip address 10.99.0.1 255.255.255.252', 'no shutdown',
        ],
        templateLines: [
          { displayTokens: [tok('configure'), tok('terminal')] },
          { displayTokens: [tok('interface'), tok('g0/0')] },
          { displayTokens: [tok('no'), tok('shutdown')] },
          { displayTokens: [tok('interface'), tok('g0/0.10')] },
          { displayTokens: [tok('encapsulation'), tok('dot1q'), tok('10')] },
          { displayTokens: [tok('ip'), tok('address'), tok('192.168.10.1', true), tok('255.255.255.0')] },
          { displayTokens: [tok('ip'), tok('helper-address'), tok('10.99.0.2', true)] },
          { displayTokens: [tok('no'), tok('shutdown')] },
          { displayTokens: [tok('interface'), tok('g0/0.20')] },
          { displayTokens: [tok('encapsulation'), tok('dot1q'), tok('20')] },
          { displayTokens: [tok('ip'), tok('address'), tok('192.168.20.1', true), tok('255.255.255.0')] },
          { displayTokens: [tok('ip'), tok('helper-address'), tok('10.99.0.2', true)] },
          { displayTokens: [tok('no'), tok('shutdown')] },
          { displayTokens: [tok('interface'), tok('g0/1')] },
          { displayTokens: [tok('ip'), tok('address'), tok('10.99.0.1', true), tok('255.255.255.252')] },
          { displayTokens: [tok('no'), tok('shutdown')] },
        ],
        stepTokens: ['192.168.10.1', '10.99.0.2', '192.168.20.1', '10.99.0.1'],
        verifyState: (devs) =>
          devs.R1.interfaces['g0/0.10']?.helperAddress === '10.99.0.2' && devs.R1.interfaces['g0/0.20']?.helperAddress === '10.99.0.2'
            ? { passed: true, message: 'R1 relais double VLAN OK.' }
            : { passed: false, message: 'Complétez R1.' },
      },
      {
        id: 's3',
        title: 'Compléter R-DHCP (2 Pools + Routes retour)',
        targetDeviceId: 'RDHCP',
        instruction: 'Complétez g0/0 (10.99.0.2/30), les 2 pools POOL_V10 et POOL_V20 et les routes vers .10.0 et .20.0.',
        hint: '10.99.0.2, 192.168.10.0, 192.168.10.1, 192.168.20.0, 192.168.20.1, 10.99.0.1',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 10.99.0.2 255.255.255.252', 'no shutdown', 'exit',
          'ip dhcp excluded-address 192.168.10.1 192.168.10.9',
          'ip dhcp pool POOL_V10', 'network 192.168.10.0 255.255.255.0', 'default-router 192.168.10.1', 'exit',
          'ip dhcp pool POOL_V20', 'network 192.168.20.0 255.255.255.0', 'default-router 192.168.20.1', 'exit',
          'ip route 192.168.10.0 255.255.255.0 10.99.0.1',
          'ip route 192.168.20.0 255.255.255.0 10.99.0.1',
        ],
        templateLines: [
          { displayTokens: [tok('configure'), tok('terminal')] },
          { displayTokens: [tok('interface'), tok('g0/0')] },
          { displayTokens: [tok('ip'), tok('address'), tok('10.99.0.2', true), tok('255.255.255.252')] },
          { displayTokens: [tok('no'), tok('shutdown')] },
          { displayTokens: [tok('exit')] },
          { displayTokens: [tok('ip'), tok('dhcp'), tok('excluded-address'), tok('192.168.10.1'), tok('192.168.10.9')] },
          { displayTokens: [tok('ip'), tok('dhcp'), tok('pool'), tok('POOL_V10')] },
          { displayTokens: [tok('network'), tok('192.168.10.0', true), tok('255.255.255.0')] },
          { displayTokens: [tok('default-router'), tok('192.168.10.1', true)] },
          { displayTokens: [tok('exit')] },
          { displayTokens: [tok('ip'), tok('dhcp'), tok('pool'), tok('POOL_V20')] },
          { displayTokens: [tok('network'), tok('192.168.20.0', true), tok('255.255.255.0')] },
          { displayTokens: [tok('default-router'), tok('192.168.20.1', true)] },
          { displayTokens: [tok('exit')] },
          { displayTokens: [tok('ip'), tok('route'), tok('192.168.10.0'), tok('255.255.255.0'), tok('10.99.0.1', true)] },
          { displayTokens: [tok('ip'), tok('route'), tok('192.168.20.0'), tok('255.255.255.0'), tok('10.99.0.1', true)] },
        ],
        stepTokens: ['10.99.0.2', '192.168.10.0', '192.168.10.1', '192.168.20.0', '192.168.20.1', '10.99.0.1'],
        verifyState: (devs) =>
          devs.RDHCP.dhcpPools.POOL_V10 && devs.RDHCP.dhcpPools.POOL_V20 && devs.RDHCP.staticRoutes.length === 2
            ? { passed: true, message: 'R-DHCP Dual-Pool OK.' }
            : { passed: false, message: 'Complétez R-DHCP.' },
      },
      {
        id: 's4',
        title: 'Compléter dhclient sur PC1 & PC2',
        targetDeviceId: 'PC1',
        instruction: 'Obtenez le bail DHCP sur PC1.',
        hint: 'eth0',
        expectedCommands: ['dhclient eth0'],
        templateLines: [{ displayTokens: [tok('dhclient'), tok('eth0', true)] }],
        stepTokens: ['eth0'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip?.startsWith('192.168.10.')
            ? { passed: true, message: `PC1 bail ${devs.PC1.interfaces.eth0.ip}` }
            : { passed: false, message: 'Lancez dhclient eth0 sur PC1.' },
      },
      {
        id: 's5',
        title: 'Compléter dhclient sur PC2',
        targetDeviceId: 'PC2',
        instruction: 'Obtenez le bail DHCP sur PC2.',
        hint: 'eth0',
        expectedCommands: ['dhclient eth0'],
        templateLines: [{ displayTokens: [tok('dhclient'), tok('eth0', true)] }],
        stepTokens: ['eth0'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip?.startsWith('192.168.20.')
            ? { passed: true, message: `PC2 bail ${devs.PC2.interfaces.eth0.ip}` }
            : { passed: false, message: 'Lancez dhclient eth0 sur PC2.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping PC1 (DHCP V10) -> PC2 (DHCP V20)', fromDeviceId: 'PC1', targetIpOrHost: '192.168.20.1', expectedReachable: true },
      { id: 't2', label: 'Ping PC2 -> R-DHCP (10.99.0.2)', fromDeviceId: 'PC2', targetIpOrHost: '10.99.0.2', expectedReachable: true },
    ],
  },

  {
    id: 's2-lvl3-nat-static-pat',
    track: 2,
    level: 3,
    orderInLevel: 3,
    title: '3.3 Double NAT (PAT Sortant + Static NAT DMZ) & ACL (à trous)',
    subtitle: 'Compléter NAT dynamique overload + translation statique DMZ vers serveur Web',
    domains: ['NAT / PAT', 'ACL & Sécurité', 'Services Linux & DNS/Web'],
    difficultyLabel: 'Sim 2 · Niveau 3 (50%)',
    estimatedMinutes: 9,
    briefing:
      'Complétez la passerelle R1 de zéro : PAT overload pour les postes LAN (192.168.1.0/24), NAT statique DMZ (172.16.10.80 <-> 203.0.113.80), ACL autorisant uniquement HTTP sur DMZ et démarrage Nginx + UFW.',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 80, 160, 'LAN Interne'),
        SRVDMZ: blankServer('SRVDMZ', 'SRV-DMZ', 80, 320, 'Web DMZ'),
        R1: blankRouter('R1', 'R1', 350, 240, 'Firewall NAT', ['g0/0', 'g0/1', 'g0/2']),
        ISP: blankRouter('ISP', 'ISP', 600, 240, 'Routeur FAI', ['g0/0', 'g0/1']),
        CLIENTEXT: blankPc('CLIENTEXT', 'CLIENT-EXT', 805, 240, 'Client Internet'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l2', fromDevice: 'SRVDMZ', fromInterface: 'eth0', toDevice: 'R1', toInterface: 'g0_2' },
        { id: 'l3', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'ISP', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'ISP', fromInterface: 'g0_1', toDevice: 'CLIENTEXT', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Compléter PC1 & SRV-DMZ',
        targetDeviceId: 'PC1',
        instruction: 'Complétez PC1 (192.168.1.10/24, GW 192.168.1.1).',
        hint: '192.168.1.10/24, 192.168.1.1',
        expectedCommands: ['ip addr add 192.168.1.10/24 dev eth0', 'ip route add default via 192.168.1.1'],
        templateLines: [
          { displayTokens: [tok('ip'), tok('addr'), tok('add'), tok('192.168.1.10/24', true), tok('dev'), tok('eth0')] },
          { displayTokens: [tok('ip'), tok('route'), tok('add'), tok('default'), tok('via'), tok('192.168.1.1', true)] },
        ],
        stepTokens: ['192.168.1.10/24', '192.168.1.1'],
        verifyState: (devs) => devs.PC1.interfaces.eth0?.ip === '192.168.1.10' ? { passed: true, message: 'PC1 OK.' } : { passed: false, message: 'Complétez PC1.' },
      },
      {
        id: 's2',
        title: 'Compléter SRV-DMZ (Nginx + UFW)',
        targetDeviceId: 'SRVDMZ',
        instruction: 'Complétez SRV-DMZ (172.16.10.80/24, GW 172.16.10.1, nginx, ufw 80/tcp).',
        hint: '172.16.10.80/24, 172.16.10.1, nginx, 80/tcp',
        expectedCommands: ['ip addr add 172.16.10.80/24 dev eth0', 'ip route add default via 172.16.10.1', 'systemctl start nginx', 'ufw enable', 'ufw allow 80/tcp'],
        templateLines: [
          { displayTokens: [tok('ip'), tok('addr'), tok('add'), tok('172.16.10.80/24', true), tok('dev'), tok('eth0')] },
          { displayTokens: [tok('ip'), tok('route'), tok('add'), tok('default'), tok('via'), tok('172.16.10.1', true)] },
          { displayTokens: [tok('systemctl'), tok('start'), tok('nginx', true)] },
          { displayTokens: [tok('ufw'), tok('enable')] },
          { displayTokens: [tok('ufw'), tok('allow'), tok('80/tcp', true)] },
        ],
        stepTokens: ['172.16.10.80/24', '172.16.10.1', 'nginx', '80/tcp'],
        verifyState: (devs) => devs.SRVDMZ.linux?.httpActive && devs.SRVDMZ.linux?.ufwEnabled ? { passed: true, message: 'SRV-DMZ OK.' } : { passed: false, message: 'Complétez SRV-DMZ.' },
      },
      {
        id: 's3',
        title: 'Compléter R1 (PAT + Static NAT DMZ)',
        targetDeviceId: 'R1',
        instruction: 'Complétez g0/0 (LAN), g0/2 (DMZ), g0/1 (WAN), PAT overload et static NAT 172.16.10.80 -> 203.0.113.80.',
        hint: 'inside, outside, overload, 172.16.10.80, 203.0.113.80, 203.0.113.2',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 192.168.1.1 255.255.255.0', 'ip nat inside', 'no shutdown',
          'interface g0/2', 'ip address 172.16.10.1 255.255.255.0', 'ip nat inside', 'no shutdown',
          'interface g0/1', 'ip address 203.0.113.1 255.255.255.252', 'ip nat outside', 'no shutdown',
          'exit',
          'ip route 0.0.0.0 0.0.0.0 203.0.113.2',
          'access-list 1 permit 192.168.1.0 0.0.0.255',
          'ip nat inside source list 1 interface g0/1 overload',
          'ip nat inside source static 172.16.10.80 203.0.113.80',
        ],
        templateLines: [
          { displayTokens: [tok('configure'), tok('terminal')] },
          { displayTokens: [tok('interface'), tok('g0/0')] },
          { displayTokens: [tok('ip'), tok('address'), tok('192.168.1.1'), tok('255.255.255.0')] },
          { displayTokens: [tok('ip'), tok('nat'), tok('inside', true)] },
          { displayTokens: [tok('no'), tok('shutdown')] },
          { displayTokens: [tok('interface'), tok('g0/2')] },
          { displayTokens: [tok('ip'), tok('address'), tok('172.16.10.1'), tok('255.255.255.0')] },
          { displayTokens: [tok('ip'), tok('nat'), tok('inside')] },
          { displayTokens: [tok('no'), tok('shutdown')] },
          { displayTokens: [tok('interface'), tok('g0/1')] },
          { displayTokens: [tok('ip'), tok('address'), tok('203.0.113.1'), tok('255.255.255.252')] },
          { displayTokens: [tok('ip'), tok('nat'), tok('outside', true)] },
          { displayTokens: [tok('no'), tok('shutdown')] },
          { displayTokens: [tok('exit')] },
          { displayTokens: [tok('ip'), tok('route'), tok('0.0.0.0'), tok('0.0.0.0'), tok('203.0.113.2', true)] },
          { displayTokens: [tok('access-list'), tok('1'), tok('permit'), tok('192.168.1.0'), tok('0.0.0.255')] },
          { displayTokens: [tok('ip'), tok('nat'), tok('inside'), tok('source'), tok('list'), tok('1'), tok('interface'), tok('g0/1'), tok('overload', true)] },
          { displayTokens: [tok('ip'), tok('nat'), tok('inside'), tok('source'), tok('static'), tok('172.16.10.80', true), tok('203.0.113.80', true)] },
        ],
        stepTokens: ['inside', 'outside', '203.0.113.2', 'overload', '172.16.10.80', '203.0.113.80'],
        verifyState: (devs) =>
          devs.R1.natRules.some((n) => n.type === 'overload') && devs.R1.natRules.some((n) => n.type === 'static' && n.globalIp === '203.0.113.80')
            ? { passed: true, message: 'R1 Double NAT OK.' }
            : { passed: false, message: 'Complétez PAT et Static NAT sur R1.' },
      },
      {
        id: 's4',
        title: 'Compléter ISP & CLIENT-EXT',
        targetDeviceId: 'ISP',
        instruction: 'Complétez ISP (g0/0 203.0.113.2/30, g0/1 198.51.100.1/24) et les routes retour.',
        hint: '203.0.113.2, 198.51.100.1, 203.0.113.1',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 203.0.113.2 255.255.255.252', 'no shutdown',
          'interface g0/1', 'ip address 198.51.100.1 255.255.255.0', 'no shutdown',
          'exit',
          'ip route 192.168.1.0 255.255.255.0 203.0.113.1',
          'ip route 172.16.10.0 255.255.255.0 203.0.113.1',
        ],
        templateLines: [
          { displayTokens: [tok('configure'), tok('terminal')] },
          { displayTokens: [tok('interface'), tok('g0/0')] },
          { displayTokens: [tok('ip'), tok('address'), tok('203.0.113.2', true), tok('255.255.255.252')] },
          { displayTokens: [tok('no'), tok('shutdown')] },
          { displayTokens: [tok('interface'), tok('g0/1')] },
          { displayTokens: [tok('ip'), tok('address'), tok('198.51.100.1', true), tok('255.255.255.0')] },
          { displayTokens: [tok('no'), tok('shutdown')] },
          { displayTokens: [tok('exit')] },
          { displayTokens: [tok('ip'), tok('route'), tok('192.168.1.0'), tok('255.255.255.0'), tok('203.0.113.1', true)] },
          { displayTokens: [tok('ip'), tok('route'), tok('172.16.10.0'), tok('255.255.255.0'), tok('203.0.113.1')] },
        ],
        stepTokens: ['203.0.113.2', '198.51.100.1', '203.0.113.1'],
        verifyState: (devs) => devs.ISP.staticRoutes.length === 2 ? { passed: true, message: 'ISP OK.' } : { passed: false, message: 'Complétez ISP.' },
      },
      {
        id: 's5',
        title: 'Compléter CLIENT-EXT',
        targetDeviceId: 'CLIENTEXT',
        instruction: 'Complétez CLIENT-EXT (198.51.100.50/24, GW 198.51.100.1).',
        hint: '198.51.100.50/24, 198.51.100.1',
        expectedCommands: ['ip addr add 198.51.100.50/24 dev eth0', 'ip route add default via 198.51.100.1'],
        templateLines: [
          { displayTokens: [tok('ip'), tok('addr'), tok('add'), tok('198.51.100.50/24', true), tok('dev'), tok('eth0')] },
          { displayTokens: [tok('ip'), tok('route'), tok('add'), tok('default'), tok('via'), tok('198.51.100.1', true)] },
        ],
        stepTokens: ['198.51.100.50/24', '198.51.100.1'],
        verifyState: (devs) => devs.CLIENTEXT.interfaces.eth0?.ip === '198.51.100.50' ? { passed: true, message: 'CLIENT-EXT OK.' } : { passed: false, message: 'Complétez CLIENT-EXT.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping PC1 -> CLIENT-EXT (PAT Sortant)', fromDeviceId: 'PC1', targetIpOrHost: '198.51.100.50', expectedReachable: true },
      { id: 't2', label: 'HTTP CLIENT-EXT -> SRV-DMZ (172.16.10.80)', fromDeviceId: 'CLIENTEXT', targetIpOrHost: '172.16.10.80', expectedReachable: true, protocol: 'http' },
    ],
  },
];
