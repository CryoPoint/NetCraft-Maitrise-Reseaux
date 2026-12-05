import { DeviceState, DeviceType, InterfaceState } from '../../types/network';

export function makeDevice(
  id: string,
  hostname: string,
  type: DeviceType,
  x: number,
  y: number,
  role: string,
  interfaces: Record<string, InterfaceState>,
  extras: Partial<DeviceState> = {}
): DeviceState {
  return {
    id,
    label: hostname,
    hostname,
    type,
    x,
    y,
    role,
    vlans: { 1: 'default' },
    interfaces,
    staticRoutes: [],
    dhcpExcluded: [],
    dhcpPools: {},
    acls: [],
    natRules: [],
    security: { users: [] },
    mode: type === 'pc' || type === 'server' ? 'linux' : type === 'automation' ? 'script' : 'privileged',
    ...extras,
  };
}

export function blankPc(
  id: string,
  hostname: string,
  x: number,
  y: number,
  role = 'PC vierge (à configurer)'
): DeviceState {
  return makeDevice(id, hostname, 'pc', x, y, role, {
    eth0: { name: 'eth0', shutdown: false },
  });
}

export function blankSwitch(
  id: string,
  hostname: string,
  x: number,
  y: number,
  role = 'Switch vierge',
  portNames: string[] = ['f0/1', 'f0/2', 'g0/1'],
  extras: Partial<DeviceState> = {}
): DeviceState {
  const ifaces: Record<string, InterfaceState> = {};
  portNames.forEach((p) => {
    const key = p.replace('/', '_');
    ifaces[key] = {
      name: p,
      shutdown: false,
      switchportMode: 'access',
      accessVlan: 1,
    };
  });
  return makeDevice(id, hostname, 'switch', x, y, role, ifaces, extras);
}

export function blankRouter(
  id: string,
  hostname: string,
  x: number,
  y: number,
  role = 'Routeur vierge',
  portNames: string[] = ['g0/0', 'g0/1'],
  extras: Partial<DeviceState> = {}
): DeviceState {
  const ifaces: Record<string, InterfaceState> = {};
  portNames.forEach((p) => {
    const key = p.replace('/', '_');
    ifaces[key] = {
      name: p,
      shutdown: true,
    };
  });
  return makeDevice(id, hostname, 'router', x, y, role, ifaces, extras);
}

export function blankServer(
  id: string,
  hostname: string,
  x: number,
  y: number,
  role = 'Serveur Linux vierge',
  extras: Partial<DeviceState> = {}
): DeviceState {
  return makeDevice(
    id,
    hostname,
    'server',
    x,
    y,
    role,
    { eth0: { name: 'eth0', shutdown: false } },
    { linux: { httpActive: false, httpPort: 80, ufwEnabled: false }, ...extras }
  );
}
