import {
  AclRuleState,
  DeviceState,
  HopTrace,
  InterfaceState,
  NetworkLink,
  PingResult,
} from '../types/network';

export function ipToInt(ip: string): number {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return 0;
  }
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

export function intToIp(num: number): string {
  return [
    (num >>> 24) & 255,
    (num >>> 16) & 255,
    (num >>> 8) & 255,
    num & 255,
  ].join('.');
}

export function cidrToMask(prefix: number): string {
  if (Number.isNaN(prefix) || prefix < 0 || prefix > 32) return '255.255.255.0';
  if (prefix === 0) return '0.0.0.0';
  const maskInt = (0xffffffff << (32 - prefix)) >>> 0;
  return intToIp(maskInt);
}

export function isSameSubnet(ipA: string, ipB: string, mask: string): boolean {
  const m = ipToInt(mask);
  return (ipToInt(ipA) & m) === (ipToInt(ipB) & m);
}

export function ipMatchesNetworkMask(ip: string, network: string, mask: string): boolean {
  const m = ipToInt(mask);
  return (ipToInt(ip) & m) === (ipToInt(network) & m);
}

export function ipMatchesWildcard(ip: string, network: string, wildcard: string): boolean {
  const invMask = (~ipToInt(wildcard)) >>> 0;
  return (ipToInt(ip) & invMask) === (ipToInt(network) & invMask);
}

export function normalizeInterfaceName(raw: string): string {
  const s = raw.trim().toLowerCase();
  if (s.startsWith('gigabitethernet')) return s.replace('gigabitethernet', 'g');
  if (s.startsWith('gi')) return s.replace(/^gi/, 'g');
  if (s.startsWith('fastethernet')) return s.replace('fastethernet', 'f');
  if (s.startsWith('fa')) return s.replace(/^fa/, 'f');
  if (s.startsWith('serial')) return s.replace('serial', 's');
  if (s.startsWith('se')) return s.replace(/^se/, 's');
  if (s.startsWith('vlan')) return 'vlan' + s.replace(/^vlan\s*/, '');
  if (s.startsWith('loopback')) return s.replace('loopback', 'lo');
  return s;
}

export function findInterfaceKey(d: DeviceState, rawName: string): string {
  const norm = normalizeInterfaceName(rawName);
  if (d.interfaces[norm]) return norm;
  const matchedEntry = Object.entries(d.interfaces).find(
    ([, iface]) => iface?.name?.toLowerCase() === norm
  );
  return matchedEntry ? matchedEntry[0] : norm;
}

export function getDevicePrompt(device: DeviceState): string {
  if (device.type === 'pc' || device.type === 'server') {
    return `${device.hostname.toLowerCase()}@net:~$`;
  }
  if (device.type === 'automation') {
    return `control@ansible:~$`;
  }
  const h = device.hostname;
  switch (device.mode) {
    case 'user':
      return `${h}>`;
    case 'privileged':
      return `${h}#`;
    case 'config':
      return `${h}(config)#`;
    case 'config-if':
      return `${h}(config-if)#`;
    case 'config-line':
      return `${h}(config-line)#`;
    case 'config-router':
      return `${h}(config-router)#`;
    case 'config-vlan':
      return `${h}(config-vlan)#`;
    case 'config-dhcp':
      return `${h}(dhcp-config)#`;
    case 'config-acl':
      return `${h}(config-ext-nacl)#`;
    default:
      return `${h}#`;
  }
}

export function cloneDevices(devices: Record<string, DeviceState>): Record<string, DeviceState> {
  return JSON.parse(JSON.stringify(devices));
}

function formatRunningConfig(d: DeviceState): string {
  if (d.type === 'pc' || d.type === 'server') {
    const lines = [`# Configuration réseau (${d.hostname})`];
    Object.values(d.interfaces).forEach((iface) => {
      lines.push(
        `iface ${iface.name}: ${iface.ip ?? 'unassigned'}/${iface.mask ?? '-'} [${iface.shutdown ? 'DOWN' : 'UP'}]`
      );
    });
    if (d.defaultGateway) lines.push(`default-gateway: ${d.defaultGateway}`);
    if (d.linux?.httpActive) lines.push(`service nginx: active (port ${d.linux.httpPort ?? 80})`);
    if (d.linux?.httpsActive) lines.push(`service nginx-ssl: active (port 443)`);
    if (d.linux?.sshActive) lines.push(`service sshd: active (port 22)`);
    if (d.linux?.dnsFilterEnabled) lines.push(`dns filter: active (${d.linux.blockedDnsDomains?.length ?? 0} domaine(s) bloqué(s))`);
    if (d.linux?.dnsRecords) {
      lines.push(`dns records: ${Object.entries(d.linux.dnsRecords).map(([k, v]) => `${k}->${v}`).join(', ')}`);
    }
    return lines.join('\n');
  }

  const lines: string[] = [
    '!',
    `hostname ${d.hostname}`,
  ];
  if (d.security.noIpDomainLookup) lines.push('no ip domain-lookup');
  if (d.security.servicePasswordEncryption) lines.push('service password-encryption');
  if (d.security.enableSecret) lines.push(`enable secret 5 $1$${d.security.enableSecret}`);
  if (d.security.domainName) lines.push(`ip domain-name ${d.security.domainName}`);
  if (d.security.sshVersion) lines.push(`ip ssh version ${d.security.sshVersion}`);
  d.security.users.forEach((u) => {
    lines.push(`username ${u.username}${u.privilege ? ` privilege ${u.privilege}` : ''} secret ${u.secret ?? '***'}`);
  });
  if (d.ipRouting) lines.push('ip routing');

  Object.entries(d.vlans).forEach(([vid, name]) => {
    if (Number(vid) !== 1) {
      lines.push(`vlan ${vid}`);
      lines.push(` name ${name}`);
    }
  });

  d.dhcpExcluded.forEach((ex) => {
    lines.push(`ip dhcp excluded-address ${ex.start}${ex.end ? ' ' + ex.end : ''}`);
  });
  Object.values(d.dhcpPools).forEach((pool) => {
    lines.push(`ip dhcp pool ${pool.name}`);
    if (pool.network && pool.mask) lines.push(` network ${pool.network} ${pool.mask}`);
    if (pool.defaultRouter) lines.push(` default-router ${pool.defaultRouter}`);
    if (pool.dnsServer) lines.push(` dns-server ${pool.dnsServer}`);
  });

  Object.values(d.interfaces).forEach((iface) => {
    lines.push('!');
    lines.push(`interface ${iface.name}`);
    if (iface.description) lines.push(` description ${iface.description}`);
    if (iface.encapsulationDot1Q) lines.push(` encapsulation dot1Q ${iface.encapsulationDot1Q}`);
    if (iface.ip && iface.mask) lines.push(` ip address ${iface.ip} ${iface.mask}`);
    if (iface.helperAddress) lines.push(` ip helper-address ${iface.helperAddress}`);
    if (iface.switchportMode) lines.push(` switchport mode ${iface.switchportMode}`);
    if (iface.accessVlan) lines.push(` switchport access vlan ${iface.accessVlan}`);
    if (iface.trunkNativeVlan && iface.trunkNativeVlan !== 1) {
      lines.push(` switchport trunk native vlan ${iface.trunkNativeVlan}`);
    }
    if (iface.trunkAllowedVlans?.length) {
      lines.push(` switchport trunk allowed vlan ${iface.trunkAllowedVlans.join(',')}`);
    }
    if (iface.portSecurity) lines.push(' switchport port-security');
    if (iface.portSecurityMax) lines.push(` switchport port-security maximum ${iface.portSecurityMax}`);
    if (iface.portSecuritySticky) lines.push(' switchport port-security mac-address sticky');
    if (iface.portfast) lines.push(' spanning-tree portfast');
    if (iface.bpduguard) lines.push(' spanning-tree bpduguard enable');
    if (iface.dhcpSnoopingTrust) lines.push(' ip dhcp snooping trust');
    if (iface.arpInspectionTrust) lines.push(' ip arp inspection trust');
    if (iface.dot1xAuthControl) lines.push(` authentication port-control ${iface.dot1xAuthControl}`);
    if (iface.nacStatus === 'quarantine' && iface.nacQuarantineVlan) {
      lines.push(` nac quarantine vlan ${iface.nacQuarantineVlan}`);
    } else if (iface.nacStatus) {
      lines.push(` nac ${iface.nacStatus}`);
    }
    if (iface.natDirection) lines.push(` ip nat ${iface.natDirection}`);
    if (iface.accessGroupIn) lines.push(` ip access-group ${iface.accessGroupIn} in`);
    if (iface.accessGroupOut) lines.push(` ip access-group ${iface.accessGroupOut} out`);
    lines.push(iface.shutdown ? ' shutdown' : ' no shutdown');
  });

  if (d.dhcpSnoopingEnabled) {
    lines.push('ip dhcp snooping');
    if (d.dhcpSnoopingVlans?.length) lines.push(`ip dhcp snooping vlan ${d.dhcpSnoopingVlans.join(',')}`);
  }
  if (d.dot1xEnabled) lines.push('dot1x system-auth-control');
  if (d.firewall?.enabled) {
    lines.push('firewall enable');
    if (d.firewall.defaultAction) lines.push(`firewall default ${d.firewall.defaultAction}`);
    d.firewall.rules.forEach((r) =>
      lines.push(`firewall policy ${r.action} ${r.protocol}${r.port ? ' ' + r.port : ''}`)
    );
  }
  if (d.firewall?.webFilterMode) {
    lines.push('web-filter enable');
    lines.push(`web-filter mode ${d.firewall.webFilterMode}`);
    (d.firewall.blockedDomains ?? []).forEach((dom) => lines.push(`web-filter deny domain ${dom}`));
    (d.firewall.allowedDomains ?? []).forEach((dom) => lines.push(`web-filter permit domain ${dom}`));
  }

  d.staticRoutes.forEach((r) => {
    lines.push(`ip route ${r.network} ${r.mask} ${r.nextHop}${r.distance ? ' ' + r.distance : ''}`);
  });

  if (d.ospf) {
    lines.push('!');
    lines.push(`router ospf ${d.ospf.processId}`);
    if (d.ospf.routerId) lines.push(` router-id ${d.ospf.routerId}`);
    d.ospf.networks.forEach((n) => {
      lines.push(` network ${n.network} ${n.wildcard} area ${n.area}`);
    });
    d.ospf.passiveInterfaces.forEach((p) => {
      lines.push(` passive-interface ${p}`);
    });
  }

  d.natRules.forEach((nat) => {
    if (nat.type === 'overload') {
      lines.push(`ip nat inside source list ${nat.aclId} interface ${nat.outsideInterface} overload`);
    } else {
      lines.push(`ip nat inside source static ${nat.localIp} ${nat.globalIp}`);
    }
  });

  d.acls.forEach((acl) => {
    if (acl.type === 'standard') {
      lines.push(`access-list ${acl.id} ${acl.action} ${acl.source}${acl.sourceWildcard ? ' ' + acl.sourceWildcard : ''}`);
    } else {
      lines.push(
        `access-list ${acl.id} ${acl.action} ${acl.protocol ?? 'ip'} ${acl.source} ${acl.sourceWildcard ?? ''} ${acl.destination ?? 'any'} ${acl.destWildcard ?? ''}${acl.eqPort ? ' eq ' + acl.eqPort : ''}`.replace(/\s+/g, ' ')
      );
    }
  });

  if (d.security.vtyTransportInput?.length || d.security.vtyLoginLocal) {
    lines.push('!');
    lines.push('line vty 0 15');
    if (d.security.vtyLoginLocal) lines.push(' login local');
    if (d.security.vtyTransportInput?.length) {
      lines.push(` transport input ${d.security.vtyTransportInput.join(' ')}`);
    }
  }
  lines.push('end');
  return lines.join('\n');
}

function getOspfNeighbors(
  device: DeviceState,
  devices: Record<string, DeviceState>,
  links: NetworkLink[]
): Array<{ neighborId: string; iface: string; peerDevice: string; peerId: string; area: number }> {
  if (!device.ospf) return [];
  const res: Array<{ neighborId: string; iface: string; peerDevice: string; peerId: string; area: number }> = [];
  for (const link of links) {
    let myIf: string | undefined;
    let peerId: string | undefined;
    let peerIf: string | undefined;
    if (link.fromDevice === device.id) {
      myIf = link.fromInterface;
      peerId = link.toDevice;
      peerIf = link.toInterface;
    } else if (link.toDevice === device.id) {
      myIf = link.toInterface;
      peerId = link.fromDevice;
      peerIf = link.fromInterface;
    }
    if (!myIf || !peerId || !peerIf) continue;
    const peer = devices[peerId];
    if (!peer || !peer.ospf) continue;
    const localInterface = device.interfaces[myIf];
    const remoteInterface = peer.interfaces[peerIf];
    if (!localInterface || !remoteInterface || localInterface.shutdown || remoteInterface.shutdown) continue;
    if (!localInterface.ip || !remoteInterface.ip || !localInterface.mask) continue;
    if (!isSameSubnet(localInterface.ip, remoteInterface.ip, localInterface.mask)) continue;

    const myNet = device.ospf.networks.find((n) => ipMatchesWildcard(localInterface.ip!, n.network, n.wildcard));
    const peerNet = peer.ospf.networks.find((n) => ipMatchesWildcard(remoteInterface.ip!, n.network, n.wildcard));
    if (myNet && peerNet && myNet.area === peerNet.area) {
      const myPassive = device.ospf.passiveInterfaces.some(
        (p) => p.toLowerCase() === myIf!.toLowerCase() || p.toLowerCase() === localInterface.name.toLowerCase()
      );
      const peerPassive = peer.ospf.passiveInterfaces.some(
        (p) => p.toLowerCase() === peerIf!.toLowerCase() || p.toLowerCase() === remoteInterface.name.toLowerCase()
      );
      if (myPassive || peerPassive) continue;
      res.push({
        neighborId: peer.ospf.routerId ?? remoteInterface.ip,
        iface: localInterface.name,
        peerDevice: peer.hostname,
        peerId: peer.id,
        area: myNet.area,
      });
    }
  }
  return res;
}

function getOspfNeighborsWithId(
  device: DeviceState,
  devices: Record<string, DeviceState>,
  links: NetworkLink[]
): Array<{ neighborId: string; iface: string; peerDevice: string; peerId: string; area: number }> {
  return getOspfNeighbors(device, devices, links) as Array<{
    neighborId: string;
    iface: string;
    peerDevice: string;
    peerId: string;
    area: number;
  }>;
}

export interface CommandExecResult {
  devices: Record<string, DeviceState>;
  output: string;
  status: 'info' | 'success' | 'error' | 'warning';
  pingResult?: PingResult;
}

export function executeDeviceCommand(
  deviceId: string,
  rawCommand: string,
  currentDevices: Record<string, DeviceState>,
  links: NetworkLink[]
): CommandExecResult {
  const devices = cloneDevices(currentDevices);
  const d = devices[deviceId];
  if (!d) {
    return { devices, output: '% Equipement introuvable.', status: 'error' };
  }

  const cmd = rawCommand.trim().replace(/\s+/g, ' ');
  if (!cmd) return { devices, output: '', status: 'info' };
  const tokens = cmd.split(' ');
  const lower = cmd.toLowerCase();

  // Handle Linux / PC commands
  if (d.type === 'pc' || d.type === 'server') {
    if (lower === 'ipconfig' || lower === 'ip addr' || lower === 'ifconfig') {
      const lines = Object.values(d.interfaces).map(
        (i) =>
          `${i.name}: inet ${i.ip ?? 'non configurée'}  netmask ${i.mask ?? '-'}  state ${i.shutdown ? 'DOWN' : 'UP'}`
      );
      if (d.defaultGateway) lines.push(`default via ${d.defaultGateway}`);
      return { devices, output: lines.join('\n'), status: 'info' };
    }
    if (lower === 'dhclient eth0' || lower === 'dhclient' || lower === 'ip dhcp') {
      const dhcpResult = simulateDhcpLease(deviceId, devices, links);
      return {
        devices: dhcpResult.devices,
        output: dhcpResult.output,
        status: dhcpResult.success ? 'success' : 'error',
      };
    }
    if (lower.startsWith('ping ')) {
      const target = tokens[1];
      const pingResult = simulatePing(deviceId, target, devices, links, 'icmp');
      return {
        devices,
        output: formatPingOutput(pingResult),
        status: pingResult.success ? 'success' : 'error',
        pingResult,
      };
    }
    if (lower.startsWith('traceroute ') || lower.startsWith('tracert ')) {
      const target = tokens[1];
      const pingResult = simulatePing(deviceId, target, devices, links, 'icmp');
      return {
        devices,
        output: formatTracerouteOutput(pingResult),
        status: pingResult.success ? 'success' : 'warning',
        pingResult,
      };
    }
    if (lower.startsWith('curl ')) {
      const rawArg = tokens[1] ?? '';
      const isHttps = /^https:\/\//i.test(rawArg);
      const rawUrl = rawArg.replace(/^https?:\/\//i, '').split('/')[0];
      const proto = isHttps ? 'https' : 'http';
      const pingResult = simulatePing(deviceId, rawUrl, devices, links, proto);
      return {
        devices,
        output: pingResult.success
          ? `${isHttps ? 'HTTPS/1.1' : 'HTTP/1.1'} 200 OK — Serveur ${rawUrl} joignable (${pingResult.resolvedIp})`
          : `curl: (7) Échec connexion à ${rawUrl} — ${pingResult.summary}`,
        status: pingResult.success ? 'success' : 'error',
        pingResult,
      };
    }
    if (lower.startsWith('ssh ')) {
      const targetHost = (tokens[1] ?? '').includes('@') ? tokens[1].split('@')[1] : tokens[1];
      const pingResult = simulatePing(deviceId, targetHost, devices, links, 'ssh');
      return {
        devices,
        output: pingResult.success
          ? `SSH-2.0 OpenSSH connecté à ${targetHost} (${pingResult.resolvedIp})`
          : `ssh: connect to host ${targetHost} port 22: ${pingResult.summary}`,
        status: pingResult.success ? 'success' : 'error',
        pingResult,
      };
    }
    if (lower.startsWith('telnet ')) {
      const targetHost = tokens[1] ?? '';
      const pingResult = simulatePing(deviceId, targetHost, devices, links, 'telnet');
      return {
        devices,
        output: pingResult.success
          ? `Connected to ${targetHost} (${pingResult.resolvedIp}).`
          : `telnet: Unable to connect to ${targetHost}: ${pingResult.summary}`,
        status: pingResult.success ? 'success' : 'error',
        pingResult,
      };
    }
    if (lower.startsWith('nslookup ') || lower.startsWith('dig ')) {
      const host = tokens[1];
      const dnsInfo = resolveDnsDetails(host, devices);
      if (dnsInfo.blockedByDnsFilter) {
        return {
          devices,
          output: `Server: ${dnsInfo.dnsServerHostname ?? 'DNS-Filter'}\nName: ${host}\nAddress: 0.0.0.0 (BLOQUÉ par DNS Filter)`,
          status: 'error',
        };
      }
      if (dnsInfo.ip) {
        return {
          devices,
          output: `Server: ${dnsInfo.dnsServerHostname ?? 'DNS-Corp'}\nName: ${host}\nAddress: ${dnsInfo.ip}`,
          status: 'success',
        };
      }
      return {
        devices,
        output: `** server can't find ${host}: NXDOMAIN`,
        status: 'error',
      };
    }
    if (lower === 'dns filter enable') {
      if (!d.linux) d.linux = {};
      d.linux.dnsFilterEnabled = true;
      return { devices, output: 'Filtrage DNS (RPZ Sinkhole) activé.', status: 'success' };
    }
    if (lower === 'dns filter disable') {
      if (!d.linux) d.linux = {};
      d.linux.dnsFilterEnabled = false;
      return { devices, output: 'Filtrage DNS désactivé.', status: 'warning' };
    }
    if (lower.startsWith('dns block ')) {
      const domain = tokens[2]?.toLowerCase();
      if (!domain) return { devices, output: 'Usage: dns block <domaine>', status: 'error' };
      if (!d.linux) d.linux = {};
      d.linux.dnsFilterEnabled = true;
      if (!d.linux.blockedDnsDomains) d.linux.blockedDnsDomains = [];
      if (!d.linux.blockedDnsDomains.includes(domain)) d.linux.blockedDnsDomains.push(domain);
      return { devices, output: `DNS Filter : domaine ${domain} bloqué (sinkhole -> 0.0.0.0).`, status: 'success' };
    }
    if (lower.startsWith('dns unblock ')) {
      const domain = tokens[2]?.toLowerCase();
      if (!domain) return { devices, output: 'Usage: dns unblock <domaine>', status: 'error' };
      if (!d.linux) d.linux = {};
      d.linux.blockedDnsDomains = (d.linux.blockedDnsDomains ?? []).filter((dom) => dom !== domain);
      return { devices, output: `DNS Filter : domaine ${domain} débloqué.`, status: 'success' };
    }
    if (lower === 'show dns filter') {
      const active = d.linux?.dnsFilterEnabled ? 'ACTIF' : 'INACTIF';
      const list = d.linux?.blockedDnsDomains?.length ? d.linux.blockedDnsDomains.join(', ') : 'aucun';
      return { devices, output: `DNS Filter: ${active}\nDomaines bloqués: ${list}`, status: 'info' };
    }
    if (lower.startsWith('dns add ')) {
      const domain = tokens[2];
      const ip = tokens[3];
      if (!domain || !ip) {
        return { devices, output: 'Usage: dns add <domaine> <ip>', status: 'error' };
      }
      if (!d.linux) d.linux = {};
      if (!d.linux.dnsRecords) d.linux.dnsRecords = {};
      d.linux.dnsRecords[domain] = ip;
      return { devices, output: `Enregistrement DNS A ajouté : ${domain} -> ${ip}`, status: 'success' };
    }
    if (lower.startsWith('ip route add default via ')) {
      d.defaultGateway = tokens[5];
      return { devices, output: `Passerelle par défaut définie : ${d.defaultGateway}`, status: 'success' };
    }
    if (lower.startsWith('ip addr add ')) {
      const ipCidr = tokens[3];
      const [ip, prefix] = ipCidr.split('/');
      const ifaceName = tokens[5] ?? 'eth0';
      if (d.interfaces[ifaceName]) {
        d.interfaces[ifaceName].ip = ip;
        d.interfaces[ifaceName].mask = prefix ? cidrToMask(Number(prefix)) : '255.255.255.0';
        d.interfaces[ifaceName].shutdown = false;
      }
      return {
        devices,
        output: `Adresse ${ipCidr} (${d.interfaces[ifaceName]?.mask ?? ''}) ajoutée sur ${ifaceName}`,
        status: 'success',
      };
    }
    if (lower.startsWith('systemctl restart ') || lower.startsWith('systemctl start ')) {
      const svc = tokens[2]?.toLowerCase();
      if (!d.linux) d.linux = {};
      if (svc === 'nginx' || svc === 'apache2') {
        d.linux.httpActive = true;
        return { devices, output: `Service ${svc} démarré (active/running).`, status: 'success' };
      }
      if (svc === 'https' || svc === 'nginx-ssl' || svc === 'haproxy') {
        d.linux.httpActive = true;
        d.linux.httpsActive = true;
        return { devices, output: `Service HTTPS/TLS (${svc}) démarré sur 443/tcp.`, status: 'success' };
      }
      if (svc === 'ssh' || svc === 'sshd') {
        d.linux.sshActive = true;
        return { devices, output: `Service SSH (${svc}) démarré sur 22/tcp.`, status: 'success' };
      }
      if (svc === 'bind9' || svc === 'named') {
        return { devices, output: `Service DNS ${svc} rechargé.`, status: 'success' };
      }
    }
    if (lower === 'ufw enable') {
      if (!d.linux) d.linux = {};
      d.linux.ufwEnabled = true;
      return { devices, output: 'Pare-feu UFW activé (deny incoming par défaut).', status: 'success' };
    }
    if (lower.startsWith('ufw allow ')) {
      const rule = tokens.slice(2).join(' ');
      if (!d.linux) d.linux = {};
      if (!d.linux.firewallRules) d.linux.firewallRules = [];
      d.linux.firewallRules = d.linux.firewallRules.filter((r) => r !== `deny ${rule}`);
      if (!d.linux.firewallRules.includes(rule)) d.linux.firewallRules.push(rule);
      return { devices, output: `Règle UFW ajoutée : ALLOW ${rule}`, status: 'success' };
    }
    if (lower.startsWith('ufw deny ')) {
      const rule = tokens.slice(2).join(' ');
      if (!d.linux) d.linux = {};
      if (!d.linux.firewallRules) d.linux.firewallRules = [];
      d.linux.firewallRules = d.linux.firewallRules.filter((r) => r !== rule);
      if (!d.linux.firewallRules.includes(`deny ${rule}`)) d.linux.firewallRules.push(`deny ${rule}`);
      return { devices, output: `Règle UFW ajoutée : DENY ${rule}`, status: 'success' };
    }
    if (lower === 'ufw status') {
      if (!d.linux?.ufwEnabled && !(d.linux?.firewallRules?.length)) {
        return { devices, output: 'Status: inactive', status: 'info' };
      }
      return {
        devices,
        output: `Status: ${d.linux?.ufwEnabled ? 'active' : 'inactive'}\nRules: ${(d.linux?.firewallRules ?? []).join(', ') || 'aucune'}`,
        status: 'info',
      };
    }
    if (lower === 'ss -tuln' || lower === 'netstat -tuln') {
      const activePorts: string[] = [];
      if (d.linux?.httpActive) activePorts.push(`tcp LISTEN 0 128 0.0.0.0:${d.linux.httpPort ?? 80}`);
      if (d.linux?.httpsActive) activePorts.push(`tcp LISTEN 0 128 0.0.0.0:443`);
      if (d.linux?.sshActive) activePorts.push(`tcp LISTEN 0 128 0.0.0.0:22`);
      if (d.linux?.dnsRecords) activePorts.push(`udp UNCONN 0 0 0.0.0.0:53`);
      return {
        devices,
        output: activePorts.length ? activePorts.join('\n') : 'Aucun service en écoute.',
        status: 'info',
      };
    }
    return {
      devices,
      output: `bash: ${tokens[0]}: commande non reconnue sur cet hôte`,
      status: 'error',
    };
  }

  // Handle Cisco IOS Commands
  // Strip leading "do " if in config mode
  const effectiveCmd = lower.startsWith('do ') && d.mode.startsWith('config') ? cmd.slice(3).trim() : cmd;
  const effLower = effectiveCmd.toLowerCase();
  const effTokens = effectiveCmd.split(' ');

  if (effLower.startsWith('ping ')) {
    const target = effTokens[1];
    const pingResult = simulatePing(deviceId, target, devices, links, 'icmp');
    return {
      devices,
      output: formatPingOutput(pingResult),
      status: pingResult.success ? 'success' : 'error',
      pingResult,
    };
  }

  if (effLower.startsWith('traceroute ')) {
    const target = effTokens[1];
    const pingResult = simulatePing(deviceId, target, devices, links, 'icmp');
    return {
      devices,
      output: formatTracerouteOutput(pingResult),
      status: pingResult.success ? 'success' : 'warning',
      pingResult,
    };
  }

  if (effLower === 'show running-config' || effLower === 'sh run') {
    return { devices, output: formatRunningConfig(d), status: 'info' };
  }

  if (effLower === 'show ip interface brief' || effLower === 'sh ip int br') {
    const rows = ['Interface              IP-Address      OK? Method Status                Protocol'];
    Object.values(d.interfaces).forEach((i) => {
      const st = i.shutdown ? 'administratively down' : 'up';
      const pr = i.shutdown ? 'down' : 'up';
      rows.push(
        `${i.name.padEnd(22)} ${(i.ip ?? 'unassigned').padEnd(15)} YES manual ${st.padEnd(21)} ${pr}`
      );
    });
    return { devices, output: rows.join('\n'), status: 'info' };
  }

  if (effLower === 'show vlan brief' || effLower === 'sh vlan br') {
    const rows = ['VLAN Name                             Status    Ports'];
    Object.entries(d.vlans).forEach(([id, name]) => {
      const ports = Object.values(d.interfaces)
        .filter((i) => i.switchportMode !== 'trunk' && (i.accessVlan ?? 1) === Number(id))
        .map((i) => i.name)
        .join(', ');
      rows.push(`${id.padEnd(4)} ${name.padEnd(32)} active    ${ports}`);
    });
    return { devices, output: rows.join('\n'), status: 'info' };
  }

  if (effLower === 'show interfaces trunk' || effLower === 'sh int trunk') {
    const trunks = Object.values(d.interfaces).filter((i) => i.switchportMode === 'trunk');
    if (!trunks.length) {
      return { devices, output: 'Aucun port trunk actif.', status: 'warning' };
    }
    const rows = ['Port        Mode         Encapsulation  Status        Native vlan   Allowed vlans'];
    trunks.forEach((t) => {
      rows.push(
        `${t.name.padEnd(11)} on           802.1q         ${t.shutdown ? 'down' : 'trunking'.padEnd(13)} ${String(t.trunkNativeVlan ?? 1).padEnd(13)} ${t.trunkAllowedVlans?.join(',') ?? '1-4094'}`
      );
    });
    return { devices, output: rows.join('\n'), status: 'info' };
  }

  if (effLower === 'show ip route' || effLower === 'sh ip route') {
    const rows = ['Codes: C - connected, S - static, O - OSPF', ''];
    Object.values(d.interfaces).forEach((i) => {
      if (i.ip && i.mask && !i.shutdown) {
        const net = intToIp((ipToInt(i.ip) & ipToInt(i.mask)) >>> 0);
        rows.push(`C    ${net} (${i.mask}) is directly connected, ${i.name}`);
      }
    });
    d.staticRoutes.forEach((r) => {
      rows.push(`S    ${r.network} (${r.mask}) via ${r.nextHop}`);
    });
    if (d.ospf) {
      // Multi-hop OSPF route discovery via BFS
      const visited = new Set<string>([d.id]);
      const queue: Array<{ devId: string; firstHopIf: string; cost: number }> = [];
      getOspfNeighborsWithId(d, devices, links).forEach((n) => {
        visited.add(n.peerId);
        queue.push({ devId: n.peerId, firstHopIf: n.iface, cost: 2 });
      });
      const seenNets = new Set<string>();
      while (queue.length > 0) {
        const curr = queue.shift()!;
        const peer = devices[curr.devId];
        if (!peer) continue;
        Object.values(peer.interfaces).forEach((pi) => {
          if (pi.ip && pi.mask && !pi.shutdown) {
            const pNet = intToIp((ipToInt(pi.ip) & ipToInt(pi.mask)) >>> 0);
            const isLocal = Object.values(d.interfaces).some(
              (li) => li.ip && !li.shutdown && isSameSubnet(li.ip, pi.ip!, pi.mask!)
            );
            const peerAnnounces = peer.ospf?.networks.some((n) =>
              ipMatchesWildcard(pi.ip!, n.network, n.wildcard)
            );
            if (!isLocal && peerAnnounces && !seenNets.has(pNet)) {
              seenNets.add(pNet);
              rows.push(`O    ${pNet} (${pi.mask}) [110/${curr.cost}] via ${curr.firstHopIf}`);
            }
          }
        });
        getOspfNeighborsWithId(peer, devices, links).forEach((pn) => {
          if (!visited.has(pn.peerId)) {
            visited.add(pn.peerId);
            queue.push({ devId: pn.peerId, firstHopIf: curr.firstHopIf, cost: curr.cost + 1 });
          }
        });
      }
    }
    return { devices, output: rows.join('\n'), status: 'info' };
  }

  if (effLower === 'show ip protocols') {
    if (!d.ospf) return { devices, output: 'Aucun protocole de routage dynamique actif.', status: 'info' };
    const lines = [
      `Routing Protocol is "ospf ${d.ospf.processId}"`,
      `  Router ID ${d.ospf.routerId ?? 'auto'}`,
      '  Routing for Networks:',
      ...d.ospf.networks.map((n) => `    ${n.network} ${n.wildcard} area ${n.area}`),
    ];
    if (d.ospf.passiveInterfaces.length) {
      lines.push(`  Passive Interface(s): ${d.ospf.passiveInterfaces.join(', ')}`);
    }
    return { devices, output: lines.join('\n'), status: 'info' };
  }

  if (effLower === 'show cdp neighbors' || effLower === 'show cdp neighbors detail') {
    const devLinks = links.filter((l) => l.fromDevice === d.id || l.toDevice === d.id);
    if (!devLinks.length) return { devices, output: 'Aucun voisin CDP détecté.', status: 'info' };
    const rows = ['Device ID        Local Intrfce     Capability   Port ID'];
    devLinks.forEach((l) => {
      const localIf = l.fromDevice === d.id ? l.fromInterface : l.toInterface;
      const peerId = l.fromDevice === d.id ? l.toDevice : l.fromDevice;
      const peerIf = l.fromDevice === d.id ? l.toInterface : l.fromInterface;
      const peer = devices[peerId];
      if (peer) {
        rows.push(
          `${peer.hostname.padEnd(16)} ${(d.interfaces[localIf]?.name ?? localIf).padEnd(17)} ${peer.type.toUpperCase().padEnd(12)} ${peer.interfaces[peerIf]?.name ?? peerIf}`
        );
      }
    });
    return { devices, output: rows.join('\n'), status: 'info' };
  }

  if (effLower === 'show ip ospf neighbor' || effLower === 'sh ip ospf nei') {
    const neighs = getOspfNeighbors(d, devices, links);
    if (!neighs.length) {
      const passiveMsg = d.ospf?.passiveInterfaces.length
        ? ` (Passive interfaces: ${d.ospf.passiveInterfaces.join(', ')})`
        : '';
      return {
        devices,
        output: `% Aucun voisin OSPF actif (vérifiez network/wildcard/area/passive-interface/no shutdown)${passiveMsg}.`,
        status: 'warning',
      };
    }
    const rows = ['Neighbor ID     Pri   State           Interface   Peer'];
    neighs.forEach((n) => {
      rows.push(`${n.neighborId.padEnd(15)} 1     FULL/DR         ${n.iface.padEnd(11)} ${n.peerDevice}`);
    });
    return { devices, output: rows.join('\n'), status: 'success' };
  }

  if (effLower === 'show access-lists' || effLower === 'sh access-lists') {
    if (!d.acls.length) return { devices, output: 'Aucune ACL configurée.', status: 'info' };
    const rows = d.acls.map(
      (a) =>
        `ACL ${a.id} (${a.type}): ${a.action} ${a.protocol ?? 'ip'} ${a.source} ${a.sourceWildcard ?? ''} -> ${a.destination ?? ''} ${a.eqPort ? 'eq ' + a.eqPort : ''}`
    );
    return { devices, output: rows.join('\n'), status: 'info' };
  }

  if (effLower === 'show ip nat translations') {
    if (!d.natRules.length) return { devices, output: 'Aucune règle NAT configurée.', status: 'info' };
    return {
      devices,
      output: d.natRules
        .map((n) =>
          n.type === 'overload'
            ? `PAT Overload: ACL ${n.aclId} -> ${n.outsideInterface}`
            : `Static NAT: ${n.localIp} <-> ${n.globalIp}`
        )
        .join('\n'),
      status: 'info',
    };
  }

  if (effLower === 'show ip dhcp pool' || effLower === 'show ip dhcp binding') {
    const pools = Object.values(d.dhcpPools);
    if (!pools.length) return { devices, output: 'Aucun pool DHCP configuré.', status: 'info' };
    return {
      devices,
      output: pools
        .map(
          (p) =>
            `Pool ${p.name}: network ${p.network ?? '?'} ${p.mask ?? '?'} | gw ${p.defaultRouter ?? '?'} | dns ${p.dnsServer ?? '?'}`
        )
        .join('\n'),
      status: 'info',
    };
  }

  if (effLower === 'show firewall policy' || effLower === 'show firewall') {
    if (!d.firewall?.enabled) return { devices, output: 'Pare-feu L4/L7 inactif.', status: 'info' };
    const rulesTxt = d.firewall.rules.length
      ? d.firewall.rules.map((r, idx) => `  ${idx + 1}. ${r.action.toUpperCase()} ${r.protocol}${r.port ? ' port ' + r.port : ''}`).join('\n')
      : '  (aucune règle explicite)';
    return {
      devices,
      output: `Firewall L4/L7: ACTIF (default: ${d.firewall.defaultAction ?? 'allow'})\n${rulesTxt}`,
      status: 'info',
    };
  }

  if (effLower === 'show web-filter') {
    if (!d.firewall?.webFilterMode) return { devices, output: 'Filtrage Web URL/Domaine inactif.', status: 'info' };
    return {
      devices,
      output: [
        `Web Filter: ACTIF (mode ${d.firewall.webFilterMode})`,
        `Domaines bloqués: ${(d.firewall.blockedDomains ?? []).join(', ') || 'aucun'}`,
        `Domaines autorisés: ${(d.firewall.allowedDomains ?? []).join(', ') || 'aucun'}`,
      ].join('\n'),
      status: 'info',
    };
  }

  if (effLower === 'show dhcp snooping') {
    const trusted = Object.values(d.interfaces)
      .filter((i) => i.dhcpSnoopingTrust)
      .map((i) => i.name)
      .join(', ');
    return {
      devices,
      output: [
        `Switch DHCP snooping is ${d.dhcpSnoopingEnabled ? 'enabled' : 'disabled'}`,
        `DHCP snooping VLANs: ${d.dhcpSnoopingVlans?.join(',') || 'aucun'}`,
        `Trusted interfaces: ${trusted || 'AUCUNE (attention si serveur DHCP en amont !)'}`,
      ].join('\n'),
      status: d.dhcpSnoopingEnabled && !trusted ? 'warning' : 'info',
    };
  }

  if (effLower === 'show nac status' || effLower === 'show dot1x all') {
    const portRows = Object.values(d.interfaces).map(
      (i) =>
        `${i.name.padEnd(10)} | dot1x: ${(i.dot1xAuthControl ?? 'off').padEnd(16)} | nac: ${i.nacStatus ?? 'open'}${i.nacQuarantineVlan ? ' (VLAN ' + i.nacQuarantineVlan + ')' : ''}`
    );
    return {
      devices,
      output: [`802.1X System Auth Control: ${d.dot1xEnabled ? 'Enabled' : 'Disabled'}`, ...portRows].join('\n'),
      status: 'info',
    };
  }

  // Mode transitions
  if (effLower === 'enable' || effLower === 'en') {
    d.mode = 'privileged';
    return { devices, output: '', status: 'info' };
  }
  if (effLower === 'disable') {
    d.mode = 'user';
    return { devices, output: '', status: 'info' };
  }
  if (effLower === 'configure terminal' || effLower === 'conf t') {
    if (d.mode === 'user') {
      return { devices, output: '% Passez d\'abord en mode privilégié avec "enable".', status: 'error' };
    }
    d.mode = 'config';
    return { devices, output: 'Enter configuration commands, one per line. End with CNTL/Z.', status: 'info' };
  }
  if (effLower === 'end') {
    d.mode = 'privileged';
    d.activeInterface = undefined;
    d.activeVlan = undefined;
    d.activeDhcpPool = undefined;
    d.activeAcl = undefined;
    return { devices, output: '', status: 'info' };
  }
  if (effLower === 'exit') {
    if (['config-if', 'config-line', 'config-router', 'config-vlan', 'config-dhcp', 'config-acl'].includes(d.mode)) {
      d.mode = 'config';
      d.activeInterface = undefined;
      d.activeVlan = undefined;
      d.activeDhcpPool = undefined;
      d.activeAcl = undefined;
    } else if (d.mode === 'config') {
      d.mode = 'privileged';
    } else if (d.mode === 'privileged') {
      d.mode = 'user';
    }
    return { devices, output: '', status: 'info' };
  }
  if (effLower === 'copy running-config startup-config' || effLower === 'write memory' || effLower === 'wr') {
    return { devices, output: 'Building configuration...\n[OK]', status: 'success' };
  }

  // Global Config commands
  if (effLower.startsWith('hostname ')) {
    d.hostname = effTokens[1];
    return { devices, output: '', status: 'success' };
  }
  if (effLower === 'no ip domain-lookup') {
    d.security.noIpDomainLookup = true;
    return { devices, output: '', status: 'success' };
  }
  if (effLower === 'service password-encryption') {
    d.security.servicePasswordEncryption = true;
    return { devices, output: '', status: 'success' };
  }
  if (effLower.startsWith('enable secret ')) {
    d.security.enableSecret = effTokens[2];
    return { devices, output: '', status: 'success' };
  }
  if (effLower.startsWith('banner motd ')) {
    d.security.bannerMotd = effTokens.slice(2).join(' ');
    return { devices, output: '', status: 'success' };
  }
  if (effLower.startsWith('ip domain-name ')) {
    d.security.domainName = effTokens[2];
    return { devices, output: '', status: 'success' };
  }
  if (effLower.startsWith('ip ssh version ')) {
    d.security.sshVersion = Number(effTokens[3]);
    return { devices, output: '', status: 'success' };
  }
  if (effLower.startsWith('crypto key generate rsa')) {
    const modIdx = effTokens.indexOf('modulus');
    d.security.rsaModulus = modIdx !== -1 ? Number(effTokens[modIdx + 1]) : 1024;
    return {
      devices,
      output: `% Generating ${d.security.rsaModulus} bit RSA keys, keys will be non-exportable...[OK]`,
      status: 'success',
    };
  }
  if (effLower.startsWith('username ')) {
    const username = effTokens[1];
    const privIdx = effTokens.indexOf('privilege');
    const secIdx = effTokens.indexOf('secret');
    const pwIdx = effTokens.indexOf('password');
    const privilege = privIdx !== -1 ? Number(effTokens[privIdx + 1]) : 1;
    const secret = secIdx !== -1 ? effTokens[secIdx + 1] : pwIdx !== -1 ? effTokens[pwIdx + 1] : 'cisco';
    d.security.users = d.security.users.filter((u) => u.username !== username);
    d.security.users.push({ username, privilege, secret });
    return { devices, output: '', status: 'success' };
  }
  if (effLower === 'ip routing') {
    d.ipRouting = true;
    return { devices, output: '', status: 'success' };
  }
  if (effLower.startsWith('ip default-gateway ')) {
    d.defaultGateway = effTokens[2];
    return { devices, output: '', status: 'success' };
  }

  // Firewall L4/L7 & Web Filtering (Global Config)
  if (effLower === 'firewall enable') {
    if (!d.firewall) d.firewall = { enabled: true, defaultAction: 'allow', rules: [] };
    d.firewall.enabled = true;
    return { devices, output: 'Pare-feu périmétrique L4/L7 activé.', status: 'success' };
  }
  if (effLower === 'firewall disable') {
    if (d.firewall) d.firewall.enabled = false;
    return { devices, output: 'Pare-feu désactivé.', status: 'warning' };
  }
  if (effLower === 'firewall default deny' || effLower === 'firewall default allow' || effLower === 'firewall default permit') {
    if (!d.firewall) d.firewall = { enabled: true, rules: [] };
    d.firewall.enabled = true;
    d.firewall.defaultAction = effLower.endsWith('deny') ? 'deny' : 'allow';
    return { devices, output: `Politique par défaut du pare-feu : ${d.firewall.defaultAction.toUpperCase()}.`, status: 'success' };
  }
  if (effLower.startsWith('firewall policy ')) {
    const actionRaw = effTokens[2]?.toLowerCase();
    const proto = effTokens[3]?.toLowerCase();
    const port = effTokens[4];
    if ((actionRaw === 'allow' || actionRaw === 'permit' || actionRaw === 'deny') && proto) {
      if (!d.firewall) d.firewall = { enabled: true, defaultAction: 'allow', rules: [] };
      d.firewall.enabled = true;
      const action = actionRaw === 'deny' ? 'deny' : 'allow';
      d.firewall.rules = d.firewall.rules.filter((r) => !(r.protocol === proto && (!port || r.port === port)));
      d.firewall.rules.unshift({ action, protocol: proto, port });
      return { devices, output: `Règle Firewall ajoutée : ${action.toUpperCase()} ${proto}${port ? ' ' + port : ''}.`, status: 'success' };
    }
  }
  if (effLower.startsWith('no firewall policy ')) {
    const proto = effTokens[3]?.toLowerCase();
    if (d.firewall && proto) {
      d.firewall.rules = d.firewall.rules.filter((r) => r.protocol !== proto);
      return { devices, output: `Règle Firewall supprimée pour ${proto}.`, status: 'success' };
    }
  }
  if (effLower === 'web-filter enable') {
    if (!d.firewall) d.firewall = { enabled: true, defaultAction: 'allow', rules: [] };
    if (!d.firewall.webFilterMode) d.firewall.webFilterMode = 'blacklist';
    return { devices, output: `Filtrage Web L7 activé (mode ${d.firewall.webFilterMode}).`, status: 'success' };
  }
  if (effLower === 'web-filter mode whitelist' || effLower === 'web-filter mode blacklist') {
    if (!d.firewall) d.firewall = { enabled: true, defaultAction: 'allow', rules: [] };
    d.firewall.webFilterMode = effLower.endsWith('whitelist') ? 'whitelist' : 'blacklist';
    return { devices, output: `Mode Web Filter défini sur ${d.firewall.webFilterMode}.`, status: 'success' };
  }
  if (effLower.startsWith('web-filter deny domain ') || effLower.startsWith('web-filter block ')) {
    const dom = (effLower.startsWith('web-filter deny domain ') ? effTokens[3] : effTokens[2])?.toLowerCase();
    if (dom) {
      if (!d.firewall) d.firewall = { enabled: true, defaultAction: 'allow', rules: [] };
      if (!d.firewall.webFilterMode) d.firewall.webFilterMode = 'blacklist';
      if (!d.firewall.blockedDomains) d.firewall.blockedDomains = [];
      if (!d.firewall.blockedDomains.includes(dom)) d.firewall.blockedDomains.push(dom);
      return { devices, output: `Web Filter : domaine ${dom} bloqué (HTTP/HTTPS 403).`, status: 'success' };
    }
  }
  if (effLower.startsWith('no web-filter deny domain ') || effLower.startsWith('web-filter unblock ')) {
    const dom = (effLower.startsWith('no web-filter deny domain ') ? effTokens[4] : effTokens[2])?.toLowerCase();
    if (dom && d.firewall?.blockedDomains) {
      d.firewall.blockedDomains = d.firewall.blockedDomains.filter((x) => x !== dom);
      return { devices, output: `Web Filter : blocage retiré pour ${dom}.`, status: 'success' };
    }
  }
  if (effLower.startsWith('web-filter permit domain ') || effLower.startsWith('web-filter allow ')) {
    const dom = (effLower.startsWith('web-filter permit domain ') ? effTokens[3] : effTokens[2])?.toLowerCase();
    if (dom) {
      if (!d.firewall) d.firewall = { enabled: true, defaultAction: 'allow', rules: [] };
      if (!d.firewall.webFilterMode) d.firewall.webFilterMode = 'whitelist';
      if (!d.firewall.allowedDomains) d.firewall.allowedDomains = [];
      if (!d.firewall.allowedDomains.includes(dom)) d.firewall.allowedDomains.push(dom);
      return { devices, output: `Web Filter : domaine ${dom} autorisé.`, status: 'success' };
    }
  }

  // DHCP Snooping, DAI & 802.1X NAC (Global Config)
  if (effLower === 'ip dhcp snooping') {
    d.dhcpSnoopingEnabled = true;
    return { devices, output: 'DHCP Snooping activé globalement.', status: 'success' };
  }
  if (effLower.startsWith('ip dhcp snooping vlan ')) {
    const vlans = effTokens[4]?.split(',').map(Number).filter((n) => !Number.isNaN(n)) ?? [];
    d.dhcpSnoopingEnabled = true;
    d.dhcpSnoopingVlans = Array.from(new Set([...(d.dhcpSnoopingVlans ?? []), ...vlans]));
    return { devices, output: `DHCP Snooping activé sur VLAN ${vlans.join(',')}.`, status: 'success' };
  }
  if (effLower.startsWith('ip arp inspection vlan ')) {
    const vlans = effTokens[4]?.split(',').map(Number).filter((n) => !Number.isNaN(n)) ?? [];
    d.arpInspectionVlans = Array.from(new Set([...(d.arpInspectionVlans ?? []), ...vlans]));
    return { devices, output: `Dynamic ARP Inspection (DAI) activée sur VLAN ${vlans.join(',')}.`, status: 'success' };
  }
  if (effLower === 'dot1x system-auth-control') {
    d.dot1xEnabled = true;
    return { devices, output: 'Contrôle d’accès réseau 802.1X activé.', status: 'success' };
  }

  // VLAN
  if (effLower.startsWith('vlan ')) {
    const vid = Number(effTokens[1]);
    if (!Number.isNaN(vid)) {
      if (!d.vlans[vid]) d.vlans[vid] = `VLAN${String(vid).padStart(4, '0')}`;
      d.activeVlan = vid;
      d.mode = 'config-vlan';
      return { devices, output: '', status: 'success' };
    }
  }
  if (d.mode === 'config-vlan' && effLower.startsWith('name ')) {
    if (d.activeVlan !== undefined) {
      d.vlans[d.activeVlan] = effTokens.slice(1).join('_');
      return { devices, output: '', status: 'success' };
    }
  }

  // Interface selection (single or range)
  if (effLower.startsWith('interface range ')) {
    const rangeSpec = effTokens.slice(2).join('');
    // e.g. f0/1-2 or f0/1-4
    const match = rangeSpec.match(/^([a-zA-Z]+)(\d+\/)(\d+)-(\d+)$/);
    if (match) {
      const prefix = normalizeInterfaceName(match[1]);
      const slot = match[2];
      const start = Number(match[3]);
      const end = Number(match[4]);
      const names: string[] = [];
      for (let i = start; i <= end; i++) {
        const displayName = `${prefix}${slot}${i}`;
        const key = findInterfaceKey(d, displayName);
        if (!d.interfaces[key]) {
          d.interfaces[key] = { name: displayName, shutdown: false };
        }
        names.push(key);
      }
      d.activeInterface = names.join(',');
      d.mode = 'config-if';
      return { devices, output: '', status: 'success' };
    }
  }
  if (effLower.startsWith('interface ')) {
    const rawIf = effTokens.slice(1).join('');
    const displayName = normalizeInterfaceName(rawIf);
    const key = findInterfaceKey(d, displayName);
    if (!d.interfaces[key]) {
      d.interfaces[key] = { name: displayName, shutdown: displayName.startsWith('vlan') ? false : true };
    }
    d.activeInterface = key;
    d.mode = 'config-if';
    return { devices, output: '', status: 'success' };
  }

  // Interface configuration commands
  if (d.mode === 'config-if' && d.activeInterface) {
    const targetIfaces = d.activeInterface.split(',').map((n) => d.interfaces[n]).filter(Boolean);
    if (effLower === 'no shutdown' || effLower === 'no shut') {
      targetIfaces.forEach((i) => (i.shutdown = false));
      return {
        devices,
        output: targetIfaces.map((i) => `%LINK-3-UPDOWN: Interface ${i.name}, changed state to up`).join('\n'),
        status: 'success',
      };
    }
    if (effLower === 'shutdown' || effLower === 'shut') {
      targetIfaces.forEach((i) => (i.shutdown = true));
      return { devices, output: `%LINK-5-CHANGED: Interface ${d.activeInterface}, changed state to administratively down`, status: 'warning' };
    }
    if (effLower.startsWith('description ')) {
      const desc = effTokens.slice(1).join(' ');
      targetIfaces.forEach((i) => (i.description = desc));
      return { devices, output: '', status: 'success' };
    }
    if (effLower.startsWith('ip address ')) {
      const ip = effTokens[2];
      const mask = effTokens[3];
      targetIfaces.forEach((i) => {
        i.ip = ip;
        i.mask = mask;
      });
      return { devices, output: '', status: 'success' };
    }
    if (effLower.startsWith('encapsulation dot1q ')) {
      const vid = Number(effTokens[2]);
      targetIfaces.forEach((i) => (i.encapsulationDot1Q = vid));
      return { devices, output: '', status: 'success' };
    }
    if (effLower === 'switchport mode access') {
      targetIfaces.forEach((i) => (i.switchportMode = 'access'));
      return { devices, output: '', status: 'success' };
    }
    if (effLower === 'switchport mode trunk') {
      targetIfaces.forEach((i) => {
        i.switchportMode = 'trunk';
        if (!i.trunkNativeVlan) i.trunkNativeVlan = 1;
      });
      return { devices, output: '', status: 'success' };
    }
    if (effLower.startsWith('switchport access vlan ')) {
      const vid = Number(effTokens[3]);
      targetIfaces.forEach((i) => {
        i.switchportMode = 'access';
        i.accessVlan = vid;
      });
      return { devices, output: '', status: 'success' };
    }
    if (effLower.startsWith('switchport trunk allowed vlan ')) {
      const rawList = effTokens[4] === 'add' ? effTokens[5] : effTokens[4];
      const vlans = rawList.split(',').map(Number).filter((n) => !Number.isNaN(n));
      targetIfaces.forEach((i) => {
        if (effTokens[4] === 'add' && i.trunkAllowedVlans) {
          i.trunkAllowedVlans = Array.from(new Set([...i.trunkAllowedVlans, ...vlans]));
        } else {
          i.trunkAllowedVlans = vlans;
        }
      });
      return { devices, output: '', status: 'success' };
    }
    if (effLower.startsWith('switchport trunk native vlan ')) {
      const vid = Number(effTokens[4]);
      targetIfaces.forEach((i) => (i.trunkNativeVlan = vid));
      return { devices, output: '', status: 'success' };
    }
    if (effLower.startsWith('ip helper-address ')) {
      const addr = effTokens[2];
      targetIfaces.forEach((i) => (i.helperAddress = addr));
      return { devices, output: '', status: 'success' };
    }
    if (effLower === 'ip nat inside') {
      targetIfaces.forEach((i) => (i.natDirection = 'inside'));
      return { devices, output: '', status: 'success' };
    }
    if (effLower === 'ip nat outside') {
      targetIfaces.forEach((i) => (i.natDirection = 'outside'));
      return { devices, output: '', status: 'success' };
    }
    if (effLower === 'no ip nat inside' || effLower === 'no ip nat outside') {
      targetIfaces.forEach((i) => (i.natDirection = undefined));
      return { devices, output: '', status: 'success' };
    }
    if (effLower.startsWith('ip access-group ')) {
      const aclId = effTokens[2];
      const dir = effTokens[3];
      targetIfaces.forEach((i) => {
        if (dir === 'in') i.accessGroupIn = aclId;
        if (dir === 'out') i.accessGroupOut = aclId;
      });
      return { devices, output: '', status: 'success' };
    }
    if (effLower.startsWith('no ip access-group ')) {
      const dir = effTokens[4];
      targetIfaces.forEach((i) => {
        if (dir === 'in') i.accessGroupIn = undefined;
        if (dir === 'out') i.accessGroupOut = undefined;
      });
      return { devices, output: '', status: 'success' };
    }
    if (effLower === 'switchport port-security') {
      targetIfaces.forEach((i) => (i.portSecurity = true));
      return { devices, output: '', status: 'success' };
    }
    if (effLower.startsWith('switchport port-security maximum ')) {
      const max = Number(effTokens[3]);
      targetIfaces.forEach((i) => (i.portSecurityMax = max));
      return { devices, output: '', status: 'success' };
    }
    if (effLower === 'switchport port-security mac-address sticky') {
      targetIfaces.forEach((i) => (i.portSecuritySticky = true));
      return { devices, output: '', status: 'success' };
    }
    if (effLower === 'spanning-tree portfast') {
      targetIfaces.forEach((i) => (i.portfast = true));
      return { devices, output: '', status: 'success' };
    }
    if (effLower === 'spanning-tree bpduguard enable') {
      targetIfaces.forEach((i) => (i.bpduguard = true));
      return { devices, output: '', status: 'success' };
    }
    if (effLower === 'ip dhcp snooping trust') {
      targetIfaces.forEach((i) => (i.dhcpSnoopingTrust = true));
      return { devices, output: 'Port marqué TRUSTED pour DHCP Snooping.', status: 'success' };
    }
    if (effLower === 'no ip dhcp snooping trust') {
      targetIfaces.forEach((i) => (i.dhcpSnoopingTrust = false));
      return { devices, output: 'Port marqué UNTRUSTED pour DHCP Snooping.', status: 'success' };
    }
    if (effLower === 'ip arp inspection trust') {
      targetIfaces.forEach((i) => (i.arpInspectionTrust = true));
      return { devices, output: 'Port marqué TRUSTED pour DAI.', status: 'success' };
    }
    if (effLower.startsWith('authentication port-control ')) {
      const mode = effTokens[2] as 'auto' | 'force-authorized' | 'force-unauthorized';
      if (['auto', 'force-authorized', 'force-unauthorized'].includes(mode)) {
        targetIfaces.forEach((i) => (i.dot1xAuthControl = mode));
        return { devices, output: `802.1X port-control configuré sur ${mode}.`, status: 'success' };
      }
    }
    if (effLower === 'nac authorize') {
      targetIfaces.forEach((i) => {
        i.nacStatus = 'authorized';
        i.nacQuarantineVlan = undefined;
      });
      return { devices, output: 'Port autorisé par le contrôleur NAC.', status: 'success' };
    }
    if (effLower === 'nac block') {
      targetIfaces.forEach((i) => (i.nacStatus = 'blocked'));
      return { devices, output: 'Port bloqué par le contrôleur NAC.', status: 'warning' };
    }
    if (effLower.startsWith('nac quarantine vlan ')) {
      const vid = Number(effTokens[3]);
      if (!Number.isNaN(vid)) {
        targetIfaces.forEach((i) => {
          i.nacStatus = 'quarantine';
          i.nacQuarantineVlan = vid;
        });
        return { devices, output: `Port isolé en quarantaine NAC (VLAN ${vid}).`, status: 'warning' };
      }
    }
  }

  // Static route
  if (effLower.startsWith('ip route ')) {
    const network = effTokens[2];
    const mask = effTokens[3];
    const nextHop = effTokens[4];
    const distance = effTokens[5] ? Number(effTokens[5]) : undefined;
    d.staticRoutes = d.staticRoutes.filter((r) => !(r.network === network && r.mask === mask && r.nextHop === nextHop));
    d.staticRoutes.push({ network, mask, nextHop, distance });
    return { devices, output: '', status: 'success' };
  }
  if (effLower.startsWith('no ip route ')) {
    const network = effTokens[3];
    const mask = effTokens[4];
    d.staticRoutes = d.staticRoutes.filter((r) => !(r.network === network && r.mask === mask));
    return { devices, output: '', status: 'success' };
  }

  // OSPF
  if (effLower.startsWith('router ospf ')) {
    const pid = Number(effTokens[2]);
    if (!d.ospf) d.ospf = { processId: pid, networks: [], passiveInterfaces: [] };
    d.ospf.processId = pid;
    d.mode = 'config-router';
    return { devices, output: '', status: 'success' };
  }
  if (d.mode === 'config-router' && d.ospf) {
    if (effLower.startsWith('router-id ')) {
      d.ospf.routerId = effTokens[1];
      return { devices, output: '', status: 'success' };
    }
    if (effLower.startsWith('network ')) {
      const network = effTokens[1];
      const wildcard = effTokens[2];
      const area = Number(effTokens[4]);
      d.ospf.networks = d.ospf.networks.filter((n) => n.network !== network);
      d.ospf.networks.push({ network, wildcard, area });
      return { devices, output: '', status: 'success' };
    }
    if (effLower.startsWith('no network ')) {
      const network = effTokens[2];
      d.ospf.networks = d.ospf.networks.filter((n) => n.network !== network);
      return { devices, output: '', status: 'success' };
    }
    if (effLower.startsWith('passive-interface ')) {
      const pIf = normalizeInterfaceName(effTokens[1]);
      if (!d.ospf.passiveInterfaces.includes(pIf)) {
        d.ospf.passiveInterfaces.push(pIf);
      }
      return { devices, output: '', status: 'success' };
    }
    if (effLower.startsWith('no passive-interface ')) {
      const targetIf = normalizeInterfaceName(effTokens[2]);
      const targetKey = findInterfaceKey(d, targetIf);
      d.ospf.passiveInterfaces = d.ospf.passiveInterfaces.filter(
        (p) => p.toLowerCase() !== targetIf.toLowerCase() && p.toLowerCase() !== targetKey.toLowerCase()
      );
      return { devices, output: '', status: 'success' };
    }
    if (effLower === 'default-information originate') {
      d.ospf.defaultOriginate = true;
      return { devices, output: '', status: 'success' };
    }
  }

  // DHCP
  if (effLower.startsWith('ip dhcp excluded-address ')) {
    d.dhcpExcluded.push({ start: effTokens[3], end: effTokens[4] });
    return { devices, output: '', status: 'success' };
  }
  if (effLower.startsWith('ip dhcp pool ')) {
    const name = effTokens[3];
    if (!d.dhcpPools[name]) d.dhcpPools[name] = { name };
    d.activeDhcpPool = name;
    d.mode = 'config-dhcp';
    return { devices, output: '', status: 'success' };
  }
  if (d.mode === 'config-dhcp' && d.activeDhcpPool) {
    const pool = d.dhcpPools[d.activeDhcpPool];
    if (effLower.startsWith('network ')) {
      pool.network = effTokens[1];
      pool.mask = effTokens[2];
      return { devices, output: '', status: 'success' };
    }
    if (effLower.startsWith('default-router ')) {
      pool.defaultRouter = effTokens[1];
      return { devices, output: '', status: 'success' };
    }
    if (effLower.startsWith('dns-server ')) {
      pool.dnsServer = effTokens[1];
      return { devices, output: '', status: 'success' };
    }
  }

  // ACL
  if (effLower.startsWith('access-list ')) {
    const id = effTokens[1];
    const action = effTokens[2] as 'permit' | 'deny';
    const numId = Number(id);
    if (numId >= 1 && numId <= 99) {
      const src = effTokens[3];
      const wild = effTokens[4];
      d.acls.push({ id, type: 'standard', action, source: src, sourceWildcard: wild });
    } else {
      const protocol = effTokens[3];
      const eqIdx = effTokens.indexOf('eq');
      const eqPort = eqIdx !== -1 ? effTokens[eqIdx + 1] : undefined;
      let idx = 4;
      let src = effTokens[idx++];
      let srcWild: string | undefined;
      if (src === 'host') {
        src = effTokens[idx++];
        srcWild = '0.0.0.0';
      } else if (src !== 'any') {
        srcWild = effTokens[idx++];
      }
      let dst = effTokens[idx++] ?? 'any';
      let dstWild: string | undefined;
      if (dst === 'host') {
        dst = effTokens[idx++];
        dstWild = '0.0.0.0';
      } else if (dst && dst !== 'any' && dst !== 'eq') {
        dstWild = effTokens[idx++];
      } else if (dst === 'eq') {
        dst = 'any';
      }
      d.acls.push({
        id,
        type: 'extended',
        action,
        protocol,
        source: src,
        sourceWildcard: srcWild,
        destination: dst,
        destWildcard: dstWild,
        eqPort,
      });
    }
    return { devices, output: '', status: 'success' };
  }
  if (effLower.startsWith('no access-list ')) {
    const id = effTokens[2];
    d.acls = d.acls.filter((a) => a.id !== id);
    return { devices, output: '', status: 'success' };
  }
  if (effLower.startsWith('ip access-list extended ')) {
    const name = effTokens[3];
    d.activeAcl = name;
    d.mode = 'config-acl';
    return { devices, output: '', status: 'success' };
  }
  if (d.mode === 'config-acl' && d.activeAcl) {
    const action = effTokens[0] as 'permit' | 'deny';
    if (action === 'permit' || action === 'deny') {
      const protocol = effTokens[1];
      const eqIdx = effTokens.indexOf('eq');
      const eqPort = eqIdx !== -1 ? effTokens[eqIdx + 1] : undefined;
      let idx = 2;
      let src = effTokens[idx++];
      let srcWild: string | undefined;
      if (src === 'host') {
        src = effTokens[idx++];
        srcWild = '0.0.0.0';
      } else if (src !== 'any') {
        srcWild = effTokens[idx++];
      }
      let dst = effTokens[idx++] ?? 'any';
      let dstWild: string | undefined;
      if (dst === 'host') {
        dst = effTokens[idx++];
        dstWild = '0.0.0.0';
      } else if (dst !== 'any') {
        dstWild = effTokens[idx++];
      }
      d.acls.push({
        id: d.activeAcl,
        type: 'extended',
        action,
        protocol,
        source: src,
        sourceWildcard: srcWild,
        destination: dst,
        destWildcard: dstWild,
        eqPort,
      });
      return { devices, output: '', status: 'success' };
    }
  }

  // NAT
  if (effLower.startsWith('ip nat inside source list ')) {
    const aclId = effTokens[5];
    const iface = normalizeInterfaceName(effTokens[7]);
    d.natRules.push({ type: 'overload', aclId, outsideInterface: iface });
    return { devices, output: '', status: 'success' };
  }
  if (effLower.startsWith('no ip nat inside source')) {
    d.natRules = [];
    return { devices, output: '', status: 'success' };
  }
  if (effLower.startsWith('ip nat inside source static ')) {
    d.natRules.push({ type: 'static', localIp: effTokens[5], globalIp: effTokens[6] });
    return { devices, output: '', status: 'success' };
  }

  // Lines
  if (effLower.startsWith('line ')) {
    d.mode = 'config-line';
    return { devices, output: '', status: 'info' };
  }
  if (d.mode === 'config-line') {
    if (effLower.startsWith('transport input ')) {
      d.security.vtyTransportInput = effTokens.slice(2);
      return { devices, output: '', status: 'success' };
    }
    if (effLower === 'login local') {
      d.security.vtyLoginLocal = true;
      return { devices, output: '', status: 'success' };
    }
    if (effLower === 'logging synchronous') {
      d.security.consoleLoggingSync = true;
      return { devices, output: '', status: 'success' };
    }
    if (effLower === 'login' || effLower.startsWith('password ')) {
      return { devices, output: '', status: 'success' };
    }
  }

  return {
    devices,
    output: `% Invalid input detected at '^' marker (${effectiveCmd})`,
    status: 'error',
  };
}

export type TrafficProtocol = 'icmp' | 'http' | 'https' | 'dns' | 'ssh' | 'telnet' | 'ftp';

export function resolveDnsDetails(
  hostOrIp: string,
  devices: Record<string, DeviceState>
): { ip?: string; blockedByDnsFilter?: boolean; dnsServerHostname?: string } {
  if (/^\d+\.\d+\.\d+\.\d+$/.test(hostOrIp)) return { ip: hostOrIp };
  const targetLower = hostOrIp.toLowerCase();

  for (const dev of Object.values(devices)) {
    if (
      dev.linux?.dnsFilterEnabled &&
      dev.linux.blockedDnsDomains?.some((dom) => dom.toLowerCase() === targetLower)
    ) {
      return { blockedByDnsFilter: true, dnsServerHostname: dev.hostname };
    }
  }

  for (const dev of Object.values(devices)) {
    if (dev.linux?.dnsRecords) {
      const exact = dev.linux.dnsRecords[hostOrIp];
      if (exact) return { ip: exact, dnsServerHostname: dev.hostname };
      const ciKey = Object.keys(dev.linux.dnsRecords).find((k) => k.toLowerCase() === targetLower);
      if (ciKey) return { ip: dev.linux.dnsRecords[ciKey], dnsServerHostname: dev.hostname };
    }
  }

  // Fallback match by device hostname
  const match = Object.values(devices).find(
    (d) => d.hostname.toLowerCase() === targetLower || d.id.toLowerCase() === targetLower
  );
  if (match) {
    const firstIp = Object.values(match.interfaces).find((i) => i.ip)?.ip;
    return { ip: firstIp };
  }
  return {};
}

export function resolveDnsName(hostOrIp: string, devices: Record<string, DeviceState>): string | undefined {
  const res = resolveDnsDetails(hostOrIp, devices);
  return res.blockedByDnsFilter ? undefined : res.ip;
}

function protocolMatchesPortOrName(protoRule: string, portRule: string | undefined, protocol: TrafficProtocol): boolean {
  const p = protoRule.toLowerCase();
  const pt = portRule?.toLowerCase();
  if (p === protocol) return true;
  if (p === 'www' && protocol === 'http') return true;
  if (pt === '80' || pt === 'www') return protocol === 'http';
  if (pt === '443' || pt === 'https') return protocol === 'https';
  if (pt === '22' || pt === 'ssh') return protocol === 'ssh';
  if (pt === '23' || pt === 'telnet') return protocol === 'telnet';
  if (pt === '21' || pt === 'ftp') return protocol === 'ftp';
  if (pt === '53' || pt === 'domain') return protocol === 'dns';
  if (!pt && p === 'tcp' && ['http', 'https', 'ssh', 'telnet', 'ftp'].includes(protocol)) return true;
  if (!pt && p === 'udp' && protocol === 'dns') return true;
  if (!pt && (p === 'ip' || p === 'all')) return true;
  return false;
}

function evaluateFirewallAndWebFilter(
  dev: DeviceState,
  targetHost: string,
  protocol: TrafficProtocol
): { allowed: boolean; reason?: string } {
  const fw = dev.firewall;
  if (!fw) return { allowed: true };

  // 1. L7 Web Filtering check for HTTP / HTTPS traffic
  if ((protocol === 'http' || protocol === 'https') && fw.webFilterMode) {
    const hostLower = targetHost.toLowerCase();
    if (fw.webFilterMode === 'blacklist') {
      if (fw.blockedDomains?.some((dom) => dom.toLowerCase() === hostLower)) {
        return {
          allowed: false,
          reason: `403 Forbidden — Domaine "${targetHost}" bloqué par le Web Filter de ${dev.hostname}.`,
        };
      }
    } else if (fw.webFilterMode === 'whitelist') {
      if (!fw.allowedDomains?.some((dom) => dom.toLowerCase() === hostLower)) {
        return {
          allowed: false,
          reason: `403 Forbidden — Domaine "${targetHost}" non autorisé (Whitelist Web Filter) sur ${dev.hostname}.`,
        };
      }
    }
  }

  // 2. L4/L7 Stateful Firewall Policy check
  if (fw.enabled) {
    for (const rule of fw.rules) {
      if (protocolMatchesPortOrName(rule.protocol, rule.port, protocol)) {
        if (rule.action === 'deny') {
          return {
            allowed: false,
            reason: `Bloqué par Firewall L4 sur ${dev.hostname} (${protocol.toUpperCase()} refusé).`,
          };
        }
        return { allowed: true };
      }
    }
    if (fw.defaultAction === 'deny') {
      return {
        allowed: false,
        reason: `Bloqué par politique par défaut DENY du Firewall sur ${dev.hostname} (${protocol.toUpperCase()} non autorisé).`,
      };
    }
  }

  return { allowed: true };
}

function evaluateAcl(
  aclId: string,
  acls: AclRuleState[],
  srcIp: string,
  dstIp: string,
  protocol: TrafficProtocol
): boolean {
  const rules = acls.filter((a) => a.id === aclId);
  if (!rules.length) return true;
  for (const rule of rules) {
    const srcMatch =
      rule.source === 'any' ||
      (rule.sourceWildcard
        ? ipMatchesWildcard(srcIp, rule.source, rule.sourceWildcard)
        : rule.source === srcIp);

    let dstMatch = true;
    if (rule.type === 'extended') {
      dstMatch =
        !rule.destination ||
        rule.destination === 'any' ||
        (rule.destWildcard
          ? ipMatchesWildcard(dstIp, rule.destination, rule.destWildcard)
          : rule.destination === dstIp);
    }

    let protoMatch = true;
    if (rule.type === 'extended' && rule.protocol && rule.protocol !== 'ip') {
      if (rule.protocol === 'icmp' && protocol !== 'icmp') protoMatch = false;
      if (rule.protocol === 'tcp' && !['http', 'https', 'ssh', 'telnet', 'ftp'].includes(protocol)) protoMatch = false;
      if (rule.protocol === 'udp' && protocol !== 'dns') protoMatch = false;
      if (rule.eqPort) {
        if (!protocolMatchesPortOrName(rule.protocol, rule.eqPort, protocol)) protoMatch = false;
      }
    }

    if (srcMatch && dstMatch && protoMatch) {
      return rule.action === 'permit';
    }
  }
  // Implicit deny all at end of ACL
  return false;
}

function findNextHopInterface(
  router: DeviceState,
  destIp: string,
  devices: Record<string, DeviceState>,
  links: NetworkLink[]
): { outIface?: InterfaceState; nextHopIp?: string; reason?: string } {
  // 1. Check directly connected interfaces
  for (const iface of Object.values(router.interfaces)) {
    if (!iface.shutdown && iface.ip && iface.mask && isSameSubnet(destIp, iface.ip, iface.mask)) {
      return { outIface: iface };
    }
  }

  // 2. Check static routes (longest prefix match, then lowest administrative distance, verifying reachable next-hop)
  const matchingStatic = router.staticRoutes
    .filter((r) => ipMatchesNetworkMask(destIp, r.network, r.mask))
    .sort((a, b) => {
      const maskDiff = ipToInt(b.mask) - ipToInt(a.mask);
      if (maskDiff !== 0) return maskDiff;
      return (a.distance ?? 1) - (b.distance ?? 1);
    });

  if (matchingStatic.length > 0) {
    for (const candidate of matchingStatic) {
      const directKey = findInterfaceKey(router, candidate.nextHop);
      const directIf = router.interfaces[directKey];
      if (directIf && !directIf.shutdown) {
        return { outIface: directIf, nextHopIp: candidate.nextHop };
      }
      for (const iface of Object.values(router.interfaces)) {
        if (!iface.shutdown && iface.ip && iface.mask && isSameSubnet(candidate.nextHop, iface.ip, iface.mask)) {
          // Verify link & peer interface are also up when checking floating failover
          const linkMatch = links.find(
            (l) =>
              (l.fromDevice === router.id && l.fromInterface === findInterfaceKey(router, iface.name)) ||
              (l.toDevice === router.id && l.toInterface === findInterfaceKey(router, iface.name))
          );
          if (linkMatch && matchingStatic.length > 1) {
            const peerId = linkMatch.fromDevice === router.id ? linkMatch.toDevice : linkMatch.fromDevice;
            const peerIfKey = linkMatch.fromDevice === router.id ? linkMatch.toInterface : linkMatch.fromInterface;
            const peerIf = devices[peerId]?.interfaces[peerIfKey];
            if (peerIf?.shutdown) continue;
          }
          return { outIface: iface, nextHopIp: candidate.nextHop };
        }
      }
    }
    const best = matchingStatic[0];
    return { reason: `Route statique vers ${best.network} présente sur ${router.hostname}, mais next-hop ${best.nextHop} injoignable.` };
  }

  // 3. Check OSPF neighbors via full N-hop BFS
  if (router.ospf) {
    const visited = new Set<string>([router.id]);
    const queue: Array<{ devId: string; firstHopIf: string }> = [];
    getOspfNeighborsWithId(router, devices, links).forEach((n) => {
      visited.add(n.peerId);
      queue.push({ devId: n.peerId, firstHopIf: n.iface });
    });

    while (queue.length > 0) {
      const curr = queue.shift()!;
      const peer = devices[curr.devId];
      if (!peer) continue;
      const peerHasDest = Object.values(peer.interfaces).some(
        (pi) =>
          !pi.shutdown &&
          pi.ip &&
          pi.mask &&
          isSameSubnet(destIp, pi.ip, pi.mask) &&
          peer.ospf?.networks.some((n) => ipMatchesWildcard(pi.ip!, n.network, n.wildcard))
      );
      if (peerHasDest) {
        return { outIface: router.interfaces[findInterfaceKey(router, curr.firstHopIf)] };
      }
      getOspfNeighborsWithId(peer, devices, links).forEach((pn) => {
        if (!visited.has(pn.peerId)) {
          visited.add(pn.peerId);
          queue.push({ devId: pn.peerId, firstHopIf: curr.firstHopIf });
        }
      });
    }
  }

  return { reason: `Aucune route vers ${destIp} dans la table de routage de ${router.hostname}.` };
}

export function simulatePing(
  fromDeviceId: string,
  target: string,
  devices: Record<string, DeviceState>,
  links: NetworkLink[],
  protocol: TrafficProtocol = 'icmp'
): PingResult {
  const srcDevice = devices[fromDeviceId];
  const hops: HopTrace[] = [];

  if (!srcDevice) {
    return {
      success: false,
      fromDeviceId,
      target,
      hops,
      rttMs: [],
      summary: 'Équipement source introuvable.',
    };
  }

  const dnsDetails = resolveDnsDetails(target, devices);
  if (dnsDetails.blockedByDnsFilter) {
    return {
      success: false,
      fromDeviceId,
      target,
      hops: [
        {
          deviceId: srcDevice.id,
          deviceLabel: dnsDetails.dnsServerHostname ?? 'DNS-Filter',
          action: `DNS Filter Sinkhole (0.0.0.0) sur ${target}`,
          ok: false,
        },
      ],
      rttMs: [],
      summary: `Domaine "${target}" bloqué par le DNS Filter (${dnsDetails.dnsServerHostname ?? 'DNS-Filter'} -> 0.0.0.0).`,
    };
  }

  const resolvedIp = dnsDetails.ip;
  if (!resolvedIp) {
    return {
      success: false,
      fromDeviceId,
      target,
      hops,
      rttMs: [],
      summary: `Impossible de résoudre "${target}" (vérifiez le serveur DNS ou l'adresse IP).`,
    };
  }

  const srcIf = Object.values(srcDevice.interfaces).find((i) => i.ip && !i.shutdown);
  if (!srcIf || !srcIf.ip || !srcIf.mask) {
    return {
      success: false,
      fromDeviceId,
      target,
      resolvedIp,
      hops: [{ deviceId: srcDevice.id, deviceLabel: srcDevice.hostname, action: 'Interface source down ou sans IP', ok: false }],
      rttMs: [],
      summary: `${srcDevice.hostname} n'a pas d'interface active avec une adresse IP.`,
    };
  }

  // Find destination device owning resolvedIp
  const dstDevice = Object.values(devices).find((d) =>
    Object.values(d.interfaces).some((i) => i.ip === resolvedIp && !i.shutdown)
  );
  if (!dstDevice) {
    return {
      success: false,
      fromDeviceId,
      target,
      resolvedIp,
      hops: [{ deviceId: srcDevice.id, deviceLabel: srcDevice.hostname, action: `Envoi vers ${resolvedIp}`, ok: false }],
      rttMs: [],
      summary: `Destination ${resolvedIp} injoignable (interface éteinte ou inexistante).`,
    };
  }

  if (dstDevice.id === srcDevice.id) {
    return {
      success: true,
      fromDeviceId,
      target,
      resolvedIp,
      hops: [{ deviceId: srcDevice.id, deviceLabel: srcDevice.hostname, action: 'Loopback local OK', ok: true }],
      rttMs: [0.4, 0.3, 0.3, 0.4],
      summary: `Succès local vers ${resolvedIp}.`,
    };
  }

  const sameSubnet = isSameSubnet(srcIf.ip, resolvedIp, srcIf.mask);
  if (!sameSubnet && (srcDevice.type === 'pc' || srcDevice.type === 'server') && !srcDevice.defaultGateway) {
    return {
      success: false,
      fromDeviceId,
      target,
      resolvedIp,
      hops: [{ deviceId: srcDevice.id, deviceLabel: srcDevice.hostname, action: 'Pas de passerelle par défaut', ok: false }],
      rttMs: [],
      summary: `${srcDevice.hostname} tente de joindre un autre sous-réseau (${resolvedIp}) mais n'a aucune passerelle par défaut.`,
    };
  }

  // Traverse topology graph (BFS tracking (deviceId, vlan) so ROAS hairpinning works)
  interface QueueNode {
    deviceId: string;
    vlan: number;
    visited: string[];
    pathHops: HopTrace[];
  }

  const queue: QueueNode[] = [
    {
      deviceId: srcDevice.id,
      vlan: 1,
      visited: [`${srcDevice.id}:1`],
      pathHops: [
        {
          deviceId: srcDevice.id,
          deviceLabel: srcDevice.hostname,
          interfaceOut: srcIf.name,
          action: `Émission paquet ${srcIf.ip} -> ${resolvedIp}`,
          ok: true,
        },
      ],
    },
  ];

  let lastFailureReason = `Délai d'attente dépassé vers ${resolvedIp}.`;

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr.pathHops.length > 24) continue;
    const currDev = devices[curr.deviceId];

    // Check if current device IS destination
    if (currDev.id === dstDevice.id) {
      if (dstDevice.type === 'server' && protocol !== 'icmp') {
        const fwRules = dstDevice.linux?.firewallRules ?? [];
        const ufwOn = Boolean(dstDevice.linux?.ufwEnabled);

        const isPortExplicitlyDenied = (portStr: string, alias: string) =>
          fwRules.some(
            (r) =>
              r.toLowerCase().startsWith('deny ') &&
              (r.includes(portStr) || r.toLowerCase().includes(alias))
          );
        const isPortAllowed = (portStr: string, alias: string) =>
          fwRules.some(
            (r) =>
              !r.toLowerCase().startsWith('deny ') &&
              (r.includes(portStr) || r.toLowerCase().includes(alias))
          );

        if (protocol === 'http') {
          if (!dstDevice.linux?.httpActive) {
            return {
              success: false,
              fromDeviceId,
              target,
              resolvedIp,
              hops: [
                ...curr.pathHops,
                { deviceId: dstDevice.id, deviceLabel: dstDevice.hostname, action: 'Port 80 fermé (nginx arrêté)', ok: false },
              ],
              rttMs: [],
              summary: `Connexion refusée sur ${dstDevice.hostname} : service HTTP arrêté.`,
            };
          }
          if (isPortExplicitlyDenied('80', 'http') || (ufwOn && !isPortAllowed('80', 'http'))) {
            return {
              success: false,
              fromDeviceId,
              target,
              resolvedIp,
              hops: [
                ...curr.pathHops,
                { deviceId: dstDevice.id, deviceLabel: dstDevice.hostname, action: 'Bloqué par UFW (port 80/tcp fermé)', ok: false },
              ],
              rttMs: [],
              summary: `Pare-feu UFW bloque le port 80 sur ${dstDevice.hostname} (exécutez ufw allow 80/tcp).`,
            };
          }
        } else if (protocol === 'https') {
          if (!dstDevice.linux?.httpsActive) {
            return {
              success: false,
              fromDeviceId,
              target,
              resolvedIp,
              hops: [
                ...curr.pathHops,
                { deviceId: dstDevice.id, deviceLabel: dstDevice.hostname, action: 'Port 443 fermé (TLS/HTTPS arrêté)', ok: false },
              ],
              rttMs: [],
              summary: `Connexion refusée sur ${dstDevice.hostname} : service HTTPS (443/tcp) arrêté.`,
            };
          }
          if (isPortExplicitlyDenied('443', 'https') || (ufwOn && !isPortAllowed('443', 'https'))) {
            return {
              success: false,
              fromDeviceId,
              target,
              resolvedIp,
              hops: [
                ...curr.pathHops,
                { deviceId: dstDevice.id, deviceLabel: dstDevice.hostname, action: 'Bloqué par UFW (port 443/tcp fermé)', ok: false },
              ],
              rttMs: [],
              summary: `Pare-feu UFW bloque le port 443 sur ${dstDevice.hostname}.`,
            };
          }
        } else if (protocol === 'ssh') {
          if (!dstDevice.linux?.sshActive) {
            return {
              success: false,
              fromDeviceId,
              target,
              resolvedIp,
              hops: [
                ...curr.pathHops,
                { deviceId: dstDevice.id, deviceLabel: dstDevice.hostname, action: 'Port 22 fermé (sshd arrêté)', ok: false },
              ],
              rttMs: [],
              summary: `Connexion SSH refusée sur ${dstDevice.hostname} : service sshd arrêté.`,
            };
          }
          if (isPortExplicitlyDenied('22', 'ssh') || (ufwOn && !isPortAllowed('22', 'ssh'))) {
            return {
              success: false,
              fromDeviceId,
              target,
              resolvedIp,
              hops: [
                ...curr.pathHops,
                { deviceId: dstDevice.id, deviceLabel: dstDevice.hostname, action: 'Bloqué par UFW (port 22/tcp fermé)', ok: false },
              ],
              rttMs: [],
              summary: `Pare-feu UFW bloque SSH (22/tcp) sur ${dstDevice.hostname}.`,
            };
          }
        } else if (protocol === 'telnet') {
          if (isPortExplicitlyDenied('23', 'telnet') || (ufwOn && !isPortAllowed('23', 'telnet'))) {
            return {
              success: false,
              fromDeviceId,
              target,
              resolvedIp,
              hops: [
                ...curr.pathHops,
                { deviceId: dstDevice.id, deviceLabel: dstDevice.hostname, action: 'Telnet bloqué par UFW (23/tcp)', ok: false },
              ],
              rttMs: [],
              summary: `Pare-feu UFW bloque Telnet (23/tcp) sur ${dstDevice.hostname}.`,
            };
          }
        } else if (protocol === 'ftp') {
          if (isPortExplicitlyDenied('21', 'ftp') || (ufwOn && !isPortAllowed('21', 'ftp'))) {
            return {
              success: false,
              fromDeviceId,
              target,
              resolvedIp,
              hops: [
                ...curr.pathHops,
                { deviceId: dstDevice.id, deviceLabel: dstDevice.hostname, action: 'FTP bloqué par UFW (21/tcp)', ok: false },
              ],
              rttMs: [],
              summary: `Pare-feu UFW bloque FTP (21/tcp) sur ${dstDevice.hostname}.`,
            };
          }
        }
      }
      return {
        success: true,
        fromDeviceId,
        target,
        resolvedIp,
        hops: curr.pathHops,
        rttMs: [1.2, 0.9, 1.1, 1.0],
        summary: `Succès : 4/4 paquets reçus de ${resolvedIp} (${curr.pathHops.length} saut(s)).`,
      };
    }

    // Perimeter Firewall & L7 Web Filtering check on active router/L3 gateway
    if (currDev.type === 'router' || currDev.type === 'switch') {
      const fwCheck = evaluateFirewallAndWebFilter(currDev, target, protocol);
      if (!fwCheck.allowed) {
        lastFailureReason = fwCheck.reason ?? `Bloqué par pare-feu sur ${currDev.hostname}.`;
        continue;
      }
    }

    // Determine outgoing links from currDev
    const devLinks = links.filter((l) => l.fromDevice === currDev.id || l.toDevice === currDev.id);

    // If currDev is router or L3 switch performing routing
    let forcedOutIfName: string | undefined;
    let routedSviVlan: number | undefined;
    if (currDev.type === 'router' || (currDev.type === 'switch' && currDev.ipRouting)) {
      const routeDecision = findNextHopInterface(currDev, resolvedIp, devices, links);
      if (routeDecision.outIface) {
        if (currDev.type === 'switch' && routeDecision.outIface.name.toLowerCase().startsWith('vlan')) {
          const targetVid = Number(routeDecision.outIface.name.replace(/^vlan/i, ''));
          if (!Number.isNaN(targetVid)) {
            routedSviVlan = targetVid;
          }
          if (
            routeDecision.outIface.accessGroupOut &&
            !evaluateAcl(routeDecision.outIface.accessGroupOut, currDev.acls, srcIf.ip, resolvedIp, protocol)
          ) {
            lastFailureReason = `Paquet bloqué par ACL ${routeDecision.outIface.accessGroupOut} (out) sur ${currDev.hostname} ${routeDecision.outIface.name}.`;
            continue;
          }
        } else {
          // Strip subinterface dot for physical link lookup (e.g., g0/0.10 -> g0/0)
          forcedOutIfName = routeDecision.outIface.name.split('.')[0];
          if (
            routeDecision.outIface.accessGroupOut &&
            !evaluateAcl(routeDecision.outIface.accessGroupOut, currDev.acls, srcIf.ip, resolvedIp, protocol)
          ) {
            lastFailureReason = `Paquet bloqué par ACL ${routeDecision.outIface.accessGroupOut} (out) sur ${currDev.hostname} ${routeDecision.outIface.name}.`;
            continue;
          }
        }
      } else if (currDev.type === 'router') {
        lastFailureReason = routeDecision.reason ?? lastFailureReason;
        continue;
      }
    }

    for (const link of devLinks) {
      const myIfName = link.fromDevice === currDev.id ? link.fromInterface : link.toInterface;
      const peerId = link.fromDevice === currDev.id ? link.toDevice : link.fromDevice;
      const peerIfName = link.fromDevice === currDev.id ? link.toInterface : link.fromInterface;

      const myIf = currDev.interfaces[myIfName];
      const peerDev = devices[peerId];
      const peerIf = peerDev.interfaces[peerIfName];

      if (!myIf || !peerIf) continue;
      if (forcedOutIfName && myIf.name.toLowerCase() !== forcedOutIfName.toLowerCase()) continue;
      if (myIf.shutdown || peerIf.shutdown) {
        lastFailureReason = `Lien interrompu : ${myIf.shutdown ? `${currDev.hostname} ${myIf.name}` : `${peerDev.hostname} ${peerIf.name}`} est en état shutdown.`;
        continue;
      }

      // Check inbound ACL on peer if peer is router
      if (peerIf.accessGroupIn && !evaluateAcl(peerIf.accessGroupIn, peerDev.acls, srcIf.ip, resolvedIp, protocol)) {
        lastFailureReason = `Paquet bloqué par ACL ${peerIf.accessGroupIn} (in) sur ${peerDev.hostname} ${peerIfName}.`;
        continue;
      }

      let nextVlan = curr.vlan;

      // Switch ingress/egress VLAN & NAC / 802.1X logic
      if (currDev.type === 'pc' || currDev.type === 'server') {
        if (peerDev.type === 'switch') {
          if (peerIf.nacStatus === 'blocked' || peerIf.dot1xAuthControl === 'force-unauthorized') {
            lastFailureReason = `Accès réseau bloqué par NAC / 802.1X sur ${peerDev.hostname} ${peerIf.name}.`;
            continue;
          }
          if (peerIf.nacStatus === 'quarantine' && peerIf.nacQuarantineVlan) {
            nextVlan = peerIf.nacQuarantineVlan;
          } else if (peerIf.switchportMode === 'trunk') {
            nextVlan = peerIf.trunkNativeVlan ?? 1;
          } else {
            nextVlan = peerIf.accessVlan ?? 1;
          }
        }
      } else if (currDev.type === 'switch') {
        const effectiveVlan = routedSviVlan ?? curr.vlan;
        if (routedSviVlan !== undefined && curr.vlan !== routedSviVlan) {
          // Verify incoming VLAN also has an active SVI (unless incoming interface was a routed L3 port)
          const sviSrc = currDev.interfaces[`vlan${curr.vlan}`];
          const cameFromRoutedPort = curr.pathHops.length > 0 && currDev.interfaces[curr.pathHops[curr.pathHops.length - 1]?.interfaceIn ?? '']?.ip;
          if (!cameFromRoutedPort && (!sviSrc || sviSrc.shutdown || !sviSrc.ip)) {
            lastFailureReason = `SVI VLAN ${curr.vlan} manquante/inactive sur ${currDev.hostname}.`;
            continue;
          }
          nextVlan = routedSviVlan;
        }

        if (myIf.switchportMode === 'trunk') {
          if (myIf.trunkAllowedVlans && !myIf.trunkAllowedVlans.includes(effectiveVlan)) {
            lastFailureReason = `VLAN ${effectiveVlan} non autorisé sur le trunk ${currDev.hostname} ${myIfName}.`;
            continue;
          }
          if (peerDev.type === 'switch' && peerIf.switchportMode === 'trunk') {
            const natA = myIf.trunkNativeVlan ?? 1;
            const natB = peerIf.trunkNativeVlan ?? 1;
            if (natA !== natB) {
              lastFailureReason = `Native VLAN mismatch sur le trunk ${currDev.hostname}:${myIfName} (VLAN ${natA}) <-> ${peerDev.hostname}:${peerIfName} (VLAN ${natB}).`;
              continue;
            }
            if (peerIf.trunkAllowedVlans && !peerIf.trunkAllowedVlans.includes(effectiveVlan)) {
              lastFailureReason = `VLAN ${effectiveVlan} bloqué côté ${peerDev.hostname} ${peerIfName}.`;
              continue;
            }
          }
          if (peerDev.type === 'router') {
            const subMatch = Object.values(peerDev.interfaces).find(
              (si) =>
                si.name.toLowerCase().startsWith(peerIf.name.toLowerCase() + '.') &&
                si.encapsulationDot1Q === effectiveVlan &&
                !si.shutdown
            );
            const physMatch = !peerIf.shutdown && peerIf.ip ? peerIf : undefined;
            if (!subMatch && !physMatch) {
              lastFailureReason = `Sous-interface dot1Q ${effectiveVlan} manquante ou shutdown sur ${peerDev.hostname} (${peerIf.name}.${effectiveVlan}).`;
              continue;
            }
            if (subMatch?.accessGroupIn && !evaluateAcl(subMatch.accessGroupIn, peerDev.acls, srcIf.ip, resolvedIp, protocol)) {
              lastFailureReason = `Paquet bloqué par ACL ${subMatch.accessGroupIn} (in) sur ${peerDev.hostname} ${subMatch.name}.`;
              continue;
            }
          }
        } else if (myIf.ip) {
          // Routed L3 uplink port on L3 switch
          if (peerDev.type === 'router' && peerIf.ip && myIf.mask && !isSameSubnet(myIf.ip, peerIf.ip, myIf.mask)) {
            lastFailureReason = `Incompatibilité de sous-réseau entre ${currDev.hostname}:${myIfName} (${myIf.ip}) et ${peerDev.hostname}:${peerIfName} (${peerIf.ip}).`;
            continue;
          }
        } else {
          // Access port leaving switch
          if (myIf.nacStatus === 'blocked' || myIf.dot1xAuthControl === 'force-unauthorized') {
            lastFailureReason = `Accès réseau bloqué par NAC / 802.1X sur ${currDev.hostname} ${myIf.name}.`;
            continue;
          }
          const portVlan =
            myIf.nacStatus === 'quarantine' && myIf.nacQuarantineVlan
              ? myIf.nacQuarantineVlan
              : myIf.accessVlan ?? 1;
          if (peerDev.type === 'pc' || peerDev.type === 'server') {
            if (!currDev.ipRouting && portVlan !== curr.vlan) {
              lastFailureReason = `Isolation VLAN : ${srcDevice.hostname} (VLAN ${curr.vlan}) ne peut pas joindre ${peerDev.hostname} (VLAN ${portVlan}) sans routage Inter-VLAN.`;
              continue;
            }
            if (currDev.ipRouting && portVlan !== effectiveVlan) {
              lastFailureReason = `Isolation VLAN : port ${myIf.name} (VLAN ${portVlan}) ne correspond pas au VLAN routé (${effectiveVlan}).`;
              continue;
            }
            nextVlan = portVlan;
          }
          if (peerDev.type === 'router') {
            if (peerIf.shutdown || !peerIf.ip) {
              lastFailureReason = `Interface ${peerDev.hostname} ${peerIfName} non configurée ou shutdown.`;
              continue;
            }
          }
        }
      } else if (currDev.type === 'router') {
        const routeDecision = findNextHopInterface(currDev, resolvedIp, devices, links);
        if (routeDecision.outIface?.encapsulationDot1Q) {
          nextVlan = routeDecision.outIface.encapsulationDot1Q;
        } else if (peerDev.type === 'switch' && peerIf.switchportMode !== 'trunk') {
          nextVlan = peerIf.accessVlan ?? 1;
        }
        if (peerDev.type === 'router' && myIf.ip && myIf.mask && peerIf.ip) {
          if (!isSameSubnet(myIf.ip, peerIf.ip, myIf.mask)) {
            lastFailureReason = `Incompatibilité de sous-réseau entre ${currDev.hostname}:${myIfName} (${myIf.ip}) et ${peerDev.hostname}:${peerIfName} (${peerIf.ip}).`;
            continue;
          }
        }
      }

      const visitKey = `${peerId}:${nextVlan}`;
      if (curr.visited.includes(visitKey)) continue;

      queue.push({
        deviceId: peerId,
        vlan: nextVlan,
        visited: [...curr.visited, visitKey],
        pathHops: [
          ...curr.pathHops,
          {
            deviceId: peerId,
            deviceLabel: peerDev.hostname,
            interfaceIn: peerIfName,
            interfaceOut: myIfName,
            action: `Transit via ${peerDev.hostname} (${peerIfName})`,
            ok: true,
          },
        ],
      });
    }
  }

  return {
    success: false,
    fromDeviceId,
    target,
    resolvedIp,
    hops: [
      {
        deviceId: srcDevice.id,
        deviceLabel: srcDevice.hostname,
        action: lastFailureReason,
        ok: false,
      },
    ],
    rttMs: [],
    summary: lastFailureReason,
  };
}

function formatPingOutput(res: PingResult): string {
  if (!res.success) {
    return `Envoi d'une requête ping vers ${res.target}${res.resolvedIp ? ` [${res.resolvedIp}]` : ''}...\n.....\nÉchec : ${res.summary}`;
  }
  return [
    `Envoi d'une requête ping vers ${res.target} [${res.resolvedIp}] avec 32 octets de données :`,
    ...res.rttMs.map((ms) => `Réponse de ${res.resolvedIp} : octets=32 temps=${ms} ms TTL=64`),
    `Statistiques : Paquets : envoyés = 4, reçus = 4, perdus = 0 (perte 0%)`,
  ].join('\n');
}

function formatTracerouteOutput(res: PingResult): string {
  const lines = [`Détermination de l'itinéraire vers ${res.target}${res.resolvedIp ? ` [${res.resolvedIp}]` : ''} :`];
  res.hops.forEach((h, i) => {
    lines.push(`  ${i + 1}   ${h.ok ? '1 ms' : '*'}   ${h.deviceLabel} — ${h.action}`);
  });
  if (!res.success) lines.push(`Échec du tracé : ${res.summary}`);
  return lines.join('\n');
}

function isIpExcluded(ip: string, excluded: Array<{ start: string; end?: string }>): boolean {
  const val = ipToInt(ip);
  return excluded.some((ex) => {
    const start = ipToInt(ex.start);
    const end = ex.end ? ipToInt(ex.end) : start;
    return val >= start && val <= end;
  });
}

function simulateDhcpLease(
  clientId: string,
  currentDevices: Record<string, DeviceState>,
  links: NetworkLink[]
): { devices: Record<string, DeviceState>; output: string; success: boolean } {
  const devices = cloneDevices(currentDevices);
  const client = devices[clientId];
  if (!client) return { devices, output: 'Client introuvable.', success: false };

  // Traverse L2 broadcast domain (access port / trunk) to reach a router gateway interface
  interface L2Node {
    devId: string;
    vlan: number;
    visited: string[];
  }
  const queue: L2Node[] = [{ devId: clientId, vlan: 1, visited: [clientId] }];
  let gatewayRouter: DeviceState | undefined;
  let gatewayIface: InterfaceState | undefined;
  let failHint = 'Aucun serveur DHCP ou passerelle joignable sur ce VLAN.';

  while (queue.length > 0 && !gatewayRouter) {
    const curr = queue.shift()!;
    const dev = devices[curr.devId];
    const devLinks = links.filter((l) => l.fromDevice === dev.id || l.toDevice === dev.id);

    for (const link of devLinks) {
      const myIfKey = link.fromDevice === dev.id ? link.fromInterface : link.toInterface;
      const peerId = link.fromDevice === dev.id ? link.toDevice : link.fromDevice;
      const peerIfKey = link.fromDevice === dev.id ? link.toInterface : link.fromInterface;
      if (curr.visited.includes(peerId)) continue;

      const myIf = dev.interfaces[myIfKey];
      const peer = devices[peerId];
      const peerIf = peer?.interfaces[peerIfKey];
      if (!myIf || !peerIf || myIf.shutdown || peerIf.shutdown) continue;

      let nextVlan = curr.vlan;
      if (dev.type === 'pc' && peer.type === 'switch') {
        if (peerIf.nacStatus === 'blocked' || peerIf.dot1xAuthControl === 'force-unauthorized') {
          failHint = `Port ${peer.hostname} ${peerIf.name} bloqué par NAC / 802.1X.`;
          continue;
        }
        nextVlan =
          peerIf.nacStatus === 'quarantine' && peerIf.nacQuarantineVlan
            ? peerIf.nacQuarantineVlan
            : peerIf.switchportMode === 'trunk'
            ? peerIf.trunkNativeVlan ?? 1
            : peerIf.accessVlan ?? 1;
      } else if (dev.type === 'switch') {
        const snoopingApplies =
          dev.dhcpSnoopingEnabled &&
          (!dev.dhcpSnoopingVlans?.length || dev.dhcpSnoopingVlans.includes(curr.vlan));

        if (myIf.switchportMode === 'trunk') {
          if (myIf.trunkAllowedVlans && !myIf.trunkAllowedVlans.includes(curr.vlan)) {
            failHint = `VLAN ${curr.vlan} non autorisé sur le trunk ${dev.hostname} ${myIf.name}.`;
            continue;
          }
          if (peer.type === 'switch' && peerIf.switchportMode === 'trunk') {
            if ((myIf.trunkNativeVlan ?? 1) !== (peerIf.trunkNativeVlan ?? 1)) {
              failHint = `Native VLAN mismatch entre ${dev.hostname} et ${peer.hostname}.`;
              continue;
            }
            if (peerIf.trunkAllowedVlans && !peerIf.trunkAllowedVlans.includes(curr.vlan)) continue;
          }
        }

        if (snoopingApplies && (peer.type === 'router' || peer.type === 'switch') && !myIf.dhcpSnoopingTrust) {
          failHint = `DHCP Snooping : le port uplink ${dev.hostname} ${myIf.name} n'est pas configuré en "ip dhcp snooping trust".`;
          continue;
        }
      }

      if (peer.type === 'router') {
        const subMatch = Object.values(peer.interfaces).find(
          (si) =>
            si.name.toLowerCase().startsWith(peerIf.name.toLowerCase() + '.') &&
            si.encapsulationDot1Q === nextVlan &&
            !si.shutdown &&
            si.ip
        );
        const physMatch = !peerIf.shutdown && peerIf.ip ? peerIf : undefined;
        if (subMatch || physMatch) {
          gatewayRouter = peer;
          gatewayIface = subMatch ?? physMatch;
          break;
        }
      } else if (peer.type === 'switch') {
        if (peer.ipRouting && peer.interfaces[`vlan${nextVlan}`]?.ip && !peer.interfaces[`vlan${nextVlan}`]?.shutdown) {
          gatewayRouter = peer;
          gatewayIface = peer.interfaces[`vlan${nextVlan}`];
          break;
        }
        queue.push({ devId: peerId, vlan: nextVlan, visited: [...curr.visited, peerId] });
      }
    }
  }

  if (!gatewayRouter || !gatewayIface || !gatewayIface.ip) {
    return {
      devices,
      output: `DHCPDISCOVER timed out — ${failHint}`,
      success: false,
    };
  }

  // Determine DHCP server device: either local gatewayRouter has matching pool, or follow ip helper-address
  let dhcpServer: DeviceState | undefined;
  const findMatchingPool = (srv: DeviceState) =>
    Object.values(srv.dhcpPools).find(
      (p) => p.network && p.mask && isSameSubnet(gatewayIface!.ip!, p.network, p.mask)
    );

  let pool = findMatchingPool(gatewayRouter);
  if (pool) {
    dhcpServer = gatewayRouter;
  } else if (gatewayIface.helperAddress) {
    dhcpServer = Object.values(devices).find((dv) =>
      Object.values(dv.interfaces).some((i) => i.ip === gatewayIface!.helperAddress && !i.shutdown)
    );
    if (dhcpServer) {
      pool = findMatchingPool(dhcpServer);
    } else {
      return {
        devices,
        output: `DHCPDISCOVER relayé vers ${gatewayIface.helperAddress}, mais serveur DHCP injoignable.`,
        success: false,
      };
    }
  } else {
    return {
      devices,
      output: `Aucun pool DHCP local sur ${gatewayRouter.hostname} ni d'ip helper-address sur ${gatewayIface.name}.`,
      success: false,
    };
  }

  if (!dhcpServer || !pool || !pool.network || !pool.mask) {
    return {
      devices,
      output: `Serveur DHCP joignable mais aucun pool valide configuré pour ${gatewayIface.ip}.`,
      success: false,
    };
  }

  // Pick next available non-excluded IP
  const netInt = ipToInt(pool.network);
  const maskInt = ipToInt(pool.mask);
  const hostRange = (~maskInt) >>> 0;
  const usedIps = new Set<string>();
  Object.values(devices).forEach((dv) => {
    Object.values(dv.interfaces).forEach((i) => {
      if (i.ip) usedIps.add(i.ip);
    });
  });

  let leasedIp: string | undefined;
  for (let offset = 1; offset < hostRange && offset <= 250; offset++) {
    const candidate = intToIp((netInt + offset) >>> 0);
    if (usedIps.has(candidate)) continue;
    if (candidate === pool.defaultRouter) continue;
    if (isIpExcluded(candidate, dhcpServer.dhcpExcluded)) continue;
    leasedIp = candidate;
    break;
  }

  if (!leasedIp) {
    return { devices, output: `Pool DHCP ${pool.name} épuisé.`, success: false };
  }

  if (client.interfaces.eth0) {
    client.interfaces.eth0.ip = leasedIp;
    client.interfaces.eth0.mask = pool.mask;
    client.interfaces.eth0.shutdown = false;
  }
  client.defaultGateway = pool.defaultRouter ?? gatewayIface.ip;

  return {
    devices,
    output: [
      `DHCPDISCOVER on eth0`,
      `DHCPOFFER from ${dhcpServer.hostname} (Pool ${pool.name})`,
      `DHCPREQUEST for ${leasedIp}`,
      `DHCPACK of ${leasedIp} (${pool.mask}) | Gateway: ${client.defaultGateway}${pool.dnsServer ? ` | DNS: ${pool.dnsServer}` : ''}`,
    ].join('\n'),
    success: true,
  };
}

/**
 * Executes a Level 5/6 automation script against the live topology devices!
 */
export function executeAutomationScript(
  scriptLines: string[],
  currentDevices: Record<string, DeviceState>,
  links: NetworkLink[]
): { devices: Record<string, DeviceState>; output: string; status: 'success' | 'error' } {
  let devices = cloneDevices(currentDevices);
  const fullText = scriptLines.join('\n');
  const logs: string[] = [];
  const lower = fullText.toLowerCase();

  const applyIosToDevice = (devId: string, cmds: string[]) => {
    if (!devices[devId]) return;
    if (devices[devId].mode === 'user') {
      devices = executeDeviceCommand(devId, 'enable', devices, links).devices;
    }
    if (devices[devId].mode === 'privileged') {
      devices = executeDeviceCommand(devId, 'configure terminal', devices, links).devices;
    }
    cmds.forEach((c) => {
      const res = executeDeviceCommand(devId, c, devices, links);
      devices = res.devices;
    });
    devices = executeDeviceCommand(devId, 'end', devices, links).devices;
    logs.push(`[OK] ${devices[devId].hostname} configuré (${cmds.length} commandes appliquées).`);
  };

  // Extract quoted command lists like send_config_set(["cmd1", "cmd2"]) or lines: ["cmd1", "cmd2"]
  const extractArrayCmds = (text: string): string[] => {
    const arrMatch = text.match(/\[([^\]]+)\]/g);
    if (!arrMatch) return [];
    const results: string[] = [];
    arrMatch.forEach((bracket) => {
      const quoted = [...bracket.matchAll(/["']([^"']+)["']/g)].map((m) => m[1]);
      if (quoted.some((q) => q.includes(' '))) {
        results.push(...quoted);
      }
    });
    return results;
  };

  // Support multi-block playbooks/scripts segmented by "- hosts: <target>" or "# target: <devId>"
  const blockSections = fullText.split(/(?=^[ \t]*(?:- hosts:|# target:))/im).filter((s) => s.trim().length > 0);
  if (blockSections.length > 1) {
    for (const section of blockSections) {
      const res = executeAutomationScript([section], devices, links);
      devices = res.devices;
      logs.push(res.output);
    }
    return {
      devices,
      output: logs.join('\n'),
      status: logs.length ? 'success' : 'error',
    };
  }

  // Explicit single/multi host selector if specified (e.g. "- hosts: R1" or "# target: R1,R2")
  const explicitTargetMatch = fullText.match(/(?:- hosts:|# target:)\s*([A-Za-z0-9_,-]+)/i);
  const resolveTargets = (cmds: string[]): string[] => {
    if (explicitTargetMatch) {
      const raw = explicitTargetMatch[1].trim();
      const rawLower = raw.toLowerCase();
      if (rawLower === 'switches') {
        return Object.keys(devices).filter((id) => devices[id].type === 'switch');
      }
      if (rawLower === 'routers') {
        return Object.keys(devices).filter((id) => devices[id].type === 'router');
      }
      if (rawLower === 'all') {
        return Object.keys(devices).filter((id) => devices[id].type === 'router' || devices[id].type === 'switch');
      }
      const names = raw.split(',').map((s) => s.trim().toLowerCase());
      const matched = Object.keys(devices).filter(
        (id) => names.includes(id.toLowerCase()) || names.includes(devices[id].hostname.toLowerCase())
      );
      if (matched.length > 0) return matched;
    }

    const targetsSwitches =
      lower.includes('switches') ||
      lower.includes('for sw in') ||
      cmds.some((c) => c.startsWith('vlan ') || c.startsWith('switchport'));
    const targetsRouters =
      lower.includes('routers') ||
      lower.includes('for r in') ||
      cmds.some(
        (c) =>
          c.startsWith('ip route') ||
          c.startsWith('ip dhcp') ||
          c.startsWith('access-list') ||
          c.startsWith('ip nat') ||
          c.startsWith('router ospf')
      );
    return Object.keys(devices).filter((id) => {
      const tp = devices[id].type;
      if (targetsSwitches && !targetsRouters) return tp === 'switch';
      if (targetsRouters && !targetsSwitches) return tp === 'router';
      return tp === 'router' || tp === 'switch';
    });
  };

  // Audit / show_command scripts
  const showMatch = fullText.match(/send_command\(\s*["']([^"']+)["']\s*\)/i);
  if (showMatch) {
    const showCmd = showMatch[1];
    const targetTypes = lower.includes('sw')
      ? ['switch']
      : lower.includes('r1') || lower.includes('routers')
      ? ['router']
      : ['router', 'switch'];
    const targets = Object.keys(devices).filter((id) => targetTypes.includes(devices[id].type));
    targets.forEach((t) => {
      const res = executeDeviceCommand(t, showCmd, devices, links);
      logs.push(`=== ${devices[t].hostname} : ${showCmd} ===\n${res.output}`);
    });
    return {
      devices,
      output: logs.length ? logs.join('\n\n') : 'Aucun équipement interrogé.',
      status: logs.length ? 'success' : 'error',
    };
  }

  // RESTCONF JSON payload handling
  if (lower.includes('restconf') || lower.includes('requests.')) {
    const ipMatch = fullText.match(/"ip"\s*:\s*"([\d.]+)"/);
    const maskMatch = fullText.match(/"mask"\s*:\s*"([\d.]+)"/);
    const ifMatch = fullText.match(/"interface"\s*:\s*"([^"]+)"/);
    const sshMatch = lower.includes('ip ssh version 2');
    const targets = resolveTargets(['router']);
    if (ipMatch && maskMatch && ifMatch) {
      targets.forEach((t) => {
        applyIosToDevice(t, [`interface ${ifMatch[1]}`, `ip address ${ipMatch[1]} ${maskMatch[1]}`, 'no shutdown']);
      });
    } else if (sshMatch) {
      targets.forEach((t) => applyIosToDevice(t, ['ip ssh version 2']));
    }
    if (logs.length) {
      return { devices, output: logs.join('\n'), status: 'success' };
    }
  }

  // OSPF via Ansible ios_config with explicit "parents: router ospf X"
  const parentsOspfMatch = fullText.match(/parents\s*:\s*router\s+ospf\s+(\d+)/i);
  const netMatches = [...fullText.matchAll(/(no\s+)?network\s+([\d.]+)(?:\s+([\d.]+)\s+area\s+(\d+))?/gi)];
  if (parentsOspfMatch && netMatches.length) {
    const targets = resolveTargets(['router ospf']);
    targets.forEach((t) => {
      const dev = devices[t];
      const cmds = [`router ospf ${parentsOspfMatch[1]}`];
      netMatches.forEach((nm) => {
        if (nm[1]) {
          cmds.push(`no network ${nm[2]}`);
        } else if (nm[3] && nm[4]) {
          const matchingIf = Object.values(dev.interfaces).some(
            (i) => i.ip && ipMatchesWildcard(i.ip, nm[2], nm[3])
          );
          if (matchingIf || targets.length === 1 || lower.includes('all') || explicitTargetMatch) {
            cmds.push(`network ${nm[2]} ${nm[3]} area ${nm[4]}`);
          }
        }
      });
      applyIosToDevice(t, cmds);
    });
    return {
      devices,
      output: logs.join('\n'),
      status: logs.length ? 'success' : 'error',
    };
  }

  // Generic Netmiko / Ansible / Paramiko command list execution (including inline router ospf + interfaces)
  const extracted = extractArrayCmds(fullText);
  if (extracted.length > 0) {
    const targets = resolveTargets(extracted);
    targets.forEach((t) => applyIosToDevice(t, extracted));
    return {
      devices,
      output: logs.length ? logs.join('\n') : 'Aucune cible correspondante trouvée.',
      status: logs.length ? 'success' : 'error',
    };
  }

  // Fallback Paramiko explicit commands
  if (lower.includes('paramiko')) {
    const sshMatch = lower.includes('ip ssh version 2');
    const domainMatch = fullText.match(/ip domain-name\s+([A-Za-z0-9._-]+)/i);
    const rsaMatch = fullText.match(/modulus\s+(\d+)/i);
    const targets = resolveTargets([]);
    const cmds: string[] = [];
    if (domainMatch) cmds.push(`ip domain-name ${domainMatch[1]}`);
    if (rsaMatch) cmds.push(`crypto key generate rsa modulus ${rsaMatch[1]}`);
    if (sshMatch) cmds.push('ip ssh version 2');
    if (cmds.length) targets.forEach((t) => applyIosToDevice(t, cmds));
  }

  return {
    devices,
    output: logs.length
      ? logs.join('\n')
      : 'Script exécuté — aucune modification réseau détectée dans les instructions.',
    status: logs.length ? 'success' : 'error',
  };
}
