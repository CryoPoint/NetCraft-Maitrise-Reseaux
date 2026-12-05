import React from 'react';
import { DeviceState, NetworkLink, PingResult } from '../types/network';

interface TopologyCanvasProps {
  devices: Record<string, DeviceState>;
  links: NetworkLink[];
  selectedDeviceId: string;
  targetStepDeviceId?: string;
  onSelectDevice: (deviceId: string) => void;
  activePacketTrace: PingResult | null;
}

function renderDeviceGlyph(type: DeviceState['type'], isSelected: boolean, isTarget: boolean) {
  const stroke = isSelected ? '#38BDF8' : isTarget ? '#F59E0B' : '#94A3B8';
  const fill = isSelected ? '#0C2438' : '#121A24';

  if (type === 'router') {
    return (
      <g>
        <circle cx="0" cy="0" r="24" fill={fill} stroke={stroke} strokeWidth="2" />
        <path d="M-10 -5 L10 5 M10 -5 L-10 5" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
        <path d="M-12 0 H12 M0 -12 V12" stroke={stroke} strokeWidth="1.2" opacity="0.5" />
      </g>
    );
  }
  if (type === 'switch') {
    return (
      <g>
        <rect x="-25" y="-17" width="50" height="34" rx="6" fill={fill} stroke={stroke} strokeWidth="2" />
        <path d="M-14 -5 H14 M8 -9 L14 -5 L8 -1" stroke={stroke} strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M14 5 H-14 M-8 1 L-14 5 L-8 9" stroke={stroke} strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    );
  }
  if (type === 'server') {
    return (
      <g>
        <rect x="-20" y="-23" width="40" height="46" rx="5" fill={fill} stroke={stroke} strokeWidth="2" />
        <line x1="-12" y1="-11" x2="12" y2="-11" stroke={stroke} strokeWidth="2" />
        <line x1="-12" y1="-1" x2="12" y2="-1" stroke={stroke} strokeWidth="2" />
        <line x1="-12" y1="9" x2="12" y2="9" stroke={stroke} strokeWidth="2" />
      </g>
    );
  }
  if (type === 'automation') {
    return (
      <g>
        <polygon points="0,-24 23,-10 23,10 0,24 -23,10 -23,-10" fill={fill} stroke={stroke} strokeWidth="2" />
        <path d="M-8 -4 L-2 0 L-8 4 M1 4 H9" stroke={stroke} strokeWidth="2" fill="none" strokeLinecap="round" />
      </g>
    );
  }
  // PC
  return (
    <g>
      <rect x="-21" y="-16" width="42" height="26" rx="4" fill={fill} stroke={stroke} strokeWidth="2" />
      <line x1="-8" y1="15" x2="8" y2="15" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
      <line x1="0" y1="10" x2="0" y2="15" stroke={stroke} strokeWidth="2" />
    </g>
  );
}

export const TopologyCanvas: React.FC<TopologyCanvasProps> = ({
  devices,
  links,
  selectedDeviceId,
  targetStepDeviceId,
  onSelectDevice,
  activePacketTrace,
}) => {
  const activeHopIds = new Set(activePacketTrace?.hops.map((h) => h.deviceId) ?? []);

  const deviceCount = Object.keys(devices).length;
  const isDense = deviceCount > 8;

  return (
    <div className="relative rounded-xl border border-[#233042] bg-[#0D141D] overflow-hidden">
      <div className="flex items-center justify-between border-b border-[#233042] px-4 py-2.5 text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-200">Topologie Interactive</span>
          <span aria-hidden="true">·</span>
          <span>Cliquez sur un équipement pour ouvrir son terminal</span>
        </div>
        <div className="flex items-center gap-4 tabular-nums">
          <span>{deviceCount} équipements</span>
          <span aria-hidden="true">·</span>
          <span>{links.length} liaisons</span>
        </div>
      </div>

      <svg
        viewBox="0 0 880 480"
        className="w-full h-auto block select-none"
        role="img"
        aria-label="Schéma interactif de la topologie réseau"
      >
        <defs>
          <pattern id="net-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#16212E" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="880" height="480" fill="url(#net-grid)" />

        {/* Links */}
        {links.map((link) => {
          const d1 = devices[link.fromDevice];
          const d2 = devices[link.toDevice];
          if (!d1 || !d2) return null;

          const if1 = d1.interfaces[link.fromInterface];
          const if2 = d2.interfaces[link.toInterface];
          const isDown = Boolean(if1?.shutdown || if2?.shutdown);
          const isTrunk = if1?.switchportMode === 'trunk' || if2?.switchportMode === 'trunk';

          const inTrace =
            activeHopIds.has(d1.id) &&
            activeHopIds.has(d2.id);

          const strokeColor = isDown
            ? '#EF4444'
            : inTrace
            ? activePacketTrace?.success
              ? '#10B981'
              : '#F59E0B'
            : isTrunk
            ? '#38BDF8'
            : '#334155';

          const midX = (d1.x + d2.x) / 2;
          const midY = (d1.y + d2.y) / 2;

          return (
            <g key={link.id}>
              <line
                x1={d1.x}
                y1={d1.y}
                x2={d2.x}
                y2={d2.y}
                stroke={strokeColor}
                strokeWidth={inTrace ? 3 : 2}
                strokeDasharray={isDown ? '6 5' : isTrunk ? '8 3' : undefined}
              />
              {inTrace && (
                <circle r="5" fill={activePacketTrace?.success ? '#10B981' : '#EF4444'}>
                  <animateMotion
                    dur="1.4s"
                    repeatCount="indefinite"
                    path={`M ${d1.x} ${d1.y} L ${d2.x} ${d2.y}`}
                  />
                </circle>
              )}
              {/* Interface labels near midpoint */}
              <text
                x={midX}
                y={midY - 6}
                textAnchor="middle"
                className="font-mono text-[9.5px] fill-slate-400"
              >
                {if1?.name ?? link.fromInterface} ↔ {if2?.name ?? link.toInterface}
              </text>
              {isTrunk && (
                <text
                  x={midX}
                  y={midY + 11}
                  textAnchor="middle"
                  className="font-mono text-[9px] fill-sky-400"
                >
                  802.1Q
                </text>
              )}
              {isDown && (
                <text
                  x={midX}
                  y={midY + 11}
                  textAnchor="middle"
                  className="font-mono text-[9px] fill-red-400 font-semibold"
                >
                  SHUTDOWN
                </text>
              )}
            </g>
          );
        })}

        {/* Devices */}
        {Object.values(devices).map((dev) => {
          const isSelected = dev.id === selectedDeviceId;
          const isTarget = dev.id === targetStepDeviceId;
          return (
            <g
              key={dev.id}
              transform={`translate(${dev.x}, ${dev.y}) scale(${isDense ? 0.88 : 1})`}
              onClick={() => onSelectDevice(dev.id)}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label={`Sélectionner ${dev.hostname}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectDevice(dev.id);
                }
              }}
            >
              {(isSelected || isTarget) && (
                <circle
                  cx="0"
                  cy="0"
                  r="33"
                  fill="none"
                  stroke={isSelected ? '#38BDF8' : '#F59E0B'}
                  strokeWidth="1.5"
                  strokeDasharray={isSelected ? undefined : '4 3'}
                />
              )}
              {renderDeviceGlyph(dev.type, isSelected, isTarget)}
              <text
                y="40"
                textAnchor="middle"
                className={`text-[12px] font-semibold ${
                  isSelected ? 'fill-sky-300' : 'fill-slate-100'
                }`}
              >
                {dev.hostname}
              </text>
              <text
                y="53"
                textAnchor="middle"
                className="font-mono text-[9.5px] fill-slate-400"
              >
                {dev.role}
              </text>
            </g>
          );
        })}
      </svg>

      {activePacketTrace && (
        <div
          className={`border-t border-[#233042] px-4 py-2 text-xs flex items-center justify-between gap-4 ${
            activePacketTrace.success ? 'bg-emerald-950/30 text-emerald-300' : 'bg-red-950/30 text-red-300'
          }`}
        >
          <span className="font-medium">
            {activePacketTrace.success ? '✓ Connectivité validée' : '✕ Échec de connectivité'} — {activePacketTrace.summary}
          </span>
          <span className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
            {activePacketTrace.hops.length} saut(s)
          </span>
        </div>
      )}
    </div>
  );
};
