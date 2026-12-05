import React, { useMemo, useState } from 'react';
import { Shuffle, Play, AlertTriangle, CheckCircle2, Trash2, Search } from 'lucide-react';
import { DiagnosticChoice, LevelNumber, ScenarioStep } from '../types/network';

interface WordArenaProps {
  scenarioId: string;
  resetNonce?: number;
  level: LevelNumber;
  step: ScenarioStep;
  scenarioValues?: Array<{ label: string; value: string }>;
  diagnosticUnlocked?: boolean;
  onSelectDiagnosticChoice?: (choice: DiagnosticChoice) => void;
  onAddToken: (token: string) => void;
  onDistractorClicked: (token: string) => void;
  onApplyTemplateLines: (commands: string[]) => void;
  onRunAutomationScript: (scriptLines: string[]) => void;
  feedbackBanner: { type: 'error' | 'success' | 'info'; message: string } | null;
}

interface DispersedToken {
  id: string;
  text: string;
  isDistractor: boolean;
  tiltDeg: number;
  offsetY: number;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const WordArena: React.FC<WordArenaProps> = ({
  scenarioId,
  resetNonce = 0,
  level,
  step,
  scenarioValues,
  diagnosticUnlocked = false,
  onSelectDiagnosticChoice,
  onAddToken,
  onDistractorClicked,
  onApplyTemplateLines,
  onRunAutomationScript,
  feedbackBanner,
}) => {
  const [shuffleSeed, setShuffleSeed] = useState(0);

  // Level 3: Fill-in-the-blank answers map ("lineIdx-tokIdx" -> word)
  const [blankAnswers, setBlankAnswers] = useState<Record<string, string>>({});
  const [selectedBlankKey, setSelectedBlankKey] = useState<string | null>(null);

  // Level 5 (or script steps): Assembled script lines
  const [scriptLines, setScriptLines] = useState<string[]>([]);

  // Reset local state when scenario, step, or manual reset changes
  React.useEffect(() => {
    setBlankAnswers({});
    setSelectedBlankKey(null);
    setScriptLines([]);
    setShuffleSeed((s) => s + 1);
  }, [scenarioId, step.id, resetNonce]);

  // Build dispersed tokens strictly from stepTokens + distractorTokens
  const dispersedTokens: DispersedToken[] = useMemo(() => {
    const uniqueStep = Array.from(new Set(step.stepTokens));
    const uniqueDistractors = Array.from(new Set(step.distractorTokens ?? []));

    const all: DispersedToken[] = [
      ...uniqueStep.map((text, idx) => ({
        id: `tok-${idx}-${text}`,
        text,
        isDistractor: false,
        tiltDeg: ((idx * 7) % 5) - 2,
        offsetY: ((idx * 13) % 7) - 3,
      })),
      ...uniqueDistractors.map((text, idx) => ({
        id: `dist-${idx}-${text}`,
        text,
        isDistractor: true,
        tiltDeg: ((idx * 5) % 5) - 2,
        offsetY: ((idx * 11) % 7) - 3,
      })),
    ];

    return shuffleArray(all);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioId, step.id, resetNonce, shuffleSeed]);

  // Find ordered blank keys for Level 3
  const orderedBlankKeys = useMemo(() => {
    if (!step.templateLines) return [];
    const keys: string[] = [];
    step.templateLines.forEach((line, lIdx) => {
      line.displayTokens.forEach((tok, tIdx) => {
        if (tok.isBlank) keys.push(`${lIdx}-${tIdx}`);
      });
    });
    return keys;
  }, [step.templateLines]);

  const activeBlankKey =
    selectedBlankKey && orderedBlankKeys.includes(selectedBlankKey)
      ? selectedBlankKey
      : orderedBlankKeys.find((k) => !blankAnswers[k]) ?? orderedBlankKeys[0] ?? null;

  const handleTokenPress = (tok: DispersedToken) => {
    if (tok.isDistractor) {
      onDistractorClicked(tok.text);
      return;
    }

    // Level 3: Fill active blank
    if (level === 3 && step.templateLines) {
      if (!activeBlankKey) return;
      const next = { ...blankAnswers, [activeBlankKey]: tok.text };
      setBlankAnswers(next);
      // Advance to next empty blank
      const nextEmpty = orderedBlankKeys.find((k) => !next[k]);
      setSelectedBlankKey(nextEmpty ?? null);
      return;
    }

    // Level 5 / script step: Add block to script buffer
    if (step.scriptKind) {
      setScriptLines((prev) => [...prev, tok.text]);
      return;
    }

    // Standard dispersed word builder (Levels 1, 2, 4, 6)
    onAddToken(tok.text);
  };

  const handleApplyLevel3 = () => {
    if (!step.templateLines) return;
    const cmds = step.templateLines.map((line, lIdx) =>
      line.displayTokens
        .map((tok, tIdx) => {
          if (!tok.isBlank) return tok.text;
          return blankAnswers[`${lIdx}-${tIdx}`] ?? '___';
        })
        .join(' ')
    );
    if (step.scriptKind) {
      onRunAutomationScript(cmds);
    } else {
      onApplyTemplateLines(cmds);
    }
  };

  const allBlanksFilled =
    orderedBlankKeys.length > 0 && orderedBlankKeys.every((k) => Boolean(blankAnswers[k]));

  return (
    <div className="rounded-xl border border-[#233042] bg-[#121A24] p-4 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            {step.isDiagnosticStep
              ? 'Enquête : quelle commande lancer en premier ?'
              : level === 3 && step.templateLines
              ? 'Mots dispersés pour compléter les trous'
              : step.scriptKind
              ? 'Blocs de script à assembler'
              : level === 2
              ? 'Mots dispersés (attention aux intrus)'
              : 'Mots dispersés du scénario'}
          </h3>
          <p className="text-xs text-slate-400">
            {step.isDiagnosticStep
              ? `Analysez la panne avec ces ${dispersedTokens.length} jetons de diagnostic, puis identifiez la cause racine.`
              : `Uniquement les jetons nécessaires pour cette étape (${dispersedTokens.length} éléments).`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShuffleSeed((s) => s + 1)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A394E] bg-[#192432] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-[#223144] transition-colors whitespace-nowrap"
        >
          <Shuffle className="w-3.5 h-3.5 text-sky-400" />
          <span>Disperser</span>
        </button>
      </div>

      {/* Feedback Banner */}
      {feedbackBanner && (
        <div
          className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-xs ${
            feedbackBanner.type === 'error'
              ? 'border-red-500/40 bg-red-950/30 text-red-200'
              : feedbackBanner.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
              : 'border-sky-500/40 bg-sky-950/30 text-sky-200'
          }`}
        >
          {feedbackBanner.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          )}
          <span>{feedbackBanner.message}</span>
        </div>
      )}

      {/* Level 3: Fill-in-the-blank template */}
      {level === 3 && step.templateLines && (
        <div className="rounded-lg border border-[#233042] bg-[#0B1118] p-3.5 font-mono text-xs space-y-2">
          {step.templateLines.map((line, lIdx) => (
            <div key={lIdx} className="flex flex-wrap items-center gap-1.5 leading-relaxed">
              <span className="text-slate-600 select-none w-5 text-right tabular-nums">{lIdx + 1}.</span>
              {line.displayTokens.map((tok, tIdx) => {
                if (!tok.isBlank) {
                  return (
                    <span key={tIdx} className="text-slate-300">
                      {tok.text}
                    </span>
                  );
                }
                const key = `${lIdx}-${tIdx}`;
                const filled = blankAnswers[key];
                const isActive = activeBlankKey === key;
                return (
                  <button
                    key={tIdx}
                    type="button"
                    onClick={() => {
                      if (filled) {
                        const copy = { ...blankAnswers };
                        delete copy[key];
                        setBlankAnswers(copy);
                      }
                      setSelectedBlankKey(key);
                    }}
                    className={`rounded px-2 py-0.5 border transition-colors ${
                      filled
                        ? 'border-emerald-500/60 bg-emerald-950/40 text-emerald-300'
                        : isActive
                        ? 'border-sky-400 bg-sky-950/50 text-sky-300'
                        : 'border-[#33455C] bg-[#141D28] text-slate-400'
                    }`}
                  >
                    {filled ?? '____'}
                  </button>
                );
              })}
            </div>
          ))}

          <div className="pt-2 flex items-center justify-between border-t border-[#1C2634]">
            <span className="text-[11px] font-sans text-slate-400">
              Cliquez un trou rempli pour le vider.
            </span>
            <button
              type="button"
              onClick={handleApplyLevel3}
              disabled={!allBlanksFilled}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 font-sans text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-40 transition-colors"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Appliquer la configuration</span>
            </button>
          </div>
        </div>
      )}

      {/* Level 5 (or script step): Script preview & execute */}
      {(level !== 3 || !step.templateLines) && step.scriptKind && (
        <div className="rounded-lg border border-[#233042] bg-[#0B1118] p-3.5 font-mono text-xs space-y-1.5">
          <div className="flex items-center justify-between pb-1.5 border-b border-[#1C2634] font-sans text-[11px] text-slate-400">
            <span>Script assemblé ({step.scriptKind})</span>
            <button
              type="button"
              onClick={() => setScriptLines([])}
              disabled={scriptLines.length === 0}
              className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-200 disabled:opacity-40"
            >
              <Trash2 className="w-3 h-3" />
              <span>Vider</span>
            </button>
          </div>
          {scriptLines.length === 0 ? (
            <div className="py-3 text-slate-500 font-sans">
              Cliquez sur les blocs ci-dessous dans le bon ordre pour construire le script.
            </div>
          ) : (
            scriptLines.map((line, i) => (
              <div key={i} className="flex items-center justify-between gap-2 rounded bg-[#121B26] px-2.5 py-1 text-emerald-300">
                <span className="break-all">{line}</span>
                <button
                  type="button"
                  onClick={() => setScriptLines((prev) => prev.filter((_, idx) => idx !== i))}
                  className="text-slate-500 hover:text-red-400 text-[11px] shrink-0"
                >
                  ✕
                </button>
              </div>
            ))
          )}
          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={() => onRunAutomationScript(scriptLines)}
              disabled={scriptLines.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 font-sans text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40 transition-colors"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Exécuter le script</span>
            </button>
          </div>
        </div>
      )}

      {/* Dispersed Word Buttons Arena */}
      <div className="flex flex-wrap items-center justify-center gap-2.5 rounded-lg border border-dashed border-[#2A394E] bg-[#0D141D] p-4 min-h-[120px]">
        {dispersedTokens.map((tok) => (
          <button
            key={tok.id}
            type="button"
            onClick={() => handleTokenPress(tok)}
            style={{
              transform: `translateY(${tok.offsetY}px) rotate(${tok.tiltDeg * 0.4}deg)`,
            }}
            className={`min-h-[40px] rounded-lg border px-3.5 py-2 font-mono text-[13px] font-medium transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              step.scriptKind && (level !== 3 || !step.templateLines)
                ? 'border-[#2E4057] bg-[#162231] text-sky-200 hover:border-sky-400 hover:bg-[#1D2D40] text-left'
                : 'border-[#2B3B50] bg-[#182330] text-slate-100 hover:border-sky-400 hover:bg-[#1F2E40] hover:text-sky-200'
            }`}
          >
            {tok.text}
          </button>
        ))}
      </div>

      {/* Diagnostic Step Root-Cause Confirmation */}
      {step.isDiagnosticStep && step.diagnosticChoices && (
        <div className="rounded-lg border border-[#2A394E] bg-[#0B1118] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
              <Search className="w-3.5 h-3.5 text-amber-400" />
              <span>Conclusion du diagnostic : quelle est la cause de la panne ?</span>
            </span>
            {!diagnosticUnlocked && (
              <span className="text-[11px] text-amber-300">
                Lancez d’abord un test dans le terminal
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2">
            {step.diagnosticChoices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                disabled={!diagnosticUnlocked}
                onClick={() => onSelectDiagnosticChoice?.(choice)}
                className="text-left rounded-lg border border-[#263549] bg-[#131C27] px-3 py-2 text-xs text-slate-200 hover:border-sky-400 hover:bg-[#192636] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
              >
                {choice.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Optional Scenario Reference Values */}
      {scenarioValues && scenarioValues.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-[#233042] pt-3 text-xs text-slate-400">
          <span className="font-semibold text-slate-300">Paramètres du labo :</span>
          {scenarioValues.map((sv) => (
            <span key={sv.label} className="font-mono">
              <span className="text-slate-400">{sv.label}:</span>{' '}
              <span className="text-sky-300">{sv.value}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
