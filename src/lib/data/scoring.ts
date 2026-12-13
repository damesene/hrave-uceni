/** How a game is scored; the results URL accepts only these. */
export const SCORING_MODES = ['score', 'pexeso', 'chain'] as const;
export type ScoringMode = (typeof SCORING_MODES)[number];

export interface Tier {
  emoji: string;
  title: string;
  /** Stars earned, of three. */
  stars: number;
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
    stars: 3,
    suffix: 'Jsi šampion!',
  },
  {
    emoji: '🥈',
    title: 'Dobrá práce!',
    stars: 2,
    suffix: 'Ještě trochu trénuj!',
  },
  {
    emoji: '🥉',
    title: 'Nevzdávej to!',
    stars: 1,
    suffix: 'Příště to bude ještě lepší.',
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

/**
 * What the done screen (GameDone) shows: the medal, a short title, the stars,
 * the score or time in big digits with what it counts, and one closing line.
 */
export interface DoneSummary {
  medal: string;
  title: string;
  /** Stars earned of three where the scoring has them; left out, none show. */
  stars?: number;
  /** The big line: "8 / 10" or the time "⏱ 1:05"; left out, none shows. */
  score?: string;
  /** What the score counts ("správných odpovědí", "Všech 4 párů"). */
  label?: string;
  /** The closing line ("Jsi šampion!"). */
  text: string;
}

/** How the owl of the done screen reacts, and which medal it stands on. */
export type Reaction = 'gold' | 'silver' | 'bronze';

/** The owl's reaction to a medal: joy for gold, happy for silver, encouraging for bronze. */
export function medalReaction(medal: string): Reaction {
  if (medal === '🥇') return 'gold';
  if (medal === '🥈') return 'silver';
  return 'bronze';
}

/** m:ss, as on the results page ("0:29", "1:05"). */
export function formatDuration(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** A scored game's end (Math Learn, Cauldron, Train, Příklady, the clock): score tiers, "score / count". */
export function scoreSummary(score: number, count: number, label: string): DoneSummary {
  const tier = getScoreTier(scoreScoring, count > 0 ? score / count : 0);
  return {
    medal: tier.emoji,
    title: tier.title,
    stars: tier.stars,
    score: `${score} / ${count}`,
    label,
    text: tier.suffix,
  };
}

/**
 * An English game's result: time modes played without a mistake show their time
 * and its tier, everything else the score and the score tiers.
 */
export function resultSummary(result: {
  correct: number;
  total: number;
  mode: ScoringMode;
  time?: number;
}): DoneSummary {
  const { correct, total, time, mode } = result;
  const config = scoring[mode];
  if (config.type === 'time' && time !== undefined) {
    const tier = getTimeTier(config, time, total);
    return {
      medal: tier.emoji,
      title: tier.title,
      stars: tier.stars,
      score: `⏱ ${formatDuration(time)}`,
      label: config.resultText(correct, total),
      text: tier.suffix,
    };
  }
  return scoreSummary(correct, total, 'správných odpovědí');
}

/** "1 oprava", "3 opravy", "5 oprav". */
export function fixes(n: number): string {
  if (n === 1) return '1 oprava';
  if (n >= 2 && n <= 4) return `${n} opravy`;
  return `${n} oprav`;
}

/**
 * The Pyramid's end: the score tiers on the accuracy over every pyramid
 * ((cells − mistakes) / cells, never below 0; a mistake is a cell found wrong
 * at a check). The big line is "Bez chyby!" or the share in whole percent
 * (rounded down, so it never shows 90 % for a silver), the line under it the
 * fixes needed, never the word "chyba": "3 opravy z 30 políček".
 */
export function pyramidSummary(cells: number, mistakes: number): DoneSummary {
  const right = Math.max(0, cells - mistakes);
  const tier = getScoreTier(scoreScoring, cells > 0 ? right / cells : 0);
  const percent = cells > 0 ? Math.floor((right / cells) * 100) : 0;
  return {
    medal: tier.emoji,
    title: tier.title,
    stars: tier.stars,
    score: mistakes === 0 ? 'Bez chyby!' : `${percent} %`,
    label:
      mistakes === 0 ? `Všech ${cells} políček napoprvé` : `${fixes(mistakes)} z ${cells} políček`,
    text: tier.suffix,
  };
}
