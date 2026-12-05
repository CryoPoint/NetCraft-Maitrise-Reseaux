import { Scenario } from '../../types/network';
import { blankPc, blankRouter, blankServer, blankSwitch, makeDevice } from './helpers';

export const LEVEL6_SCENARIOS: Scenario[] = [
  // 6.1 Campus PME : VLAN + ROAS + DHCP + NAT (de 0)
  {
    id: 'lvl6-campus-pme',
    level: 6,
    orderInLevel: 1,
    title: '6.1 Campus PME : VLAN + ROAS + DHCP + NAT (de 0)',
    subtitle: 'Configurer SW1, R1 (ROAS/DHCP/PAT), ISP, SRV-WEB puis obtenir les baux PC1/PC2',
    domains: ['VLAN & Trunking', 'Routage Inter-VLAN', 'DHCP & Services IP', 'NAT / PAT'],
    difficultyLabel: 'Niveau 6 · Multi-Technologies',
    estimatedMinutes: 12,
    briefing:
      'Tout part de zéro : configurez les VLANs/trunk sur SW1, le Router-on-a-Stick + 2 pools DHCP + PAT overload sur R1, le routeur ISP, SRV-WEB, et obtenez les baux DHCP sur PC1 et PC2.',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 80, 130, 'VLAN 10 DHCP'),
        PC2: blankPc('PC2', 'PC2', 80, 330, 'VLAN 20 DHCP'),
        SW1: blankSwitch('SW1', 'SW1', 235, 230, 'Switch Campus', ['f0/1', 'f0/2', 'g0/1']),
        R1: blankRouter('R1', 'R1', 410, 230, 'ROAS + DHCP + NAT', ['g0/0', 'g0/1']),
        ISP: blankRouter('ISP', 'ISP', 575, 230, 'Routeur FAI', ['g0/1', 'g0/0']),
        SRVWEB: blankServer('SRVWEB', 'SRV-WEB', 735, 230, 'Web Externe'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'ISP', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'ISP', fromInterface: 'g0_0', toDevice: 'SRVWEB', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer SW1 (VLAN 10/20 + Trunk g0/1)',
        targetDeviceId: 'SW1',
        instruction: 'Créez VLAN 10 (DATA) et 20 (VOIX), affectez f0/1 et f0/2, puis passez g0/1 en trunk.',
        hint: 'vlan 10 → f0/1 access vlan 10 → vlan 20 → f0/2 access vlan 20 → g0/1 trunk allowed 10,20',
        expectedCommands: [
          'configure terminal',
          'vlan 10', 'name DATA', 'vlan 20', 'name VOIX',
          'interface f0/1', 'switchport access vlan 10',
          'interface f0/2', 'switchport access vlan 20',
          'interface g0/1', 'switchport mode trunk', 'switchport trunk allowed vlan 10,20',
        ],
        stepTokens: [
          'configure', 'terminal', 'vlan', '10', '20', 'name', 'DATA', 'VOIX',
          'interface', 'f0/1', 'f0/2', 'g0/1', 'switchport', 'access', 'mode', 'trunk', 'allowed', '10,20',
        ],
        verifyState: (devs) =>
          devs.SW1.interfaces.f0_1?.accessVlan === 10 &&
          devs.SW1.interfaces.f0_2?.accessVlan === 20 &&
          devs.SW1.interfaces.g0_1?.switchportMode === 'trunk'
            ? { passed: true, message: 'SW1 prêt.' }
            : { passed: false, message: 'Configurez VLAN 10/20 et trunk sur SW1.' },
      },
      {
        id: 's2',
        title: 'Configurer R1 (ROAS + 2 Pools DHCP + NAT Overload)',
        targetDeviceId: 'R1',
        instruction: 'Configurez g0/0.10 (192.168.10.1), g0/0.20 (192.168.20.1), pools DHCP V10/V20, g0/1 WAN (203.0.113.1/30) + PAT overload + route par défaut.',
        hint: 'g0/0.10 & g0/0.20 ip nat inside → g0/1 ip nat outside → dhcp pools → access-list 1 permit 192.168.0.0 0.0.255.255 → ip nat inside source',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'no shutdown',
          'interface g0/0.10', 'encapsulation dot1Q 10', 'ip address 192.168.10.1 255.255.255.0', 'ip nat inside', 'no shutdown',
          'interface g0/0.20', 'encapsulation dot1Q 20', 'ip address 192.168.20.1 255.255.255.0', 'ip nat inside', 'no shutdown',
          'interface g0/1', 'ip address 203.0.113.1 255.255.255.252', 'ip nat outside', 'no shutdown',
          'exit',
          'ip dhcp pool V10', 'network 192.168.10.0 255.255.255.0', 'default-router 192.168.10.1',
          'ip dhcp pool V20', 'network 192.168.20.0 255.255.255.0', 'default-router 192.168.20.1',
          'exit',
          'ip route 0.0.0.0 0.0.0.0 203.0.113.2',
          'access-list 1 permit 192.168.0.0 0.0.255.255',
          'ip nat inside source list 1 interface g0/1 overload',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/0.10', 'g0/0.20', 'g0/1',
          'encapsulation', 'dot1Q', '10', '20', 'ip', 'address', '192.168.10.1', '192.168.20.1', '203.0.113.1',
          '255.255.255.0', '255.255.255.252', 'nat', 'inside', 'outside', 'no', 'shutdown', 'exit',
          'dhcp', 'pool', 'V10', 'V20', 'network', '192.168.10.0', '192.168.20.0', 'default-router',
          'route', '0.0.0.0', '203.0.113.2', 'access-list', '1', 'permit', '192.168.0.0', '0.0.255.255',
          'source', 'list', 'overload',
        ],
        verifyState: (devs) =>
          devs.R1.interfaces['g0/0.10']?.ip === '192.168.10.1' &&
          devs.R1.interfaces['g0/0.20']?.ip === '192.168.20.1' &&
          Boolean(devs.R1.dhcpPools.V10 && devs.R1.dhcpPools.V20) &&
          devs.R1.natRules.some((n) => n.type === 'overload')
            ? { passed: true, message: 'R1 ROAS + DHCP + PAT configuré !' }
            : { passed: false, message: 'Vérifiez ROAS, pools V10/V20 et NAT overload sur R1.' },
      },
      {
        id: 's3',
        title: 'Configurer ISP (203.0.113.2 & 8.8.8.1)',
        targetDeviceId: 'ISP',
        instruction: 'Configurez ISP : g0/1 (203.0.113.2/30) et g0/0 (8.8.8.1/24).',
        hint: 'g0/1 203.0.113.2/30 → g0/0 8.8.8.1/24',
        expectedCommands: [
          'configure terminal',
          'interface g0/1', 'ip address 203.0.113.2 255.255.255.252', 'no shutdown',
          'interface g0/0', 'ip address 8.8.8.1 255.255.255.0', 'no shutdown',
        ],
        stepTokens: ['configure', 'terminal', 'interface', 'g0/1', 'g0/0', 'ip', 'address', '203.0.113.2', '8.8.8.1', '255.255.255.252', '255.255.255.0', 'no', 'shutdown'],
        verifyState: (devs) =>
          !devs.ISP.interfaces.g0_0?.shutdown && devs.ISP.interfaces.g0_1?.ip === '203.0.113.2'
            ? { passed: true, message: 'ISP opérationnel.' }
            : { passed: false, message: 'Configurez ISP.' },
      },
      {
        id: 's4',
        title: 'Configurer SRV-WEB (8.8.8.8/24 + Nginx)',
        targetDeviceId: 'SRVWEB',
        instruction: 'Configurez SRV-WEB : 8.8.8.8/24, GW 8.8.8.1 et nginx.',
        hint: 'ip addr add 8.8.8.8/24 dev eth0 → ip route add default via 8.8.8.1 → systemctl start nginx',
        expectedCommands: ['ip addr add 8.8.8.8/24 dev eth0', 'ip route add default via 8.8.8.1', 'systemctl start nginx'],
        stepTokens: ['ip', 'addr', 'add', '8.8.8.8/24', 'dev', 'eth0', 'route', 'default', 'via', '8.8.8.1', 'systemctl', 'start', 'nginx'],
        verifyState: (devs) =>
          devs.SRVWEB.interfaces.eth0?.ip === '8.8.8.8' && devs.SRVWEB.linux?.httpActive
            ? { passed: true, message: 'SRV-WEB actif.' }
            : { passed: false, message: 'Configurez SRV-WEB.' },
      },
      {
        id: 's5',
        title: 'Obtenir le bail DHCP sur PC1',
        targetDeviceId: 'PC1',
        instruction: 'Exécutez dhclient eth0 sur PC1.',
        hint: 'dhclient eth0',
        expectedCommands: ['dhclient eth0'],
        stepTokens: ['dhclient', 'eth0'],
        verifyState: (devs) =>
          Boolean(devs.PC1.interfaces.eth0?.ip?.startsWith('192.168.10.'))
            ? { passed: true, message: 'PC1 a reçu son bail DHCP !' }
            : { passed: false, message: 'Lancez dhclient eth0 sur PC1.' },
      },
      {
        id: 's6',
        title: 'Obtenir le bail DHCP sur PC2',
        targetDeviceId: 'PC2',
        instruction: 'Exécutez dhclient eth0 sur PC2.',
        hint: 'dhclient eth0',
        expectedCommands: ['dhclient eth0'],
        stepTokens: ['dhclient', 'eth0'],
        verifyState: (devs) =>
          Boolean(devs.PC2.interfaces.eth0?.ip?.startsWith('192.168.20.'))
            ? { passed: true, message: 'PC2 a reçu son bail DHCP !' }
            : { passed: false, message: 'Lancez dhclient eth0 sur PC2.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Inter-VLAN DHCP : PC1 -> PC2', fromDeviceId: 'PC1', targetIpOrHost: '192.168.20.1', expectedReachable: true },
      { id: 't2', label: 'HTTP PAT : PC1 -> 8.8.8.8', fromDeviceId: 'PC1', targetIpOrHost: '8.8.8.8', expectedReachable: true, protocol: 'http' },
      { id: 't3', label: 'HTTP PAT : PC2 -> 8.8.8.8', fromDeviceId: 'PC2', targetIpOrHost: '8.8.8.8', expectedReachable: true, protocol: 'http' },
    ],
  },

  // 6.2 Dorsale 3 Routeurs : OSPF + ACL + DNS + Web (de 0)
  {
    id: 'lvl6-dorsale-ospf-acl',
    level: 6,
    orderInLevel: 2,
    title: '6.2 Dorsale 3 Routeurs : OSPF + ACL + DNS + Web (de 0)',
    subtitle: 'Configurer 9 équipements de 0 avec OSPF Aire 0, ACL HTTP filtrante et DNS/Web',
    domains: ['OSPF & Dynamique', 'ACL & Sécurité', 'Services Linux & DNS/Web'],
    difficultyLabel: 'Niveau 6 · Dorsale Sécurisée',
    estimatedMinutes: 13,
    briefing:
      'Construisez de zéro une dorsale OSPF à 3 routeurs (R1-R2-R3) et 2 switches avec DNS/Web, puis filtrez PC2 sur le port 80 via l’ACL WEB_ACL sur R1.',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 65, 130, 'Admin autorisé'),
        PC2: blankPc('PC2', 'PC2', 65, 330, 'Invité bloqué HTTP'),
        SW1: blankSwitch('SW1', 'SW1', 190, 230, 'Sw LAN', ['f0/1', 'f0/2', 'g0/1']),
        R1: blankRouter('R1', 'R1', 325, 230, 'Edge + ACL', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 455, 230, 'Core R2', ['g0/1', 'g0/2']),
        R3: blankRouter('R3', 'R3', 585, 230, 'DC R3', ['g0/1', 'g0/0']),
        SW2: blankSwitch('SW2', 'SW2', 680, 230, 'Sw DC', ['g0/1', 'f0/1', 'f0/2']),
        SRVDNS: blankServer('SRVDNS', 'SRV-DNS', 755, 130, 'DNS'),
        SRVWEB: blankServer('SRVWEB', 'SRV-WEB', 755, 330, 'Web'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'R2', fromInterface: 'g0_2', toDevice: 'R3', toInterface: 'g0_1' },
        { id: 'l6', fromDevice: 'R3', fromInterface: 'g0_0', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l7', fromDevice: 'SW2', fromInterface: 'f0_1', toDevice: 'SRVDNS', toInterface: 'eth0' },
        { id: 'l8', fromDevice: 'SW2', fromInterface: 'f0_2', toDevice: 'SRVWEB', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer PC1 (10.10.0.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez PC1 (10.10.0.10/24) avec passerelle 10.10.0.1.',
        hint: 'ip addr add 10.10.0.10/24 dev eth0 → ip route add default via 10.10.0.1',
        expectedCommands: ['ip addr add 10.10.0.10/24 dev eth0', 'ip route add default via 10.10.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.10.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.0.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '10.10.0.10'
            ? { passed: true, message: 'PC1 configuré.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's1b',
        title: 'Configurer PC2 (10.10.0.20/24)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez PC2 (10.10.0.20/24) avec passerelle 10.10.0.1.',
        hint: 'ip addr add 10.10.0.20/24 dev eth0 → ip route add default via 10.10.0.1',
        expectedCommands: ['ip addr add 10.10.0.20/24 dev eth0', 'ip route add default via 10.10.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.10.0.20/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.0.1'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '10.10.0.20'
            ? { passed: true, message: 'PC2 configuré.' }
            : { passed: false, message: 'Configurez PC2.' },
      },
      {
        id: 's2',
        title: 'Configurer R1 (IPs + OSPF + ACL WEB_ACL)',
        targetDeviceId: 'R1',
        instruction: 'Configurez g0/0 (10.10.0.1/24), g0/1 (10.0.12.1/30), OSPF Aire 0 et WEB_ACL (deny tcp host 10.10.0.20 any eq 80, permit ip any any) sur g0/0 in.',
        hint: 'g0/0 + g0/1 → router ospf 1 → ip access-list extended WEB_ACL → interface g0/0 → ip access-group WEB_ACL in',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 10.10.0.1 255.255.255.0', 'ip access-group WEB_ACL in', 'no shutdown',
          'interface g0/1', 'ip address 10.0.12.1 255.255.255.252', 'no shutdown',
          'router ospf 1', 'network 10.10.0.0 0.0.0.255 area 0', 'network 10.0.12.0 0.0.0.3 area 0',
          'ip access-list extended WEB_ACL', 'deny tcp host 10.10.0.20 any eq 80', 'permit ip any any',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address', '10.10.0.1', '10.0.12.1',
          '255.255.255.0', '255.255.255.252', 'access-group', 'WEB_ACL', 'in', 'no', 'shutdown',
          'router', 'ospf', '1', 'network', '10.10.0.0', '10.0.12.0', '0.0.0.255', '0.0.0.3', 'area', '0',
          'access-list', 'extended', 'deny', 'tcp', 'host', '10.10.0.20', 'any', 'eq', '80', 'permit',
        ],
        verifyState: (devs) =>
          devs.R1.interfaces.g0_0?.accessGroupIn === 'WEB_ACL' &&
          devs.R1.acls.some((a) => a.id === 'WEB_ACL' && a.action === 'permit') &&
          Boolean(devs.R1.ospf)
            ? { passed: true, message: 'R1 OSPF + ACL prêts.' }
            : { passed: false, message: 'Configurez R1.' },
      },
      {
        id: 's3',
        title: 'Configurer R2 (OSPF Aire 0)',
        targetDeviceId: 'R2',
        instruction: 'Configurez R2 : g0/1 (10.0.12.2/30), g0/2 (10.0.23.1/30) et OSPF Aire 0.',
        hint: 'g0/1 10.0.12.2/30 → g0/2 10.0.23.1/30 → router ospf 1',
        expectedCommands: [
          'configure terminal',
          'interface g0/1', 'ip address 10.0.12.2 255.255.255.252', 'no shutdown',
          'interface g0/2', 'ip address 10.0.23.1 255.255.255.252', 'no shutdown',
          'router ospf 1', 'network 10.0.12.0 0.0.0.3 area 0', 'network 10.0.23.0 0.0.0.3 area 0',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/1', 'g0/2', 'ip', 'address',
          '10.0.12.2', '10.0.23.1', '255.255.255.252', 'no', 'shutdown',
          'router', 'ospf', '1', 'network', '10.0.12.0', '10.0.23.0', '0.0.0.3', 'area', '0',
        ],
        verifyState: (devs) =>
          (devs.R2.ospf?.networks.length ?? 0) >= 2 && devs.R2.interfaces.g0_2?.ip === '10.0.23.1'
            ? { passed: true, message: 'R2 OSPF configuré.' }
            : { passed: false, message: 'Configurez R2.' },
      },
      {
        id: 's3b',
        title: 'Configurer R3 (OSPF Aire 0)',
        targetDeviceId: 'R3',
        instruction: 'Configurez R3 : g0/1 (10.0.23.2/30), g0/0 (172.16.0.1/24) et OSPF Aire 0.',
        hint: 'g0/1 10.0.23.2/30 → g0/0 172.16.0.1/24 → router ospf 1',
        expectedCommands: [
          'configure terminal',
          'interface g0/1', 'ip address 10.0.23.2 255.255.255.252', 'no shutdown',
          'interface g0/0', 'ip address 172.16.0.1 255.255.255.0', 'no shutdown',
          'router ospf 1', 'network 10.0.23.0 0.0.0.3 area 0', 'network 172.16.0.0 0.0.0.255 area 0',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/1', 'g0/0', 'ip', 'address',
          '10.0.23.2', '172.16.0.1', '255.255.255.252', '255.255.255.0', 'no', 'shutdown',
          'router', 'ospf', '1', 'network', '10.0.23.0', '172.16.0.0', '0.0.0.3', '0.0.0.255', 'area', '0',
        ],
        verifyState: (devs) =>
          (devs.R3.ospf?.networks.length ?? 0) >= 2 && devs.R3.interfaces.g0_0?.ip === '172.16.0.1'
            ? { passed: true, message: 'R3 OSPF configuré !' }
            : { passed: false, message: 'Configurez R3.' },
      },
      {
        id: 's4',
        title: 'Configurer SRV-DNS (app.corp)',
        targetDeviceId: 'SRVDNS',
        instruction: 'Sur SRV-DNS : 172.16.0.53/24, GW 172.16.0.1, puis dns add app.corp 172.16.0.80.',
        hint: 'ip addr add 172.16.0.53/24 dev eth0 → ip route add default via 172.16.0.1 → dns add app.corp 172.16.0.80',
        expectedCommands: ['ip addr add 172.16.0.53/24 dev eth0', 'ip route add default via 172.16.0.1', 'dns add app.corp 172.16.0.80'],
        stepTokens: ['ip', 'addr', 'add', '172.16.0.53/24', 'dev', 'eth0', 'route', 'default', 'via', '172.16.0.1', 'dns', 'app.corp', '172.16.0.80'],
        verifyState: (devs) =>
          devs.SRVDNS.linux?.dnsRecords?.['app.corp'] === '172.16.0.80'
            ? { passed: true, message: 'SRV-DNS prêt.' }
            : { passed: false, message: 'Configurez SRV-DNS.' },
      },
      {
        id: 's4b',
        title: 'Configurer SRV-WEB (172.16.0.80 + Nginx)',
        targetDeviceId: 'SRVWEB',
        instruction: 'Sur SRV-WEB : 172.16.0.80/24, GW 172.16.0.1 et démarrez nginx.',
        hint: 'ip addr add 172.16.0.80/24 dev eth0 → ip route add default via 172.16.0.1 → systemctl start nginx',
        expectedCommands: ['ip addr add 172.16.0.80/24 dev eth0', 'ip route add default via 172.16.0.1', 'systemctl start nginx'],
        stepTokens: ['ip', 'addr', 'add', '172.16.0.80/24', 'dev', 'eth0', 'route', 'default', 'via', '172.16.0.1', 'systemctl', 'start', 'nginx'],
        verifyState: (devs) =>
          devs.SRVWEB.interfaces.eth0?.ip === '172.16.0.80' && Boolean(devs.SRVWEB.linux?.httpActive)
            ? { passed: true, message: 'Serveurs DNS et Web opérationnels !' }
            : { passed: false, message: 'Configurez SRV-WEB.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTP autorisé : PC1 -> app.corp', fromDeviceId: 'PC1', targetIpOrHost: 'app.corp', expectedReachable: true, protocol: 'http' },
      { id: 't2', label: 'HTTP bloqué (ACL) : PC2 -> app.corp', fromDeviceId: 'PC2', targetIpOrHost: 'app.corp', expectedReachable: false, protocol: 'http' },
    ],
  },

  // 6.3 Haute Disponibilité : Switch L3 SVI + Statique Flottant (de 0)
  {
    id: 'lvl6-ha-floating-svi',
    level: 6,
    orderInLevel: 3,
    title: '6.3 Redondance : Switch L3 SVI + Statique Flottant (de 0)',
    subtitle: 'Configurer SW-L3, R1 (AD 1 et AD 10), R2, R3, PC1, PC2 et SRV-APP',
    domains: ['Routage Inter-VLAN', 'Routage Statique', 'VLAN & Trunking'],
    difficultyLabel: 'Niveau 6 · Redondance L3',
    estimatedMinutes: 12,
    briefing:
      'Architecture redondante de zéro : SW-L3 assure le routage inter-VLAN SVI, R1 passe en priorité par R2 (AD 1) avec route flottante de secours via R3 (AD 10).',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 70, 125, 'VLAN 10'),
        PC2: blankPc('PC2', 'PC2', 70, 335, 'VLAN 20'),
        SWL3: blankSwitch('SWL3', 'SW-L3', 215, 230, 'Switch L3 SVI', ['f0/1', 'f0/2', 'g0/1']),
        R1: blankRouter('R1', 'R1', 375, 230, 'Dual-WAN R1', ['g0/0', 'g0/1', 'g0/2']),
        R2: blankRouter('R2', 'R2', 520, 115, 'Lien Nominal', ['g0/1', 'g0/0']),
        R3: blankRouter('R3', 'R3', 520, 345, 'Lien Secours', ['g0/1', 'g0/0']),
        SRVAPP: blankServer('SRVAPP', 'SRV-APP', 715, 230, 'Serveur App'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SWL3', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SWL3', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SWL3', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'R1', fromInterface: 'g0_2', toDevice: 'R3', toInterface: 'g0_1' },
        { id: 'l6', fromDevice: 'R2', fromInterface: 'g0_0', toDevice: 'SRVAPP', toInterface: 'eth0' },
        { id: 'l7', fromDevice: 'R3', fromInterface: 'g0_0', toDevice: 'SRVAPP', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer PC1 (10.10.0.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez PC1 (10.10.0.10/24, GW 10.10.0.1).',
        hint: 'ip addr add 10.10.0.10/24 dev eth0 → ip route add default via 10.10.0.1',
        expectedCommands: ['ip addr add 10.10.0.10/24 dev eth0', 'ip route add default via 10.10.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.10.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.0.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '10.10.0.10'
            ? { passed: true, message: 'PC1 prêt.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's1b',
        title: 'Configurer PC2 (10.20.0.10/24)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez PC2 (10.20.0.10/24, GW 10.20.0.1).',
        hint: 'ip addr add 10.20.0.10/24 dev eth0 → ip route add default via 10.20.0.1',
        expectedCommands: ['ip addr add 10.20.0.10/24 dev eth0', 'ip route add default via 10.20.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.20.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.20.0.1'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '10.20.0.10'
            ? { passed: true, message: 'PC2 prêt.' }
            : { passed: false, message: 'Configurez PC2.' },
      },
      {
        id: 's2',
        title: 'Configurer SW-L3 (SVI vlan 10/20 + Uplink 10.0.0.2/30)',
        targetDeviceId: 'SWL3',
        instruction: 'Activez ip routing, SVI vlan 10 (10.10.0.1), vlan 20 (10.20.0.1), f0/1 (10), f0/2 (20), g0/1 (10.0.0.2/30) et route par défaut 10.0.0.1.',
        hint: 'ip routing → vlan 10/20 → interface vlan 10/20 → interface g0/1 ip address 10.0.0.2 255.255.255.252 → ip route 0.0.0.0 0.0.0.0 10.0.0.1',
        expectedCommands: [
          'configure terminal', 'ip routing',
          'vlan 10', 'vlan 20',
          'interface f0/1', 'switchport access vlan 10',
          'interface f0/2', 'switchport access vlan 20',
          'interface vlan 10', 'ip address 10.10.0.1 255.255.255.0', 'no shutdown',
          'interface vlan 20', 'ip address 10.20.0.1 255.255.255.0', 'no shutdown',
          'interface g0/1', 'ip address 10.0.0.2 255.255.255.252', 'no shutdown',
          'exit', 'ip route 0.0.0.0 0.0.0.0 10.0.0.1',
        ],
        stepTokens: [
          'configure', 'terminal', 'ip', 'routing', 'vlan', '10', '20', 'interface', 'f0/1', 'f0/2', 'g0/1',
          'switchport', 'access', 'address', '10.10.0.1', '10.20.0.1', '10.0.0.2', '255.255.255.0', '255.255.255.252',
          'no', 'shutdown', 'exit', 'route', '0.0.0.0', '10.0.0.1',
        ],
        verifyState: (devs) =>
          devs.SWL3.ipRouting &&
          devs.SWL3.interfaces.vlan10?.ip === '10.10.0.1' &&
          devs.SWL3.interfaces.vlan20?.ip === '10.20.0.1' &&
          devs.SWL3.interfaces.g0_1?.ip === '10.0.0.2'
            ? { passed: true, message: 'SW-L3 SVI opérationnel.' }
            : { passed: false, message: 'Configurez SW-L3.' },
      },
      {
        id: 's3',
        title: 'Configurer R1 (Nominal AD 1 + Flottant AD 10)',
        targetDeviceId: 'R1',
        instruction: 'Configurez g0/0 (10.0.0.1/30), g0/1 (10.0.12.1/30), g0/2 (10.0.13.1/30), retour vers 10.10/10.20 via 10.0.0.2, et routes 172.16.0.0 via 10.0.12.2 puis 10.0.13.2 10.',
        hint: 'ip route 172.16.0.0 255.255.255.0 10.0.12.2 → ip route 172.16.0.0 255.255.255.0 10.0.13.2 10',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 10.0.0.1 255.255.255.252', 'no shutdown',
          'interface g0/1', 'ip address 10.0.12.1 255.255.255.252', 'no shutdown',
          'interface g0/2', 'ip address 10.0.13.1 255.255.255.252', 'no shutdown',
          'exit',
          'ip route 10.10.0.0 255.255.255.0 10.0.0.2',
          'ip route 10.20.0.0 255.255.255.0 10.0.0.2',
          'ip route 172.16.0.0 255.255.255.0 10.0.12.2',
          'ip route 172.16.0.0 255.255.255.0 10.0.13.2 10',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'g0/2', 'ip', 'address',
          '10.0.0.1', '10.0.12.1', '10.0.13.1', '255.255.255.252', 'no', 'shutdown', 'exit',
          'route', '10.10.0.0', '10.20.0.0', '172.16.0.0', '255.255.255.0', '10.0.0.2', '10.0.12.2', '10.0.13.2', '10',
        ],
        verifyState: (devs) =>
          devs.R1.staticRoutes.some((r) => r.nextHop === '10.0.13.2' && r.distance === 10) &&
          devs.R1.staticRoutes.some((r) => r.nextHop === '10.0.0.2')
            ? { passed: true, message: 'R1 avec route flottante AD 10 prêt.' }
            : { passed: false, message: 'Configurez R1.' },
      },
      {
        id: 's4',
        title: 'Configurer R2 (Lien Nominal 10.0.12.2)',
        targetDeviceId: 'R2',
        instruction: 'Sur R2 : g0/1 (10.0.12.2/30), g0/0 (172.16.0.1/24) et route retour 10.0.0.0/8 via 10.0.12.1.',
        hint: 'g0/1 10.0.12.2 → g0/0 172.16.0.1 → ip route 10.0.0.0 255.0.0.0 10.0.12.1',
        expectedCommands: [
          'configure terminal',
          'interface g0/1', 'ip address 10.0.12.2 255.255.255.252', 'no shutdown',
          'interface g0/0', 'ip address 172.16.0.1 255.255.255.0', 'no shutdown',
          'exit', 'ip route 10.0.0.0 255.0.0.0 10.0.12.1',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/1', 'g0/0', 'ip', 'address', '10.0.12.2',
          '172.16.0.1', '255.255.255.252', '255.255.255.0', 'no', 'shutdown', 'exit', 'route', '10.0.0.0', '255.0.0.0', '10.0.12.1',
        ],
        verifyState: (devs) =>
          !devs.R2.interfaces.g0_0?.shutdown && devs.R2.staticRoutes.some((r) => r.nextHop === '10.0.12.1')
            ? { passed: true, message: 'R2 nominal configuré.' }
            : { passed: false, message: 'Configurez R2.' },
      },
      {
        id: 's5',
        title: 'Configurer R3 (Lien Secours 10.0.13.2)',
        targetDeviceId: 'R3',
        instruction: 'Sur R3 : g0/1 (10.0.13.2/30), g0/0 (172.16.0.1/24) et route retour 10.0.0.0/8 via 10.0.13.1.',
        hint: 'g0/1 10.0.13.2 → g0/0 172.16.0.1 → ip route 10.0.0.0 255.0.0.0 10.0.13.1',
        expectedCommands: [
          'configure terminal',
          'interface g0/1', 'ip address 10.0.13.2 255.255.255.252', 'no shutdown',
          'interface g0/0', 'ip address 172.16.0.1 255.255.255.0', 'no shutdown',
          'exit', 'ip route 10.0.0.0 255.0.0.0 10.0.13.1',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/1', 'g0/0', 'ip', 'address', '10.0.13.2',
          '172.16.0.1', '255.255.255.252', '255.255.255.0', 'no', 'shutdown', 'exit', 'route', '10.0.0.0', '255.0.0.0', '10.0.13.1',
        ],
        verifyState: (devs) =>
          !devs.R3.interfaces.g0_0?.shutdown && devs.R3.staticRoutes.some((r) => r.nextHop === '10.0.13.1')
            ? { passed: true, message: 'R3 secours configuré.' }
            : { passed: false, message: 'Configurez R3.' },
      },
      {
        id: 's6',
        title: 'Configurer SRV-APP (172.16.0.10/24 + Nginx)',
        targetDeviceId: 'SRVAPP',
        instruction: 'Sur SRV-APP : 172.16.0.10/24, GW 172.16.0.1 et démarrez nginx.',
        hint: 'ip addr add 172.16.0.10/24 dev eth0 → ip route add default via 172.16.0.1 → systemctl start nginx',
        expectedCommands: ['ip addr add 172.16.0.10/24 dev eth0', 'ip route add default via 172.16.0.1', 'systemctl start nginx'],
        stepTokens: ['ip', 'addr', 'add', '172.16.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '172.16.0.1', 'systemctl', 'start', 'nginx'],
        verifyState: (devs) =>
          devs.SRVAPP.interfaces.eth0?.ip === '172.16.0.10' && Boolean(devs.SRVAPP.linux?.httpActive)
            ? { passed: true, message: 'Haute disponibilité L3 complète !' }
            : { passed: false, message: 'Configurez SRV-APP.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'SVI Inter-VLAN : PC1 -> PC2', fromDeviceId: 'PC1', targetIpOrHost: '10.20.0.10', expectedReachable: true },
      { id: 't2', label: 'HTTP Redondant : PC1 -> SRV-APP', fromDeviceId: 'PC1', targetIpOrHost: '172.16.0.10', expectedReachable: true, protocol: 'http' },
    ],
  },

  // 6.4 Datacenter Sécurisé : SSH v2 + Port-Security + ACL + UFW (de 0)
  {
    id: 'lvl6-dc-securise',
    level: 6,
    orderInLevel: 4,
    title: '6.4 Datacenter Sécurisé : SSH + Port-Security + ACL + UFW (de 0)',
    subtitle: 'Durcir SW1, R1 et SRV-WEB de zéro sur toutes les couches OSI',
    domains: ['ACL & Sécurité', 'Services Linux & DNS/Web', 'Bases CLI & Adressage'],
    difficultyLabel: 'Niveau 6 · Défense en Profondeur',
    estimatedMinutes: 11,
    briefing:
      'Sécurisation complète de zéro : port-security + BPDU Guard sur SW1, SSH v2 + ACL étendue sur R1, et pare-feu UFW + Nginx sur SRV-WEB.',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 80, 130, 'Admin autorisé'),
        PC2: blankPc('PC2', 'PC2', 80, 330, 'Invité bloqué'),
        SW1: blankSwitch('SW1', 'SW1', 260, 230, 'Switch Sécurisé', ['f0/1', 'f0/2', 'g0/1']),
        R1: blankRouter('R1', 'R1', 490, 230, 'Passerelle SSH+ACL', ['g0/0', 'g0/1']),
        SRVWEB: blankServer('SRVWEB', 'SRV-WEB', 715, 230, 'Web + UFW'),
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
        title: 'Configurer PC1 (192.168.10.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez PC1 (192.168.10.10/24) avec passerelle 192.168.10.1.',
        hint: 'ip addr add 192.168.10.10/24 dev eth0 + via 192.168.10.1',
        expectedCommands: ['ip addr add 192.168.10.10/24 dev eth0', 'ip route add default via 192.168.10.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.10.10/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.10.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '192.168.10.10'
            ? { passed: true, message: 'PC1 configuré.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's1b',
        title: 'Configurer PC2 (192.168.10.20/24)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez PC2 (192.168.10.20/24) avec passerelle 192.168.10.1.',
        hint: 'ip addr add 192.168.10.20/24 dev eth0 + via 192.168.10.1',
        expectedCommands: ['ip addr add 192.168.10.20/24 dev eth0', 'ip route add default via 192.168.10.1'],
        stepTokens: ['ip', 'addr', 'add', '192.168.10.20/24', 'dev', 'eth0', 'route', 'default', 'via', '192.168.10.1'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '192.168.10.20'
            ? { passed: true, message: 'PC2 configuré.' }
            : { passed: false, message: 'Configurez PC2.' },
      },
      {
        id: 's2',
        title: 'Durcir les ports d’accès f0/1-2 sur SW1',
        targetDeviceId: 'SW1',
        instruction: 'Sur SW1 interface range f0/1-2, activez switchport port-security, maximum 1, sticky, portfast et bpduguard enable.',
        hint: 'interface range f0/1-2 → switchport mode access → switchport port-security → maximum 1 → mac-address sticky → spanning-tree portfast → spanning-tree bpduguard enable',
        expectedCommands: [
          'configure terminal',
          'interface range f0/1-2', 'switchport mode access', 'switchport port-security',
          'switchport port-security maximum 1', 'switchport port-security mac-address sticky',
          'spanning-tree portfast', 'spanning-tree bpduguard enable',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'range', 'f0/1-2', 'switchport', 'mode', 'access',
          'port-security', 'maximum', '1', 'mac-address', 'sticky', 'spanning-tree', 'portfast', 'bpduguard', 'enable',
        ],
        verifyState: (devs) =>
          devs.SW1.interfaces.f0_1?.portSecurity &&
          devs.SW1.interfaces.f0_1?.bpduguard &&
          devs.SW1.interfaces.f0_2?.portSecuritySticky
            ? { passed: true, message: 'SW1 durci (Port-Security + BPDU Guard).' }
            : { passed: false, message: 'Activez Port-Security et BPDU Guard sur f0/1-2.' },
      },
      {
        id: 's3',
        title: 'Sécuriser R1 (SSH v2 + ACL SEC_DMZ)',
        targetDeviceId: 'R1',
        instruction: 'Configurez g0/0 (192.168.10.1/24), g0/1 (172.16.50.1/24), SSH v2 (domaine sec.local, RSA 2048, secadmin, VTY ssh) et ACL SEC_DMZ (deny tcp host 192.168.10.20 any eq 80, permit ip any any) sur g0/0 in.',
        hint: 'g0/0 + g0/1 → SSH v2 + VTY → SEC_DMZ in sur g0/0',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 192.168.10.1 255.255.255.0', 'ip access-group SEC_DMZ in', 'no shutdown',
          'interface g0/1', 'ip address 172.16.50.1 255.255.255.0', 'no shutdown',
          'exit', 'ip domain-name sec.local', 'crypto key generate rsa modulus 2048',
          'username secadmin privilege 15 secret Str0ng!', 'ip ssh version 2',
          'line vty 0 15', 'login local', 'transport input ssh', 'exit',
          'ip access-list extended SEC_DMZ', 'deny tcp host 192.168.10.20 any eq 80', 'permit ip any any',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address', '192.168.10.1', '172.16.50.1',
          '255.255.255.0', 'access-group', 'SEC_DMZ', 'in', 'no', 'shutdown', 'exit',
          'domain-name', 'sec.local', 'crypto', 'key', 'generate', 'rsa', 'modulus', '2048',
          'username', 'secadmin', 'privilege', '15', 'secret', 'Str0ng!', 'ssh', 'version', '2',
          'line', 'vty', '0', 'login', 'local', 'transport', 'input',
          'access-list', 'extended', 'deny', 'tcp', 'host', '192.168.10.20', 'any', 'eq', '80', 'permit',
        ],
        verifyState: (devs) =>
          devs.R1.security.sshVersion === 2 &&
          devs.R1.security.vtyTransportInput?.includes('ssh') &&
          devs.R1.interfaces.g0_0?.accessGroupIn === 'SEC_DMZ' &&
          devs.R1.acls.some((a) => a.id === 'SEC_DMZ' && a.action === 'permit')
            ? { passed: true, message: 'R1 SSH v2 + ACL prêt.' }
            : { passed: false, message: 'Configurez SSH v2 et SEC_DMZ sur R1.' },
      },
      {
        id: 's4',
        title: 'Configurer SRV-WEB (172.16.50.10 + Nginx + UFW)',
        targetDeviceId: 'SRVWEB',
        instruction: 'Configurez 172.16.50.10/24, GW 172.16.50.1, démarrez nginx, activez UFW et ouvrez 80/tcp.',
        hint: 'ip addr add 172.16.50.10/24 dev eth0 → via 172.16.50.1 → systemctl start nginx → ufw enable → ufw allow 80/tcp',
        expectedCommands: ['ip addr add 172.16.50.10/24 dev eth0', 'ip route add default via 172.16.50.1', 'systemctl start nginx', 'ufw enable', 'ufw allow 80/tcp'],
        stepTokens: ['ip', 'addr', 'add', '172.16.50.10/24', 'dev', 'eth0', 'route', 'default', 'via', '172.16.50.1', 'systemctl', 'start', 'nginx', 'ufw', 'enable', 'allow', '80/tcp'],
        verifyState: (devs) =>
          devs.SRVWEB.linux?.httpActive && devs.SRVWEB.linux?.ufwEnabled && devs.SRVWEB.linux?.firewallRules?.includes('80/tcp')
            ? { passed: true, message: 'SRV-WEB protégé par UFW.' }
            : { passed: false, message: 'Configurez SRV-WEB et UFW.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTP autorisé : PC1 -> SRV-WEB', fromDeviceId: 'PC1', targetIpOrHost: '172.16.50.10', expectedReachable: true, protocol: 'http' },
      { id: 't2', label: 'HTTP bloqué : PC2 -> SRV-WEB', fromDeviceId: 'PC2', targetIpOrHost: '172.16.50.10', expectedReachable: false, protocol: 'http' },
    ],
  },

  // 6.5 Multi-Sites 3 Switches · 3 Routeurs : Trunks + OSPF + Relais DHCP (de 0)
  {
    id: 'lvl6-multisites-relay-ospf',
    level: 6,
    orderInLevel: 5,
    title: '6.5 Multi-Sites 3 Switches · 3 Routeurs : Trunks + OSPF + DHCP (de 0)',
    subtitle: '9 équipements de 0 : VLAN 10/20, relais DHCP sur R1 vers R3 via OSPF',
    domains: ['VLAN & Trunking', 'OSPF & Dynamique', 'DHCP & Services IP'],
    difficultyLabel: 'Niveau 6 · Campus Multi-Sites',
    estimatedMinutes: 14,
    briefing:
      'Campus complet à 3 switches et 3 routeurs de zéro : PC1 (VLAN 10) et PC2 (VLAN 20) doivent recevoir leurs baux IP depuis le serveur DHCP R3 à travers la dorsale OSPF.',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 60, 125, 'VLAN 10 DHCP'),
        PC2: blankPc('PC2', 'PC2', 60, 335, 'VLAN 20 DHCP'),
        SW1: blankSwitch('SW1', 'SW1', 165, 230, 'Sw Accès', ['f0/1', 'f0/2', 'g0/1']),
        SW2: blankSwitch('SW2', 'SW2', 260, 230, 'Sw Distrib', ['g0/1', 'g0/2']),
        R1: blankRouter('R1', 'R1', 365, 230, 'ROAS + Relais', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 470, 230, 'Core OSPF', ['g0/1', 'g0/2']),
        R3: blankRouter('R3', 'R3', 575, 230, 'DHCP + DC', ['g0/1', 'g0/0']),
        SW3: blankSwitch('SW3', 'SW3', 665, 230, 'Sw DC', ['g0/1', 'f0/1']),
        SRVAPP: blankServer('SRVAPP', 'SRV-APP', 755, 230, 'Serveur App'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l4', fromDevice: 'SW2', fromInterface: 'g0_2', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l5', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l6', fromDevice: 'R2', fromInterface: 'g0_2', toDevice: 'R3', toInterface: 'g0_1' },
        { id: 'l7', fromDevice: 'R3', fromInterface: 'g0_0', toDevice: 'SW3', toInterface: 'g0_1' },
        { id: 'l8', fromDevice: 'SW3', fromInterface: 'f0_1', toDevice: 'SRVAPP', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer SW1 (VLAN 10/20 + Trunk)',
        targetDeviceId: 'SW1',
        instruction: 'Sur SW1 : VLAN 10/20, f0/1->10, f0/2->20, g0/1 trunk allowed 10,20.',
        hint: 'vlan 10 → vlan 20 → f0/1/f0/2 → g0/1 trunk 10,20',
        expectedCommands: [
          'configure terminal', 'vlan 10', 'vlan 20',
          'interface f0/1', 'switchport access vlan 10',
          'interface f0/2', 'switchport access vlan 20',
          'interface g0/1', 'switchport mode trunk', 'switchport trunk allowed vlan 10,20',
        ],
        stepTokens: ['configure', 'terminal', 'vlan', '10', '20', 'interface', 'f0/1', 'f0/2', 'g0/1', 'switchport', 'access', 'mode', 'trunk', 'allowed', '10,20'],
        verifyState: (devs) =>
          devs.SW1.interfaces.f0_1?.accessVlan === 10 && devs.SW1.interfaces.g0_1?.switchportMode === 'trunk'
            ? { passed: true, message: 'SW1 prêt.' }
            : { passed: false, message: 'Configurez SW1.' },
      },
      {
        id: 's1b',
        title: 'Configurer SW2 (Trunks g0/1 & g0/2)',
        targetDeviceId: 'SW2',
        instruction: 'Sur SW2 : configurez g0/1 et g0/2 en mode trunk (VLANs 10,20).',
        hint: 'interface g0/1 → trunk allowed 10,20 → interface g0/2 → trunk allowed 10,20',
        expectedCommands: [
          'configure terminal', 'vlan 10', 'vlan 20',
          'interface g0/1', 'switchport mode trunk', 'switchport trunk allowed vlan 10,20',
          'interface g0/2', 'switchport mode trunk', 'switchport trunk allowed vlan 10,20',
        ],
        stepTokens: ['configure', 'terminal', 'vlan', '10', '20', 'interface', 'g0/1', 'g0/2', 'switchport', 'mode', 'trunk', 'allowed', '10,20'],
        verifyState: (devs) =>
          devs.SW2.interfaces.g0_1?.switchportMode === 'trunk' && devs.SW2.interfaces.g0_2?.switchportMode === 'trunk'
            ? { passed: true, message: 'Chaîne trunk SW1—SW2 active.' }
            : { passed: false, message: 'Configurez SW2 en trunk.' },
      },
      {
        id: 's2',
        title: 'Configurer R1 (ROAS + Relais 10.0.23.2 + OSPF)',
        targetDeviceId: 'R1',
        instruction: 'Sur R1 : g0/0.10 (10.10.0.1) & g0/0.20 (10.20.0.1) avec ip helper-address 10.0.23.2, g0/1 (10.0.12.1/30) et OSPF Aire 0.',
        hint: 'g0/0.10 + g0/0.20 → ip helper-address 10.0.23.2 → router ospf 1',
        expectedCommands: [
          'configure terminal', 'interface g0/0', 'no shutdown',
          'interface g0/0.10', 'encapsulation dot1Q 10', 'ip address 10.10.0.1 255.255.255.0', 'ip helper-address 10.0.23.2', 'no shutdown',
          'interface g0/0.20', 'encapsulation dot1Q 20', 'ip address 10.20.0.1 255.255.255.0', 'ip helper-address 10.0.23.2', 'no shutdown',
          'interface g0/1', 'ip address 10.0.12.1 255.255.255.252', 'no shutdown',
          'router ospf 1', 'network 10.10.0.0 0.0.0.255 area 0', 'network 10.20.0.0 0.0.0.255 area 0', 'network 10.0.12.0 0.0.0.3 area 0',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/0.10', 'g0/0.20', 'g0/1',
          'encapsulation', 'dot1Q', '10', '20', 'ip', 'address', '10.10.0.1', '10.20.0.1', '10.0.12.1',
          '255.255.255.0', '255.255.255.252', 'helper-address', '10.0.23.2', 'no', 'shutdown',
          'router', 'ospf', '1', 'network', '10.10.0.0', '10.20.0.0', '10.0.12.0', '0.0.0.255', '0.0.0.3', 'area', '0',
        ],
        verifyState: (devs) =>
          devs.R1.interfaces['g0/0.10']?.helperAddress === '10.0.23.2' &&
          devs.R1.interfaces['g0/0.20']?.helperAddress === '10.0.23.2' &&
          Boolean(devs.R1.ospf)
            ? { passed: true, message: 'R1 ROAS + Relais + OSPF prêts.' }
            : { passed: false, message: 'Configurez R1.' },
      },
      {
        id: 's3',
        title: 'Configurer R2 (OSPF Aire 0)',
        targetDeviceId: 'R2',
        instruction: 'Configurez R2 : g0/1 (10.0.12.2/30), g0/2 (10.0.23.1/30) et OSPF Aire 0.',
        hint: 'g0/1 + g0/2 → router ospf 1',
        expectedCommands: [
          'configure terminal',
          'interface g0/1', 'ip address 10.0.12.2 255.255.255.252', 'no shutdown',
          'interface g0/2', 'ip address 10.0.23.1 255.255.255.252', 'no shutdown',
          'router ospf 1', 'network 10.0.12.0 0.0.0.3 area 0', 'network 10.0.23.0 0.0.0.3 area 0',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/1', 'g0/2', 'ip', 'address',
          '10.0.12.2', '10.0.23.1', '255.255.255.252', 'no', 'shutdown',
          'router', 'ospf', '1', 'network', '10.0.12.0', '10.0.23.0', '0.0.0.3', 'area', '0',
        ],
        verifyState: (devs) =>
          Boolean(devs.R2.ospf && devs.R2.interfaces.g0_2?.ip === '10.0.23.1')
            ? { passed: true, message: 'R2 OSPF prêt.' }
            : { passed: false, message: 'Configurez R2.' },
      },
      {
        id: 's3b',
        title: 'Configurer R3 (OSPF + 2 Pools DHCP V10/V20)',
        targetDeviceId: 'R3',
        instruction: 'Configurez R3 : g0/1 (10.0.23.2/30), g0/0 (172.16.0.1/24), OSPF Aire 0 et pools DHCP V10 (10.10.0.0) & V20 (10.20.0.0).',
        hint: 'g0/1 + g0/0 → router ospf 1 → ip dhcp pool V10 & V20',
        expectedCommands: [
          'configure terminal',
          'interface g0/1', 'ip address 10.0.23.2 255.255.255.252', 'no shutdown',
          'interface g0/0', 'ip address 172.16.0.1 255.255.255.0', 'no shutdown',
          'router ospf 1', 'network 10.0.23.0 0.0.0.3 area 0', 'network 172.16.0.0 0.0.0.255 area 0',
          'exit',
          'ip dhcp pool V10', 'network 10.10.0.0 255.255.255.0', 'default-router 10.10.0.1',
          'ip dhcp pool V20', 'network 10.20.0.0 255.255.255.0', 'default-router 10.20.0.1',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/1', 'g0/0', 'ip', 'address',
          '10.0.23.2', '172.16.0.1', '255.255.255.252', '255.255.255.0', 'no', 'shutdown',
          'router', 'ospf', '1', 'network', '10.0.23.0', '172.16.0.0', '0.0.0.3', '0.0.0.255', 'area', '0', 'exit',
          'dhcp', 'pool', 'V10', 'V20', '10.10.0.0', '10.20.0.0', 'default-router', '10.10.0.1', '10.20.0.1',
        ],
        verifyState: (devs) =>
          Boolean(devs.R3.ospf && devs.R3.dhcpPools.V10 && devs.R3.dhcpPools.V20)
            ? { passed: true, message: 'R3 OSPF + Serveur DHCP prêts.' }
            : { passed: false, message: 'Configurez R3.' },
      },
      {
        id: 's3c',
        title: 'Configurer SRV-APP (172.16.0.10/24)',
        targetDeviceId: 'SRVAPP',
        instruction: 'Sur SRV-APP : 172.16.0.10/24, GW 172.16.0.1 et démarrez nginx.',
        hint: 'ip addr add 172.16.0.10/24 dev eth0 → ip route add default via 172.16.0.1 → systemctl start nginx',
        expectedCommands: ['ip addr add 172.16.0.10/24 dev eth0', 'ip route add default via 172.16.0.1', 'systemctl start nginx'],
        stepTokens: ['ip', 'addr', 'add', '172.16.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '172.16.0.1', 'systemctl', 'start', 'nginx'],
        verifyState: (devs) =>
          devs.SRVAPP.interfaces.eth0?.ip === '172.16.0.10' && Boolean(devs.SRVAPP.linux?.httpActive)
            ? { passed: true, message: 'SRV-APP opérationnel.' }
            : { passed: false, message: 'Configurez SRV-APP.' },
      },
      {
        id: 's4',
        title: 'Obtenir le bail DHCP sur PC1',
        targetDeviceId: 'PC1',
        instruction: 'Exécutez dhclient eth0 sur PC1.',
        hint: 'dhclient eth0',
        expectedCommands: ['dhclient eth0'],
        stepTokens: ['dhclient', 'eth0'],
        verifyState: (devs) =>
          Boolean(devs.PC1.interfaces.eth0?.ip?.startsWith('10.10.0.'))
            ? { passed: true, message: 'Bail PC1 reçu !' }
            : { passed: false, message: 'Exécutez dhclient eth0 sur PC1.' },
      },
      {
        id: 's4b',
        title: 'Obtenir le bail DHCP sur PC2',
        targetDeviceId: 'PC2',
        instruction: 'Exécutez dhclient eth0 sur PC2.',
        hint: 'dhclient eth0',
        expectedCommands: ['dhclient eth0'],
        stepTokens: ['dhclient', 'eth0'],
        verifyState: (devs) =>
          Boolean(devs.PC2.interfaces.eth0?.ip?.startsWith('10.20.0.'))
            ? { passed: true, message: 'Baux reçus à travers 3 routeurs !' }
            : { passed: false, message: 'Exécutez dhclient eth0 sur PC2.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping PC1 -> SRV-APP', fromDeviceId: 'PC1', targetIpOrHost: '172.16.0.10', expectedReachable: true },
      { id: 't2', label: 'Ping PC2 -> SRV-APP', fromDeviceId: 'PC2', targetIpOrHost: '172.16.0.10', expectedReachable: true },
    ],
  },

  // 6.6 Portail Entreprise : VLAN + ROAS + PAT + DNS + Nginx (de 0)
  {
    id: 'lvl6-portail-entreprise',
    level: 6,
    orderInLevel: 6,
    title: '6.6 Portail Entreprise : VLAN + ROAS + PAT + DNS + Web (de 0)',
    subtitle: 'Déployer une architecture complète client-serveur avec résolution DNS et PAT',
    domains: ['VLAN & Trunking', 'Routage Inter-VLAN', 'NAT / PAT', 'Services Linux & DNS/Web'],
    difficultyLabel: 'Niveau 6 · Portail Complet',
    estimatedMinutes: 12,
    briefing:
      'Configurez tout de zéro : PC1 (VLAN 10), PC2 (VLAN 20), SW1, R1 (ROAS + PAT), ISP (DMZ publique), SRV-DNS (intranet.io) et SRV-WEB (Nginx + UFW).',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 65, 130, 'VLAN 10'),
        PC2: blankPc('PC2', 'PC2', 65, 330, 'VLAN 20'),
        SW1: blankSwitch('SW1', 'SW1', 195, 230, 'Switch LAN', ['f0/1', 'f0/2', 'g0/1']),
        R1: blankRouter('R1', 'R1', 345, 230, 'ROAS + PAT', ['g0/0', 'g0/1']),
        ISP: blankRouter('ISP', 'ISP', 495, 230, 'FAI / DMZ', ['g0/1', 'g0/0']),
        SW2: blankSwitch('SW2', 'SW2', 620, 230, 'Sw DMZ', ['g0/1', 'f0/1', 'f0/2']),
        SRVDNS: blankServer('SRVDNS', 'SRV-DNS', 745, 130, 'DNS'),
        SRVWEB: blankServer('SRVWEB', 'SRV-WEB', 745, 330, 'Web'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'ISP', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'ISP', fromInterface: 'g0_0', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l6', fromDevice: 'SW2', fromInterface: 'f0_1', toDevice: 'SRVDNS', toInterface: 'eth0' },
        { id: 'l7', fromDevice: 'SW2', fromInterface: 'f0_2', toDevice: 'SRVWEB', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1a',
        title: 'Configurer PC1 (10.10.0.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez PC1 (10.10.0.10/24, GW 10.10.0.1).',
        hint: 'ip addr add 10.10.0.10/24 dev eth0 → ip route add default via 10.10.0.1',
        expectedCommands: ['ip addr add 10.10.0.10/24 dev eth0', 'ip route add default via 10.10.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.10.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.0.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '10.10.0.10'
            ? { passed: true, message: 'PC1 prêt.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's1b',
        title: 'Configurer PC2 (10.20.0.10/24)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez PC2 (10.20.0.10/24, GW 10.20.0.1).',
        hint: 'ip addr add 10.20.0.10/24 dev eth0 → ip route add default via 10.20.0.1',
        expectedCommands: ['ip addr add 10.20.0.10/24 dev eth0', 'ip route add default via 10.20.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.20.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.20.0.1'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '10.20.0.10'
            ? { passed: true, message: 'PC2 prêt.' }
            : { passed: false, message: 'Configurez PC2.' },
      },
      {
        id: 's1c',
        title: 'Configurer SW1 (VLAN 10/20 + Trunk)',
        targetDeviceId: 'SW1',
        instruction: 'Créez VLAN 10 et 20, affectez f0/1 et f0/2, puis passez g0/1 en trunk (10,20).',
        hint: 'vlan 10 → vlan 20 → f0/1 access 10 → f0/2 access 20 → g0/1 trunk allowed 10,20',
        expectedCommands: [
          'configure terminal', 'vlan 10', 'vlan 20',
          'interface f0/1', 'switchport access vlan 10',
          'interface f0/2', 'switchport access vlan 20',
          'interface g0/1', 'switchport mode trunk', 'switchport trunk allowed vlan 10,20',
        ],
        stepTokens: ['configure', 'terminal', 'vlan', '10', '20', 'interface', 'f0/1', 'f0/2', 'g0/1', 'switchport', 'access', 'mode', 'trunk', 'allowed', '10,20'],
        verifyState: (devs) =>
          devs.SW1.interfaces.g0_1?.switchportMode === 'trunk'
            ? { passed: true, message: 'SW1 prêt.' }
            : { passed: false, message: 'Configurez SW1.' },
      },
      {
        id: 's2a',
        title: 'Configurer R1 (ROAS + PAT)',
        targetDeviceId: 'R1',
        instruction: 'Sur R1 : g0/0.10 (10.10.0.1 inside), g0/0.20 (10.20.0.1 inside), g0/1 (203.0.113.1/30 outside), PAT ACL 1 (10.0.0.0 0.255.255.255) + route défaut 203.0.113.2.',
        hint: 'ROAS + NAT Overload + route défaut',
        expectedCommands: [
          'configure terminal', 'interface g0/0', 'no shutdown',
          'interface g0/0.10', 'encapsulation dot1Q 10', 'ip address 10.10.0.1 255.255.255.0', 'ip nat inside', 'no shutdown',
          'interface g0/0.20', 'encapsulation dot1Q 20', 'ip address 10.20.0.1 255.255.255.0', 'ip nat inside', 'no shutdown',
          'interface g0/1', 'ip address 203.0.113.1 255.255.255.252', 'ip nat outside', 'no shutdown', 'exit',
          'ip route 0.0.0.0 0.0.0.0 203.0.113.2',
          'access-list 1 permit 10.0.0.0 0.255.255.255',
          'ip nat inside source list 1 interface g0/1 overload',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/0.10', 'g0/0.20', 'g0/1',
          'encapsulation', 'dot1Q', '10', '20', 'ip', 'address', '10.10.0.1', '10.20.0.1', '203.0.113.1',
          '255.255.255.0', '255.255.255.252', 'nat', 'inside', 'outside', 'no', 'shutdown', 'exit',
          'route', '0.0.0.0', '203.0.113.2', 'access-list', '1', 'permit', '10.0.0.0', '0.255.255.255', 'source', 'list', 'overload',
        ],
        verifyState: (devs) =>
          devs.R1.natRules.some((n) => n.type === 'overload')
            ? { passed: true, message: 'R1 PAT prêt.' }
            : { passed: false, message: 'Configurez R1.' },
      },
      {
        id: 's2b',
        title: 'Configurer ISP (203.0.113.2 & 198.51.100.1)',
        targetDeviceId: 'ISP',
        instruction: 'Sur ISP : g0/1 (203.0.113.2/30) et g0/0 (198.51.100.1/24).',
        hint: 'g0/1 203.0.113.2/30 → g0/0 198.51.100.1/24',
        expectedCommands: [
          'configure terminal',
          'interface g0/1', 'ip address 203.0.113.2 255.255.255.252', 'no shutdown',
          'interface g0/0', 'ip address 198.51.100.1 255.255.255.0', 'no shutdown',
        ],
        stepTokens: ['configure', 'terminal', 'interface', 'g0/1', 'g0/0', 'ip', 'address', '203.0.113.2', '198.51.100.1', '255.255.255.252', '255.255.255.0', 'no', 'shutdown'],
        verifyState: (devs) =>
          devs.ISP.interfaces.g0_0?.ip === '198.51.100.1' && !devs.ISP.interfaces.g0_0?.shutdown
            ? { passed: true, message: 'ISP opérationnel.' }
            : { passed: false, message: 'Configurez ISP.' },
      },
      {
        id: 's3a',
        title: 'Configurer SRV-DNS (intranet.io)',
        targetDeviceId: 'SRVDNS',
        instruction: 'Sur SRV-DNS (198.51.100.53/24, GW 198.51.100.1) : dns add intranet.io 198.51.100.80.',
        hint: 'ip addr add 198.51.100.53/24 dev eth0 → via 198.51.100.1 → dns add intranet.io 198.51.100.80',
        expectedCommands: ['ip addr add 198.51.100.53/24 dev eth0', 'ip route add default via 198.51.100.1', 'dns add intranet.io 198.51.100.80'],
        stepTokens: ['ip', 'addr', 'add', '198.51.100.53/24', 'dev', 'eth0', 'route', 'default', 'via', '198.51.100.1', 'dns', 'intranet.io', '198.51.100.80'],
        verifyState: (devs) =>
          devs.SRVDNS.linux?.dnsRecords?.['intranet.io'] === '198.51.100.80'
            ? { passed: true, message: 'SRV-DNS prêt.' }
            : { passed: false, message: 'Configurez SRV-DNS.' },
      },
      {
        id: 's3b',
        title: 'Configurer SRV-WEB (Nginx + UFW)',
        targetDeviceId: 'SRVWEB',
        instruction: 'Sur SRV-WEB (198.51.100.80/24, GW 198.51.100.1) : nginx + ufw enable + ufw allow 80/tcp.',
        hint: 'ip addr add 198.51.100.80/24 dev eth0 → via 198.51.100.1 → systemctl start nginx → ufw enable → ufw allow 80/tcp',
        expectedCommands: ['ip addr add 198.51.100.80/24 dev eth0', 'ip route add default via 198.51.100.1', 'systemctl start nginx', 'ufw enable', 'ufw allow 80/tcp'],
        stepTokens: ['ip', 'addr', 'add', '198.51.100.80/24', 'dev', 'eth0', 'route', 'default', 'via', '198.51.100.1', 'systemctl', 'start', 'nginx', 'ufw', 'enable', 'allow', '80/tcp'],
        verifyState: (devs) =>
          Boolean(devs.SRVWEB.linux?.httpActive && devs.SRVWEB.linux?.firewallRules?.includes('80/tcp'))
            ? { passed: true, message: 'Portail DNS/Web opérationnel !' }
            : { passed: false, message: 'Configurez SRV-WEB.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTP PAT+DNS : PC1 -> intranet.io', fromDeviceId: 'PC1', targetIpOrHost: 'intranet.io', expectedReachable: true, protocol: 'http' },
      { id: 't2', label: 'HTTP PAT+DNS : PC2 -> intranet.io', fromDeviceId: 'PC2', targetIpOrHost: 'intranet.io', expectedReachable: true, protocol: 'http' },
    ],
  },

  // 6.7 Hybride CLI + Netmiko VLANs + OSPF (de 0)
  {
    id: 'lvl6-hybride-netmiko-ospf',
    level: 6,
    orderInLevel: 7,
    title: '6.7 Hybride : CLI Routeurs + Netmiko Switches (de 0)',
    subtitle: 'Combiner CLI IOS/Linux (PC1, PC2, R1, R2) et script Netmiko sur SW1/SW2',
    domains: ['Automatisation Python/Ansible', 'VLAN & Trunking', 'OSPF & Dynamique'],
    difficultyLabel: 'Niveau 6 · Hybride CLI+Python',
    estimatedMinutes: 11,
    briefing:
      'Tout part de zéro : automatisez SW1 (VLAN 10) et SW2 (VLAN 20) via Python Netmiko, puis configurez ROAS + OSPF sur R1/R2 et les postes PC1/PC2 en CLI.',
    createInitialTopology: () => ({
      devices: {
        AUTO: makeDevice('AUTO', 'AUTO-CTL', 'automation', 400, 75, 'Contrôleur Python', {
          eth0: { name: 'eth0', ip: '10.255.0.10', mask: '255.255.255.0', shutdown: false },
        }),
        PC1: blankPc('PC1', 'PC1', 70, 275, 'VLAN 10'),
        SW1: blankSwitch('SW1', 'SW1', 195, 275, 'Switch 1', ['f0/1', 'g0/1']),
        R1: blankRouter('R1', 'R1', 330, 275, 'ROAS + OSPF', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 475, 275, 'ROAS + OSPF', ['g0/0', 'g0/1']),
        SW2: blankSwitch('SW2', 'SW2', 605, 275, 'Switch 2', ['g0/1', 'f0/1']),
        PC2: blankPc('PC2', 'PC2', 735, 275, 'VLAN 20'),
      },
      links: [
        { id: 'l1', fromDevice: 'AUTO', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'g0_1' },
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
        title: 'Netmiko : Configurer SW1 (VLAN 10) et SW2 (VLAN 20)',
        targetDeviceId: 'AUTO',
        scriptKind: 'python-netmiko',
        instruction: 'Exécutez le script Netmiko sur SW1 et SW2.',
        hint: '# target: SW1 ... # target: SW2 ...',
        expectedCommands: [
          '# target: SW1',
          'conn.send_config_set(["vlan 10", "name LAN10", "interface f0/1", "switchport access vlan 10", "interface g0/1", "switchport mode trunk"])',
          '# target: SW2',
          'conn.send_config_set(["vlan 20", "name LAN20", "interface f0/1", "switchport access vlan 20", "interface g0/1", "switchport mode trunk"])',
        ],
        stepTokens: [
          '# target: SW1',
          'conn.send_config_set(["vlan 10", "name LAN10", "interface f0/1", "switchport access vlan 10", "interface g0/1", "switchport mode trunk"])',
          '# target: SW2',
          'conn.send_config_set(["vlan 20", "name LAN20", "interface f0/1", "switchport access vlan 20", "interface g0/1", "switchport mode trunk"])',
        ],
        verifyState: (devs) =>
          devs.SW1.interfaces.f0_1?.accessVlan === 10 &&
          devs.SW1.interfaces.g0_1?.switchportMode === 'trunk' &&
          devs.SW2.interfaces.f0_1?.accessVlan === 20 &&
          devs.SW2.interfaces.g0_1?.switchportMode === 'trunk'
            ? { passed: true, message: 'Switches configurés par Netmiko.' }
            : { passed: false, message: 'Exécutez le script Netmiko.' },
      },
      {
        id: 's2a',
        title: 'Configurer R1 en CLI (ROAS + OSPF)',
        targetDeviceId: 'R1',
        instruction: 'Sur R1 : g0/0.10 (10.10.0.1/24), g0/1 (10.0.12.1/30) et OSPF Aire 0.',
        hint: 'g0/0 no shutdown → g0/0.10 dot1Q 10 → g0/1 → router ospf 1',
        expectedCommands: [
          'configure terminal', 'interface g0/0', 'no shutdown',
          'interface g0/0.10', 'encapsulation dot1Q 10', 'ip address 10.10.0.1 255.255.255.0', 'no shutdown',
          'interface g0/1', 'ip address 10.0.12.1 255.255.255.252', 'no shutdown',
          'router ospf 1', 'network 10.10.0.0 0.0.0.255 area 0', 'network 10.0.12.0 0.0.0.3 area 0',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/0.10', 'g0/1',
          'encapsulation', 'dot1Q', '10', 'ip', 'address', '10.10.0.1', '10.0.12.1',
          '255.255.255.0', '255.255.255.252', 'no', 'shutdown', 'router', 'ospf', '1', 'network',
          '10.10.0.0', '10.0.12.0', '0.0.0.255', '0.0.0.3', 'area', '0',
        ],
        verifyState: (devs) =>
          devs.R1.interfaces['g0/0.10']?.ip === '10.10.0.1' && Boolean(devs.R1.ospf)
            ? { passed: true, message: 'R1 OSPF prêt.' }
            : { passed: false, message: 'Configurez R1.' },
      },
      {
        id: 's2b',
        title: 'Configurer R2 en CLI (ROAS + OSPF)',
        targetDeviceId: 'R2',
        instruction: 'Sur R2 : g0/0.20 (10.20.0.1/24), g0/1 (10.0.12.2/30) et OSPF Aire 0.',
        hint: 'g0/0 no shutdown → g0/0.20 dot1Q 20 → g0/1 → router ospf 1',
        expectedCommands: [
          'configure terminal', 'interface g0/0', 'no shutdown',
          'interface g0/0.20', 'encapsulation dot1Q 20', 'ip address 10.20.0.1 255.255.255.0', 'no shutdown',
          'interface g0/1', 'ip address 10.0.12.2 255.255.255.252', 'no shutdown',
          'router ospf 1', 'network 10.20.0.0 0.0.0.255 area 0', 'network 10.0.12.0 0.0.0.3 area 0',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/0.20', 'g0/1',
          'encapsulation', 'dot1Q', '20', 'ip', 'address', '10.20.0.1', '10.0.12.2',
          '255.255.255.0', '255.255.255.252', 'no', 'shutdown', 'router', 'ospf', '1', 'network',
          '10.20.0.0', '10.0.12.0', '0.0.0.255', '0.0.0.3', 'area', '0',
        ],
        verifyState: (devs) =>
          devs.R2.interfaces['g0/0.20']?.ip === '10.20.0.1' && Boolean(devs.R2.ospf)
            ? { passed: true, message: 'R2 OSPF actif.' }
            : { passed: false, message: 'Configurez R2.' },
      },
      {
        id: 's3a',
        title: 'Configurer PC1 (10.10.0.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez PC1 (10.10.0.10/24, GW 10.10.0.1).',
        hint: 'ip addr add 10.10.0.10/24 dev eth0 → ip route add default via 10.10.0.1',
        expectedCommands: ['ip addr add 10.10.0.10/24 dev eth0', 'ip route add default via 10.10.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.10.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.0.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '10.10.0.10'
            ? { passed: true, message: 'PC1 prêt.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's3b',
        title: 'Configurer PC2 (10.20.0.10/24)',
        targetDeviceId: 'PC2',
        instruction: 'Configurez PC2 (10.20.0.10/24, GW 10.20.0.1).',
        hint: 'ip addr add 10.20.0.10/24 dev eth0 → ip route add default via 10.20.0.1',
        expectedCommands: ['ip addr add 10.20.0.10/24 dev eth0', 'ip route add default via 10.20.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.20.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.20.0.1'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '10.20.0.10'
            ? { passed: true, message: 'PC2 prêt.' }
            : { passed: false, message: 'Configurez PC2.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Ping Hybride : PC1 -> PC2', fromDeviceId: 'PC1', targetIpOrHost: '10.20.0.10', expectedReachable: true },
    ],
  },

  // 6.8 Hybride CLI + Ansible OSPF + Linux UFW (de 0)
  {
    id: 'lvl6-hybride-ansible-ufw',
    level: 6,
    orderInLevel: 8,
    title: '6.8 Hybride : Ansible OSPF 3 Routeurs + Serveur UFW (de 0)',
    subtitle: 'Configurer PC1 et SRV-WEB (Nginx+UFW) en CLI puis R1-R3 via Ansible',
    domains: ['Automatisation Python/Ansible', 'OSPF & Dynamique', 'Services Linux & DNS/Web'],
    difficultyLabel: 'Niveau 6 · Ansible + Linux',
    estimatedMinutes: 11,
    briefing:
      'Tout part de zéro : configurez PC1, le serveur Linux SRV-WEB (Nginx + UFW 80/tcp) et orchestrez R1, R2 et R3 en OSPF Aire 0 via Ansible.',
    createInitialTopology: () => ({
      devices: {
        AUTO: makeDevice('AUTO', 'AUTO-CTL', 'automation', 400, 75, 'Contrôleur Ansible', {
          eth0: { name: 'eth0', ip: '10.255.0.10', mask: '255.255.255.0', shutdown: false },
        }),
        PC1: blankPc('PC1', 'PC1', 80, 275),
        R1: blankRouter('R1', 'R1', 235, 275, 'R1 OSPF', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 400, 275, 'R2 Core', ['g0/1', 'g0/2']),
        R3: blankRouter('R3', 'R3', 565, 275, 'R3 DC', ['g0/1', 'g0/0']),
        SRVWEB: blankServer('SRVWEB', 'SRV-WEB', 725, 275),
      },
      links: [
        { id: 'l1', fromDevice: 'AUTO', fromInterface: 'eth0', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l2', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l3', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l4', fromDevice: 'R2', fromInterface: 'g0_2', toDevice: 'R3', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'R3', fromInterface: 'g0_0', toDevice: 'SRVWEB', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1a',
        title: 'Configurer PC1 (10.1.0.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'PC1 : 10.1.0.10/24 + passerelle 10.1.0.1.',
        hint: 'ip addr add 10.1.0.10/24 dev eth0 → ip route add default via 10.1.0.1',
        expectedCommands: ['ip addr add 10.1.0.10/24 dev eth0', 'ip route add default via 10.1.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.1.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.1.0.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '10.1.0.10'
            ? { passed: true, message: 'PC1 prêt.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's1b',
        title: 'Configurer SRV-WEB (172.16.0.80 + Nginx + UFW)',
        targetDeviceId: 'SRVWEB',
        instruction: 'SRV-WEB : 172.16.0.80/24 + GW 172.16.0.1 + nginx + ufw enable + ufw allow 80/tcp.',
        hint: 'ip addr add 172.16.0.80/24 dev eth0 → via 172.16.0.1 → systemctl start nginx → ufw enable → ufw allow 80/tcp',
        expectedCommands: ['ip addr add 172.16.0.80/24 dev eth0', 'ip route add default via 172.16.0.1', 'systemctl start nginx', 'ufw enable', 'ufw allow 80/tcp'],
        stepTokens: ['ip', 'addr', 'add', '172.16.0.80/24', 'dev', 'eth0', 'route', 'default', 'via', '172.16.0.1', 'systemctl', 'start', 'nginx', 'ufw', 'enable', 'allow', '80/tcp'],
        verifyState: (devs) =>
          devs.SRVWEB.interfaces.eth0?.ip === '172.16.0.80' &&
          Boolean(devs.SRVWEB.linux?.httpActive && devs.SRVWEB.linux?.firewallRules?.includes('80/tcp'))
            ? { passed: true, message: 'SRV-WEB (UFW+Nginx) prêt.' }
            : { passed: false, message: 'Configurez SRV-WEB.' },
      },
      {
        id: 's2',
        title: 'Ansible : Déployer R1, R2, R3 + OSPF Aire 0',
        targetDeviceId: 'AUTO',
        scriptKind: 'ansible',
        instruction: 'Exécutez le playbook Ansible configurant les interfaces et OSPF Aire 0 sur R1, R2 et R3.',
        hint: '- hosts: R1 → - hosts: R2 → - hosts: R3',
        expectedCommands: [
          '- hosts: R1',
          '  lines: ["interface g0/0", "ip address 10.1.0.1 255.255.255.0", "no shutdown", "interface g0/1", "ip address 10.0.12.1 255.255.255.252", "no shutdown", "router ospf 1", "network 10.1.0.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0"]',
          '- hosts: R2',
          '  lines: ["interface g0/1", "ip address 10.0.12.2 255.255.255.252", "no shutdown", "interface g0/2", "ip address 10.0.23.1 255.255.255.252", "no shutdown", "router ospf 1", "network 10.0.12.0 0.0.0.3 area 0", "network 10.0.23.0 0.0.0.3 area 0"]',
          '- hosts: R3',
          '  lines: ["interface g0/1", "ip address 10.0.23.2 255.255.255.252", "no shutdown", "interface g0/0", "ip address 172.16.0.1 255.255.255.0", "no shutdown", "router ospf 1", "network 10.0.23.0 0.0.0.3 area 0", "network 172.16.0.0 0.0.0.255 area 0"]',
        ],
        stepTokens: [
          '- hosts: R1',
          '  lines: ["interface g0/0", "ip address 10.1.0.1 255.255.255.0", "no shutdown", "interface g0/1", "ip address 10.0.12.1 255.255.255.252", "no shutdown", "router ospf 1", "network 10.1.0.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0"]',
          '- hosts: R2',
          '  lines: ["interface g0/1", "ip address 10.0.12.2 255.255.255.252", "no shutdown", "interface g0/2", "ip address 10.0.23.1 255.255.255.252", "no shutdown", "router ospf 1", "network 10.0.12.0 0.0.0.3 area 0", "network 10.0.23.0 0.0.0.3 area 0"]',
          '- hosts: R3',
          '  lines: ["interface g0/1", "ip address 10.0.23.2 255.255.255.252", "no shutdown", "interface g0/0", "ip address 172.16.0.1 255.255.255.0", "no shutdown", "router ospf 1", "network 10.0.23.0 0.0.0.3 area 0", "network 172.16.0.0 0.0.0.255 area 0"]',
        ],
        verifyState: (devs) =>
          Boolean(devs.R1.ospf && devs.R2.ospf && devs.R3.ospf)
            ? { passed: true, message: 'Backbone OSPF déployé par Ansible !' }
            : { passed: false, message: 'Exécutez le playbook Ansible.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTP OSPF + UFW : PC1 -> SRV-WEB', fromDeviceId: 'PC1', targetIpOrHost: '172.16.0.80', expectedReachable: true, protocol: 'http' },
    ],
  },

  // 6.9 Sécurité Bancaire : VLAN + SSH + ACL + NAT + UFW (de 0)
  {
    id: 'lvl6-securite-bancaire',
    level: 6,
    orderInLevel: 9,
    title: '6.9 Sécurité Bancaire : VLAN + SSH + ACL + NAT + UFW (de 0)',
    subtitle: 'Isoler VLAN 10 (Admin) et VLAN 20 (Guichet), SSH v2, PAT et filtrage ACL+UFW',
    domains: ['ACL & Sécurité', 'VLAN & Trunking', 'NAT / PAT', 'Services Linux & DNS/Web'],
    difficultyLabel: 'Niveau 6 · Architecture Bancaire',
    estimatedMinutes: 14,
    briefing:
      'Infrastructure bancaire complète de zéro : VLAN 10 (Admin) et VLAN 20 (Guichet), ROAS + SSH v2 + NAT Overload + ACL BANK_ACL sur R1 bloquant PC2 vers SRV-WEB, et UFW sur SRV-WEB.',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 70, 125, 'VLAN 10 Admin'),
        PC2: blankPc('PC2', 'PC2', 70, 335, 'VLAN 20 Guichet'),
        SW1: blankSwitch('SW1', 'SW1', 225, 230, 'Switch Agence', ['f0/1', 'f0/2', 'g0/1']),
        R1: blankRouter('R1', 'R1', 405, 230, 'Pare-feu + NAT', ['g0/0', 'g0/1']),
        ISP: blankRouter('ISP', 'ISP', 575, 230, 'Cœur Bancaire', ['g0/1', 'g0/0']),
        SRVWEB: blankServer('SRVWEB', 'SRV-WEB', 735, 230, 'Serveur Core'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'ISP', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'ISP', fromInterface: 'g0_0', toDevice: 'SRVWEB', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1a',
        title: 'Configurer PC1 (10.10.0.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'PC1 : 10.10.0.10/24 (GW 10.10.0.1).',
        hint: 'ip addr add 10.10.0.10/24 dev eth0 → ip route add default via 10.10.0.1',
        expectedCommands: ['ip addr add 10.10.0.10/24 dev eth0', 'ip route add default via 10.10.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.10.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.0.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '10.10.0.10'
            ? { passed: true, message: 'PC1 prêt.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's1b',
        title: 'Configurer PC2 (10.20.0.10/24)',
        targetDeviceId: 'PC2',
        instruction: 'PC2 : 10.20.0.10/24 (GW 10.20.0.1).',
        hint: 'ip addr add 10.20.0.10/24 dev eth0 → ip route add default via 10.20.0.1',
        expectedCommands: ['ip addr add 10.20.0.10/24 dev eth0', 'ip route add default via 10.20.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.20.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.20.0.1'],
        verifyState: (devs) =>
          devs.PC2.interfaces.eth0?.ip === '10.20.0.10'
            ? { passed: true, message: 'PC2 prêt.' }
            : { passed: false, message: 'Configurez PC2.' },
      },
      {
        id: 's1c',
        title: 'Configurer SW1 (VLAN 10/20 + Trunk)',
        targetDeviceId: 'SW1',
        instruction: 'SW1 : VLAN 10/20, f0/1->10, f0/2->20, g0/1 trunk allowed 10,20.',
        hint: 'vlan 10 → vlan 20 → f0/1/f0/2 → g0/1 trunk 10,20',
        expectedCommands: [
          'configure terminal', 'vlan 10', 'vlan 20',
          'interface f0/1', 'switchport access vlan 10',
          'interface f0/2', 'switchport access vlan 20',
          'interface g0/1', 'switchport mode trunk', 'switchport trunk allowed vlan 10,20',
        ],
        stepTokens: ['configure', 'terminal', 'vlan', '10', '20', 'interface', 'f0/1', 'f0/2', 'g0/1', 'switchport', 'access', 'mode', 'trunk', 'allowed', '10,20'],
        verifyState: (devs) =>
          devs.SW1.interfaces.g0_1?.switchportMode === 'trunk'
            ? { passed: true, message: 'SW1 prêt.' }
            : { passed: false, message: 'Configurez SW1.' },
      },
      {
        id: 's2',
        title: 'Configurer R1 (ROAS + SSH v2 + NAT + ACL BANK_ACL)',
        targetDeviceId: 'R1',
        instruction: 'R1 : g0/0.10 (10.10.0.1 inside), g0/0.20 (10.20.0.1 inside + ip access-group BANK_ACL in), g0/1 (203.0.113.1/30 outside), SSH v2 (bank.sec, RSA 2048, bankadmin), PAT ACL 1, route défaut 203.0.113.2 et BANK_ACL (deny tcp 10.20.0.0 0.0.0.255 any eq 80, permit ip any any).',
        hint: 'ROAS + SSH v2 + PAT + BANK_ACL sur g0/0.20 in',
        expectedCommands: [
          'configure terminal', 'interface g0/0', 'no shutdown',
          'interface g0/0.10', 'encapsulation dot1Q 10', 'ip address 10.10.0.1 255.255.255.0', 'ip nat inside', 'no shutdown',
          'interface g0/0.20', 'encapsulation dot1Q 20', 'ip address 10.20.0.1 255.255.255.0', 'ip nat inside', 'ip access-group BANK_ACL in', 'no shutdown',
          'interface g0/1', 'ip address 203.0.113.1 255.255.255.252', 'ip nat outside', 'no shutdown', 'exit',
          'ip domain-name bank.sec', 'crypto key generate rsa modulus 2048', 'username bankadmin privilege 15 secret Vault9!', 'ip ssh version 2',
          'line vty 0 15', 'login local', 'transport input ssh', 'exit',
          'ip route 0.0.0.0 0.0.0.0 203.0.113.2', 'access-list 1 permit 10.0.0.0 0.255.255.255',
          'ip nat inside source list 1 interface g0/1 overload',
          'ip access-list extended BANK_ACL', 'deny tcp 10.20.0.0 0.0.0.255 any eq 80', 'permit ip any any',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'g0/0.10', 'g0/0.20', 'g0/1', 'encapsulation', 'dot1Q', '10', '20',
          'ip', 'address', '10.10.0.1', '10.20.0.1', '203.0.113.1', '255.255.255.0', '255.255.255.252', 'nat', 'inside', 'outside',
          'access-group', 'BANK_ACL', 'in', 'no', 'shutdown', 'exit', 'domain-name', 'bank.sec', 'crypto', 'key', 'generate', 'rsa', 'modulus', '2048',
          'username', 'bankadmin', 'privilege', '15', 'secret', 'Vault9!', 'ssh', 'version', '2', 'line', 'vty', '0', 'login', 'local', 'transport', 'input',
          'route', '0.0.0.0', '203.0.113.2', 'access-list', '1', 'permit', '10.0.0.0', '0.255.255.255', 'source', 'list', 'overload',
          'extended', 'deny', 'tcp', '10.20.0.0', '0.0.0.255', 'any', 'eq', '80',
        ],
        verifyState: (devs) =>
          devs.R1.security.sshVersion === 2 &&
          devs.R1.natRules.some((n) => n.type === 'overload') &&
          devs.R1.interfaces['g0/0.20']?.accessGroupIn === 'BANK_ACL' &&
          devs.R1.acls.some((a) => a.id === 'BANK_ACL' && a.action === 'permit')
            ? { passed: true, message: 'R1 SSH+PAT+ACL bancaire prêt.' }
            : { passed: false, message: 'Vérifiez ROAS, SSH v2, NAT et BANK_ACL sur R1.' },
      },
      {
        id: 's3a',
        title: 'Configurer ISP (203.0.113.2 & 172.31.0.1)',
        targetDeviceId: 'ISP',
        instruction: 'ISP : g0/1 203.0.113.2/30 et g0/0 172.31.0.1/24.',
        hint: 'g0/1 203.0.113.2/30 → g0/0 172.31.0.1/24',
        expectedCommands: ['configure terminal', 'interface g0/1', 'ip address 203.0.113.2 255.255.255.252', 'no shutdown', 'interface g0/0', 'ip address 172.31.0.1 255.255.255.0', 'no shutdown'],
        stepTokens: ['configure', 'terminal', 'interface', 'g0/1', 'g0/0', 'ip', 'address', '203.0.113.2', '172.31.0.1', '255.255.255.252', '255.255.255.0', 'no', 'shutdown'],
        verifyState: (devs) =>
          !devs.ISP.interfaces.g0_0?.shutdown && devs.ISP.interfaces.g0_0?.ip === '172.31.0.1'
            ? { passed: true, message: 'ISP prêt.' }
            : { passed: false, message: 'Configurez ISP.' },
      },
      {
        id: 's3b',
        title: 'Configurer SRV-WEB (Nginx + UFW 80/tcp)',
        targetDeviceId: 'SRVWEB',
        instruction: 'SRV-WEB : 172.31.0.80/24, GW 172.31.0.1, nginx, ufw enable, ufw allow 80/tcp.',
        hint: 'ip addr add 172.31.0.80/24 dev eth0 → via 172.31.0.1 → systemctl start nginx → ufw enable → ufw allow 80/tcp',
        expectedCommands: ['ip addr add 172.31.0.80/24 dev eth0', 'ip route add default via 172.31.0.1', 'systemctl start nginx', 'ufw enable', 'ufw allow 80/tcp'],
        stepTokens: ['ip', 'addr', 'add', '172.31.0.80/24', 'dev', 'eth0', 'route', 'default', 'via', '172.31.0.1', 'systemctl', 'start', 'nginx', 'ufw', 'enable', 'allow', '80/tcp'],
        verifyState: (devs) =>
          devs.SRVWEB.interfaces.eth0?.ip === '172.31.0.80' &&
          Boolean(devs.SRVWEB.linux?.httpActive && devs.SRVWEB.linux?.firewallRules?.includes('80/tcp'))
            ? { passed: true, message: 'Cœur bancaire et SRV-WEB opérationnels !' }
            : { passed: false, message: 'Configurez SRV-WEB.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'Admin HTTP autorisé : PC1 -> SRV-WEB', fromDeviceId: 'PC1', targetIpOrHost: '172.31.0.80', expectedReachable: true, protocol: 'http' },
      { id: 't2', label: 'Guichet HTTP bloqué : PC2 -> SRV-WEB', fromDeviceId: 'PC2', targetIpOrHost: '172.31.0.80', expectedReachable: false, protocol: 'http' },
    ],
  },

  // 6.10 Backbone 4 Routeurs : OSPF + Default-Originate + DNS + Web (de 0)
  {
    id: 'lvl6-backbone-4-routeurs',
    level: 6,
    orderInLevel: 10,
    title: '6.10 Backbone 4 Routeurs : OSPF + Default-Originate + Web (de 0)',
    subtitle: 'Configurer 4 routeurs en chaîne (R1-R2-R3-R4), propagation 0.0.0.0 et DNS/Web',
    domains: ['OSPF & Dynamique', 'Routage Statique', 'Services Linux & DNS/Web'],
    difficultyLabel: 'Niveau 6 · Dorsale 4 Routeurs',
    estimatedMinutes: 14,
    briefing:
      'Backbone complet à 4 routeurs de zéro : PC1, R1, R2, R3, R4 (ASBR avec default-information originate en OSPF), SRV-DNS et SRV-WEB.',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 60, 230),
        R1: blankRouter('R1', 'R1', 175, 230, 'Site R1', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 300, 230, 'Core R2', ['g0/1', 'g0/2']),
        R3: blankRouter('R3', 'R3', 425, 230, 'Core R3', ['g0/1', 'g0/2']),
        R4: blankRouter('R4', 'R4', 550, 230, 'ASBR R4', ['g0/1', 'g0/0']),
        SW1: blankSwitch('SW1', 'SW1', 655, 230, 'Sw Externe', ['g0/1', 'f0/1', 'f0/2']),
        SRVDNS: blankServer('SRVDNS', 'SRV-DNS', 750, 125, 'DNS Public'),
        SRVWEB: blankServer('SRVWEB', 'SRV-WEB', 750, 335, 'Web Public'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l2', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l3', fromDevice: 'R2', fromInterface: 'g0_2', toDevice: 'R3', toInterface: 'g0_1' },
        { id: 'l4', fromDevice: 'R3', fromInterface: 'g0_2', toDevice: 'R4', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'R4', fromInterface: 'g0_0', toDevice: 'SW1', toInterface: 'g0_1' },
        { id: 'l6', fromDevice: 'SW1', fromInterface: 'f0_1', toDevice: 'SRVDNS', toInterface: 'eth0' },
        { id: 'l7', fromDevice: 'SW1', fromInterface: 'f0_2', toDevice: 'SRVWEB', toInterface: 'eth0' },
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
          devs.PC1.interfaces.eth0?.ip === '10.1.0.10'
            ? { passed: true, message: 'PC1 prêt.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's2a',
        title: 'Configurer R1 (OSPF Aire 0)',
        targetDeviceId: 'R1',
        instruction: 'R1 : g0/0 (10.1.0.1/24), g0/1 (10.0.12.1/30) et OSPF Aire 0.',
        hint: 'g0/0 10.1.0.1 → g0/1 10.0.12.1 → router ospf 1',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 10.1.0.1 255.255.255.0', 'no shutdown',
          'interface g0/1', 'ip address 10.0.12.1 255.255.255.252', 'no shutdown',
          'router ospf 1', 'network 10.1.0.0 0.0.0.255 area 0', 'network 10.0.12.0 0.0.0.3 area 0',
        ],
        stepTokens: ['configure', 'terminal', 'interface', 'g0/0', 'g0/1', 'ip', 'address', '10.1.0.1', '10.0.12.1', '255.255.255.0', '255.255.255.252', 'no', 'shutdown', 'router', 'ospf', '1', 'network', '10.1.0.0', '10.0.12.0', '0.0.0.255', '0.0.0.3', 'area', '0'],
        verifyState: (devs) => Boolean(devs.R1.ospf) ? { passed: true, message: 'R1 prêt.' } : { passed: false, message: 'Configurez R1.' },
      },
      {
        id: 's2b',
        title: 'Configurer R2 (OSPF Aire 0)',
        targetDeviceId: 'R2',
        instruction: 'R2 : g0/1 (10.0.12.2/30), g0/2 (10.0.23.1/30) et OSPF Aire 0.',
        hint: 'g0/1 10.0.12.2 → g0/2 10.0.23.1 → router ospf 1',
        expectedCommands: [
          'configure terminal',
          'interface g0/1', 'ip address 10.0.12.2 255.255.255.252', 'no shutdown',
          'interface g0/2', 'ip address 10.0.23.1 255.255.255.252', 'no shutdown',
          'router ospf 1', 'network 10.0.12.0 0.0.0.3 area 0', 'network 10.0.23.0 0.0.0.3 area 0',
        ],
        stepTokens: ['configure', 'terminal', 'interface', 'g0/1', 'g0/2', 'ip', 'address', '10.0.12.2', '10.0.23.1', '255.255.255.252', 'no', 'shutdown', 'router', 'ospf', '1', 'network', '10.0.12.0', '10.0.23.0', '0.0.0.3', 'area', '0'],
        verifyState: (devs) => Boolean(devs.R2.ospf) ? { passed: true, message: 'R2 prêt.' } : { passed: false, message: 'Configurez R2.' },
      },
      {
        id: 's2c',
        title: 'Configurer R3 (OSPF Aire 0)',
        targetDeviceId: 'R3',
        instruction: 'R3 : g0/1 (10.0.23.2/30), g0/2 (10.0.34.1/30) et OSPF Aire 0.',
        hint: 'g0/1 10.0.23.2 → g0/2 10.0.34.1 → router ospf 1',
        expectedCommands: [
          'configure terminal',
          'interface g0/1', 'ip address 10.0.23.2 255.255.255.252', 'no shutdown',
          'interface g0/2', 'ip address 10.0.34.1 255.255.255.252', 'no shutdown',
          'router ospf 1', 'network 10.0.23.0 0.0.0.3 area 0', 'network 10.0.34.0 0.0.0.3 area 0',
        ],
        stepTokens: ['configure', 'terminal', 'interface', 'g0/1', 'g0/2', 'ip', 'address', '10.0.23.2', '10.0.34.1', '255.255.255.252', 'no', 'shutdown', 'router', 'ospf', '1', 'network', '10.0.23.0', '10.0.34.0', '0.0.0.3', 'area', '0'],
        verifyState: (devs) => Boolean(devs.R3.ospf && devs.R3.interfaces.g0_2?.ip === '10.0.34.1') ? { passed: true, message: 'R3 prêt.' } : { passed: false, message: 'Configurez R3.' },
      },
      {
        id: 's3',
        title: 'Configurer R4 ASBR (OSPF + default-information originate)',
        targetDeviceId: 'R4',
        instruction: 'Sur R4 : g0/1 (10.0.34.2/30), g0/0 (198.51.100.1/24), OSPF (10.0.34.0 & 198.51.100.0 + default-information originate).',
        hint: 'g0/1 + g0/0 → router ospf 1 → default-information originate',
        expectedCommands: [
          'configure terminal',
          'interface g0/1', 'ip address 10.0.34.2 255.255.255.252', 'no shutdown',
          'interface g0/0', 'ip address 198.51.100.1 255.255.255.0', 'no shutdown',
          'router ospf 1', 'network 10.0.34.0 0.0.0.3 area 0', 'network 198.51.100.0 0.0.0.255 area 0', 'default-information originate',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/1', 'g0/0', 'ip', 'address', '10.0.34.2', '198.51.100.1',
          '255.255.255.252', '255.255.255.0', 'no', 'shutdown', 'router', 'ospf', '1',
          'network', '10.0.34.0', '198.51.100.0', '0.0.0.3', '0.0.0.255', 'area', '0', 'default-information', 'originate',
        ],
        verifyState: (devs) =>
          Boolean(devs.R4.ospf?.defaultOriginate) && devs.R4.interfaces.g0_0?.ip === '198.51.100.1'
            ? { passed: true, message: 'R4 ASBR configuré !' }
            : { passed: false, message: 'Configurez R4 + default-information originate.' },
      },
      {
        id: 's4a',
        title: 'Configurer SRV-DNS (cloud.fr)',
        targetDeviceId: 'SRVDNS',
        instruction: 'SRV-DNS : 198.51.100.53/24 (GW .1) + dns add cloud.fr 198.51.100.80.',
        hint: 'ip addr add 198.51.100.53/24 dev eth0 → via 198.51.100.1 → dns add cloud.fr 198.51.100.80',
        expectedCommands: ['ip addr add 198.51.100.53/24 dev eth0', 'ip route add default via 198.51.100.1', 'dns add cloud.fr 198.51.100.80'],
        stepTokens: ['ip', 'addr', 'add', '198.51.100.53/24', 'dev', 'eth0', 'route', 'default', 'via', '198.51.100.1', 'dns', 'cloud.fr', '198.51.100.80'],
        verifyState: (devs) =>
          devs.SRVDNS.linux?.dnsRecords?.['cloud.fr'] === '198.51.100.80'
            ? { passed: true, message: 'SRV-DNS prêt.' }
            : { passed: false, message: 'Configurez SRV-DNS.' },
      },
      {
        id: 's4b',
        title: 'Configurer SRV-WEB (Nginx)',
        targetDeviceId: 'SRVWEB',
        instruction: 'SRV-WEB : 198.51.100.80/24 (GW .1) + systemctl start nginx.',
        hint: 'ip addr add 198.51.100.80/24 dev eth0 → via 198.51.100.1 → systemctl start nginx',
        expectedCommands: ['ip addr add 198.51.100.80/24 dev eth0', 'ip route add default via 198.51.100.1', 'systemctl start nginx'],
        stepTokens: ['ip', 'addr', 'add', '198.51.100.80/24', 'dev', 'eth0', 'route', 'default', 'via', '198.51.100.1', 'systemctl', 'start', 'nginx'],
        verifyState: (devs) =>
          devs.SRVWEB.interfaces.eth0?.ip === '198.51.100.80' && Boolean(devs.SRVWEB.linux?.httpActive)
            ? { passed: true, message: 'Backbone 4 routeurs 100% opérationnel !' }
            : { passed: false, message: 'Configurez SRV-WEB.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'DNS 4 Routeurs : PC1 -> cloud.fr', fromDeviceId: 'PC1', targetIpOrHost: 'cloud.fr', expectedReachable: true, protocol: 'dns' },
      { id: 't2', label: 'HTTP 4 Routeurs : PC1 -> cloud.fr', fromDeviceId: 'PC1', targetIpOrHost: 'cloud.fr', expectedReachable: true, protocol: 'http' },
    ],
  },

  // 6.11 Pipeline DevNetOps : RESTCONF + Ansible + Netmiko + Linux (de 0)
  {
    id: 'lvl6-pipeline-devnetops',
    level: 6,
    orderInLevel: 11,
    title: '6.11 Pipeline DevNetOps : RESTCONF + Ansible + Netmiko (de 0)',
    subtitle: 'Orchestrer switches, routeurs API RESTCONF, OSPF Ansible et serveurs Linux',
    domains: ['Automatisation Python/Ansible', 'VLAN & Trunking', 'OSPF & Dynamique', 'Services Linux & DNS/Web'],
    difficultyLabel: 'Niveau 6 · DevNetOps',
    estimatedMinutes: 13,
    briefing:
      'Chaîne DevNetOps multi-outils de zéro : Netmiko pour SW1, RESTCONF PUT pour le lien WAN g0/1, Ansible pour LAN+OSPF sur R1/R2, et CLI Linux pour PC1, SRV-DNS et SRV-WEB.',
    createInitialTopology: () => ({
      devices: {
        AUTO: makeDevice('AUTO', 'AUTO-CTL', 'automation', 400, 65, 'Plateforme CI/CD', {
          eth0: { name: 'eth0', ip: '10.255.0.10', mask: '255.255.255.0', shutdown: false },
        }),
        PC1: blankPc('PC1', 'PC1', 70, 265, 'VLAN 10'),
        SW1: blankSwitch('SW1', 'SW1', 195, 265, 'Sw Campus', ['f0/1', 'g0/1']),
        R1: blankRouter('R1', 'R1', 330, 265, 'IOS-XE R1', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 475, 265, 'IOS-XE R2', ['g0/1', 'g0/0']),
        SW2: blankSwitch('SW2', 'SW2', 600, 265, 'Sw DC', ['g0/1', 'f0/1', 'f0/2']),
        SRVDNS: blankServer('SRVDNS', 'SRV-DNS', 735, 160, 'DNS'),
        SRVWEB: blankServer('SRVWEB', 'SRV-WEB', 735, 370, 'Web'),
      },
      links: [
        { id: 'l1', fromDevice: 'AUTO', fromInterface: 'eth0', toDevice: 'R1', toInterface: 'g0_1' },
        { id: 'l2', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'R2', fromInterface: 'g0_0', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l6', fromDevice: 'SW2', fromInterface: 'f0_1', toDevice: 'SRVDNS', toInterface: 'eth0' },
        { id: 'l7', fromDevice: 'SW2', fromInterface: 'f0_2', toDevice: 'SRVWEB', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Netmiko : Configurer SW1 (VLAN 10 + Trunk)',
        targetDeviceId: 'AUTO',
        scriptKind: 'python-netmiko',
        instruction: 'Déployez VLAN 10, f0/1 et trunk g0/1 sur SW1 via Netmiko.',
        hint: '# target: SW1 → send_config_set(...)',
        expectedCommands: [
          '# target: SW1',
          'conn.send_config_set(["vlan 10", "name CORP", "interface f0/1", "switchport access vlan 10", "interface g0/1", "switchport mode trunk"])',
        ],
        stepTokens: [
          '# target: SW1',
          'conn.send_config_set(["vlan 10", "name CORP", "interface f0/1", "switchport access vlan 10", "interface g0/1", "switchport mode trunk"])',
        ],
        verifyState: (devs) =>
          devs.SW1.interfaces.f0_1?.accessVlan === 10 && devs.SW1.interfaces.g0_1?.switchportMode === 'trunk'
            ? { passed: true, message: 'SW1 prêt.' }
            : { passed: false, message: 'Exécutez Netmiko sur SW1.' },
      },
      {
        id: 's2',
        title: 'RESTCONF : Déployer le lien WAN g0/1 sur R1 et R2',
        targetDeviceId: 'AUTO',
        scriptKind: 'restconf',
        instruction: 'Poussez R1 g0/1 (10.0.12.1/30) et R2 g0/1 (10.0.12.2/30) via RESTCONF.',
        hint: '# target: R1 + requests.put → # target: R2 + requests.put',
        expectedCommands: [
          '# target: R1',
          'requests.put(r1, json={"interface": "g0/1", "ip": "10.0.12.1", "mask": "255.255.255.252"})',
          '# target: R2',
          'requests.put(r2, json={"interface": "g0/1", "ip": "10.0.12.2", "mask": "255.255.255.252"})',
        ],
        stepTokens: [
          '# target: R1',
          'requests.put(r1, json={"interface": "g0/1", "ip": "10.0.12.1", "mask": "255.255.255.252"})',
          '# target: R2',
          'requests.put(r2, json={"interface": "g0/1", "ip": "10.0.12.2", "mask": "255.255.255.252"})',
        ],
        verifyState: (devs) =>
          devs.R1.interfaces.g0_1?.ip === '10.0.12.1' && devs.R2.interfaces.g0_1?.ip === '10.0.12.2'
            ? { passed: true, message: 'WAN RESTCONF monté.' }
            : { passed: false, message: 'Exécutez RESTCONF.' },
      },
      {
        id: 's3',
        title: 'Ansible : Déployer ROAS/LAN + OSPF sur R1 et R2',
        targetDeviceId: 'AUTO',
        scriptKind: 'ansible',
        instruction: 'Déployez g0/0.10 (10.10.0.1) sur R1, g0/0 (172.25.0.1) sur R2 et OSPF Aire 0.',
        hint: '- hosts: R1 → - hosts: R2',
        expectedCommands: [
          '- hosts: R1',
          '  lines: ["interface g0/0", "no shutdown", "interface g0/0.10", "encapsulation dot1Q 10", "ip address 10.10.0.1 255.255.255.0", "no shutdown", "router ospf 1", "network 10.10.0.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0"]',
          '- hosts: R2',
          '  lines: ["interface g0/0", "ip address 172.25.0.1 255.255.255.0", "no shutdown", "router ospf 1", "network 172.25.0.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0"]',
        ],
        stepTokens: [
          '- hosts: R1',
          '  lines: ["interface g0/0", "no shutdown", "interface g0/0.10", "encapsulation dot1Q 10", "ip address 10.10.0.1 255.255.255.0", "no shutdown", "router ospf 1", "network 10.10.0.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0"]',
          '- hosts: R2',
          '  lines: ["interface g0/0", "ip address 172.25.0.1 255.255.255.0", "no shutdown", "router ospf 1", "network 172.25.0.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0"]',
        ],
        verifyState: (devs) =>
          devs.R1.interfaces['g0/0.10']?.ip === '10.10.0.1' && Boolean(devs.R1.ospf && devs.R2.ospf)
            ? { passed: true, message: 'OSPF Ansible actif.' }
            : { passed: false, message: 'Exécutez Ansible.' },
      },
      {
        id: 's4a',
        title: 'Configurer PC1 (10.10.0.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'PC1 : 10.10.0.10/24 (GW 10.10.0.1).',
        hint: 'ip addr add 10.10.0.10/24 dev eth0 → ip route add default via 10.10.0.1',
        expectedCommands: ['ip addr add 10.10.0.10/24 dev eth0', 'ip route add default via 10.10.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.10.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.0.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '10.10.0.10'
            ? { passed: true, message: 'PC1 prêt.' }
            : { passed: false, message: 'Configurez PC1.' },
      },
      {
        id: 's4b',
        title: 'Configurer SRV-DNS (dev.ops)',
        targetDeviceId: 'SRVDNS',
        instruction: 'SRV-DNS : 172.25.0.53/24 (GW 172.25.0.1) + dns add dev.ops 172.25.0.80.',
        hint: 'ip addr add 172.25.0.53/24 dev eth0 → via 172.25.0.1 → dns add dev.ops 172.25.0.80',
        expectedCommands: ['ip addr add 172.25.0.53/24 dev eth0', 'ip route add default via 172.25.0.1', 'dns add dev.ops 172.25.0.80'],
        stepTokens: ['ip', 'addr', 'add', '172.25.0.53/24', 'dev', 'eth0', 'route', 'default', 'via', '172.25.0.1', 'dns', 'dev.ops', '172.25.0.80'],
        verifyState: (devs) =>
          devs.SRVDNS.linux?.dnsRecords?.['dev.ops'] === '172.25.0.80'
            ? { passed: true, message: 'SRV-DNS prêt.' }
            : { passed: false, message: 'Configurez SRV-DNS.' },
      },
      {
        id: 's4c',
        title: 'Configurer SRV-WEB (Nginx + UFW)',
        targetDeviceId: 'SRVWEB',
        instruction: 'SRV-WEB : 172.25.0.80/24 (GW 172.25.0.1) + nginx + ufw enable + ufw allow 80/tcp.',
        hint: 'ip addr add 172.25.0.80/24 dev eth0 → via 172.25.0.1 → systemctl start nginx → ufw enable → ufw allow 80/tcp',
        expectedCommands: ['ip addr add 172.25.0.80/24 dev eth0', 'ip route add default via 172.25.0.1', 'systemctl start nginx', 'ufw enable', 'ufw allow 80/tcp'],
        stepTokens: ['ip', 'addr', 'add', '172.25.0.80/24', 'dev', 'eth0', 'route', 'default', 'via', '172.25.0.1', 'systemctl', 'start', 'nginx', 'ufw', 'enable', 'allow', '80/tcp'],
        verifyState: (devs) =>
          devs.SRVWEB.interfaces.eth0?.ip === '172.25.0.80' && Boolean(devs.SRVWEB.linux?.httpActive)
            ? { passed: true, message: 'Pipeline DevNetOps validé !' }
            : { passed: false, message: 'Configurez SRV-WEB.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTP DevNetOps : PC1 -> dev.ops', fromDeviceId: 'PC1', targetIpOrHost: 'dev.ops', expectedReachable: true, protocol: 'http' },
    ],
  },

  // 6.12 Méga-Infrastructure Finale : 4 Routeurs · 3 Switches · 4 PC · 3 Serveurs (de 0)
  {
    id: 'lvl6-mega-infrastructure-finale',
    level: 6,
    orderInLevel: 12,
    title: '6.12 Méga-Infrastructure Finale : 15 Équipements (de 0)',
    subtitle: '4 Routeurs · 3 Switches · 4 PC · 3 Serveurs · Ansible : architecture d’entreprise totale',
    domains: [
      'VLAN & Trunking',
      'Routage Inter-VLAN',
      'OSPF & Dynamique',
      'DHCP & Services IP',
      'ACL & Sécurité',
      'Services Linux & DNS/Web',
      'Automatisation Python/Ansible',
    ],
    difficultyLabel: 'Niveau 6 · Chef-d’œuvre Final',
    estimatedMinutes: 18,
    briefing:
      'Épreuve ultime (15 équipements vierges) : orchestrez les 3 switches via Netmiko, les 4 routeurs OSPF + relais DHCP + ACL via Ansible, puis configurez les 3 serveurs (DNS, Web, API) et obtenez les baux DHCP sur les 4 PC.',
    createInitialTopology: () => ({
      devices: {
        AUTO: makeDevice('AUTO', 'AUTO-CTL', 'automation', 400, 55, 'Orchestrateur Global', {
          eth0: { name: 'eth0', ip: '10.255.0.10', mask: '255.255.255.0', shutdown: false },
        }),
        PC1: blankPc('PC1', 'PC1', 55, 110, 'VLAN 10 DHCP'),
        PC2: blankPc('PC2', 'PC2', 55, 210, 'VLAN 10 DHCP'),
        PC3: blankPc('PC3', 'PC3', 55, 310, 'VLAN 20 DHCP'),
        PC4: blankPc('PC4', 'PC4', 55, 410, 'VLAN 20 Bloqué Web'),
        SW1: blankSwitch('SW1', 'SW1', 155, 260, 'Sw Accès', ['f0/1', 'f0/2', 'f0/3', 'f0/4', 'g0/1']),
        SW2: blankSwitch('SW2', 'SW2', 240, 260, 'Sw Distrib', ['g0/1', 'g0/2']),
        R1: blankRouter('R1', 'R1', 330, 260, 'ROAS+Relais+ACL', ['g0/0', 'g0/1']),
        R2: blankRouter('R2', 'R2', 415, 260, 'Core R2', ['g0/1', 'g0/2']),
        R3: blankRouter('R3', 'R3', 500, 260, 'Core R3', ['g0/1', 'g0/2']),
        R4: blankRouter('R4', 'R4', 585, 260, 'DC+DHCP R4', ['g0/1', 'g0/0']),
        SW3: blankSwitch('SW3', 'SW3', 670, 260, 'Sw Datacenter', ['g0/1', 'f0/1', 'f0/2', 'f0/3']),
        SRVDNS: blankServer('SRVDNS', 'SRV-DNS', 755, 115, 'DNS'),
        SRVWEB: blankServer('SRVWEB', 'SRV-WEB', 755, 260, 'Web'),
        SRVAPI: blankServer('SRVAPI', 'SRV-API', 755, 405, 'API'),
      },
      links: [
        { id: 'l1', fromDevice: 'AUTO', fromInterface: 'eth0', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l2', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l3', fromDevice: 'PC2', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l4', fromDevice: 'PC3', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_3' },
        { id: 'l5', fromDevice: 'PC4', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_4' },
        { id: 'l6', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'SW2', toInterface: 'g0_1' },
        { id: 'l7', fromDevice: 'SW2', fromInterface: 'g0_2', toDevice: 'R1', toInterface: 'g0_0' },
        { id: 'l8', fromDevice: 'R1', fromInterface: 'g0_1', toDevice: 'R2', toInterface: 'g0_1' },
        { id: 'l9', fromDevice: 'R2', fromInterface: 'g0_2', toDevice: 'R3', toInterface: 'g0_1' },
        { id: 'l10', fromDevice: 'R3', fromInterface: 'g0_2', toDevice: 'R4', toInterface: 'g0_1' },
        { id: 'l11', fromDevice: 'R4', fromInterface: 'g0_0', toDevice: 'SW3', toInterface: 'g0_1' },
        { id: 'l12', fromDevice: 'SW3', fromInterface: 'f0_1', toDevice: 'SRVDNS', toInterface: 'eth0' },
        { id: 'l13', fromDevice: 'SW3', fromInterface: 'f0_2', toDevice: 'SRVWEB', toInterface: 'eth0' },
        { id: 'l14', fromDevice: 'SW3', fromInterface: 'f0_3', toDevice: 'SRVAPI', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Netmiko : Provisionner SW1, SW2 et SW3',
        targetDeviceId: 'AUTO',
        scriptKind: 'python-netmiko',
        instruction: 'Configurez VLAN 10/20/50, les ports d’accès et les trunks sur SW1, SW2 et SW3 via Netmiko.',
        hint: '# target: SW1 ... # target: SW2 ... # target: SW3 ...',
        expectedCommands: [
          '# target: SW1',
          'conn.send_config_set(["vlan 10", "name STAFF", "vlan 20", "name GUEST", "interface f0/1", "switchport access vlan 10", "interface f0/2", "switchport access vlan 10", "interface f0/3", "switchport access vlan 20", "interface f0/4", "switchport access vlan 20", "interface g0/1", "switchport mode trunk"])',
          '# target: SW2',
          'conn.send_config_set(["vlan 10", "vlan 20", "interface g0/1", "switchport mode trunk", "interface g0/2", "switchport mode trunk"])',
          '# target: SW3',
          'conn.send_config_set(["vlan 50", "name DC", "interface f0/1", "switchport access vlan 50", "interface f0/2", "switchport access vlan 50", "interface f0/3", "switchport access vlan 50", "interface g0/1", "switchport mode trunk"])',
        ],
        stepTokens: [
          '# target: SW1',
          'conn.send_config_set(["vlan 10", "name STAFF", "vlan 20", "name GUEST", "interface f0/1", "switchport access vlan 10", "interface f0/2", "switchport access vlan 10", "interface f0/3", "switchport access vlan 20", "interface f0/4", "switchport access vlan 20", "interface g0/1", "switchport mode trunk"])',
          '# target: SW2',
          'conn.send_config_set(["vlan 10", "vlan 20", "interface g0/1", "switchport mode trunk", "interface g0/2", "switchport mode trunk"])',
          '# target: SW3',
          'conn.send_config_set(["vlan 50", "name DC", "interface f0/1", "switchport access vlan 50", "interface f0/2", "switchport access vlan 50", "interface f0/3", "switchport access vlan 50", "interface g0/1", "switchport mode trunk"])',
        ],
        verifyState: (devs) =>
          devs.SW1.interfaces.f0_1?.accessVlan === 10 &&
          devs.SW1.interfaces.f0_4?.accessVlan === 20 &&
          devs.SW2.interfaces.g0_2?.switchportMode === 'trunk' &&
          devs.SW3.interfaces.f0_3?.accessVlan === 50
            ? { passed: true, message: '3 Switches configurés par Netmiko !' }
            : { passed: false, message: 'Exécutez le script Netmiko sur SW1, SW2 et SW3.' },
      },
      {
        id: 's2',
        title: 'Ansible : Déployer R1..R4 (ROAS + Relais + OSPF + DHCP + ACL)',
        targetDeviceId: 'AUTO',
        scriptKind: 'ansible',
        instruction: 'Déployez les 4 routeurs R1 (ROAS + relais 10.0.34.2 + ACL GUEST_ACL), R2, R3 et R4 (OSPF Aire 0 + 2 pools DHCP V10/V20).',
        hint: '- hosts: R1 → - hosts: R2 → - hosts: R3 → - hosts: R4',
        expectedCommands: [
          '- hosts: R1',
          '  lines: ["interface g0/0", "no shutdown", "interface g0/0.10", "encapsulation dot1Q 10", "ip address 10.10.0.1 255.255.255.0", "ip helper-address 10.0.34.2", "no shutdown", "interface g0/0.20", "encapsulation dot1Q 20", "ip address 10.20.0.1 255.255.255.0", "ip helper-address 10.0.34.2", "ip access-group GUEST_ACL in", "no shutdown", "interface g0/1", "ip address 10.0.12.1 255.255.255.252", "no shutdown", "router ospf 1", "network 10.10.0.0 0.0.0.255 area 0", "network 10.20.0.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0", "ip access-list extended GUEST_ACL", "deny tcp 10.20.0.0 0.0.0.255 any eq 80", "permit ip any any"]',
          '- hosts: R2',
          '  lines: ["interface g0/1", "ip address 10.0.12.2 255.255.255.252", "no shutdown", "interface g0/2", "ip address 10.0.23.1 255.255.255.252", "no shutdown", "router ospf 1", "network 10.0.12.0 0.0.0.3 area 0", "network 10.0.23.0 0.0.0.3 area 0"]',
          '- hosts: R3',
          '  lines: ["interface g0/1", "ip address 10.0.23.2 255.255.255.252", "no shutdown", "interface g0/2", "ip address 10.0.34.1 255.255.255.252", "no shutdown", "router ospf 1", "network 10.0.23.0 0.0.0.3 area 0", "network 10.0.34.0 0.0.0.3 area 0"]',
          '- hosts: R4',
          '  lines: ["interface g0/1", "ip address 10.0.34.2 255.255.255.252", "no shutdown", "interface g0/0", "no shutdown", "interface g0/0.50", "encapsulation dot1Q 50", "ip address 172.50.0.1 255.255.255.0", "no shutdown", "router ospf 1", "network 10.0.34.0 0.0.0.3 area 0", "network 172.50.0.0 0.0.0.255 area 0", "ip dhcp pool V10", "network 10.10.0.0 255.255.255.0", "default-router 10.10.0.1", "ip dhcp pool V20", "network 10.20.0.0 255.255.255.0", "default-router 10.20.0.1"]',
        ],
        stepTokens: [
          '- hosts: R1',
          '  lines: ["interface g0/0", "no shutdown", "interface g0/0.10", "encapsulation dot1Q 10", "ip address 10.10.0.1 255.255.255.0", "ip helper-address 10.0.34.2", "no shutdown", "interface g0/0.20", "encapsulation dot1Q 20", "ip address 10.20.0.1 255.255.255.0", "ip helper-address 10.0.34.2", "ip access-group GUEST_ACL in", "no shutdown", "interface g0/1", "ip address 10.0.12.1 255.255.255.252", "no shutdown", "router ospf 1", "network 10.10.0.0 0.0.0.255 area 0", "network 10.20.0.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0", "ip access-list extended GUEST_ACL", "deny tcp 10.20.0.0 0.0.0.255 any eq 80", "permit ip any any"]',
          '- hosts: R2',
          '  lines: ["interface g0/1", "ip address 10.0.12.2 255.255.255.252", "no shutdown", "interface g0/2", "ip address 10.0.23.1 255.255.255.252", "no shutdown", "router ospf 1", "network 10.0.12.0 0.0.0.3 area 0", "network 10.0.23.0 0.0.0.3 area 0"]',
          '- hosts: R3',
          '  lines: ["interface g0/1", "ip address 10.0.23.2 255.255.255.252", "no shutdown", "interface g0/2", "ip address 10.0.34.1 255.255.255.252", "no shutdown", "router ospf 1", "network 10.0.23.0 0.0.0.3 area 0", "network 10.0.34.0 0.0.0.3 area 0"]',
          '- hosts: R4',
          '  lines: ["interface g0/1", "ip address 10.0.34.2 255.255.255.252", "no shutdown", "interface g0/0", "no shutdown", "interface g0/0.50", "encapsulation dot1Q 50", "ip address 172.50.0.1 255.255.255.0", "no shutdown", "router ospf 1", "network 10.0.34.0 0.0.0.3 area 0", "network 172.50.0.0 0.0.0.255 area 0", "ip dhcp pool V10", "network 10.10.0.0 255.255.255.0", "default-router 10.10.0.1", "ip dhcp pool V20", "network 10.20.0.0 255.255.255.0", "default-router 10.20.0.1"]',
        ],
        verifyState: (devs) =>
          Boolean(devs.R1.ospf && devs.R2.ospf && devs.R3.ospf && devs.R4.ospf) &&
          Boolean(devs.R4.dhcpPools.V10 && devs.R4.dhcpPools.V20) &&
          devs.R1.interfaces['g0/0.20']?.accessGroupIn === 'GUEST_ACL'
            ? { passed: true, message: '4 Routeurs déployés via Ansible !' }
            : { passed: false, message: 'Exécutez le playbook Ansible complet R1..R4.' },
      },
      {
        id: 's3a',
        title: 'Configurer SRV-DNS (web.corp & api.corp)',
        targetDeviceId: 'SRVDNS',
        instruction: 'SRV-DNS : 172.50.0.53/24 (GW 172.50.0.1), dns add web.corp 172.50.0.80 et dns add api.corp 172.50.0.90.',
        hint: 'ip addr add 172.50.0.53/24 dev eth0 → via 172.50.0.1 → dns add web.corp/api.corp',
        expectedCommands: ['ip addr add 172.50.0.53/24 dev eth0', 'ip route add default via 172.50.0.1', 'dns add web.corp 172.50.0.80', 'dns add api.corp 172.50.0.90'],
        stepTokens: ['ip', 'addr', 'add', '172.50.0.53/24', 'dev', 'eth0', 'route', 'default', 'via', '172.50.0.1', 'dns', 'web.corp', 'api.corp', '172.50.0.80', '172.50.0.90'],
        verifyState: (devs) =>
          devs.SRVDNS.linux?.dnsRecords?.['web.corp'] === '172.50.0.80' &&
          devs.SRVDNS.linux?.dnsRecords?.['api.corp'] === '172.50.0.90'
            ? { passed: true, message: 'SRV-DNS configuré.' }
            : { passed: false, message: 'Configurez SRV-DNS.' },
      },
      {
        id: 's3b',
        title: 'Configurer SRV-WEB (172.50.0.80 + Nginx + UFW)',
        targetDeviceId: 'SRVWEB',
        instruction: 'SRV-WEB : 172.50.0.80/24 (GW 172.50.0.1) + nginx + ufw enable + ufw allow 80/tcp.',
        hint: 'ip addr add 172.50.0.80/24 dev eth0 → via 172.50.0.1 → systemctl start nginx → ufw enable → ufw allow 80/tcp',
        expectedCommands: ['ip addr add 172.50.0.80/24 dev eth0', 'ip route add default via 172.50.0.1', 'systemctl start nginx', 'ufw enable', 'ufw allow 80/tcp'],
        stepTokens: ['ip', 'addr', 'add', '172.50.0.80/24', 'dev', 'eth0', 'route', 'default', 'via', '172.50.0.1', 'systemctl', 'start', 'nginx', 'ufw', 'enable', 'allow', '80/tcp'],
        verifyState: (devs) =>
          Boolean(devs.SRVWEB.linux?.httpActive && devs.SRVWEB.linux?.firewallRules?.includes('80/tcp'))
            ? { passed: true, message: 'SRV-WEB configuré.' }
            : { passed: false, message: 'Configurez SRV-WEB.' },
      },
      {
        id: 's3c',
        title: 'Configurer SRV-API (172.50.0.90 + Nginx)',
        targetDeviceId: 'SRVAPI',
        instruction: 'SRV-API : 172.50.0.90/24 (GW 172.50.0.1) + systemctl start nginx.',
        hint: 'ip addr add 172.50.0.90/24 dev eth0 → via 172.50.0.1 → systemctl start nginx',
        expectedCommands: ['ip addr add 172.50.0.90/24 dev eth0', 'ip route add default via 172.50.0.1', 'systemctl start nginx'],
        stepTokens: ['ip', 'addr', 'add', '172.50.0.90/24', 'dev', 'eth0', 'route', 'default', 'via', '172.50.0.1', 'systemctl', 'start', 'nginx'],
        verifyState: (devs) =>
          devs.SRVAPI.interfaces.eth0?.ip === '172.50.0.90' && Boolean(devs.SRVAPI.linux?.httpActive)
            ? { passed: true, message: '3 Serveurs DC configurés !' }
            : { passed: false, message: 'Configurez SRV-API.' },
      },
      {
        id: 's4a',
        title: 'Obtenir le bail DHCP sur PC1',
        targetDeviceId: 'PC1',
        instruction: 'Exécutez dhclient eth0 sur PC1.',
        hint: 'dhclient eth0',
        expectedCommands: ['dhclient eth0'],
        stepTokens: ['dhclient', 'eth0'],
        verifyState: (devs) => Boolean(devs.PC1.interfaces.eth0?.ip?.startsWith('10.10.0.')) ? { passed: true, message: 'PC1 DHCP OK.' } : { passed: false, message: 'Lancez dhclient eth0 sur PC1.' },
      },
      {
        id: 's4b',
        title: 'Obtenir le bail DHCP sur PC2',
        targetDeviceId: 'PC2',
        instruction: 'Exécutez dhclient eth0 sur PC2.',
        hint: 'dhclient eth0',
        expectedCommands: ['dhclient eth0'],
        stepTokens: ['dhclient', 'eth0'],
        verifyState: (devs) => Boolean(devs.PC2.interfaces.eth0?.ip?.startsWith('10.10.0.')) ? { passed: true, message: 'PC2 DHCP OK.' } : { passed: false, message: 'Lancez dhclient eth0 sur PC2.' },
      },
      {
        id: 's4c',
        title: 'Obtenir le bail DHCP sur PC3',
        targetDeviceId: 'PC3',
        instruction: 'Exécutez dhclient eth0 sur PC3.',
        hint: 'dhclient eth0',
        expectedCommands: ['dhclient eth0'],
        stepTokens: ['dhclient', 'eth0'],
        verifyState: (devs) => Boolean(devs.PC3.interfaces.eth0?.ip?.startsWith('10.20.0.')) ? { passed: true, message: 'PC3 DHCP OK.' } : { passed: false, message: 'Lancez dhclient eth0 sur PC3.' },
      },
      {
        id: 's4d',
        title: 'Obtenir le bail DHCP sur PC4',
        targetDeviceId: 'PC4',
        instruction: 'Exécutez dhclient eth0 sur PC4.',
        hint: 'dhclient eth0',
        expectedCommands: ['dhclient eth0'],
        stepTokens: ['dhclient', 'eth0'],
        verifyState: (devs) =>
          Boolean(devs.PC4.interfaces.eth0?.ip?.startsWith('10.20.0.'))
            ? { passed: true, message: 'Méga-Infrastructure 15 équipements 100% opérationnelle !' }
            : { passed: false, message: 'Lancez dhclient eth0 sur PC4.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTP Staff : PC1 -> web.corp', fromDeviceId: 'PC1', targetIpOrHost: 'web.corp', expectedReachable: true, protocol: 'http' },
      { id: 't2', label: 'HTTP Staff : PC2 -> api.corp', fromDeviceId: 'PC2', targetIpOrHost: 'api.corp', expectedReachable: true, protocol: 'http' },
      { id: 't3', label: 'HTTP Invité bloqué (ACL) : PC4 -> web.corp', fromDeviceId: 'PC4', targetIpOrHost: 'web.corp', expectedReachable: false, protocol: 'http' },
      { id: 't4', label: 'Ping Invité ICMP : PC3 -> api.corp', fromDeviceId: 'PC3', targetIpOrHost: 'api.corp', expectedReachable: true },
    ],
  },
];

