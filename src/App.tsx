import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  LayoutGrid,
  Play,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { TopBar, AppView } from './components/TopBar';
import { TopologyCanvas } from './components/TopologyCanvas';
import { TerminalEmulator } from './components/TerminalEmulator';
import { WordArena } from './components/WordArena';
import { LevelCatalogView } from './components/LevelCatalogView';
import { ProgressionView } from './components/ProgressionView';
import { CliReferenceView } from './components/CliReferenceView';
import {
  getScenariosForTrack,
  LEVEL_INFO,
  SCENARIOS,
  SIM1_SCENARIOS,
  SIM2_SCENARIOS,
  SIM3_SCENARIOS,
  SIMULATOR_TRACK_INFO,
} from './data/scenarios';
import {
  executeAutomationScript,
  executeDeviceCommand,
  getDevicePrompt,
  simulatePing,
} from './engine/simulator';
import {
  loadProgress,
  recordCompletion,
  recordMistake,
  resetProgressStorage,
} from './engine/progress';
import {
  DeviceState,
  DiagnosticChoice,
  LevelNumber,
  NetworkLink,
  PingResult,
  Scenario,
  SimulatorTrack,
  TerminalEntry,
  UserProgress,
} from './types/network';

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function isSimulatorView(view: AppView): view is 'sim1' | 'sim2' | 'sim3' {
  return view === 'sim1' || view === 'sim2' || view === 'sim3';
}

function viewToTrack(view: 'sim1' | 'sim2' | 'sim3'): SimulatorTrack {
  if (view === 'sim2') return 2;
  if (view === 'sim3') return 3;
  return 1;
}

function trackToView(track: SimulatorTrack): 'sim1' | 'sim2' | 'sim3' {
  if (track === 2) return 'sim2';
  if (track === 3) return 'sim3';
  return 'sim1';
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('sim1');
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());

  const [lastScenarioByTrack, setLastScenarioByTrack] = useState<Record<SimulatorTrack, Scenario>>({
    1: SIM1_SCENARIOS[0],
    2: SIM2_SCENARIOS[0],
    3: SIM3_SCENARIOS[0],
  });

  const [scenario, setScenario] = useState<Scenario>(SIM1_SCENARIOS[0]);
  const [devices, setDevices] = useState<Record<string, DeviceState>>(
    () => SIM1_SCENARIOS[0].createInitialTopology().devices
  );
  const [links, setLinks] = useState<NetworkLink[]>(
    () => SIM1_SCENARIOS[0].createInitialTopology().links
  );
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(
    SIM1_SCENARIOS[0].steps[0].targetDeviceId
  );

  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [completedStepIds, setCompletedStepIds] = useState<string[]>([]);
  const [bufferTokens, setBufferTokens] = useState<string[]>([]);
  const [terminalEntries, setTerminalEntries] = useState<TerminalEntry[]>([]);
  const [activePacketTrace, setActivePacketTrace] = useState<PingResult | null>(null);
  const [connectivityResults, setConnectivityResults] = useState<
    Record<string, { passed: boolean; message: string }>
  >({});

  const [showHint, setShowHint] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'error' | 'success' | 'info';
    message: string;
  } | null>(null);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [scenarioErrors, setScenarioErrors] = useState(0);
  const [missionCompleted, setMissionCompleted] = useState(false);
  const [stepDiagnosticCmds, setStepDiagnosticCmds] = useState<string[]>([]);
  const [resetNonce, setResetNonce] = useState(0);

  const activeTrack: SimulatorTrack = scenario.track ?? 1;
  const currentStep = scenario.steps[currentStepIdx] ?? scenario.steps[0];
  const selectedDevice = devices[selectedDeviceId] ?? Object.values(devices)[0];

  const diagnosticUnlocked = useMemo(() => {
    if (!currentStep.isDiagnosticStep) return false;
    if (!currentStep.expectedDiagnosticKeywords?.length) {
      return stepDiagnosticCmds.length > 0;
    }
    return currentStep.expectedDiagnosticKeywords.some((kw) =>
      stepDiagnosticCmds.some((cmd) => cmd.includes(kw.toLowerCase()))
    );
  }, [currentStep, stepDiagnosticCmds]);

  // Mission timer
  useEffect(() => {
    if (!isSimulatorView(activeView) || missionCompleted) return;
    const timer = window.setInterval(() => {
      setElapsedSec((t) => t + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeView, missionCompleted, scenario.id]);

  const startScenario = useCallback((nextScenario: Scenario) => {
    const topo = nextScenario.createInitialTopology();
    const targetTrack: SimulatorTrack = nextScenario.track ?? 1;
    setLastScenarioByTrack((prev) => ({ ...prev, [targetTrack]: nextScenario }));
    setScenario(nextScenario);
    setDevices(topo.devices);
    setLinks(topo.links);
    setCurrentStepIdx(0);
    setCompletedStepIds([]);
    setSelectedDeviceId(nextScenario.steps[0].targetDeviceId);
    setBufferTokens([]);
    setTerminalEntries([]);
    setActivePacketTrace(null);
    setConnectivityResults({});
    setShowHint(false);
    setFeedbackBanner(null);
    setElapsedSec(0);
    setScenarioErrors(0);
    setMissionCompleted(false);
    setStepDiagnosticCmds([]);
    setResetNonce((n) => n + 1);
    setActiveView(trackToView(targetTrack));
  }, []);

  const handleSelectTopView = useCallback(
    (view: AppView) => {
      if (isSimulatorView(view)) {
        const targetTrack = viewToTrack(view);
        if ((scenario.track ?? 1) !== targetTrack) {
          startScenario(lastScenarioByTrack[targetTrack]);
          return;
        }
      }
      setActiveView(view);
    },
    [lastScenarioByTrack, scenario.track, startScenario]
  );

  const runConnectivitySuite = useCallback(
    (targetDevices: Record<string, DeviceState>, targetLinks: NetworkLink[]) => {
      const results: Record<string, { passed: boolean; message: string }> = {};
      let lastPing: PingResult | null = null;
      let allPassed = true;

      for (const test of scenario.connectivityTests) {
        const res = simulatePing(
          test.fromDeviceId,
          test.targetIpOrHost,
          targetDevices,
          targetLinks,
          test.protocol ?? 'icmp'
        );
        lastPing = res;
        const ok = res.success === test.expectedReachable;
        if (!ok) allPassed = false;
        results[test.id] = {
          passed: ok,
          message: ok
            ? test.expectedReachable
              ? res.summary
              : `Isolation / filtrage confirmé : ${res.summary}`
            : `Attendu ${test.expectedReachable ? 'joignable' : 'bloqué'} — ${res.summary}`,
        };
      }

      setConnectivityResults(results);
      if (lastPing) setActivePacketTrace(lastPing);
      return allPassed;
    },
    [scenario.connectivityTests]
  );

  const checkStepAndAdvance = useCallback(
    (updatedDevices: Record<string, DeviceState>, updatedLinks: NetworkLink[]) => {
      const check = currentStep.verifyState(updatedDevices);
      if (!check.passed) return false;

      const nextCompleted = Array.from(new Set([...completedStepIds, currentStep.id]));
      setCompletedStepIds(nextCompleted);
      setFeedbackBanner({ type: 'success', message: check.message });

      if (currentStepIdx + 1 < scenario.steps.length) {
        const nextIdx = currentStepIdx + 1;
        setCurrentStepIdx(nextIdx);
        setSelectedDeviceId(scenario.steps[nextIdx].targetDeviceId);
        setShowHint(false);
        setStepDiagnosticCmds([]);
      } else {
        const testsOk =
          scenario.connectivityTests.length === 0 ||
          runConnectivitySuite(updatedDevices, updatedLinks);

        if (testsOk) {
          const score = Math.max(50, Math.min(100, 100 - scenarioErrors * 5));
          const allCmds = scenario.steps.flatMap((s) => s.expectedCommands);
          setProgress((prev) =>
            recordCompletion(
              prev,
              {
                scenarioId: scenario.id,
                level: scenario.level,
                completedAt: Date.now(),
                timeSeconds: Math.max(1, elapsedSec),
                errorsCount: scenarioErrors,
                score,
                masteredCommands: allCmds,
              },
              scenario.domains
            )
          );
          setMissionCompleted(true);
        } else {
          setFeedbackBanner({
            type: 'info',
            message:
              'Configuration de l’étape validée, mais un test de connectivité échoue encore. Vérifiez les résultats ci-dessous.',
          });
        }
      }
      return true;
    },
    [
      currentStep,
      completedStepIds,
      currentStepIdx,
      scenario,
      runConnectivitySuite,
      scenarioErrors,
      elapsedSec,
    ]
  );

  const handleExecuteCommand = useCallback(
    (rawCommand: string) => {
      if (!rawCommand.trim() || !selectedDevice) return;
      const promptBefore = getDevicePrompt(selectedDevice);
      const result = executeDeviceCommand(selectedDevice.id, rawCommand, devices, links);

      setDevices(result.devices);
      if (result.pingResult) {
        setActivePacketTrace(result.pingResult);
      }

      const entry: TerminalEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        deviceId: selectedDevice.id,
        prompt: promptBefore,
        command: rawCommand,
        output: result.output,
        status: result.status,
        timestamp: Date.now(),
      };
      setTerminalEntries((prev) => [...prev, entry]);

      const lowerCmd = rawCommand.trim().toLowerCase();
      const isDiagCmd =
        lowerCmd.startsWith('ping ') ||
        lowerCmd.startsWith('traceroute ') ||
        lowerCmd.startsWith('tracert ') ||
        lowerCmd.startsWith('show ') ||
        lowerCmd.startsWith('sh ') ||
        lowerCmd.startsWith('do show ') ||
        lowerCmd === 'ip addr' ||
        lowerCmd === 'ipconfig' ||
        lowerCmd.startsWith('dhclient') ||
        lowerCmd === 'ip dhcp' ||
        lowerCmd === 'ufw status' ||
        lowerCmd.startsWith('nslookup ') ||
        lowerCmd.startsWith('curl ') ||
        lowerCmd.startsWith('ssh ') ||
        lowerCmd.startsWith('telnet ') ||
        lowerCmd.startsWith('ss ');

      if (currentStep.isDiagnosticStep && isDiagCmd) {
        const nextCmds = [...stepDiagnosticCmds, lowerCmd];
        setStepDiagnosticCmds(nextCmds);
        const unlockedNow =
          !currentStep.expectedDiagnosticKeywords?.length ||
          currentStep.expectedDiagnosticKeywords.some((kw) =>
            nextCmds.some((c) => c.includes(kw.toLowerCase()))
          );
        if (unlockedNow && currentStep.diagnosticChoices?.length) {
          setFeedbackBanner({
            type: 'info',
            message:
              'Test exécuté ! Analysez le résultat dans le terminal puis sélectionnez la cause de la panne ci-dessous.',
          });
        } else if (!currentStep.diagnosticChoices?.length) {
          checkStepAndAdvance(result.devices, links);
        }
        return;
      }

      if (result.status === 'error') {
        setScenarioErrors((e) => e + 1);
        setProgress((prev) =>
          recordMistake(prev, scenario.id, scenario.level, rawCommand, result.output)
        );
        setFeedbackBanner({ type: 'error', message: result.output });
      } else {
        setFeedbackBanner(null);
        checkStepAndAdvance(result.devices, links);
      }
    },
    [selectedDevice, devices, links, scenario.id, scenario.level, currentStep, stepDiagnosticCmds, checkStepAndAdvance]
  );

  const handleSelectDiagnosticChoice = useCallback(
    (choice: DiagnosticChoice) => {
      if (!choice.isCorrect) {
        setScenarioErrors((e) => e + 1);
        setProgress((prev) =>
          recordMistake(prev, scenario.id, scenario.level, choice.label, choice.explanation)
        );
        setFeedbackBanner({ type: 'error', message: choice.explanation });
        return;
      }

      const nextCompleted = Array.from(new Set([...completedStepIds, currentStep.id]));
      setCompletedStepIds(nextCompleted);
      setFeedbackBanner({ type: 'success', message: `Diagnostic confirmé : ${choice.explanation}` });
      setStepDiagnosticCmds([]);

      if (currentStepIdx + 1 < scenario.steps.length) {
        const nextIdx = currentStepIdx + 1;
        setCurrentStepIdx(nextIdx);
        setSelectedDeviceId(scenario.steps[nextIdx].targetDeviceId);
        setShowHint(false);
      }
    },
    [scenario.id, scenario.level, completedStepIds, currentStep.id, currentStepIdx, scenario.steps]
  );

  const handleExecuteBuffer = useCallback(() => {
    if (bufferTokens.length === 0) return;
    const cmd = bufferTokens.join(' ');
    setBufferTokens([]);
    handleExecuteCommand(cmd);
  }, [bufferTokens, handleExecuteCommand]);

  const handleDistractorClicked = useCallback(
    (token: string) => {
      setScenarioErrors((e) => e + 1);
      const msg = `Mot intrus détecté : "${token}" ne fait pas partie de cette configuration.`;
      setProgress((prev) => recordMistake(prev, scenario.id, scenario.level, token, msg));
      setFeedbackBanner({ type: 'error', message: msg });
    },
    [scenario.id, scenario.level]
  );

  const handleApplyTemplateLines = useCallback(
    (commands: string[]) => {
      if (!selectedDevice) return;
      let currDevs = devices;
      const newEntries: TerminalEntry[] = [];
      let hadError = false;

      for (const cmd of commands) {
        const dev = currDevs[selectedDevice.id];
        const promptBefore = getDevicePrompt(dev);
        const res = executeDeviceCommand(selectedDevice.id, cmd, currDevs, links);
        currDevs = res.devices;
        newEntries.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          deviceId: selectedDevice.id,
          prompt: promptBefore,
          command: cmd,
          output: res.output,
          status: res.status,
          timestamp: Date.now(),
        });
        if (res.status === 'error') {
          hadError = true;
          setScenarioErrors((e) => e + 1);
          setProgress((prev) =>
            recordMistake(prev, scenario.id, scenario.level, cmd, res.output)
          );
        }
      }

      setDevices(currDevs);
      setTerminalEntries((prev) => [...prev, ...newEntries]);

      if (!hadError) {
        const advanced = checkStepAndAdvance(currDevs, links);
        if (!advanced) {
          const check = currentStep.verifyState(currDevs);
          setScenarioErrors((e) => e + 1);
          setFeedbackBanner({ type: 'error', message: check.message });
        }
      } else {
        setFeedbackBanner({
          type: 'error',
          message: 'Certains mots choisis ne correspondent pas à la syntaxe attendue.',
        });
      }
    },
    [
      selectedDevice,
      devices,
      links,
      scenario.id,
      scenario.level,
      checkStepAndAdvance,
      currentStep,
    ]
  );

  const handleRunAutomationScript = useCallback(
    (scriptLines: string[]) => {
      if (!selectedDevice) return;
      const res = executeAutomationScript(scriptLines, devices, links);
      setDevices(res.devices);
      setTerminalEntries((prev) => [
        ...prev,
        {
          id: `${Date.now()}-script`,
          deviceId: selectedDevice.id,
          prompt: getDevicePrompt(selectedDevice),
          command: `run-script (${currentStep.scriptKind ?? 'automation'})`,
          output: res.output,
          status: res.status,
          timestamp: Date.now(),
        },
      ]);

      if (res.status === 'error') {
        setScenarioErrors((e) => e + 1);
        setFeedbackBanner({ type: 'error', message: res.output });
        return;
      }

      const ok = checkStepAndAdvance(res.devices, links);
      if (!ok) {
        const check = currentStep.verifyState(res.devices);
        setScenarioErrors((e) => e + 1);
        setFeedbackBanner({ type: 'error', message: check.message });
      }
    },
    [selectedDevice, devices, links, currentStep, checkStepAndAdvance]
  );

  // Global keyboard shortcuts when not inside input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isSimulatorView(activeView)) return;
      const tag = (document.activeElement?.tagName ?? '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Enter' && bufferTokens.length > 0) {
        e.preventDefault();
        handleExecuteBuffer();
      } else if (e.key === 'Backspace' && bufferTokens.length > 0) {
        e.preventDefault();
        setBufferTokens((prev) => prev.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeView, bufferTokens.length, handleExecuteBuffer]);

  const orderedTrackScenarios = useMemo(
    () =>
      [...getScenariosForTrack(activeTrack)].sort(
        (a, b) => a.level - b.level || a.orderInLevel - b.orderInLevel
      ),
    [activeTrack]
  );

  const levelScenarios = useMemo(
    () => orderedTrackScenarios.filter((s) => s.level === scenario.level),
    [orderedTrackScenarios, scenario.level]
  );

  const currentLevelIdx = useMemo(
    () => levelScenarios.findIndex((s) => s.id === scenario.id),
    [levelScenarios, scenario.id]
  );

  const prevScenarioInLevel = currentLevelIdx > 0 ? levelScenarios[currentLevelIdx - 1] : null;
  const nextScenarioInLevel =
    currentLevelIdx >= 0 && currentLevelIdx + 1 < levelScenarios.length
      ? levelScenarios[currentLevelIdx + 1]
      : null;

  const nextScenario = useMemo(() => {
    const idx = orderedTrackScenarios.findIndex((s) => s.id === scenario.id);
    return idx >= 0 && idx + 1 < orderedTrackScenarios.length
      ? orderedTrackScenarios[idx + 1]
      : null;
  }, [orderedTrackScenarios, scenario.id]);

  const handleGlobalTest = () => {
    if (!isSimulatorView(activeView)) {
      setActiveView(trackToView(activeTrack));
    }
    const allStepsOk = scenario.steps.every((st) => st.verifyState(devices).passed);
    const testsOk =
      scenario.connectivityTests.length === 0 || runConnectivitySuite(devices, links);

    if (allStepsOk && testsOk) {
      setFeedbackBanner({
        type: 'success',
        message: 'Tous les tests de configuration et de connectivité sont validés.',
      });
      if (!missionCompleted) {
        checkStepAndAdvance(devices, links);
      }
    } else {
      const check = currentStep.verifyState(devices);
      setFeedbackBanner({
        type: check.passed ? 'info' : 'error',
        message: check.passed
          ? 'Étape courante OK, mais vérifiez les tests de connectivité ou les étapes restantes.'
          : check.message,
      });
    }
  };

  const trackInfo = SIMULATOR_TRACK_INFO[activeTrack];

  return (
    <div className="min-h-screen bg-[#0B1118] text-slate-100 flex flex-col">
      <TopBar
        activeView={activeView}
        onSelectView={handleSelectTopView}
        onRunGlobalTest={handleGlobalTest}
      />

      {activeView === 'levels' && (
        <LevelCatalogView
          progress={progress}
          activeScenarioId={scenario.id}
          onSelectScenario={startScenario}
        />
      )}

      {activeView === 'progression' && (
        <ProgressionView
          progress={progress}
          onResetProgress={() => setProgress(resetProgressStorage())}
        />
      )}

      {activeView === 'reference' && <CliReferenceView />}

      {isSimulatorView(activeView) && (
        <main className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 py-5 space-y-5 flex-1">
          {/* Level & Scenario Workspace Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#233042] pb-4">
            <div className="flex flex-wrap items-center gap-3">
              {/* Level Selector */}
              <div className="flex items-center gap-1 rounded-lg border border-[#233042] bg-[#121A24] p-1">
                {([1, 2, 3, 4, 5, 6] as LevelNumber[]).map((lvl) => {
                  const active = scenario.level === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => {
                        const first = orderedTrackScenarios.find((s) => s.level === lvl);
                        if (first) startScenario(first);
                      }}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-sky-500 text-slate-950'
                          : 'text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      Niv. {lvl}
                    </button>
                  );
                })}
              </div>

              {/* Compact Scenario Selector within Level */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={!prevScenarioInLevel}
                  onClick={() => prevScenarioInLevel && startScenario(prevScenarioInLevel)}
                  title="Exercice précédent dans ce niveau"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#233042] bg-[#121A24] text-slate-300 hover:border-sky-500/50 hover:text-slate-100 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <select
                  aria-label="Sélectionner un exercice dans le niveau"
                  value={scenario.id}
                  onChange={(e) => {
                    const found = levelScenarios.find((s) => s.id === e.target.value);
                    if (found) startScenario(found);
                  }}
                  className="h-8 max-w-[290px] sm:max-w-[360px] rounded-lg border border-sky-400/50 bg-[#152233] px-2.5 text-xs font-medium text-sky-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  {levelScenarios.map((sc) => {
                    const done = Boolean(progress.completions[sc.id]);
                    return (
                      <option key={sc.id} value={sc.id} className="bg-[#0B1118] text-slate-100">
                        {done ? '✓ ' : ''}
                        {sc.title}
                      </option>
                    );
                  })}
                </select>

                <button
                  type="button"
                  disabled={!nextScenarioInLevel}
                  onClick={() => nextScenarioInLevel && startScenario(nextScenarioInLevel)}
                  title="Exercice suivant dans ce niveau"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#233042] bg-[#121A24] text-slate-300 hover:border-sky-500/50 hover:text-slate-100 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                <span className="px-1.5 font-mono text-xs text-slate-400 tabular-nums">
                  {currentLevelIdx + 1}/{levelScenarios.length}
                </span>

                <button
                  type="button"
                  onClick={() => setActiveView('levels')}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#233042] bg-[#121A24] px-2.5 text-xs font-medium text-slate-300 hover:border-sky-500/40 hover:text-slate-100 transition-colors whitespace-nowrap"
                >
                  <LayoutGrid className="w-3.5 h-3.5 text-sky-400" />
                  <span>Catalogue ({SCENARIOS.length})</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-400 tabular-nums shrink-0">
              <span>
                Temps : <strong className="font-mono text-slate-200">{formatElapsed(elapsedSec)}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Erreurs : <strong className="font-mono text-slate-200">{scenarioErrors}</strong>
              </span>
              <button
                type="button"
                onClick={() => startScenario(scenario)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#233042] bg-[#121A24] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-slate-100 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Réinitialiser</span>
              </button>
            </div>
          </div>

          {/* Scenario Headline & Briefing */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span className="font-semibold text-sky-400">{trackInfo.label}</span>
                <span aria-hidden="true">·</span>
                <span>{LEVEL_INFO[scenario.level].title}</span>
                <span aria-hidden="true">·</span>
                <span>{scenario.domains.join(' / ')}</span>
              </div>
              <h1 className="text-xl font-bold text-slate-100">{scenario.title}</h1>
              <p className="text-sm text-slate-300 leading-relaxed">{scenario.briefing}</p>
            </div>

            {missionCompleted && (
              <div className="flex items-center gap-3 rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-4 py-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <div className="text-xs">
                  <div className="font-semibold text-emerald-200">Mission accomplie</div>
                  <div className="text-emerald-300/80 tabular-nums">
                    Score {Math.max(50, 100 - scenarioErrors * 5)}% · {formatElapsed(elapsedSec)}
                  </div>
                </div>
                {nextScenario && (
                  <button
                    type="button"
                    onClick={() => startScenario(nextScenario)}
                    className="ml-2 inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition-colors whitespace-nowrap"
                  >
                    <span>Suivant</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Two-Zone Interactive Stage + Control Deck */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT STAGE (7/12 = ~58%) */}
            <div className="lg:col-span-7 space-y-5">
              <TopologyCanvas
                devices={devices}
                links={links}
                selectedDeviceId={selectedDeviceId}
                targetStepDeviceId={currentStep.targetDeviceId}
                onSelectDevice={(id) => {
                  setSelectedDeviceId(id);
                  setBufferTokens([]);
                }}
                activePacketTrace={activePacketTrace}
              />

              {/* Active Step Objective & Connectivity Suite */}
              <div className="rounded-xl border border-[#233042] bg-[#121A24] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {scenario.steps.map((st, idx) => {
                      const done = completedStepIds.includes(st.id);
                      const active = idx === currentStepIdx;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            setCurrentStepIdx(idx);
                            setSelectedDeviceId(st.targetDeviceId);
                            setShowHint(false);
                            setBufferTokens([]);
                            setStepDiagnosticCmds([]);
                          }}
                          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-sky-500 text-slate-950 font-semibold'
                              : done
                              ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40'
                              : 'bg-[#192330] text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {done ? '✓ ' : ''}Étape {idx + 1} ({st.targetDeviceId})
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowHint((h) => !h)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#2A394E] bg-[#182230] px-2.5 py-1 text-xs text-slate-300 hover:text-slate-100 transition-colors"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-amber-400" />
                      <span>{showHint ? 'Masquer l’indice' : 'Indice'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const ok = checkStepAndAdvance(devices, links);
                        if (!ok) {
                          const check = currentStep.verifyState(devices);
                          setFeedbackBanner({ type: 'error', message: check.message });
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-md bg-sky-500/15 border border-sky-400/40 px-3 py-1 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Vérifier l’étape</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-sm font-semibold text-slate-100">
                    {currentStep.title} — Équipement cible :{' '}
                    <button
                      type="button"
                      onClick={() => setSelectedDeviceId(currentStep.targetDeviceId)}
                      className="font-mono text-sky-400 underline underline-offset-2"
                    >
                      {devices[currentStep.targetDeviceId]?.hostname ?? currentStep.targetDeviceId}
                    </button>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{currentStep.instruction}</p>
                  {showHint && (
                    <div className="mt-2 rounded-lg border border-amber-500/30 bg-amber-950/20 px-3 py-2 font-mono text-xs text-amber-200">
                      {currentStep.hint}
                    </div>
                  )}
                </div>

                {scenario.connectivityTests.length > 0 && (
                  <div className="border-t border-[#1D2837] pt-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-300">
                        Tests de connectivité (Ping / Traceroute / HTTP)
                      </span>
                      <button
                        type="button"
                        onClick={() => runConnectivitySuite(devices, links)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300"
                      >
                        <Play className="w-3 h-3" />
                        <span>Exécuter les tests</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {scenario.connectivityTests.map((t) => {
                        const r = connectivityResults[t.id];
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              const res = simulatePing(
                                t.fromDeviceId,
                                t.targetIpOrHost,
                                devices,
                                links,
                                t.protocol ?? 'icmp'
                              );
                              setActivePacketTrace(res);
                              const ok = res.success === t.expectedReachable;
                              setConnectivityResults((prev) => ({
                                ...prev,
                                [t.id]: { passed: ok, message: res.summary },
                              }));
                            }}
                            className={`text-left rounded-lg border px-3 py-2 text-xs transition-colors ${
                              !r
                                ? 'border-[#233042] bg-[#0D141D] text-slate-300 hover:border-sky-500/40'
                                : r.passed
                                ? 'border-emerald-500/40 bg-emerald-950/25 text-emerald-200'
                                : 'border-red-500/40 bg-red-950/25 text-red-200'
                            }`}
                          >
                            <div className="font-medium flex items-center justify-between gap-2">
                              <span>{t.label}</span>
                              {r && (
                                <span className="font-mono text-[11px]">
                                  {r.passed ? 'OK' : 'ÉCHEC'}
                                </span>
                              )}
                            </div>
                            {r && <div className="text-[11px] opacity-80 mt-0.5 truncate">{r.message}</div>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Live Device Inspector */}
              {selectedDevice && (
                <div className="rounded-xl border border-[#233042] bg-[#121A24] p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-200">
                      État en direct · {selectedDevice.hostname}
                    </span>
                    <span className="text-slate-400">
                      {selectedDevice.type.toUpperCase()}
                      {selectedDevice.defaultGateway ? ` · GW ${selectedDevice.defaultGateway}` : ''}
                      {selectedDevice.ipRouting ? ' · IP Routing ON' : ''}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left font-mono text-xs">
                      <thead className="border-b border-[#1D2837] text-[11px] text-slate-400 font-sans">
                        <tr>
                          <th className="py-1.5 pr-3">Interface</th>
                          <th className="py-1.5 pr-3">IP / Masque</th>
                          <th className="py-1.5 pr-3">Mode / VLAN</th>
                          <th className="py-1.5">État</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#18222F]">
                        {Object.values(selectedDevice.interfaces).map((iface) => (
                          <tr key={iface.name}>
                            <td className="py-1.5 pr-3 text-sky-300">{iface.name}</td>
                            <td className="py-1.5 pr-3 text-slate-200">
                              {iface.ip ? `${iface.ip} / ${iface.mask ?? ''}` : '—'}
                            </td>
                            <td className="py-1.5 pr-3 text-slate-300">
                              {iface.switchportMode === 'trunk'
                                ? `Trunk (native ${iface.trunkNativeVlan ?? 1})`
                                : iface.accessVlan
                                ? `Access VLAN ${iface.accessVlan}`
                                : iface.encapsulationDot1Q
                                ? `dot1Q ${iface.encapsulationDot1Q}`
                                : iface.natDirection
                                ? `NAT ${iface.natDirection}`
                                : 'Routed'}
                            </td>
                            <td className="py-1.5">
                              <span
                                className={
                                  iface.shutdown ? 'text-red-400' : 'text-emerald-400'
                                }
                              >
                                {iface.shutdown ? 'DOWN (shut)' : 'UP'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {selectedDevice.type === 'router' && selectedDevice.ospf && (
                    <div className="text-xs font-mono text-slate-300 border-t border-[#1D2837] pt-2">
                      OSPF Process {selectedDevice.ospf.processId} · Networks:{' '}
                      {selectedDevice.ospf.networks.map((n) => `${n.network}/${n.area}`).join(', ')}
                    </div>
                  )}
                  {selectedDevice.acls.length > 0 && (
                    <div className="text-xs font-mono text-amber-300 border-t border-[#1D2837] pt-2 flex items-center gap-2">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        ACLs actives : {selectedDevice.acls.map((a) => `${a.id} (${a.action})`).join(', ')}
                      </span>
                    </div>
                  )}
                  {(selectedDevice.firewall?.enabled || selectedDevice.firewall?.webFilterMode) && (
                    <div className="text-xs font-mono text-sky-300 border-t border-[#1D2837] pt-2 space-y-0.5">
                      {selectedDevice.firewall.enabled && (
                        <div>
                          Firewall L4/L7 ACTIF (default {selectedDevice.firewall.defaultAction ?? 'allow'}) ·{' '}
                          {selectedDevice.firewall.rules.length} règle(s)
                        </div>
                      )}
                      {selectedDevice.firewall.webFilterMode && (
                        <div>
                          Web Filter ({selectedDevice.firewall.webFilterMode}) · Bloqués :{' '}
                          {(selectedDevice.firewall.blockedDomains ?? []).join(', ') || 'aucun'}
                        </div>
                      )}
                    </div>
                  )}
                  {(selectedDevice.dhcpSnoopingEnabled || selectedDevice.dot1xEnabled) && (
                    <div className="text-xs font-mono text-emerald-300 border-t border-[#1D2837] pt-2">
                      {selectedDevice.dhcpSnoopingEnabled
                        ? `DHCP Snooping ON (VLAN ${selectedDevice.dhcpSnoopingVlans?.join(',') || 'all'})`
                        : ''}
                      {selectedDevice.dhcpSnoopingEnabled && selectedDevice.dot1xEnabled ? ' · ' : ''}
                      {selectedDevice.dot1xEnabled ? 'NAC 802.1X ON' : ''}
                    </div>
                  )}
                  {selectedDevice.linux?.dnsFilterEnabled && (
                    <div className="text-xs font-mono text-amber-300 border-t border-[#1D2837] pt-2">
                      DNS Filter ACTIF · Bloqués : {(selectedDevice.linux.blockedDnsDomains ?? []).join(', ') || 'aucun'}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* RIGHT CONTROL DECK (5/12 = ~42%) */}
            <div className="lg:col-span-5 space-y-5">
              {selectedDevice && (
                <TerminalEmulator
                  device={selectedDevice}
                  entries={terminalEntries}
                  bufferTokens={bufferTokens}
                  onBackspace={() => setBufferTokens((prev) => prev.slice(0, -1))}
                  onClearBuffer={() => setBufferTokens([])}
                  onExecuteBuffer={handleExecuteBuffer}
                  onExecuteRawCommand={handleExecuteCommand}
                />
              )}

              <WordArena
                scenarioId={scenario.id}
                resetNonce={resetNonce}
                level={scenario.level}
                step={currentStep}
                scenarioValues={scenario.scenarioValues}
                diagnosticUnlocked={diagnosticUnlocked}
                onSelectDiagnosticChoice={handleSelectDiagnosticChoice}
                onAddToken={(tok) => setBufferTokens((prev) => [...prev, tok])}
                onDistractorClicked={handleDistractorClicked}
                onApplyTemplateLines={handleApplyTemplateLines}
                onRunAutomationScript={handleRunAutomationScript}
                feedbackBanner={feedbackBanner}
              />
            </div>
          </div>
        </main>
      )}
    </div>
  );
}
