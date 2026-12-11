import type { Random } from '#lib/utils.js';
import { pick } from '#lib/utils.js';

interface WithTemplates {
  templates: string[];
}

/**
 * A speaker (customer, incident) and one of its sentences, preferring sentences
 * not used yet in this game, so a short game never repeats itself. The caller
 * records the returned template in `used`.
 */
export function pickStory<T extends WithTemplates>(
  speakers: readonly T[],
  used: ReadonlySet<string>,
  random: Random = Math.random,
): { speaker: T; template: string } {
  const fresh = speakers.filter((s) => s.templates.some((t) => !used.has(t)));
  const speaker = pick(fresh.length > 0 ? fresh : speakers, random);
  const unused = speaker.templates.filter((t) => !used.has(t));
  const template = pick(unused.length > 0 ? unused : speaker.templates, random);
  return { speaker, template };
}

/** Picks stories for one game, remembering the sentences used; `reset()` for a new game. */
export function storyPicker<T extends WithTemplates>(
  speakers: readonly T[],
  random: Random = Math.random,
) {
  const used = new Set<string>();
  return {
    next(): { speaker: T; template: string } {
      const story = pickStory(speakers, used, random);
      used.add(story.template);
      return story;
    },
    reset() {
      used.clear();
    },
  };
}
