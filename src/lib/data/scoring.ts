import { sounds } from '#lib/data/sounds.js';
import type { Sound } from '#lib/speech/tts.js';

/** How a game is scored; the results URL accepts only these. */
export const SCORING_MODES = ['score', 'pexeso', 'chain'] as const;
export type ScoringMode = (typeof SCORING_MODES)[number];

export interface Tier {
  emoji: string;
  title: string;
  stars: string;
  sound: Sound;
  suffix: string;
}

interface ScoreConfig {
  type: 'score';
  tiers: { min: number; tier: Tier }[];
}

interface TimeConfig {
  type: 'time';
  /** Seconds per unit (pair / card) for gold and silver thresholds. */
  secsPerUnit: [number, number];
  resultText: (correct: number, total: number) => string;
  tiers: Tier[];
}

export type ScoringConfig = ScoreConfig | TimeConfig;

const scoreTiers: Tier[] = [
  {
    emoji: '🥇',
    title: 'Skvělé!',
    stars: '⭐⭐⭐',
    sound: sounds.great_champion,
    suffix: 'Jsi šampion!',
  },
  {
    emoji: '🥈',
    title: 'Dobrá práce!',
    stars: '⭐⭐',
    sound: sounds.good_job,
    suffix: 'Ještě trochu trénuj!',
  },
  {
    emoji: '🥉',
    title: 'Nevzdávej to!',
    stars: '⭐',
    sound: sounds.dont_give_up,
    suffix: 'Zkus to znovu!',
  },
];

/** Score-based tiers; also the fallback for time modes without a time. */
export const scoreScoring: ScoreConfig = {
  type: 'score',
  tiers: [
    { min: 0.9, tier: scoreTiers[0] },
    { min: 0.6, tier: scoreTiers[1] },
    { min: 0, tier: scoreTiers[2] },
  ],
};

export const scoring: Record<ScoringMode, ScoringConfig> = {
  score: scoreScoring,
  pexeso: {
    type: 'time',
    secsPerUnit: [20, 40],
    resultText: (_c, total) => `Všech ${total} párů`,
    tiers: scoreTiers,
  },
  chain: {
    type: 'time',
    secsPerUnit: [10, 20],
    resultText: () => `Správné pořadí`,
    tiers: scoreTiers,
  },
};

export function getTimeTier(config: TimeConfig, seconds: number, total = 1): Tier {
  if (seconds < config.secsPerUnit[0] * total) return config.tiers[0];
  if (seconds < config.secsPerUnit[1] * total) return config.tiers[1];
  return config.tiers[2];
}

export function getScoreTier(config: ScoreConfig, pct: number): Tier {
  return config.tiers.find((t) => pct >= t.min)!.tier;
}

export function getTimerIcon(mode: ScoringMode, seconds: number, total?: number): string {
  const config = scoring[mode];
  if (config.type !== 'time') return '';
  return getTimeTier(config, seconds, total).emoji;
}

/** The medal for `correct` of `total` (score tiers); used by games with their own result screen. */
export function scoreMedal(correct: number, total: number): string {
  return getScoreTier(scoreScoring, total > 0 ? correct / total : 0).emoji;
}
