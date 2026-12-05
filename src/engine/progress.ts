import { LevelNumber, MistakeRecord, ScenarioCompletion, TechDomain, UserProgress } from '../types/network';

const STORAGE_KEY = 'netcraft_studio_progress_v1';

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

export function createEmptyProgress(): UserProgress {
  const domainScores = {} as Record<TechDomain, number>;
  ALL_DOMAINS.forEach((d) => {
    domainScores[d] = 0;
  });
  return {
    completions: {},
    masteredCommands: [],
    mistakes: [],
    totalXp: 0,
    domainScores,
  };
}

export function loadProgress(): UserProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyProgress();
    const parsed = JSON.parse(raw) as UserProgress;
    const base = createEmptyProgress();
    return {
      ...base,
      ...parsed,
      domainScores: { ...base.domainScores, ...(parsed.domainScores ?? {}) },
      masteredCommands: Array.isArray(parsed.masteredCommands) ? parsed.masteredCommands : [],
      mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
    };
  } catch {
    return createEmptyProgress();
  }
}

export function saveProgress(progress: UserProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordMistake(
  progress: UserProgress,
  scenarioId: string,
  level: LevelNumber,
  command: string,
  reason: string
): UserProgress {
  const entry: MistakeRecord = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    scenarioId,
    level,
    command,
    reason,
    timestamp: Date.now(),
  };
  const updated: UserProgress = {
    ...progress,
    mistakes: [entry, ...progress.mistakes].slice(0, 80),
  };
  saveProgress(updated);
  return updated;
}

export function recordCompletion(
  progress: UserProgress,
  completion: ScenarioCompletion,
  domains: TechDomain[]
): UserProgress {
  const prev = progress.completions[completion.scenarioId];
  const bestScore = prev ? Math.max(prev.score, completion.score) : completion.score;
  const bestTime = prev ? Math.min(prev.timeSeconds, completion.timeSeconds) : completion.timeSeconds;

  const mergedMastered = Array.from(
    new Set([...progress.masteredCommands, ...completion.masteredCommands])
  );

  const nextDomainScores = { ...progress.domainScores };
  domains.forEach((dom) => {
    const current = nextDomainScores[dom] ?? 0;
    nextDomainScores[dom] = Math.min(100, Math.max(current, Math.round(completion.score * 0.85 + 15)));
  });

  const xpGain = prev ? 25 : Math.round(completion.level * 60 + completion.score * 0.5);

  const updated: UserProgress = {
    ...progress,
    completions: {
      ...progress.completions,
      [completion.scenarioId]: {
        ...completion,
        score: bestScore,
        timeSeconds: bestTime,
      },
    },
    masteredCommands: mergedMastered,
    totalXp: progress.totalXp + xpGain,
    domainScores: nextDomainScores,
  };
  saveProgress(updated);
  return updated;
}

export function resetProgressStorage(): UserProgress {
  const empty = createEmptyProgress();
  saveProgress(empty);
  return empty;
}
