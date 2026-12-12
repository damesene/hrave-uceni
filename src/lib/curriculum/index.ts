/** Lookups over the grade config (plan 4.2). */
import {
  ENGLISH_GAME_DEFS,
  MATH_GAME_DEFS,
  SUBJECTS,
  WORLD_GAME_DEFS,
  type EnglishGame,
  type SubjectDef,
  type GameDef,
  type MathSection,
  type WorldGame,
} from './games.js';
import {
  GRADES,
  type EnglishGrade,
  type GradeDef,
  type GradeId,
  type MathGrade,
  type WorldGrade,
} from './grades.js';
import type { SubjectId } from './types.js';
import type { IconId } from '#lib/icons/icons.js';

export const GRADE_IDS: readonly GradeId[] = GRADES.map((g) => g.id);

export function isGradeId(id: string): id is GradeId {
  return (GRADE_IDS as readonly string[]).includes(id);
}

export function getGrade(id: GradeId): GradeDef {
  return GRADES.find((g) => g.id === id)!;
}

/** Per-subject types; a new SubjectId without an entry here is a type error. */
interface SubjectTypes {
  english: { grade: EnglishGrade; game: EnglishGame };
  math: { grade: MathGrade; game: MathSection };
  world: { grade: WorldGrade; game: WorldGame };
}

type SubjectOf<S extends SubjectId> = SubjectTypes[S]['grade'];

/** A grade's entry for a subject, or undefined when the grade does not teach it. */
export function gradeSubject<S extends SubjectId>(
  grade: GradeId,
  subject: S,
): SubjectOf<S> | undefined {
  return getGrade(grade).subjects.find((s) => s.subject === subject) as SubjectOf<S> | undefined;
}

export const gradeHasSubject = (grade: GradeId, subject: SubjectId): boolean =>
  gradeSubject(grade, subject) !== undefined;

/** The subjects a grade has, in the order of SUBJECTS. */
export const gradeSubjects = (grade: GradeId): SubjectDef[] =>
  SUBJECTS.filter((s) => gradeHasSubject(grade, s.id));

/** What a grade without subjects says (D3). */
export const EMPTY_GRADE = 'Zatím tu nic není';

/** What a grade offers, for its card in the grade picker. */
export function gradeOffer(grade: GradeId): string {
  const names = gradeSubjects(grade).map((s) => s.name);
  return names.length > 0 ? names.join(', ') : EMPTY_GRADE;
}

const REGISTRY: Record<SubjectId, readonly GameDef[]> = {
  english: ENGLISH_GAME_DEFS,
  math: MATH_GAME_DEFS,
  world: WORLD_GAME_DEFS,
};

/** The registry entries of a grade's games for a subject, in the grade's order. */
type GameOf<S extends SubjectId> = GameDef<SubjectTypes[S]['game']>;

export function gradeGames<S extends SubjectId>(grade: GradeId, subject: S): GameOf<S>[] {
  const entry = gradeSubject(grade, subject);
  if (!entry) return [];
  return entry.games.map((g) => REGISTRY[subject].find((def) => def.slug === g.id)! as GameOf<S>);
}

/**
 * The game chips of a subject's card on the grade hub: exactly the games the
 * grade enables, in its menu order, each with its one icon.
 */
export const hubGames = (grade: GradeId, subject: SubjectId): { icon: IconId; name: string }[] =>
  gradeGames(grade, subject).map((g) => ({ icon: g.icon, name: g.name }));

/** The variants a grade enables for a game (all registry variants unless it lists some). */
export function gradeVariants(grade: GradeId, subject: SubjectId, game: string): readonly string[] {
  const enabled = gradeSubject(grade, subject)?.games.find((g) => g.id === game);
  if (!enabled) return [];
  const all = REGISTRY[subject].find((def) => def.slug === game)?.variants ?? [];
  return enabled.variants ?? all;
}

/** A content path of a grade's subject; throws when the config has none (a config bug). */
export function gradeContent(
  grade: GradeId,
  subject: 'english',
  kind: keyof EnglishGrade['content'],
): string;
export function gradeContent(
  grade: GradeId,
  subject: 'math',
  kind: keyof MathGrade['content'],
): string;
export function gradeContent(
  grade: GradeId,
  subject: 'world',
  kind: keyof WorldGrade['content'],
): string;
export function gradeContent(grade: GradeId, subject: SubjectId, kind: string): string {
  const content = gradeSubject(grade, subject)?.content as Record<string, string> | undefined;
  const path = content?.[kind];
  if (!path) throw new Error(`Grade ${grade} has no ${subject} ${kind} content`);
  return path;
}
