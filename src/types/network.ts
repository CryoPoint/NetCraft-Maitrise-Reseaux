export type DeviceType = 'pc' | 'switch' | 'router' | 'server' | 'automation';

export type CliMode =
  | 'user'
  | 'privileged'
  | 'config'
  | 'config-if'
  | 'config-line'
  | 'config-router'
  | 'config-vlan'
  | 'config-dhcp'
  | 'config-acl'
  | 'linux'
  | 'script';

export type TechDomain =
  | 'Bases CLI & Adressage'
  | 'VLAN & Trunking'
  | 'Routage Inter-VLAN'
  | 'Routage Statique'
  | 'OSPF & Dynamique'
  | 'DHCP & Services IP'
  | 'NAT / PAT'
  | 'ACL & Sécurité'
  | 'Services Linux & DNS/Web'
  | 'Filtrage Web, Firewall & NAC'
  | 'Automatisation Python/Ansible'
  | 'Dépannage';

export type LevelNumber = 1 | 2 | 3 | 4 | 5 | 6;
export type SimulatorTrack = 1 | 2 | 3;

export interface InterfaceState {
  name: string;
  ip?: string;
  mask?: string;
  shutdown: boolean;
  description?: string;
  switchportMode?: 'access' | 'trunk';
  accessVlan?: number;
  trunkAllowedVlans?: number[];
  trunkNativeVlan?: number;
  encapsulationDot1Q?: number;
  natDirection?: 'inside' | 'outside';
  accessGroupIn?: string;
  accessGroupOut?: string;
  helperAddress?: string;
  portSecurity?: boolean;
  portSecurityMax?: number;
  portSecuritySticky?: boolean;
  portfast?: boolean;
  bpduguard?: boolean;
  ospfCost?: number;
  channelGroup?: number;
  dhcpSnoopingTrust?: boolean;
  arpInspectionTrust?: boolean;
  dot1xAuthControl?: 'auto' | 'force-authorized' | 'force-unauthorized';
  nacStatus?: 'authorized' | 'quarantine' | 'blocked';
  nacQuarantineVlan?: number;
}

export interface DhcpPoolState {
  name: string;
  network?: string;
  mask?: string;
  defaultRouter?: string;
  dnsServer?: string;
}

export interface StaticRouteState {
  network: string;
  mask: string;
  nextHop: string;
  distance?: number;
}

export interface OspfState {
  processId: number;
  routerId?: string;
  networks: Array<{ network: string; wildcard: string; area: number }>;
  passiveInterfaces: string[];
  defaultOriginate?: boolean;
}

export interface AclRuleState {
  id: string; // e.g., "10" or "WEB_FILTER"
  type: 'standard' | 'extended';
  action: 'permit' | 'deny';
  protocol?: string;
  source: string;
  sourceWildcard?: string;
  destination?: string;
  destWildcard?: string;
  eqPort?: string;
}

export interface NatRuleState {
  type: 'overload' | 'static';
  aclId?: string;
  outsideInterface?: string;
  localIp?: string;
  globalIp?: string;
}

export interface DeviceSecurityState {
  enableSecret?: string;
  servicePasswordEncryption?: boolean;
  noIpDomainLookup?: boolean;
  domainName?: string;
  users: Array<{ username: string; privilege?: number; secret?: string }>;
  sshVersion?: number;
  rsaModulus?: number;
  vtyTransportInput?: string[];
  vtyLoginLocal?: boolean;
  consoleLoggingSync?: boolean;
  bannerMotd?: string;
}

export interface LinuxServicesState {
  dnsRecords?: Record<string, string>;
  dnsFilterEnabled?: boolean;
  blockedDnsDomains?: string[];
  httpActive?: boolean;
  httpsActive?: boolean;
  httpPort?: number;
  sshActive?: boolean;
  ufwEnabled?: boolean;
  firewallRules?: string[];
  dhcpRelayActive?: boolean;
}

export interface FirewallRuleState {
  action: 'allow' | 'deny';
  protocol: string;
  port?: string;
}

export interface FirewallState {
  enabled?: boolean;
  defaultAction?: 'allow' | 'deny';
  rules: FirewallRuleState[];
  webFilterMode?: 'blacklist' | 'whitelist';
  blockedDomains?: string[];
  allowedDomains?: string[];
}

export interface DeviceState {
  id: string;
  label: string;
  hostname: string;
  type: DeviceType;
  x: number; // SVG coordinate 0..800
  y: number; // SVG coordinate 0..460
  role: string;
  defaultGateway?: string;
  ipRouting?: boolean;
  vlans: Record<number, string>; // vlanId -> name
  interfaces: Record<string, InterfaceState>;
  staticRoutes: StaticRouteState[];
  ospf?: OspfState;
  dhcpExcluded: Array<{ start: string; end?: string }>;
  dhcpPools: Record<string, DhcpPoolState>;
  acls: AclRuleState[];
  natRules: NatRuleState[];
  security: DeviceSecurityState;
  linux?: LinuxServicesState;
  firewall?: FirewallState;
  dhcpSnoopingEnabled?: boolean;
  dhcpSnoopingVlans?: number[];
  arpInspectionVlans?: number[];
  dot1xEnabled?: boolean;
  // CLI state
  mode: CliMode;
  activeInterface?: string;
  activeVlan?: number;
  activeDhcpPool?: string;
  activeAcl?: string;
}

export interface NetworkLink {
  id: string;
  fromDevice: string;
  fromInterface: string;
  toDevice: string;
  toInterface: string;
}

export interface TerminalEntry {
  id: string;
  deviceId: string;
  prompt: string;
  command: string;
  output?: string;
  status: 'info' | 'success' | 'error' | 'warning';
  timestamp: number;
}

export interface DiagnosticChoice {
  id: string;
  label: string;
  isCorrect: boolean;
  explanation: string;
}

export interface ScenarioStep {
  id: string;
  title: string;
  targetDeviceId: string;
  instruction: string;
  hint: string;
  /** True when this step asks the learner to diagnose a broken network first */
  isDiagnosticStep?: boolean;
  /** Diagnostic command prefixes the user should run (e.g. ['ping', 'show ip ospf neighbor']) */
  expectedDiagnosticKeywords?: string[];
  /** Multiple-choice root-cause confirmation after running diagnostics */
  diagnosticChoices?: DiagnosticChoice[];
  /** Exact commands expected in order (or alternative acceptable forms) */
  expectedCommands: string[];
  /** For Level 3 (fill-in-the-blank): lines with ___ placeholders */
  templateLines?: Array<{
    displayTokens: Array<{ text: string; isBlank: boolean; answer?: string }>;
  }>;
  /** For Level 5 (Automation): script template lines */
  scriptKind?: 'python-netmiko' | 'python-paramiko' | 'ansible' | 'restconf';
  /** Words strictly relevant to this step (no irrelevant global spam!) */
  stepTokens: string[];
  /** Incorrect/trap tokens specifically injected in Level 2 or diagnostic decoys */
  distractorTokens?: string[];
  /** Validation function against real simulated devices */
  verifyState: (devices: Record<string, DeviceState>) => {
    passed: boolean;
    message: string;
  };
}

export interface ConnectivityTest {
  id: string;
  label: string;
  fromDeviceId: string;
  targetIpOrHost: string;
  expectedReachable: boolean;
  protocol?: 'icmp' | 'http' | 'https' | 'dns' | 'ssh' | 'telnet' | 'ftp';
}

export interface Scenario {
  id: string;
  track?: SimulatorTrack;
  level: LevelNumber;
  orderInLevel: number;
  title: string;
  subtitle: string;
  domains: TechDomain[];
  difficultyLabel: string;
  estimatedMinutes: number;
  briefing: string;
  /** Initial state builder so Reset always restores clean topology */
  createInitialTopology: () => {
    devices: Record<string, DeviceState>;
    links: NetworkLink[];
  };
  steps: ScenarioStep[];
  connectivityTests: ConnectivityTest[];
  /** Contextual quick-values (IPs, VLANs, Masks) shown only if needed for this scenario */
  scenarioValues?: Array<{ label: string; value: string }>;
}

export interface HopTrace {
  deviceId: string;
  deviceLabel: string;
  interfaceIn?: string;
  interfaceOut?: string;
  action: string;
  ok: boolean;
}

export interface PingResult {
  success: boolean;
  fromDeviceId: string;
  target: string;
  resolvedIp?: string;
  hops: HopTrace[];
  rttMs: number[];
  summary: string;
}

export interface MistakeRecord {
  id: string;
  scenarioId: string;
  level: LevelNumber;
  command: string;
  reason: string;
  timestamp: number;
}

export interface ScenarioCompletion {
  scenarioId: string;
  level: LevelNumber;
  completedAt: number;
  timeSeconds: number;
  errorsCount: number;
  score: number; // 0..100
  masteredCommands: string[];
}

export interface UserProgress {
  completions: Record<string, ScenarioCompletion>;
  masteredCommands: string[];
  mistakes: MistakeRecord[];
  totalXp: number;
  domainScores: Record<TechDomain, number>;
}
