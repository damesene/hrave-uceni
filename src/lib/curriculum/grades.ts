/**
 * Which subjects, games, variants, content and setting limits each grade has
 * (plan 4.2). Grade 2 is filled by entries here and content files only.
 * src/lib/curriculum/grades.test.ts checks every entry against the registry
 * and the content files.
 */
import type { EnglishGame, MathSection, WorldGame } from './games.js';
import type { EnglishSettings, MathSettings, WorldSettings } from './settings.js';
import type { SettingDef } from './types.js';

/** A grade's change to a registry setting: limits and default, never the kind. */
export type SettingOverride = Partial<Omit<Extract<SettingDef, { kind: 'number' }>, 'kind'>>;

/** Ids of a subject's number settings: the only ones a grade may override. */
type NumberSettingId<S> = {
  [K in keyof S]: S[K] extends { kind: 'number' } ? K : never;
}[keyof S] &
  string;

interface GradeSubjectBase<Game extends string, Setting extends string, Content> {
  /** Games in menu order. `variants` (a subset of the registry's) default to all. */
  games: readonly { id: Game; variants?: readonly string[] }[];
  /** Content file paths under static/, served from the site root. */
  content: Readonly<Content>;
  /** Number limits and defaults that differ from the registry, inside its limits. */
  settings?: Partial<Record<Setting, SettingOverride>>;
}

export interface EnglishGrade extends GradeSubjectBase<
  EnglishGame,
  NumberSettingId<EnglishSettings>,
  Record<'words' | 'dictionary', string>
> {
  subject: 'english';
}

export interface MathGrade extends GradeSubjectBase<
  MathSection,
  NumberSettingId<MathSettings>,
  Partial<Record<MathContent, string>>
> {
  subject: 'math';
}

/** Math content files; one is needed only when its game is enabled (grades.test.ts). */
export type MathContent = 'cauldron' | 'trainIncidents';

/** Prvouka has no content files: the clock makes up its times. */
export type WorldContent = never;

export interface WorldGrade extends GradeSubjectBase<
  WorldGame,
  NumberSettingId<WorldSettings>,
  Partial<Record<WorldContent, string>>
> {
  subject: 'world';
}

export type GradeSubject = EnglishGrade | MathGrade | WorldGrade;

export interface GradeDef {
  /** URL segment (`/1/...` from plan step 2.2). */
  id: string;
  /** Shown in the grade picker and the header. */
  name: string;
  subjects: readonly GradeSubject[];
}

const SHARED = {
  dictionary: '/content/shared/dictionary.json',
  cauldron: '/content/shared/cauldron.json',
  trainIncidents: '/content/shared/train-incidents.json',
} as const;

export const GRADES = [
  {
    id: '1',
    name: '1. třída',
    subjects: [
      {
        subject: 'english',
        games: [
          { id: 'learn' },
          { id: 'pexeso' },
          { id: 'quiz' },
          { id: 'truefalse' },
          { id: 'chain' },
          { id: 'speech' },
        ],
        content: { words: '/content/grade-1/english/words.json', dictionary: SHARED.dictionary },
      },
      {
        subject: 'math',
        games: [{ id: 'learn' }, { id: 'pyramids' }, { id: 'cauldron' }, { id: 'train' }],
        content: { cauldron: SHARED.cauldron, trainIncidents: SHARED.trainIncidents },
      },
    ],
  },
  {
    id: '2',
    name: '2. třída',
    subjects: [
      {
        subject: 'english',
        games: [
          { id: 'learn' },
          { id: 'pexeso' },
          { id: 'quiz' },
          { id: 'truefalse' },
          { id: 'chain' },
          { id: 'speech' },
        ],
        content: { words: '/content/grade-2/english/words.json', dictionary: SHARED.dictionary },
      },
      // D13: numbers to 100. Train and Math Learn count single objects (to 20), so not here.
      // Příklady: docs/plans/math-problems.md.
      {
        subject: 'math',
        games: [{ id: 'pyramids' }, { id: 'cauldron' }, { id: 'problems' }],
        content: { cauldron: SHARED.cauldron },
        settings: {
          'pyramid-max': { min: 20, max: 100, default: 100 },
          'cauldron-max': { min: 20, max: 100, default: 50 },
        },
      },
      { subject: 'world', games: [{ id: 'clock' }], content: {} },
    ],
  },
] as const satisfies readonly GradeDef[];

export type GradeId = (typeof GRADES)[number]['id'];
