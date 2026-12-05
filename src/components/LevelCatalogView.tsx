import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, ArrowRight, Filter, Layers } from 'lucide-react';
import {
  LEVEL_INFO,
  SCENARIOS,
  SIM1_SCENARIOS,
  SIM2_SCENARIOS,
  SIM3_SCENARIOS,
  SIMULATOR_TRACK_INFO,
} from '../data/scenarios';
import {
  LevelNumber,
  Scenario,
  SimulatorTrack,
  TechDomain,
  UserProgress,
} from '../types/network';

interface LevelCatalogViewProps {
  progress: UserProgress;
  activeScenarioId: string;
  onSelectScenario: (scenario: Scenario) => void;
}

const ALL_DOMAINS: TechDomain[] = [
  'Bases CLI & Adressage',
  'VLAN & Trunking',
  'Routage Inter-VLAN',
  'Routage Statique',
  'OSPF & Dynamique',
  'DHCP & Services IP',
  'NAT / PAT',
  'ACL & Sécurité',
  'Services Linux & DNS/Web',
  'Filtrage Web, Firewall & NAC',
  'Automatisation Python/Ansible',
  'Dépannage',
];

export const LevelCatalogView: React.FC<LevelCatalogViewProps> = ({
  progress,
  activeScenarioId,
  onSelectScenario,
}) => {
  const levels: LevelNumber[] = [1, 2, 3, 4, 5, 6];
  const [selectedTrack, setSelectedTrack] = useState<SimulatorTrack | 'all'>('all');
  const [selectedLevel, setSelectedLevel] = useState<LevelNumber | 'all'>('all');
  const [selectedDomain, setSelectedDomain] = useState<TechDomain | 'all'>('all');

  const trackScopedScenarios = useMemo(() => {
    if (selectedTrack === 'all') return SCENARIOS;
    return SCENARIOS.filter((s) => (s.track ?? 1) === selectedTrack);
  }, [selectedTrack]);

  const totalCompleted = useMemo(
    () => SCENARIOS.filter((s) => Boolean(progress.completions[s.id])).length,
    [progress.completions]
  );

  const domainCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const dom of ALL_DOMAINS) {
      counts[dom] = trackScopedScenarios.filter((s) => s.domains.includes(dom)).length;
    }
    return counts;
  }, [trackScopedScenarios]);

  const filteredLevels = useMemo(
    () => (selectedLevel === 'all' ? levels : [selectedLevel]),
    [selectedLevel]
  );

  return (
    <div className="mx-auto max-w-[1360px] px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#233042] pb-5">
        <div className="max-w-2xl space-y-2">
          <h1 className="text-2xl font-bold text-slate-100" style={{ textWrap: 'balance' }}>
            Catalogue complet · {SCENARIOS.length} scénarios sur 3 simulateurs
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Simulateur 1 ({SIM1_SCENARIOS.length} bases progressives), Simulateur 2 ({SIM2_SCENARIOS.length} architectures multi-équipements &amp; sécurité)
            et Simulateur 3 ({SIM3_SCENARIOS.length} cas réels de production), tous pilotés par mots dispersés ciblés par étape.
          </p>
        </div>

        <div className="rounded-xl border border-[#233042] bg-[#121A24] px-4 py-3 text-right">
          <div className="text-[11px] text-slate-400">Progression globale</div>
          <div className="font-mono text-lg font-bold text-sky-400 tabular-nums">
            {totalCompleted} / {SCENARIOS.length}
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="rounded-xl border border-[#233042] bg-[#121A24] p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 mr-1">
            <Layers className="w-3.5 h-3.5 text-sky-400" />
            <span>Simulateur :</span>
          </span>
          {(
            [
              { id: 'all', label: `Tous (${SCENARIOS.length})` },
              { id: 1, label: `Simulateur 1 (${SIM1_SCENARIOS.length})` },
              { id: 2, label: `Simulateur 2 (${SIM2_SCENARIOS.length})` },
              { id: 3, label: `Simulateur 3 (${SIM3_SCENARIOS.length})` },
            ] as Array<{ id: SimulatorTrack | 'all'; label: string }>
          ).map((opt) => (
            <button
              key={String(opt.id)}
              type="button"
              onClick={() => setSelectedTrack(opt.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors tabular-nums ${
                selectedTrack === opt.id
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'bg-[#192330] text-slate-300 hover:text-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1D2837]">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 mr-1">
            <Filter className="w-3.5 h-3.5 text-sky-400" />
            <span>Niveau :</span>
          </span>
          <button
            type="button"
            onClick={() => setSelectedLevel('all')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors tabular-nums ${
              selectedLevel === 'all'
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'bg-[#192330] text-slate-300 hover:text-slate-100'
            }`}
          >
            Tous ({trackScopedScenarios.length})
          </button>
          {levels.map((lvl) => {
            const count = trackScopedScenarios.filter((s) => s.level === lvl).length;
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => setSelectedLevel(lvl)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors tabular-nums ${
                  selectedLevel === lvl
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'bg-[#192330] text-slate-300 hover:text-slate-100'
                }`}
              >
                Niv. {lvl} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#1D2837]">
          <span className="text-xs font-semibold text-slate-300 mr-1">Domaine :</span>
          <button
            type="button"
            onClick={() => setSelectedDomain('all')}
            className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              selectedDomain === 'all'
                ? 'border-sky-400/70 bg-[#152233] text-sky-200'
                : 'border-[#233042] bg-[#0D141D] text-slate-400 hover:text-slate-200'
            }`}
          >
            Tous les domaines
          </button>
          {ALL_DOMAINS.map((dom) => (
            <button
              key={dom}
              type="button"
              onClick={() => setSelectedDomain(dom)}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors tabular-nums ${
                selectedDomain === dom
                  ? 'border-sky-400/70 bg-[#152233] text-sky-200'
                  : 'border-[#233042] bg-[#0D141D] text-slate-400 hover:text-slate-200'
              }`}
            >
              {dom} ({domainCounts[dom] ?? 0})
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-8">
        {filteredLevels.map((lvl) => {
          const info = LEVEL_INFO[lvl];
          const lvlScenarios = trackScopedScenarios
            .filter(
              (s) =>
                s.level === lvl &&
                (selectedDomain === 'all' || s.domains.includes(selectedDomain))
            )
            .sort((a, b) => (a.track ?? 1) - (b.track ?? 1) || a.orderInLevel - b.orderInLevel);

          if (lvlScenarios.length === 0) return null;

          const completedCount = lvlScenarios.filter((s) =>
            Boolean(progress.completions[s.id])
          ).length;

          return (
            <section key={lvl} className="space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[#233042] pb-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <h2 className="text-lg font-semibold text-slate-100">{info.title}</h2>
                    <span className="text-xs text-slate-400">· {info.badge}</span>
                  </div>
                  <p className="text-xs text-slate-400">{info.description}</p>
                </div>
                <span className="font-mono text-xs text-slate-300 tabular-nums">
                  {completedCount}/{lvlScenarios.length} complétés
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {lvlScenarios.map((scenario) => {
                  const comp = progress.completions[scenario.id];
                  const isCurrent = scenario.id === activeScenarioId;
                  const trackInfo = SIMULATOR_TRACK_INFO[scenario.track ?? 1];

                  return (
                    <div
                      key={scenario.id}
                      className={`rounded-xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                        isCurrent
                          ? 'border-sky-500/60 bg-[#121E2C]'
                          : 'border-[#233042] bg-[#121A24] hover:border-[#33465E]'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                          <span className="tabular-nums">
                            {trackInfo.shortLabel} · {scenario.steps.length} étapes
                          </span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3 h-3" />
                            {scenario.estimatedMinutes} min
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-slate-100">{scenario.title}</h3>
                        <p className="text-xs text-slate-400 leading-relaxed">{scenario.subtitle}</p>
                        <p className="text-[11px] text-slate-500 pt-1">
                          {scenario.domains.join(' · ')}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#1D2837]">
                        {comp ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 tabular-nums">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {comp.score}% · {comp.timeSeconds}s
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">Non terminé</span>
                        )}

                        <button
                          type="button"
                          onClick={() => onSelectScenario(scenario)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                            isCurrent
                              ? 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                              : 'bg-[#1C2736] text-slate-100 hover:bg-[#263549]'
                          }`}
                        >
                          <span>{isCurrent ? 'Continuer' : comp ? 'Rejouer' : 'Lancer'}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
