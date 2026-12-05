import { Scenario } from '../types/network';
import { blankPc, blankRouter, blankServer, blankSwitch, makeDevice } from './levels/helpers';

const tok = (text: string, isBlank = false) => ({ text, isBlank });

export const SIM2_SECURITY_SCENARIOS: Scenario[] = [
  // =========================================================================
  // SIMULATEUR 2 · NIVEAU 1 — FIREWALL L4/L7, WEB FILTERING & DNS FILTER (DE 0)
  // =========================================================================
  {
    id: 's2-lvl1-webfilter-dns',
    track: 2,
    level: 1,
    orderInLevel: 4,
    title: '1.4 Firewall, Filtrage Internet (Web Filter) & DNS Filter (de 0)',
    subtitle: 'Déployer filtrage URL L7, DNS Sinkhole, Firewall HTTPS/Telnet et UFW',
    domains: ['Filtrage Web, Firewall & NAC', 'Services Linux & DNS/Web', 'ACL & Sécurité'],
    difficultyLabel: 'Sim 2 · Sécurité Web Niv. 1',
    estimatedMinutes: 11,
    briefing:
      'Vous partez de zéro sur une architecture 7 équipements : configurez PC-EMP, le serveur DNS-FILTER (sinkhole sur malware-c2.net), le pare-feu FW-GATEWAY (autoriser HTTP/HTTPS, bloquer Telnet et filtrer social.tv en Web Filter), puis activez HTTPS + UFW sur SRV-INTRANET.',
    scenarioValues: [
      { label: 'LAN (PC1/DNS)', value: '10.10.0.0/24 (GW 10.10.0.1)' },
      { label: 'DNS-FILTER', value: '10.10.0.53 (block malware-c2.net)' },
      { label: 'SRV-INTRANET', value: '198.51.100.80 (intra.corp, HTTPS 443)' },
      { label: 'SRV-SOCIAL', value: '198.51.100.90 (social.tv bloqué L7)' },
    ],
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC-EMP', 75, 240, 'Poste Employé'),
        DNSF: blankServer('DNSF', 'DNS-FILTER', 225, 95, 'DNS + Sinkhole RPZ'),
        SW1: blankSwitch('SW1', 'SW-LAN', 225, 240, 'Switch LAN', ['f0/1', 'f0/2', 'g0/1']),
        FW1: blankRouter('FW1', 'FW-GATEWAY', 445, 240, 'Firewall / Web Filter', ['g0/0', 'g0/1']),
        SWWAN: blankSwitch('SWWAN', 'SW-WAN', 635, 240, 'Réseau Externe', ['g0/1', 'f0/1', 'f0/2']),
        WEBOK: blankServer('WEBOK', 'SRV-INTRANET', 800, 140, 'Intranet HTTPS'),
        SOCIAL: blankServer('SOCIAL', 'SRV-SOCIAL', 800, 340, 'Site Social'),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'DNSF', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'FW1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'FW1', fromInterface: 'g0_1', toDevice: 'SWWAN', toInterface: 'g0_1' },
        { id: 'l5', fromDevice: 'SWWAN', fromInterface: 'f0_1', toDevice: 'WEBOK', toInterface: 'eth0' },
        { id: 'l6', fromDevice: 'SWWAN', fromInterface: 'f0_2', toDevice: 'SOCIAL', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Adresser PC-EMP (10.10.0.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez l’adresse 10.10.0.10/24 sur eth0 et la passerelle 10.10.0.1.',
        hint: 'ip addr add 10.10.0.10/24 dev eth0 → ip route add default via 10.10.0.1',
        expectedCommands: ['ip addr add 10.10.0.10/24 dev eth0', 'ip route add default via 10.10.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.10.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.0.1'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip === '10.10.0.10' && devs.PC1.defaultGateway === '10.10.0.1'
            ? { passed: true, message: 'PC-EMP adressé.' }
            : { passed: false, message: 'Configurez PC-EMP.' },
      },
      {
        id: 's2',
        title: 'Configurer DNS-FILTER & Sinkhole RPZ',
        targetDeviceId: 'DNSF',
        instruction:
          'Adressez DNS-FILTER (10.10.0.53/24, GW 10.10.0.1), ajoutez les enregistrements intra.corp, social.tv et malware-c2.net, activez dns filter enable et bloquez malware-c2.net.',
        hint: 'dns add ... → dns filter enable → dns block malware-c2.net',
        expectedCommands: [
          'ip addr add 10.10.0.53/24 dev eth0',
          'ip route add default via 10.10.0.1',
          'dns add intra.corp 198.51.100.80',
          'dns add social.tv 198.51.100.90',
          'dns add malware-c2.net 198.51.100.99',
          'dns filter enable',
          'dns block malware-c2.net',
        ],
        stepTokens: [
          'ip', 'addr', 'add', '10.10.0.53/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.0.1',
          'dns', 'intra.corp', '198.51.100.80', 'social.tv', '198.51.100.90', 'malware-c2.net', '198.51.100.99',
          'filter', 'enable', 'block',
        ],
        verifyState: (devs) =>
          devs.DNSF.linux?.dnsFilterEnabled &&
          devs.DNSF.linux?.blockedDnsDomains?.includes('malware-c2.net') &&
          devs.DNSF.linux?.dnsRecords?.['intra.corp'] === '198.51.100.80'
            ? { passed: true, message: 'DNS-FILTER & Sinkhole opérationnels.' }
            : { passed: false, message: 'Configurez DNS-FILTER et bloquez malware-c2.net.' },
      },
      {
        id: 's3',
        title: 'Configurer FW-GATEWAY (Firewall + Web Filter L7)',
        targetDeviceId: 'FW1',
        instruction:
          'Configurez g0/0 (10.10.0.1/24) et g0/1 (198.51.100.1/24), activez le Firewall (allow https 443, allow http 80, deny telnet 23) puis le Web Filter (deny domain social.tv).',
        hint: 'firewall enable → firewall policy allow https 443 / http 80 / deny telnet 23 → web-filter enable → web-filter deny domain social.tv',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 10.10.0.1 255.255.255.0', 'no shutdown',
          'interface g0/1', 'ip address 198.51.100.1 255.255.255.0', 'no shutdown',
          'exit',
          'firewall enable',
          'firewall policy allow https 443',
          'firewall policy allow http 80',
          'firewall policy deny telnet 23',
          'web-filter enable',
          'web-filter deny domain social.tv',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'ip', 'address', '10.10.0.1', '255.255.255.0', 'no', 'shutdown',
          'g0/1', '198.51.100.1', 'exit',
          'firewall', 'enable', 'policy', 'allow', 'https', '443', 'http', '80', 'deny', 'telnet', '23',
          'web-filter', 'domain', 'social.tv',
        ],
        verifyState: (devs) =>
          devs.FW1.firewall?.enabled &&
          devs.FW1.firewall?.blockedDomains?.includes('social.tv') &&
          devs.FW1.firewall?.rules.some((r) => r.action === 'deny' && r.protocol === 'telnet')
            ? { passed: true, message: 'FW-GATEWAY Firewall + Web Filter actifs.' }
            : { passed: false, message: 'Configurez FW-GATEWAY.' },
      },
      {
        id: 's4',
        title: 'Configurer SRV-INTRANET (HTTPS 443 + UFW)',
        targetDeviceId: 'WEBOK',
        instruction:
          'Adressez SRV-INTRANET (198.51.100.80/24, GW 198.51.100.1), démarrez HTTPS (systemctl start https), activez UFW, autorisez 443/tcp et bloquez 23/tcp.',
        hint: 'systemctl start https → ufw enable → ufw allow 443/tcp → ufw deny 23/tcp',
        expectedCommands: [
          'ip addr add 198.51.100.80/24 dev eth0',
          'ip route add default via 198.51.100.1',
          'systemctl start https',
          'ufw enable',
          'ufw allow 443/tcp',
          'ufw deny 23/tcp',
        ],
        stepTokens: [
          'ip', 'addr', 'add', '198.51.100.80/24', 'dev', 'eth0', 'route', 'default', 'via', '198.51.100.1',
          'systemctl', 'start', 'https', 'ufw', 'enable', 'allow', '443/tcp', 'deny', '23/tcp',
        ],
        verifyState: (devs) =>
          devs.WEBOK.linux?.httpsActive && devs.WEBOK.linux?.ufwEnabled
            ? { passed: true, message: 'SRV-INTRANET HTTPS sécurisé.' }
            : { passed: false, message: 'Configurez SRV-INTRANET.' },
      },
      {
        id: 's5',
        title: 'Configurer SRV-SOCIAL (Cible externe filtrée)',
        targetDeviceId: 'SOCIAL',
        instruction: 'Configurez SRV-SOCIAL (198.51.100.90/24, GW 198.51.100.1) et démarrez nginx.',
        hint: 'ip addr add 198.51.100.90/24 dev eth0 → ip route add default via 198.51.100.1 → systemctl start nginx',
        expectedCommands: [
          'ip addr add 198.51.100.90/24 dev eth0',
          'ip route add default via 198.51.100.1',
          'systemctl start nginx',
        ],
        stepTokens: ['ip', 'addr', 'add', '198.51.100.90/24', 'dev', 'eth0', 'route', 'default', 'via', '198.51.100.1', 'systemctl', 'start', 'nginx'],
        verifyState: (devs) =>
          devs.SOCIAL.linux?.httpActive
            ? { passed: true, message: 'SRV-SOCIAL actif (testable via Web Filter).' }
            : { passed: false, message: 'Configurez SRV-SOCIAL.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTPS PC-EMP -> https://intra.corp (Autorisé)', fromDeviceId: 'PC1', targetIpOrHost: 'intra.corp', expectedReachable: true, protocol: 'https' },
      { id: 't2', label: 'Web Filter PC-EMP -> social.tv (Bloqué 403)', fromDeviceId: 'PC1', targetIpOrHost: 'social.tv', expectedReachable: false, protocol: 'http' },
      { id: 't3', label: 'DNS Filter PC-EMP -> malware-c2.net (Sinkhole)', fromDeviceId: 'PC1', targetIpOrHost: 'malware-c2.net', expectedReachable: false, protocol: 'http' },
      { id: 't4', label: 'Firewall Telnet PC-EMP -> intra.corp (Bloqué 23/tcp)', fromDeviceId: 'PC1', targetIpOrHost: 'intra.corp', expectedReachable: false, protocol: 'telnet' },
    ],
  },

  // =========================================================================
  // SIMULATEUR 2 · NIVEAU 2 — CONTRÔLE D'ACCÈS RÉSEAU (NAC 802.1X & SNOOPING)
  // =========================================================================
  {
    id: 's2-lvl2-nac-snooping',
    track: 2,
    level: 2,
    orderInLevel: 4,
    title: '2.4 Contrôle d’accès réseau : NAC 802.1X & DHCP Snooping (Intrus)',
    subtitle: 'Sécuriser les ports d’accès, isoler les invités en quarantaine VLAN 99 et filtrer le DHCP',
    domains: ['Filtrage Web, Firewall & NAC', 'VLAN & Trunking', 'DHCP & Services IP'],
    difficultyLabel: 'Sim 2 · NAC Niv. 2',
    estimatedMinutes: 10,
    briefing:
      'Architecture à 5 équipements vierges : activez DHCP Snooping + 802.1X NAC sur SW-NAC (autorisez PC-CORP sur f0/1, isolez PC-INVITE en quarantaine VLAN 99 sur f0/2, marquez g0/1 trusted), déployez DHCP + isolation VLAN 99 sur RTR-DHCP et débloquez l’ERP HTTPS.',
    createInitialTopology: () => ({
      devices: {
        PCEMP: blankPc('PCEMP', 'PC-CORP', 80, 145, 'Employé 802.1X'),
        PCGUEST: blankPc('PCGUEST', 'PC-INVITE', 80, 330, 'Poste Non-Conforme'),
        SWNAC: blankSwitch('SWNAC', 'SW-NAC', 315, 235, 'Switch NAC 802.1X', ['f0/1', 'f0/2', 'g0/1']),
        RDHCP: blankRouter('RDHCP', 'RTR-DHCP', 560, 235, 'Passerelle & DHCP', ['g0/0', 'g0/1']),
        APP: blankServer('APP', 'SRV-ERP', 795, 235, 'ERP HTTPS'),
      },
      links: [
        { id: 'l1', fromDevice: 'PCEMP', fromInterface: 'eth0', toDevice: 'SWNAC', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'PCGUEST', fromInterface: 'eth0', toDevice: 'SWNAC', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SWNAC', fromInterface: 'g0_1', toDevice: 'RDHCP', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'RDHCP', fromInterface: 'g0_1', toDevice: 'APP', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer SW-NAC (802.1X, Quarantaine 99 & DHCP Snooping)',
        targetDeviceId: 'SWNAC',
        instruction:
          'Activez VLAN 10 et 99, ip dhcp snooping (vlan 10), dot1x system-auth-control, puis sur f0/1 (access 10, port-control auto, nac authorize), f0/2 (access 10, port-control auto, nac quarantine vlan 99) et g0/1 (trunk 10,99 + ip dhcp snooping trust).',
        hint: 'Évitez snooping-trust, isolate et radius-disable.',
        expectedCommands: [
          'configure terminal',
          'vlan 10', 'vlan 99',
          'ip dhcp snooping',
          'ip dhcp snooping vlan 10',
          'dot1x system-auth-control',
          'interface f0/1', 'switchport access vlan 10', 'authentication port-control auto', 'nac authorize',
          'interface f0/2', 'switchport access vlan 10', 'authentication port-control auto', 'nac quarantine vlan 99',
          'interface g0/1', 'switchport mode trunk', 'switchport trunk allowed vlan 10,99', 'ip dhcp snooping trust',
        ],
        stepTokens: [
          'configure', 'terminal', 'vlan', '10', '99',
          'ip', 'dhcp', 'snooping', 'dot1x', 'system-auth-control',
          'interface', 'f0/1', 'switchport', 'access', 'authentication', 'port-control', 'auto', 'nac', 'authorize',
          'f0/2', 'quarantine', 'g0/1', 'mode', 'trunk', 'allowed', '10,99', 'trust',
        ],
        distractorTokens: ['snooping-trust', 'isolate', 'force-allow'],
        verifyState: (devs) =>
          devs.SWNAC.dhcpSnoopingEnabled &&
          devs.SWNAC.dot1xEnabled &&
          devs.SWNAC.interfaces.f0_1?.nacStatus === 'authorized' &&
          devs.SWNAC.interfaces.f0_2?.nacQuarantineVlan === 99 &&
          devs.SWNAC.interfaces.g0_1?.dhcpSnoopingTrust
            ? { passed: true, message: 'SW-NAC 802.1X & DHCP Snooping actifs.' }
            : { passed: false, message: 'Finalisez SW-NAC.' },
      },
      {
        id: 's2',
        title: 'Configurer RTR-DHCP (ROAS 10/99, Pool CORP10 & ACL 99)',
        targetDeviceId: 'RDHCP',
        instruction:
          'Activez g0/0, créez g0/0.10 (10.10.10.1/24), g0/0.99 (10.10.99.1/24 avec ip access-group 99 in), g0/1 (172.16.10.1/24), le pool DHCP CORP10 et access-list 99 deny 10.10.99.0 0.0.0.255.',
        hint: 'Évitez dhcp-pool et drop.',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'no shutdown',
          'interface g0/0.10', 'encapsulation dot1q 10', 'ip address 10.10.10.1 255.255.255.0', 'no shutdown',
          'interface g0/0.99', 'encapsulation dot1q 99', 'ip address 10.10.99.1 255.255.255.0', 'ip access-group 99 in', 'no shutdown',
          'interface g0/1', 'ip address 172.16.10.1 255.255.255.0', 'no shutdown',
          'exit',
          'ip dhcp pool CORP10', 'network 10.10.10.0 255.255.255.0', 'default-router 10.10.10.1', 'exit',
          'access-list 99 deny 10.10.99.0 0.0.0.255',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'no', 'shutdown',
          'g0/0.10', 'encapsulation', 'dot1q', '10', 'ip', 'address', '10.10.10.1', '255.255.255.0',
          'g0/0.99', '99', '10.10.99.1', 'access-group', 'in',
          'g0/1', '172.16.10.1', 'exit',
          'dhcp', 'pool', 'CORP10', 'network', '10.10.10.0', 'default-router',
          'access-list', 'deny', '10.10.99.0', '0.0.0.255',
        ],
        distractorTokens: ['dhcp-pool', 'drop', 'static'],
        verifyState: (devs) =>
          Boolean(devs.RDHCP.dhcpPools.CORP10?.network) &&
          (devs.RDHCP.interfaces['g0/0.99'] ?? devs.RDHCP.interfaces.g0_0_99)?.accessGroupIn === '99'
            ? { passed: true, message: 'RTR-DHCP & Quarantaine VLAN 99 prêts.' }
            : { passed: false, message: 'Configurez RTR-DHCP.' },
      },
      {
        id: 's3',
        title: 'Configurer SRV-ERP (HTTPS 443 + UFW)',
        targetDeviceId: 'APP',
        instruction: 'Configurez SRV-ERP (172.16.10.50/24, GW 172.16.10.1), démarrez HTTPS et ouvrez 443/tcp sur UFW.',
        hint: 'systemctl start https → ufw enable → ufw allow 443/tcp',
        expectedCommands: [
          'ip addr add 172.16.10.50/24 dev eth0',
          'ip route add default via 172.16.10.1',
          'systemctl start https',
          'ufw enable',
          'ufw allow 443/tcp',
        ],
        stepTokens: ['ip', 'addr', 'add', '172.16.10.50/24', 'dev', 'eth0', 'route', 'default', 'via', '172.16.10.1', 'systemctl', 'start', 'https', 'ufw', 'enable', 'allow', '443/tcp'],
        distractorTokens: ['80/udp', 'apache-off'],
        verifyState: (devs) =>
          devs.APP.linux?.httpsActive && devs.APP.linux?.ufwEnabled
            ? { passed: true, message: 'SRV-ERP HTTPS actif.' }
            : { passed: false, message: 'Configurez SRV-ERP.' },
      },
      {
        id: 's4',
        title: 'Obtenir le bail DHCP sur PC-CORP & adresser PC-INVITE en quarantaine',
        targetDeviceId: 'PCEMP',
        instruction: 'Lancez dhclient eth0 sur PC-CORP pour valider le passage à travers DHCP Snooping.',
        hint: 'dhclient eth0',
        expectedCommands: ['dhclient eth0'],
        stepTokens: ['dhclient', 'eth0'],
        distractorTokens: ['eth1', 'renew'],
        verifyState: (devs) =>
          devs.PCEMP.interfaces.eth0?.ip?.startsWith('10.10.10.')
            ? { passed: true, message: `Bail PC-CORP : ${devs.PCEMP.interfaces.eth0.ip}` }
            : { passed: false, message: 'Lancez dhclient eth0 sur PC-CORP.' },
      },
      {
        id: 's5',
        title: 'Tester l’isolation du poste quarantaine PC-INVITE',
        targetDeviceId: 'PCGUEST',
        instruction: 'Attribuez l’IP de quarantaine 10.10.99.10/24 (GW 10.10.99.1) à PC-INVITE pour vérifier le blocage NAC.',
        hint: 'ip addr add 10.10.99.10/24 dev eth0 → ip route add default via 10.10.99.1',
        expectedCommands: ['ip addr add 10.10.99.10/24 dev eth0', 'ip route add default via 10.10.99.1'],
        stepTokens: ['ip', 'addr', 'add', '10.10.99.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.99.1'],
        distractorTokens: ['10.10.10.1', 'authorize'],
        verifyState: (devs) =>
          devs.PCGUEST.interfaces.eth0?.ip === '10.10.99.10'
            ? { passed: true, message: 'PC-INVITE prêt pour vérification d’isolation.' }
            : { passed: false, message: 'Configurez PC-INVITE.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTPS PC-CORP (Autorisé NAC) -> SRV-ERP', fromDeviceId: 'PCEMP', targetIpOrHost: '172.16.10.50', expectedReachable: true, protocol: 'https' },
      { id: 't2', label: 'HTTPS PC-INVITE (Quarantaine 99) -> SRV-ERP (Bloqué)', fromDeviceId: 'PCGUEST', targetIpOrHost: '172.16.10.50', expectedReachable: false, protocol: 'https' },
    ],
  },

  // =========================================================================
  // SIMULATEUR 2 · NIVEAU 4 — DÉPANNAGE FIREWALL, WEB FILTER & DHCP SNOOPING
  // =========================================================================
  {
    id: 's2-lvl4-diag-firewall-dns',
    track: 2,
    level: 4,
    orderInLevel: 4,
    title: '4.4 Panne Sécurité : Web Filter, Firewall 443 & DHCP Snooping',
    subtitle: 'Diagnostiquer un blocage DHCP Snooping et un double blocage Firewall + Web Filter',
    domains: ['Dépannage', 'Filtrage Web, Firewall & NAC', 'DHCP & Services IP'],
    difficultyLabel: 'Sim 2 · Diagnostic Sécurité',
    estimatedMinutes: 10,
    briefing:
      'Aucun poste ne reçoit d’adresse IP et personne n’accède à https://erp.corp. Diagnostiquez SW1 (DHCP Snooping) puis FW1 (politique Firewall et Web Filter) avant d’appliquer les correctifs.',
    createInitialTopology: () => ({
      devices: {
        PC1: blankPc('PC1', 'PC1', 80, 240, 'Client VLAN 10'),
        SW1: makeDevice('SW1', 'SW1', 'switch', 265, 240, 'Switch Snooping', {
          f0_1: { name: 'f0/1', switchportMode: 'access', accessVlan: 10, shutdown: false },
          g0_1: { name: 'g0/1', switchportMode: 'access', accessVlan: 10, shutdown: false, dhcpSnoopingTrust: false },
        }, { vlans: { 1: 'default', 10: 'LAN' }, dhcpSnoopingEnabled: true, dhcpSnoopingVlans: [10] }),
        FW1: makeDevice('FW1', 'FW1', 'router', 485, 240, 'Firewall / Web Filter', {
          g0_0: { name: 'g0/0', ip: '10.10.0.1', mask: '255.255.255.0', shutdown: false },
          g0_1: { name: 'g0/1', ip: '192.168.50.1', mask: '255.255.255.0', shutdown: false },
        }, {
          dhcpPools: {
            LAN10: { name: 'LAN10', network: '10.10.0.0', mask: '255.255.255.0', defaultRouter: '10.10.0.1', dnsServer: '10.10.0.53' },
          },
          firewall: {
            enabled: true,
            defaultAction: 'allow',
            rules: [{ action: 'deny', protocol: 'https', port: '443' }],
            webFilterMode: 'blacklist',
            blockedDomains: ['erp.corp'],
          },
        }),
        DNS1: makeDevice('DNS1', 'DNS-CORP', 'server', 485, 85, 'Serveur DNS', {
          eth0: { name: 'eth0', ip: '10.10.0.53', mask: '255.255.255.0', shutdown: false },
        }, {
          defaultGateway: '10.10.0.1',
          linux: { dnsRecords: { 'erp.corp': '192.168.50.80' } },
        }),
        ERP: makeDevice('ERP', 'SRV-ERP', 'server', 735, 240, 'Serveur ERP HTTPS', {
          eth0: { name: 'eth0', ip: '192.168.50.80', mask: '255.255.255.0', shutdown: false },
        }, {
          defaultGateway: '192.168.50.1',
          linux: { httpsActive: true, httpActive: true, ufwEnabled: true, firewallRules: ['443/tcp'] },
        }),
      },
      links: [
        { id: 'l1', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'FW1', toInterface: 'g0_0' },
        { id: 'l3', fromDevice: 'DNS1', fromInterface: 'eth0', toDevice: 'FW1', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'FW1', fromInterface: 'g0_1', toDevice: 'ERP', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Diagnostiquer DHCP Snooping sur SW1',
        targetDeviceId: 'SW1',
        isDiagnosticStep: true,
        expectedDiagnosticKeywords: ['show dhcp snooping'],
        instruction: 'Inspectez l’état du DHCP Snooping sur SW1 pour comprendre pourquoi aucun bail n’arrive.',
        hint: 'show dhcp snooping',
        expectedCommands: ['show dhcp snooping'],
        stepTokens: ['show', 'dhcp', 'snooping'],
        distractorTokens: ['arp', 'mac-table'],
        diagnosticChoices: [
          { id: 'c1', label: 'Aucun port uplink n’a "ip dhcp snooping trust" vers FW1', isCorrect: true, explanation: 'Exact ! Quand DHCP Snooping est actif sans port trusted (g0/1), toutes les réponses DHCP du serveur sont bloquées.' },
          { id: 'c2', label: 'Le VLAN 10 n’existe pas sur SW1', isCorrect: false, explanation: 'VLAN 10 existe bien : c’est le manque de trust Snooping sur g0/1.' },
        ],
        verifyState: () => ({ passed: true, message: 'Diagnostic Snooping OK.' }),
      },
      {
        id: 's2',
        title: 'Corriger le port trusted sur SW1 & renouveler PC1',
        targetDeviceId: 'SW1',
        instruction: 'Configurez ip dhcp snooping trust sur l’interface g0/1 de SW1.',
        hint: 'configure terminal → interface g0/1 → ip dhcp snooping trust',
        expectedCommands: ['configure terminal', 'interface g0/1', 'ip dhcp snooping trust'],
        stepTokens: ['configure', 'terminal', 'interface', 'g0/1', 'ip', 'dhcp', 'snooping', 'trust'],
        verifyState: (devs) =>
          devs.SW1.interfaces.g0_1?.dhcpSnoopingTrust
            ? { passed: true, message: 'Port g0/1 trusted sur SW1.' }
            : { passed: false, message: 'Activez ip dhcp snooping trust sur g0/1.' },
      },
      {
        id: 's3',
        title: 'Obtenir le bail DHCP sur PC1',
        targetDeviceId: 'PC1',
        instruction: 'Lancez dhclient eth0 sur PC1.',
        hint: 'dhclient eth0',
        expectedCommands: ['dhclient eth0'],
        stepTokens: ['dhclient', 'eth0'],
        verifyState: (devs) =>
          devs.PC1.interfaces.eth0?.ip?.startsWith('10.10.0.')
            ? { passed: true, message: `Bail obtenu : ${devs.PC1.interfaces.eth0.ip}` }
            : { passed: false, message: 'Lancez dhclient eth0.' },
      },
      {
        id: 's4',
        title: 'Diagnostiquer Firewall & Web Filter sur FW1',
        targetDeviceId: 'FW1',
        isDiagnosticStep: true,
        expectedDiagnosticKeywords: ['show firewall', 'show web-filter'],
        instruction: 'Affichez les règles du Firewall et du Web Filter sur FW1.',
        hint: 'show firewall policy et show web-filter',
        expectedCommands: ['show firewall policy', 'show web-filter'],
        stepTokens: ['show', 'firewall', 'policy', 'web-filter'],
        distractorTokens: ['nat', 'ospf'],
        diagnosticChoices: [
          { id: 'c1', label: 'FW1 bloque HTTPS (443) en L4 ET blackliste "erp.corp" dans le Web Filter L7', isCorrect: true, explanation: 'Parfait ! Il faut autoriser https 443 et retirer erp.corp du Web Filter.' },
          { id: 'c2', label: 'L’interface g0/1 de FW1 est shutdown', isCorrect: false, explanation: 'Les interfaces sont UP : le blocage vient des règles Firewall + Web Filter.' },
        ],
        verifyState: () => ({ passed: true, message: 'Diagnostic FW1 OK.' }),
      },
      {
        id: 's5',
        title: 'Réparer Firewall & Web Filter sur FW1',
        targetDeviceId: 'FW1',
        instruction: 'Autorisez HTTPS 443 (firewall policy allow https 443) et retirez erp.corp du blocage Web Filter.',
        hint: 'firewall policy allow https 443 → no web-filter deny domain erp.corp',
        expectedCommands: ['configure terminal', 'firewall policy allow https 443', 'no web-filter deny domain erp.corp'],
        stepTokens: ['configure', 'terminal', 'firewall', 'policy', 'allow', 'https', '443', 'no', 'web-filter', 'deny', 'domain', 'erp.corp'],
        verifyState: (devs) =>
          devs.FW1.firewall?.rules.some((r) => r.action === 'allow' && r.protocol === 'https') &&
          !(devs.FW1.firewall?.blockedDomains ?? []).includes('erp.corp')
            ? { passed: true, message: 'FW1 réparé !' }
            : { passed: false, message: 'Autorisez HTTPS 443 et débloquez erp.corp.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTPS PC1 -> https://erp.corp', fromDeviceId: 'PC1', targetIpOrHost: 'erp.corp', expectedReachable: true, protocol: 'https' },
    ],
  },
];

export const SIM3_SECURITY_SCENARIOS: Scenario[] = [
  // =========================================================================
  // SIMULATEUR 3 · NIVEAU 3 — SÉCURITÉ SANTÉ : DNS SINKHOLE, WEB FILTER & HTTPS (À TROUS)
  // =========================================================================
  {
    id: 's3-lvl3-zero-trust-web',
    track: 3,
    level: 3,
    orderInLevel: 4,
    title: '3.4 Sécurité Santé : DNS Sinkhole, Web Filter & HTTPS UFW (à trous)',
    subtitle: 'Compléter le filtrage Internet médical, blocage phishing DNS et durcissement UFW',
    domains: ['Filtrage Web, Firewall & NAC', 'Services Linux & DNS/Web', 'ACL & Sécurité'],
    difficultyLabel: 'Sim 3 · Cas Réel Niv. 3',
    estimatedMinutes: 10,
    briefing:
      'Complétez à 50% la sécurisation du réseau médical : PC-MED, DNS-GUARD (sinkhole anti-phishing sur phishing-carte.xyz), FW-CLINIQUE (default deny + allow https/dns + Web Filter bloquant streaming-tv.fr) et SRV-PORTAIL (HTTPS + UFW).',
    createInitialTopology: () => ({
      devices: {
        MED: blankPc('MED', 'PC-MED', 80, 240, 'Poste Médecin'),
        DNSG: blankServer('DNSG', 'DNS-GUARD', 240, 95, 'DNS Sinkhole'),
        FWCL: blankRouter('FWCL', 'FW-CLINIQUE', 450, 240, 'NGFW Clinique', ['g0/0', 'g0/1']),
        PORTAIL: blankServer('PORTAIL', 'SRV-PORTAIL', 730, 145, 'Dossier Patient HTTPS'),
        STREAM: blankServer('STREAM', 'SRV-STREAM', 730, 335, 'Serveur Streaming'),
      },
      links: [
        { id: 'l1', fromDevice: 'MED', fromInterface: 'eth0', toDevice: 'FWCL', toInterface: 'g0_0' },
        { id: 'l2', fromDevice: 'DNSG', fromInterface: 'eth0', toDevice: 'FWCL', toInterface: 'g0_0' },
        { id: 'l3', fromDevice: 'FWCL', fromInterface: 'g0_1', toDevice: 'PORTAIL', toInterface: 'eth0' },
        { id: 'l4', fromDevice: 'FWCL', fromInterface: 'g0_1', toDevice: 'STREAM', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Compléter PC-MED & DNS-GUARD (Sinkhole)',
        targetDeviceId: 'MED',
        instruction: 'Complétez PC-MED (10.30.0.10/24, GW 10.30.0.1).',
        hint: '10.30.0.10/24, 10.30.0.1',
        expectedCommands: ['ip addr add 10.30.0.10/24 dev eth0', 'ip route add default via 10.30.0.1'],
        templateLines: [
          { displayTokens: [tok('ip'), tok('addr'), tok('add'), tok('10.30.0.10/24', true), tok('dev'), tok('eth0')] },
          { displayTokens: [tok('ip'), tok('route'), tok('add'), tok('default'), tok('via'), tok('10.30.0.1', true)] },
        ],
        stepTokens: ['10.30.0.10/24', '10.30.0.1'],
        verifyState: (devs) => devs.MED.interfaces.eth0?.ip === '10.30.0.10' ? { passed: true, message: 'PC-MED OK.' } : { passed: false, message: 'Complétez PC-MED.' },
      },
      {
        id: 's2',
        title: 'Compléter DNS-GUARD (RPZ Anti-Phishing)',
        targetDeviceId: 'DNSG',
        instruction: 'Complétez DNS-GUARD (10.30.0.53/24, GW 10.30.0.1, enregistrements et blocage phishing-carte.xyz).',
        hint: '10.30.0.53/24, enable, block, phishing-carte.xyz',
        expectedCommands: [
          'ip addr add 10.30.0.53/24 dev eth0',
          'ip route add default via 10.30.0.1',
          'dns add portail.clinique.fr 172.30.0.80',
          'dns add streaming-tv.fr 172.30.0.90',
          'dns add phishing-carte.xyz 172.30.0.99',
          'dns filter enable',
          'dns block phishing-carte.xyz',
        ],
        templateLines: [
          { displayTokens: [tok('ip'), tok('addr'), tok('add'), tok('10.30.0.53/24', true), tok('dev'), tok('eth0')] },
          { displayTokens: [tok('ip'), tok('route'), tok('add'), tok('default'), tok('via'), tok('10.30.0.1')] },
          { displayTokens: [tok('dns'), tok('add'), tok('portail.clinique.fr'), tok('172.30.0.80')] },
          { displayTokens: [tok('dns'), tok('add'), tok('streaming-tv.fr'), tok('172.30.0.90')] },
          { displayTokens: [tok('dns'), tok('add'), tok('phishing-carte.xyz'), tok('172.30.0.99')] },
          { displayTokens: [tok('dns'), tok('filter'), tok('enable', true)] },
          { displayTokens: [tok('dns'), tok('block', true), tok('phishing-carte.xyz', true)] },
        ],
        stepTokens: ['10.30.0.53/24', 'enable', 'block', 'phishing-carte.xyz'],
        verifyState: (devs) =>
          devs.DNSG.linux?.dnsFilterEnabled && devs.DNSG.linux?.blockedDnsDomains?.includes('phishing-carte.xyz')
            ? { passed: true, message: 'DNS-GUARD RPZ OK.' }
            : { passed: false, message: 'Complétez DNS-GUARD.' },
      },
      {
        id: 's3',
        title: 'Compléter FW-CLINIQUE (Default Deny + Web Filter)',
        targetDeviceId: 'FWCL',
        instruction: 'Complétez FW-CLINIQUE : interfaces, firewall default deny, allow https 443 + dns 53 et Web Filter bloquant streaming-tv.fr.',
        hint: '10.30.0.1, 172.30.0.1, deny, 443, streaming-tv.fr',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'ip address 10.30.0.1 255.255.255.0', 'no shutdown',
          'interface g0/1', 'ip address 172.30.0.1 255.255.255.0', 'no shutdown',
          'exit',
          'firewall enable',
          'firewall default deny',
          'firewall policy allow https 443',
          'firewall policy allow dns 53',
          'web-filter enable',
          'web-filter deny domain streaming-tv.fr',
        ],
        templateLines: [
          { displayTokens: [tok('configure'), tok('terminal')] },
          { displayTokens: [tok('interface'), tok('g0/0')] },
          { displayTokens: [tok('ip'), tok('address'), tok('10.30.0.1', true), tok('255.255.255.0')] },
          { displayTokens: [tok('no'), tok('shutdown')] },
          { displayTokens: [tok('interface'), tok('g0/1')] },
          { displayTokens: [tok('ip'), tok('address'), tok('172.30.0.1', true), tok('255.255.255.0')] },
          { displayTokens: [tok('no'), tok('shutdown')] },
          { displayTokens: [tok('exit')] },
          { displayTokens: [tok('firewall'), tok('enable')] },
          { displayTokens: [tok('firewall'), tok('default'), tok('deny', true)] },
          { displayTokens: [tok('firewall'), tok('policy'), tok('allow'), tok('https'), tok('443', true)] },
          { displayTokens: [tok('firewall'), tok('policy'), tok('allow'), tok('dns'), tok('53')] },
          { displayTokens: [tok('web-filter'), tok('enable')] },
          { displayTokens: [tok('web-filter'), tok('deny'), tok('domain'), tok('streaming-tv.fr', true)] },
        ],
        stepTokens: ['10.30.0.1', '172.30.0.1', 'deny', '443', 'streaming-tv.fr'],
        verifyState: (devs) =>
          devs.FWCL.firewall?.defaultAction === 'deny' && devs.FWCL.firewall?.blockedDomains?.includes('streaming-tv.fr')
            ? { passed: true, message: 'FW-CLINIQUE configuré.' }
            : { passed: false, message: 'Complétez FW-CLINIQUE.' },
      },
      {
        id: 's4',
        title: 'Compléter SRV-PORTAIL & SRV-STREAM',
        targetDeviceId: 'PORTAIL',
        instruction: 'Complétez SRV-PORTAIL (172.30.0.80/24, https, ufw allow 443/tcp, deny 23/tcp).',
        hint: '172.30.0.80/24, https, 443/tcp, 23/tcp',
        expectedCommands: [
          'ip addr add 172.30.0.80/24 dev eth0',
          'ip route add default via 172.30.0.1',
          'systemctl start https',
          'ufw enable',
          'ufw allow 443/tcp',
          'ufw deny 23/tcp',
        ],
        templateLines: [
          { displayTokens: [tok('ip'), tok('addr'), tok('add'), tok('172.30.0.80/24', true), tok('dev'), tok('eth0')] },
          { displayTokens: [tok('ip'), tok('route'), tok('add'), tok('default'), tok('via'), tok('172.30.0.1')] },
          { displayTokens: [tok('systemctl'), tok('start'), tok('https', true)] },
          { displayTokens: [tok('ufw'), tok('enable')] },
          { displayTokens: [tok('ufw'), tok('allow'), tok('443/tcp', true)] },
          { displayTokens: [tok('ufw'), tok('deny'), tok('23/tcp', true)] },
        ],
        stepTokens: ['172.30.0.80/24', 'https', '443/tcp', '23/tcp'],
        verifyState: (devs) => devs.PORTAIL.linux?.httpsActive && devs.PORTAIL.linux?.ufwEnabled ? { passed: true, message: 'SRV-PORTAIL prêt.' } : { passed: false, message: 'Complétez SRV-PORTAIL.' },
      },
      {
        id: 's5',
        title: 'Compléter SRV-STREAM (Serveur Externe)',
        targetDeviceId: 'STREAM',
        instruction: 'Complétez SRV-STREAM (172.30.0.90/24, GW 172.30.0.1, https).',
        hint: '172.30.0.90/24, 172.30.0.1, https',
        expectedCommands: ['ip addr add 172.30.0.90/24 dev eth0', 'ip route add default via 172.30.0.1', 'systemctl start https'],
        templateLines: [
          { displayTokens: [tok('ip'), tok('addr'), tok('add'), tok('172.30.0.90/24', true), tok('dev'), tok('eth0')] },
          { displayTokens: [tok('ip'), tok('route'), tok('add'), tok('default'), tok('via'), tok('172.30.0.1', true)] },
          { displayTokens: [tok('systemctl'), tok('start'), tok('https', true)] },
        ],
        stepTokens: ['172.30.0.90/24', '172.30.0.1', 'https'],
        verifyState: (devs) => devs.STREAM.linux?.httpsActive ? { passed: true, message: 'SRV-STREAM OK.' } : { passed: false, message: 'Complétez SRV-STREAM.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTPS PC-MED -> portail.clinique.fr (Autorisé)', fromDeviceId: 'MED', targetIpOrHost: 'portail.clinique.fr', expectedReachable: true, protocol: 'https' },
      { id: 't2', label: 'Web Filter PC-MED -> streaming-tv.fr (Bloqué 403)', fromDeviceId: 'MED', targetIpOrHost: 'streaming-tv.fr', expectedReachable: false, protocol: 'https' },
      { id: 't3', label: 'DNS Sinkhole PC-MED -> phishing-carte.xyz (Bloqué)', fromDeviceId: 'MED', targetIpOrHost: 'phishing-carte.xyz', expectedReachable: false, protocol: 'http' },
      { id: 't4', label: 'Firewall Default Deny PC-MED -> Telnet (Bloqué)', fromDeviceId: 'MED', targetIpOrHost: 'portail.clinique.fr', expectedReachable: false, protocol: 'telnet' },
    ],
  },

  // =========================================================================
  // SIMULATEUR 3 · NIVEAU 5 — SOC NETDEVOPS : ANSIBLE NAC, FIREWALL & WEB FILTER
  // =========================================================================
  {
    id: 's3-lvl5-soc-netdevops-nac',
    track: 3,
    level: 5,
    orderInLevel: 4,
    title: '5.4 SOC NetDevOps : Playbook Ansible Firewall, Web Filter & NAC (de 0)',
    subtitle: 'Automatiser le contrôle d’accès 802.1X/Snooping et le filtrage Internet sur la prod',
    domains: ['Automatisation Python/Ansible', 'Filtrage Web, Firewall & NAC', 'Services Linux & DNS/Web'],
    difficultyLabel: 'Sim 3 · NetDevOps SOC',
    estimatedMinutes: 10,
    briefing:
      'En réponse à une alerte SOC, déployez depuis zéro par playbook Ansible multi-hôtes le contrôle d’accès 802.1X + DHCP Snooping sur SW1 et la politique Firewall + Web Filter sur FW1, puis activez DNS-SOC et SRV-PORTAIL.',
    createInitialTopology: () => ({
      devices: {
        AUTO: makeDevice('AUTO', 'ANSIBLE-SOC', 'automation', 440, 75, 'Contrôleur SOC', {
          eth0: { name: 'eth0', ip: '10.255.0.10', mask: '255.255.255.0', shutdown: false },
        }),
        PC1: blankPc('PC1', 'PC-AGENT', 85, 270, 'Poste Agent'),
        SW1: blankSwitch('SW1', 'SW-ACCESS', 250, 270, 'Switch NAC', ['f0/1', 'g0/1']),
        FW1: blankRouter('FW1', 'FW-CORP', 455, 270, 'Firewall / Web Filter', ['g0/0', 'g0/1']),
        DNSSOC: blankServer('DNSSOC', 'DNS-SOC', 455, 405, 'DNS Sinkhole'),
        PORTAIL: blankServer('PORTAIL', 'SRV-PORTAIL', 735, 270, 'Portail HTTPS'),
      },
      links: [
        { id: 'l1', fromDevice: 'AUTO', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'g0_1' },
        { id: 'l2', fromDevice: 'AUTO', fromInterface: 'eth0', toDevice: 'FW1', toInterface: 'g0_0' },
        { id: 'l3', fromDevice: 'PC1', fromInterface: 'eth0', toDevice: 'SW1', toInterface: 'f0_1' },
        { id: 'l4', fromDevice: 'SW1', fromInterface: 'g0_1', toDevice: 'FW1', toInterface: 'g0_0' },
        { id: 'l5', fromDevice: 'DNSSOC', fromInterface: 'eth0', toDevice: 'FW1', toInterface: 'g0_0' },
        { id: 'l6', fromDevice: 'FW1', fromInterface: 'g0_1', toDevice: 'PORTAIL', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Déployer NAC + Firewall + Web Filter par Playbook Ansible',
        targetDeviceId: 'AUTO',
        scriptKind: 'ansible',
        instruction: 'Assemblez le playbook Ansible multi-hôtes configurant SW1 (802.1X + Snooping + Trust) et FW1 (IPs, Firewall HTTPS/Telnet, Web Filter crypto-miner.io).',
        hint: '- hosts: SW1 ... puis - hosts: FW1 ...',
        expectedCommands: [
          '- hosts: SW1',
          'cisco.ios.ios_config:',
          'lines: ["vlan 10", "ip dhcp snooping", "ip dhcp snooping vlan 10", "dot1x system-auth-control", "interface f0/1", "switchport access vlan 10", "authentication port-control auto", "nac authorize", "interface g0/1", "switchport access vlan 10", "ip dhcp snooping trust"]',
          '- hosts: FW1',
          'lines: ["interface g0/0", "ip address 10.60.0.1 255.255.255.0", "no shutdown", "interface g0/1", "ip address 172.26.0.1 255.255.255.0", "no shutdown", "exit", "firewall enable", "firewall policy allow https 443", "firewall policy deny telnet 23", "web-filter enable", "web-filter deny domain crypto-miner.io"]',
        ],
        stepTokens: [
          '- hosts: SW1',
          'cisco.ios.ios_config:',
          'lines: ["vlan 10", "ip dhcp snooping", "ip dhcp snooping vlan 10", "dot1x system-auth-control", "interface f0/1", "switchport access vlan 10", "authentication port-control auto", "nac authorize", "interface g0/1", "switchport access vlan 10", "ip dhcp snooping trust"]',
          '- hosts: FW1',
          'lines: ["interface g0/0", "ip address 10.60.0.1 255.255.255.0", "no shutdown", "interface g0/1", "ip address 172.26.0.1 255.255.255.0", "no shutdown", "exit", "firewall enable", "firewall policy allow https 443", "firewall policy deny telnet 23", "web-filter enable", "web-filter deny domain crypto-miner.io"]',
        ],
        verifyState: (devs) =>
          devs.SW1.dot1xEnabled &&
          devs.SW1.interfaces.g0_1?.dhcpSnoopingTrust &&
          devs.FW1.firewall?.enabled &&
          devs.FW1.firewall?.blockedDomains?.includes('crypto-miner.io')
            ? { passed: true, message: 'Playbook SOC appliqué sur SW1 & FW1 !' }
            : { passed: false, message: 'Exécutez le playbook Ansible SOC.' },
      },
      {
        id: 's2',
        title: 'Configurer PC-AGENT (10.60.0.10/24)',
        targetDeviceId: 'PC1',
        instruction: 'Configurez PC-AGENT (10.60.0.10/24, GW 10.60.0.1).',
        hint: 'ip addr add 10.60.0.10/24 dev eth0 → ip route add default via 10.60.0.1',
        expectedCommands: ['ip addr add 10.60.0.10/24 dev eth0', 'ip route add default via 10.60.0.1'],
        stepTokens: ['ip', 'addr', 'add', '10.60.0.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.60.0.1'],
        verifyState: (devs) => devs.PC1.interfaces.eth0?.ip === '10.60.0.10' ? { passed: true, message: 'PC-AGENT OK.' } : { passed: false, message: 'Configurez PC-AGENT.' },
      },
      {
        id: 's3',
        title: 'Configurer DNS-SOC (Sinkhole) & SRV-PORTAIL (HTTPS)',
        targetDeviceId: 'DNSSOC',
        instruction: 'Configurez DNS-SOC (10.60.0.53/24, GW 10.60.0.1), ajoutez portail.soc.fr, crypto-miner.io, botnet-c2.org et bloquez botnet-c2.org au DNS.',
        hint: 'dns add ... → dns filter enable → dns block botnet-c2.org',
        expectedCommands: [
          'ip addr add 10.60.0.53/24 dev eth0',
          'ip route add default via 10.60.0.1',
          'dns add portail.soc.fr 172.26.0.80',
          'dns add crypto-miner.io 172.26.0.80',
          'dns add botnet-c2.org 172.26.0.80',
          'dns filter enable',
          'dns block botnet-c2.org',
        ],
        stepTokens: [
          'ip', 'addr', 'add', '10.60.0.53/24', 'dev', 'eth0', 'route', 'default', 'via', '10.60.0.1',
          'dns', 'portail.soc.fr', '172.26.0.80', 'crypto-miner.io', 'botnet-c2.org', 'filter', 'enable', 'block',
        ],
        verifyState: (devs) => devs.DNSSOC.linux?.blockedDnsDomains?.includes('botnet-c2.org') ? { passed: true, message: 'DNS-SOC RPZ OK.' } : { passed: false, message: 'Configurez DNS-SOC.' },
      },
      {
        id: 's4',
        title: 'Démarrer SRV-PORTAIL (HTTPS + UFW)',
        targetDeviceId: 'PORTAIL',
        instruction: 'Configurez SRV-PORTAIL (172.26.0.80/24, GW 172.26.0.1), démarrez https et autorisez 443/tcp sous UFW.',
        hint: 'systemctl start https → ufw enable → ufw allow 443/tcp',
        expectedCommands: ['ip addr add 172.26.0.80/24 dev eth0', 'ip route add default via 172.26.0.1', 'systemctl start https', 'ufw enable', 'ufw allow 443/tcp'],
        stepTokens: ['ip', 'addr', 'add', '172.26.0.80/24', 'dev', 'eth0', 'route', 'default', 'via', '172.26.0.1', 'systemctl', 'start', 'https', 'ufw', 'enable', 'allow', '443/tcp'],
        verifyState: (devs) => devs.PORTAIL.linux?.httpsActive && devs.PORTAIL.linux?.ufwEnabled ? { passed: true, message: 'SRV-PORTAIL prêt.' } : { passed: false, message: 'Configurez SRV-PORTAIL.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTPS PC-AGENT -> portail.soc.fr', fromDeviceId: 'PC1', targetIpOrHost: 'portail.soc.fr', expectedReachable: true, protocol: 'https' },
      { id: 't2', label: 'Web Filter PC-AGENT -> crypto-miner.io (Bloqué)', fromDeviceId: 'PC1', targetIpOrHost: 'crypto-miner.io', expectedReachable: false, protocol: 'https' },
      { id: 't3', label: 'DNS Sinkhole PC-AGENT -> botnet-c2.org (Bloqué)', fromDeviceId: 'PC1', targetIpOrHost: 'botnet-c2.org', expectedReachable: false, protocol: 'https' },
      { id: 't4', label: 'Firewall Telnet PC-AGENT -> portail.soc.fr (Bloqué)', fromDeviceId: 'PC1', targetIpOrHost: 'portail.soc.fr', expectedReachable: false, protocol: 'telnet' },
    ],
  },

  // =========================================================================
  // SIMULATEUR 3 · NIVEAU 6 — ARCHITECTURE ZERO-TRUST BANCAIRE COMPLÈTE (DE 0)
  // =========================================================================
  {
    id: 's3-lvl6-banque-zero-trust-nac',
    track: 3,
    level: 6,
    orderInLevel: 4,
    title: '6.4 Zero-Trust Bancaire : NAC 802.1X, Web Filter, DNS RPZ & Firewall (de 0)',
    subtitle: 'Déployer la sécurité multicouche complète d’une agence bancaire de zéro',
    domains: ['Filtrage Web, Firewall & NAC', 'Routage Inter-VLAN', 'DHCP & Services IP', 'Services Linux & DNS/Web'],
    difficultyLabel: 'Sim 3 · Zero-Trust Niv. 6',
    estimatedMinutes: 14,
    briefing:
      'De zéro sur 7 équipements : segmentez PC-BANQUIER (VLAN 10 autorisé 802.1X) et PC-STAGIAIRE (quarantaine VLAN 99), activez DHCP Snooping, configurez FW-BANQUE (ROAS + ACL quarantaine + DHCP + Firewall HTTPS/SSH + Web Filter bloquant video-stream.tv), DNS-RPZ (bloquant malware-bank.ru) et SRV-COREBANK.',
    createInitialTopology: () => ({
      devices: {
        BANQ: blankPc('BANQ', 'PC-BANQUIER', 75, 130, 'VLAN 10 Autorisé'),
        STAG: blankPc('STAG', 'PC-STAGIAIRE', 75, 340, 'Quarantaine 99'),
        SWNAC: blankSwitch('SWNAC', 'SW-NAC', 280, 235, 'Switch 802.1X', ['f0/1', 'f0/2', 'g0/1']),
        FWL7: blankRouter('FWL7', 'FW-BANQUE', 495, 235, 'Firewall L7 + ROAS', ['g0/0', 'g0/1']),
        DNSRPZ: blankServer('DNSRPZ', 'DNS-RPZ', 495, 80, 'DNS Filter RPZ'),
        CORE: blankServer('CORE', 'SRV-COREBANK', 790, 145, 'Core Banking HTTPS'),
        EXTWEB: blankServer('EXTWEB', 'SRV-VIDEO', 790, 330, 'Site Streaming'),
      },
      links: [
        { id: 'l1', fromDevice: 'BANQ', fromInterface: 'eth0', toDevice: 'SWNAC', toInterface: 'f0_1' },
        { id: 'l2', fromDevice: 'STAG', fromInterface: 'eth0', toDevice: 'SWNAC', toInterface: 'f0_2' },
        { id: 'l3', fromDevice: 'SWNAC', fromInterface: 'g0_1', toDevice: 'FWL7', toInterface: 'g0_0' },
        { id: 'l4', fromDevice: 'DNSRPZ', fromInterface: 'eth0', toDevice: 'FWL7', toInterface: 'g0_0' },
        { id: 'l5', fromDevice: 'FWL7', fromInterface: 'g0_1', toDevice: 'CORE', toInterface: 'eth0' },
        { id: 'l6', fromDevice: 'FWL7', fromInterface: 'g0_1', toDevice: 'EXTWEB', toInterface: 'eth0' },
      ],
    }),
    steps: [
      {
        id: 's1',
        title: 'Configurer SW-NAC (802.1X, Quarantaine 99 & DHCP Snooping)',
        targetDeviceId: 'SWNAC',
        instruction:
          'Activez VLAN 10 et 99, DHCP Snooping (VLAN 10), 802.1X, autorisez f0/1, isolez f0/2 en quarantaine VLAN 99 et activez le trunk + snooping trust sur g0/1.',
        hint: 'dot1x system-auth-control + ip dhcp snooping + nac authorize / nac quarantine vlan 99 + ip dhcp snooping trust',
        expectedCommands: [
          'configure terminal',
          'vlan 10', 'vlan 99',
          'ip dhcp snooping',
          'ip dhcp snooping vlan 10',
          'dot1x system-auth-control',
          'interface f0/1', 'switchport access vlan 10', 'authentication port-control auto', 'nac authorize',
          'interface f0/2', 'switchport access vlan 10', 'authentication port-control auto', 'nac quarantine vlan 99',
          'interface g0/1', 'switchport mode trunk', 'switchport trunk allowed vlan 10,99', 'ip dhcp snooping trust',
        ],
        stepTokens: [
          'configure', 'terminal', 'vlan', '10', '99',
          'ip', 'dhcp', 'snooping', 'dot1x', 'system-auth-control',
          'interface', 'f0/1', 'switchport', 'access', 'authentication', 'port-control', 'auto', 'nac', 'authorize',
          'f0/2', 'quarantine', 'g0/1', 'mode', 'trunk', 'allowed', '10,99', 'trust',
        ],
        verifyState: (devs) =>
          devs.SWNAC.dot1xEnabled &&
          devs.SWNAC.interfaces.f0_1?.nacStatus === 'authorized' &&
          devs.SWNAC.interfaces.f0_2?.nacQuarantineVlan === 99 &&
          devs.SWNAC.interfaces.g0_1?.dhcpSnoopingTrust
            ? { passed: true, message: 'SW-NAC Zero-Trust configuré.' }
            : { passed: false, message: 'Configurez SW-NAC.' },
      },
      {
        id: 's2',
        title: 'Configurer FW-BANQUE (ROAS, DHCP, Firewall L4/L7 & Web Filter)',
        targetDeviceId: 'FWL7',
        instruction:
          'Configurez g0/0.10 (10.10.10.1/24), g0/0.99 (10.10.99.1/24 + ACL 99 in), g0/1 (172.16.80.1/24), le pool DHCP BANQ10, ACL 99 deny 10.10.99.0 0.0.0.255, Firewall (default deny, allow https 443, allow dns 53) et Web Filter bloquant video-stream.tv.',
        hint: 'ROAS + DHCP + ACL 99 + firewall default deny + policy allow https 443 + web-filter deny domain video-stream.tv',
        expectedCommands: [
          'configure terminal',
          'interface g0/0', 'no shutdown',
          'interface g0/0.10', 'encapsulation dot1q 10', 'ip address 10.10.10.1 255.255.255.0', 'no shutdown',
          'interface g0/0.99', 'encapsulation dot1q 99', 'ip address 10.10.99.1 255.255.255.0', 'ip access-group 99 in', 'no shutdown',
          'interface g0/1', 'ip address 172.16.80.1 255.255.255.0', 'no shutdown',
          'exit',
          'ip dhcp pool BANQ10', 'network 10.10.10.0 255.255.255.0', 'default-router 10.10.10.1', 'exit',
          'access-list 99 deny 10.10.99.0 0.0.0.255',
          'firewall enable',
          'firewall default deny',
          'firewall policy allow https 443',
          'firewall policy allow dns 53',
          'web-filter enable',
          'web-filter deny domain video-stream.tv',
        ],
        stepTokens: [
          'configure', 'terminal', 'interface', 'g0/0', 'no', 'shutdown',
          'g0/0.10', 'encapsulation', 'dot1q', '10', 'ip', 'address', '10.10.10.1', '255.255.255.0',
          'g0/0.99', '99', '10.10.99.1', 'access-group', 'in',
          'g0/1', '172.16.80.1', 'exit',
          'dhcp', 'pool', 'BANQ10', 'network', '10.10.10.0', 'default-router',
          'access-list', 'deny', '10.10.99.0', '0.0.0.255',
          'firewall', 'enable', 'default', 'policy', 'allow', 'https', '443', 'dns', '53',
          'web-filter', 'domain', 'video-stream.tv',
        ],
        verifyState: (devs) =>
          devs.FWL7.firewall?.defaultAction === 'deny' &&
          devs.FWL7.firewall?.blockedDomains?.includes('video-stream.tv') &&
          Boolean(devs.FWL7.dhcpPools.BANQ10?.network)
            ? { passed: true, message: 'FW-BANQUE Zero-Trust actif.' }
            : { passed: false, message: 'Configurez FW-BANQUE.' },
      },
      {
        id: 's3',
        title: 'Configurer DNS-RPZ & SRV-COREBANK (HTTPS + UFW)',
        targetDeviceId: 'DNSRPZ',
        instruction: 'Configurez DNS-RPZ (10.10.10.53/24, GW 10.10.10.1), ajoutez core.banque.fr, video-stream.tv, malware-bank.ru et bloquez malware-bank.ru.',
        hint: 'dns add ... → dns filter enable → dns block malware-bank.ru',
        expectedCommands: [
          'ip addr add 10.10.10.53/24 dev eth0',
          'ip route add default via 10.10.10.1',
          'dns add core.banque.fr 172.16.80.80',
          'dns add video-stream.tv 172.16.80.90',
          'dns add malware-bank.ru 172.16.80.99',
          'dns filter enable',
          'dns block malware-bank.ru',
        ],
        stepTokens: [
          'ip', 'addr', 'add', '10.10.10.53/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.10.1',
          'dns', 'core.banque.fr', '172.16.80.80', 'video-stream.tv', '172.16.80.90', 'malware-bank.ru', '172.16.80.99',
          'filter', 'enable', 'block',
        ],
        verifyState: (devs) => devs.DNSRPZ.linux?.blockedDnsDomains?.includes('malware-bank.ru') ? { passed: true, message: 'DNS-RPZ actif.' } : { passed: false, message: 'Configurez DNS-RPZ.' },
      },
      {
        id: 's4',
        title: 'Configurer SRV-COREBANK (HTTPS 443 + UFW)',
        targetDeviceId: 'CORE',
        instruction: 'Configurez SRV-COREBANK (172.16.80.80/24, GW 172.16.80.1), démarrez HTTPS et autorisez 443/tcp sur UFW.',
        hint: 'systemctl start https → ufw enable → ufw allow 443/tcp',
        expectedCommands: ['ip addr add 172.16.80.80/24 dev eth0', 'ip route add default via 172.16.80.1', 'systemctl start https', 'ufw enable', 'ufw allow 443/tcp'],
        stepTokens: ['ip', 'addr', 'add', '172.16.80.80/24', 'dev', 'eth0', 'route', 'default', 'via', '172.16.80.1', 'systemctl', 'start', 'https', 'ufw', 'enable', 'allow', '443/tcp'],
        verifyState: (devs) => devs.CORE.linux?.httpsActive && devs.CORE.linux?.ufwEnabled ? { passed: true, message: 'SRV-COREBANK prêt.' } : { passed: false, message: 'Configurez SRV-COREBANK.' },
      },
      {
        id: 's5',
        title: 'Configurer SRV-VIDEO & Postes Clients (DHCP + Quarantaine)',
        targetDeviceId: 'EXTWEB',
        instruction: 'Configurez SRV-VIDEO (172.16.80.90/24, GW 172.16.80.1, https).',
        hint: 'ip addr add 172.16.80.90/24 dev eth0 → ip route add default via 172.16.80.1 → systemctl start https',
        expectedCommands: ['ip addr add 172.16.80.90/24 dev eth0', 'ip route add default via 172.16.80.1', 'systemctl start https'],
        stepTokens: ['ip', 'addr', 'add', '172.16.80.90/24', 'dev', 'eth0', 'route', 'default', 'via', '172.16.80.1', 'systemctl', 'start', 'https'],
        verifyState: (devs) => devs.EXTWEB.linux?.httpsActive ? { passed: true, message: 'SRV-VIDEO actif.' } : { passed: false, message: 'Configurez SRV-VIDEO.' },
      },
      {
        id: 's6',
        title: 'Obtenir le bail DHCP sur PC-BANQUIER',
        targetDeviceId: 'BANQ',
        instruction: 'Lancez dhclient eth0 sur PC-BANQUIER.',
        hint: 'dhclient eth0',
        expectedCommands: ['dhclient eth0'],
        stepTokens: ['dhclient', 'eth0'],
        verifyState: (devs) => devs.BANQ.interfaces.eth0?.ip?.startsWith('10.10.10.') ? { passed: true, message: `Bail PC-BANQUIER : ${devs.BANQ.interfaces.eth0.ip}` } : { passed: false, message: 'Lancez dhclient eth0.' },
      },
      {
        id: 's7',
        title: 'Adresser PC-STAGIAIRE dans le VLAN Quarantaine 99',
        targetDeviceId: 'STAG',
        instruction: 'Configurez PC-STAGIAIRE (10.10.99.10/24, GW 10.10.99.1).',
        hint: 'ip addr add 10.10.99.10/24 dev eth0 → ip route add default via 10.10.99.1',
        expectedCommands: ['ip addr add 10.10.99.10/24 dev eth0', 'ip route add default via 10.10.99.1'],
        stepTokens: ['ip', 'addr', 'add', '10.10.99.10/24', 'dev', 'eth0', 'route', 'default', 'via', '10.10.99.1'],
        verifyState: (devs) => devs.STAG.interfaces.eth0?.ip === '10.10.99.10' ? { passed: true, message: 'PC-STAGIAIRE prêt pour vérification NAC.' } : { passed: false, message: 'Configurez PC-STAGIAIRE.' },
      },
    ],
    connectivityTests: [
      { id: 't1', label: 'HTTPS PC-BANQUIER -> core.banque.fr (Autorisé)', fromDeviceId: 'BANQ', targetIpOrHost: 'core.banque.fr', expectedReachable: true, protocol: 'https' },
      { id: 't2', label: 'NAC Quarantaine PC-STAGIAIRE -> core.banque.fr (Bloqué)', fromDeviceId: 'STAG', targetIpOrHost: 'core.banque.fr', expectedReachable: false, protocol: 'https' },
      { id: 't3', label: 'Web Filter PC-BANQUIER -> video-stream.tv (Bloqué 403)', fromDeviceId: 'BANQ', targetIpOrHost: 'video-stream.tv', expectedReachable: false, protocol: 'https' },
      { id: 't4', label: 'DNS Filter PC-BANQUIER -> malware-bank.ru (Sinkhole)', fromDeviceId: 'BANQ', targetIpOrHost: 'malware-bank.ru', expectedReachable: false, protocol: 'https' },
      { id: 't5', label: 'Firewall Telnet PC-BANQUIER -> core.banque.fr (Bloqué)', fromDeviceId: 'BANQ', targetIpOrHost: 'core.banque.fr', expectedReachable: false, protocol: 'telnet' },
    ],
  },
];
