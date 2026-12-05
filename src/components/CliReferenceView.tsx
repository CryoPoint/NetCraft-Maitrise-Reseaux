import React, { useMemo, useState } from 'react';
import { intToIp, ipToInt } from '../engine/simulator';

const REFERENCE_GROUPS = [
  {
    title: 'VLAN & Trunking (Switch)',
    commands: [
      { cmd: 'vlan 10 / name RH', desc: 'Créer et nommer un VLAN dans la base locale' },
      { cmd: 'switchport mode access', desc: 'Basculer un port en mode accès' },
      { cmd: 'switchport access vlan 10', desc: 'Affecter le port au VLAN 10' },
      { cmd: 'switchport mode trunk', desc: 'Activer l’encapsulation 802.1Q inter-switch' },
      { cmd: 'switchport trunk native vlan 99', desc: 'Changer le VLAN natif non tagué' },
    ],
  },
  {
    title: 'Routage Statique, Inter-VLAN & OSPF',
    commands: [
      { cmd: 'interface g0/0.10 / encapsulation dot1Q 10', desc: 'Sous-interface Router-on-a-Stick' },
      { cmd: 'ip routing', desc: 'Activer le routage Layer 3 sur un switch SVI' },
      { cmd: 'ip route 192.168.2.0 255.255.255.0 10.0.0.2', desc: 'Ajouter une route statique vers le next-hop' },
      { cmd: 'router ospf 1 / network <net> <wild> area 0', desc: 'Annoncer un préfixe dans OSPF Aire 0' },
    ],
  },
  {
    title: 'DHCP, NAT/PAT & Sécurité ACL / SSH',
    commands: [
      { cmd: 'ip dhcp pool <nom> / network / default-router', desc: 'Configurer un serveur DHCP Cisco' },
      { cmd: 'ip helper-address 10.0.0.2', desc: 'Relayer les requêtes DHCP UDP 67/68' },
      { cmd: 'ip nat inside source list 1 interface g0/1 overload', desc: 'Activer la translation PAT (NAT Overload)' },
      { cmd: 'ip access-list extended <nom>', desc: 'Filtrer finement par protocole et port TCP/UDP' },
      { cmd: 'crypto key generate rsa modulus 2048 / ip ssh version 2', desc: 'Activer SSH v2 chiffré sur les lignes VTY' },
    ],
  },
  {
    title: 'Linux, Diagnostic & Automatisation',
    commands: [
      { cmd: 'ip addr / ip route add default via <gw>', desc: 'Consulter les interfaces et définir la passerelle' },
      { cmd: 'systemctl start nginx / systemctl start https / ss -tuln', desc: 'Démarrer HTTP (80) ou HTTPS (443) et vérifier les ports' },
      { cmd: 'show ip interface brief / show ip route / show interfaces trunk', desc: 'Vérifier l’état réel des interfaces et routes' },
      { cmd: 'ConnectHandler(**dev) / cisco.ios.ios_config', desc: 'Automatiser via Python Netmiko ou Ansible' },
    ],
  },
  {
    title: 'Firewall, Filtrage Web, DNS Filter & NAC',
    commands: [
      { cmd: 'firewall enable / firewall default deny / firewall policy allow https 443', desc: 'Pare-feu L4/L7 avec filtrage par protocole et port' },
      { cmd: 'web-filter enable / web-filter deny domain <dom> / show web-filter', desc: 'Filtrage Internet L7 (Blacklist ou Whitelist HTTP/HTTPS)' },
      { cmd: 'dns filter enable / dns block <domaine> / show dns filter', desc: 'DNS Sinkhole (RPZ) bloquant les domaines malveillants -> 0.0.0.0' },
      { cmd: 'ufw enable / ufw allow 443/tcp / ufw deny 23/tcp', desc: 'Pare-feu hôte Linux autorisant ou refusant des ports précis' },
      { cmd: 'ip dhcp snooping / ip dhcp snooping trust / dot1x system-auth-control', desc: 'Contrôle d’accès réseau NAC 802.1X, quarantaine VLAN & DHCP Snooping' },
    ],
  },
];

export const CliReferenceView: React.FC = () => {
  const [ipInput, setIpInput] = useState('192.168.10.45');
  const [cidr, setCidr] = useState(24);
  const [filter, setFilter] = useState('');

  const subnetCalc = useMemo(() => {
    const valid = /^\d+\.\d+\.\d+\.\d+$/.test(ipInput.trim());
    if (!valid) return null;
    const ipNum = ipToInt(ipInput.trim());
    const maskNum = cidr === 0 ? 0 : (0xffffffff << (32 - cidr)) >>> 0;
    const wildcardNum = (~maskNum) >>> 0;
    const netNum = (ipNum & maskNum) >>> 0;
    const bcastNum = (netNum | wildcardNum) >>> 0;
    const hosts = cidr >= 31 ? 0 : Math.pow(2, 32 - cidr) - 2;

    return {
      mask: intToIp(maskNum),
      wildcard: intToIp(wildcardNum),
      network: intToIp(netNum),
      broadcast: intToIp(bcastNum),
      firstHost: cidr >= 31 ? '-' : intToIp((netNum + 1) >>> 0),
      lastHost: cidr >= 31 ? '-' : intToIp((bcastNum - 1) >>> 0),
      hosts,
    };
  }, [ipInput, cidr]);

  const q = filter.trim().toLowerCase();

  return (
    <div className="mx-auto max-w-[1360px] px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#233042] pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-100">Référence CLI &amp; Calculateur d’Adressage</h1>
          <p className="text-sm text-slate-400">
            Aide-mémoire des syntaxes Cisco IOS, Linux, automatisation et outil de calcul CIDR / Wildcard Mask.
          </p>
        </div>
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filtrer une commande (ex: ospf, nat, vlan)..."
          className="w-full sm:w-72 rounded-lg border border-[#233042] bg-[#121A24] px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
        />
      </div>

      {/* Subnet & Wildcard Calculator */}
      <section className="rounded-xl border border-[#233042] bg-[#121A24] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">Calculateur d’adressage IPv4 &amp; Wildcard Mask</h2>
            <p className="text-xs text-slate-400">
              Utile pour préparer vos sous-réseaux (OSPF, ACL, routage statique).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <span>Adresse IP</span>
              <input
                type="text"
                value={ipInput}
                onChange={(e) => setIpInput(e.target.value)}
                className="w-36 rounded-md border border-[#2A394E] bg-[#0B1118] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <span>Préfixe /{cidr}</span>
              <input
                type="range"
                min={8}
                max={30}
                value={cidr}
                onChange={(e) => setCidr(Number(e.target.value))}
                className="accent-sky-400"
              />
            </label>
          </div>
        </div>

        {subnetCalc ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2 border-t border-[#1D2837] font-mono text-xs">
            <div>
              <div className="font-sans text-[11px] text-slate-400">Adresse réseau</div>
              <div className="text-slate-100 mt-0.5">{subnetCalc.network}</div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-slate-400">Masque</div>
              <div className="text-sky-300 mt-0.5">{subnetCalc.mask}</div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-slate-400">Wildcard (OSPF/ACL)</div>
              <div className="text-amber-300 mt-0.5">{subnetCalc.wildcard}</div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-slate-400">Plage hôtes</div>
              <div className="text-slate-200 mt-0.5">{subnetCalc.firstHost} – {subnetCalc.lastHost}</div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-slate-400">Broadcast</div>
              <div className="text-slate-300 mt-0.5">{subnetCalc.broadcast}</div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-slate-400">Hôtes utilisables</div>
              <div className="text-emerald-400 mt-0.5 tabular-nums">{subnetCalc.hosts}</div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-red-400">Saisissez une adresse IPv4 valide (ex: 192.168.10.1).</p>
        )}
      </section>

      {/* Command Cheat Sheet */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {REFERENCE_GROUPS.map((group) => {
          const items = group.commands.filter(
            (c) => !q || c.cmd.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q)
          );
          if (!items.length) return null;
          return (
            <section key={group.title} className="rounded-xl border border-[#233042] bg-[#121A24] p-5 space-y-3">
              <h2 className="text-base font-semibold text-slate-100">{group.title}</h2>
              <div className="divide-y divide-[#1D2837]">
                {items.map((item) => (
                  <div key={item.cmd} className="py-2.5 space-y-1">
                    <div className="font-mono text-xs text-sky-300">{item.cmd}</div>
                    <div className="text-xs text-slate-400">{item.desc}</div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
