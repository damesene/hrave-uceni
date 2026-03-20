import { sounds } from '$lib/data/sounds';
import type { Sound } from '$lib/speech/tts';

export type ScoringMode = 'score' | 'pexeso' | 'truefalse';

interface Tier {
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
  thresholds: [number, number];
  resultText: (correct: number, total: number) => string;
  tiers: Tier[];
}

export type ScoringConfig = ScoreConfig | TimeConfig;

const scoreTiers: Tier[] = [
  { emoji: '🥇', title: 'Skvělé!',      stars: '⭐⭐⭐', sound: sounds.great_champion, suffix: 'Jsi šampion!' },
  { emoji: '🥈', title: 'Dobrá práce!',  stars: '⭐⭐',   sound: sounds.good_job,       suffix: 'Ještě trochu trénuj!' },
  { emoji: '🥉', title: 'Nevzdávej to!', stars: '⭐',     sound: sounds.dont_give_up,   suffix: 'Zkus to znovu!' },
];

export const scoring: Record<ScoringMode, ScoringConfig> = {
  score: {
    type: 'score',
    tiers: [
      { min: 0.9, tier: scoreTiers[0] },
      { min: 0.6, tier: scoreTiers[1] },
      { min: 0,   tier: scoreTiers[2] },
    ],
  },
  pexeso: {
    type: 'time',
    thresholds: [120, 240],
    resultText: (_c, total) => `Všech ${total} párů`,
    tiers: scoreTiers,
  },
  truefalse: {
    type: 'time',
    thresholds: [50, 90],
    resultText: (correct, total) => `${correct} z ${total} správně`,
    tiers: scoreTiers,
  },
};

export function getTimeTier(config: TimeConfig, seconds: number): Tier {
  if (seconds < config.thresholds[0]) return config.tiers[0];
  if (seconds < config.thresholds[1]) return config.tiers[1];
  return config.tiers[2];
}

export function getScoreTier(config: ScoreConfig, pct: number): Tier {
  return config.tiers.find(t => pct >= t.min)!.tier;
}

export function getTimerIcon(mode: ScoringMode, seconds: number): string {
  const config = scoring[mode];
  if (config.type !== 'time') return '';
  return getTimeTier(config, seconds).emoji;
}
