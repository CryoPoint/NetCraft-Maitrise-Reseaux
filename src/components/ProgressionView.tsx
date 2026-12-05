import React from 'react';
import { RotateCcw } from 'lucide-react';
import { SCENARIOS } from '../data/scenarios';
import { TechDomain, UserProgress } from '../types/network';

interface ProgressionViewProps {
  progress: UserProgress;
  onResetProgress: () => void;
}

export const ProgressionView: React.FC<ProgressionViewProps> = ({
  progress,
  onResetProgress,
}) => {
  const completedList = Object.values(progress.completions);
  const totalScenarios = SCENARIOS.length;
  const avgScore = completedList.length
    ? Math.round(completedList.reduce((sum, c) => sum + c.score, 0) / completedList.length)
    : 0;
  const avgTime = completedList.length
    ? Math.round(completedList.reduce((sum, c) => sum + c.timeSeconds, 0) / completedList.length)
    : 0;

  const domainEntries = Object.entries(progress.domainScores) as Array<[TechDomain, number]>;

  return (
    <div className="mx-auto max-w-[1360px] px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#233042] pb-5">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-slate-100">Évaluation &amp; Progression</h1>
          <p className="text-sm text-slate-400">
            Suivi réel de vos résultats, temps de résolution, erreurs détectées et commandes maîtrisées.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetProgress}
          className="inline-flex items-center gap-2 rounded-lg border border-[#2D3D52] bg-[#141D28] px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-red-300 hover:border-red-500/40 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Réinitialiser la progression</span>
        </button>
      </div>

      {/* 4 KPI summary strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#233042] bg-[#121A24] p-5 space-y-1">
          <div className="text-xs text-slate-400">Scénarios réussis</div>
          <div className="text-2xl font-bold text-slate-100 font-mono tabular-nums">
            {completedList.length} / {totalScenarios}
          </div>
        </div>
        <div className="rounded-xl border border-[#233042] bg-[#121A24] p-5 space-y-1">
          <div className="text-xs text-slate-400">Score moyen</div>
          <div className="text-2xl font-bold text-sky-400 font-mono tabular-nums">
            {avgScore}%
          </div>
        </div>
        <div className="rounded-xl border border-[#233042] bg-[#121A24] p-5 space-y-1">
          <div className="text-xs text-slate-400">Temps moyen</div>
          <div className="text-2xl font-bold text-slate-100 font-mono tabular-nums">
            {avgTime} s
          </div>
        </div>
        <div className="rounded-xl border border-[#233042] bg-[#121A24] p-5 space-y-1">
          <div className="text-xs text-slate-400">Commandes maîtrisées</div>
          <div className="text-2xl font-bold text-emerald-400 font-mono tabular-nums">
            {progress.masteredCommands.length}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Domain Mastery */}
        <section className="rounded-xl border border-[#233042] bg-[#121A24] p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-100">Compétences par domaine réseau</h2>
          <div className="space-y-3">
            {domainEntries.map(([domain, pct]) => (
              <div key={domain} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">{domain}</span>
                  <span className="font-mono text-slate-200 tabular-nums">{pct}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#0B1118] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      pct >= 80 ? 'bg-emerald-500' : pct > 0 ? 'bg-sky-500' : 'bg-slate-700'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Mastered Commands + Recent Errors */}
        <div className="space-y-6">
          <section className="rounded-xl border border-[#233042] bg-[#121A24] p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-100">
              Commandes validées ({progress.masteredCommands.length})
            </h2>
            {progress.masteredCommands.length === 0 ? (
              <p className="text-xs text-slate-500">
                Terminez une étape dans le simulateur pour enregistrer vos premières commandes maîtrisées.
              </p>
            ) : (
              <div className="max-h-52 overflow-y-auto terminal-scroll space-y-1.5 pr-1">
                {progress.masteredCommands.map((cmd) => (
                  <div
                    key={cmd}
                    className="rounded border border-[#1E2A3A] bg-[#0B1118] px-3 py-1.5 font-mono text-xs text-emerald-300"
                  >
                    {cmd}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-[#233042] bg-[#121A24] p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-100">
              Journal des erreurs ({progress.mistakes.length})
            </h2>
            {progress.mistakes.length === 0 ? (
              <p className="text-xs text-slate-500">
                Aucune erreur enregistrée pour le moment.
              </p>
            ) : (
              <div className="max-h-52 overflow-y-auto terminal-scroll space-y-2 pr-1">
                {progress.mistakes.slice(0, 15).map((m) => (
                  <div
                    key={m.id}
                    className="rounded border border-red-500/20 bg-red-950/15 px-3 py-2 text-xs space-y-0.5"
                  >
                    <div className="font-mono text-red-300">{m.command}</div>
                    <div className="text-slate-400">{m.reason}</div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
