import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * One dressed owl everywhere: every place that draws the owl gives it what a
 * logged-in child's owl wears (`worn`), from one helper (`dressedOwl`, or the
 * nest's own state in `NestScene`, where it is chosen). Logged out the helper
 * gives undefined, the plain owl.
 */
const SRC = join(import.meta.dirname, '..', '..');
const files = (readdirSync(SRC, { recursive: true }) as string[])
  .filter((f) => f.endsWith('.svelte'))
  .map((f) => ({ file: f, text: readFileSync(join(SRC, f), 'utf8') }));

/** The places that wear the nest's own state (the shop is where it is chosen). */
const OWN_STATE = new Set(['lib/components/NestScene.svelte']);
/** The world owl: her `worn` prop, the bubble left off while she shows a trick (its shout takes its place). */
const WORLD = 'lib/world/World.svelte';

describe('dressed owl in every place', () => {
  it('passes the worn things to every OwlGuide', () => {
    const tags = files.flatMap(({ file, text }) =>
      [...text.matchAll(/<OwlGuide\b[^>]*?\/?>/gs)].map((m) => ({ file, tag: m[0] })),
    );
    expect(tags.length).toBeGreaterThan(5);
    for (const { file, tag } of tags) {
      const norm = file.split('\\').join('/');
      if (OWN_STATE.has(norm)) expect(tag, norm).toMatch(/\{worn\}|worn=/);
      else if (norm === WORLD) expect(tag, norm).toMatch(/worn=\{owlWorn\}/);
      else expect(tag, norm).toMatch(/worn=\{(dressedOwl\(|worn\})|\{worn\}/);
    }
  });

  it("keeps the world owl's worn things but her bubble during a trick", () => {
    const world = files.find((f) => f.file.split('\\').join('/') === WORLD)!.text;
    expect(world).toMatch(
      /const owlWorn = \$derived\(showing \? worn\?\.filter\(\(w\) => w\.slot !== 'bubble'\) : worn\)/,
    );
  });

  it('dresses the landing owl, a link to "Můj pokrok" logged in, a wave logged out', () => {
    expect(files.some(({ text }) => /<Owl\b/.test(text))).toBe(false);
    const landing = files.find((f) => f.file.endsWith('LandingScene.svelte'))!.text;
    expect(landing).toMatch(/const worn = \$derived\(dressedOwl\(\)\)/);
    expect(landing).toMatch(/href=\{owlHref\}/);
    expect(landing).toMatch(/play=\{waves > 0 \? 'wave' : null\}/);
  });
});
