import React, { useEffect, useRef, useState } from 'react';
import { CornerDownLeft, Delete, RotateCcw, Terminal as TerminalIcon } from 'lucide-react';
import { DeviceState, TerminalEntry } from '../types/network';
import { getDevicePrompt } from '../engine/simulator';

interface TerminalEmulatorProps {
  device: DeviceState;
  entries: TerminalEntry[];
  bufferTokens: string[];
  onBackspace: () => void;
  onExecuteBuffer: () => void;
  onExecuteRawCommand: (cmd: string) => void;
  onClearBuffer: () => void;
}

export const TerminalEmulator: React.FC<TerminalEmulatorProps> = ({
  device,
  entries,
  bufferTokens,
  onBackspace,
  onExecuteBuffer,
  onExecuteRawCommand,
  onClearBuffer,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [typedInput, setTypedInput] = useState('');

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [entries, bufferTokens, device.id]);

  const prompt = getDevicePrompt(device);
  const deviceEntries = entries.filter((e) => e.deviceId === device.id);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (typedInput.trim()) {
      onExecuteRawCommand(typedInput.trim());
      setTypedInput('');
    } else if (bufferTokens.length > 0) {
      onExecuteBuffer();
    }
  };

  return (
    <div className="rounded-xl border border-[#233042] bg-[#070B10] overflow-hidden flex flex-col">
      {/* Terminal header */}
      <div className="flex items-center justify-between border-b border-[#1D2837] bg-[#0E151F] px-4 py-2 text-xs">
        <div className="flex items-center gap-2 text-slate-200 font-medium">
          <TerminalIcon className="w-3.5 h-3.5 text-sky-400" />
          <span>Console · {device.hostname}</span>
          <span aria-hidden="true" className="text-slate-600">/</span>
          <span className="font-mono text-slate-400">{device.mode}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onExecuteRawCommand(device.type === 'pc' || device.type === 'server' ? 'ip addr' : 'show ip interface brief')}
            className="rounded px-2 py-1 text-[11px] font-mono text-slate-300 bg-[#172130] hover:bg-[#1F2D40] transition-colors whitespace-nowrap"
          >
            {device.type === 'pc' || device.type === 'server' ? 'ip addr' : 'sh ip int br'}
          </button>
          {device.type !== 'pc' && device.type !== 'server' && device.type !== 'automation' && (
            <button
              type="button"
              onClick={() => onExecuteRawCommand('show running-config')}
              className="rounded px-2 py-1 text-[11px] font-mono text-slate-300 bg-[#172130] hover:bg-[#1F2D40] transition-colors whitespace-nowrap"
            >
              sh run
            </button>
          )}
        </div>
      </div>

      {/* Scrollback */}
      <div
        ref={scrollRef}
        className="terminal-scroll h-[210px] overflow-y-auto px-4 py-3 font-mono text-[13px] leading-relaxed"
      >
        {deviceEntries.length === 0 && (
          <div className="text-slate-500 text-xs mb-2">
            Terminal prêt sur {device.hostname}. Cliquez sur les mots dispersés ci-dessous pour composer vos commandes.
          </div>
        )}
        {deviceEntries.map((entry) => (
          <div key={entry.id} className="mb-1.5">
            <div className="flex flex-wrap gap-x-2">
              <span className="text-sky-400 shrink-0">{entry.prompt}</span>
              <span className="text-slate-100 break-all">{entry.command}</span>
            </div>
            {entry.output && (
              <pre
                className={`mt-0.5 whitespace-pre-wrap break-words text-[12px] leading-snug ${
                  entry.status === 'error'
                    ? 'text-red-400'
                    : entry.status === 'warning'
                    ? 'text-amber-300'
                    : entry.status === 'success'
                    ? 'text-emerald-400'
                    : 'text-slate-300'
                }`}
              >
                {entry.output}
              </pre>
            )}
          </div>
        ))}

        {/* Active assembled command line */}
        <div className="flex flex-wrap items-center gap-x-2 pt-1">
          <span className="text-sky-400 shrink-0">{prompt}</span>
          <span className="text-emerald-300 break-all">
            {bufferTokens.join(' ')}
          </span>
          <span className="inline-block h-3.5 w-1.5 bg-emerald-400 animate-pulse" aria-hidden="true" />
        </div>
      </div>

      {/* Hybrid direct input + tactile button controls */}
      <div className="border-t border-[#1D2837] bg-[#0B1118] px-3 py-2 flex flex-wrap items-center gap-2">
        <form onSubmit={handleManualSubmit} className="flex-1 min-w-[180px]">
          <input
            type="text"
            value={typedInput}
            onChange={(e) => setTypedInput(e.target.value)}
            placeholder="Ou saisissez une commande (ex: ping, show ip route)..."
            className="w-full rounded-md border border-[#233042] bg-[#070B10] px-3 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
          />
        </form>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onBackspace}
            disabled={bufferTokens.length === 0}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#233042] bg-[#141D28] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-[#1C2837] disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            <Delete className="w-3.5 h-3.5" />
            <span>Effacer</span>
          </button>
          <button
            type="button"
            onClick={onClearBuffer}
            disabled={bufferTokens.length === 0}
            title="Vider la ligne en cours"
            className="inline-flex items-center gap-1 rounded-md border border-[#233042] bg-[#141D28] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-[#1C2837] disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (typedInput.trim()) {
                onExecuteRawCommand(typedInput.trim());
                setTypedInput('');
              } else {
                onExecuteBuffer();
              }
            }}
            disabled={bufferTokens.length === 0 && typedInput.trim().length === 0}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            <CornerDownLeft className="w-3.5 h-3.5" />
            <span>Entrée</span>
          </button>
        </div>
      </div>
    </div>
  );
};
