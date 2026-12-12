import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Components take their colours from the design tokens in global.css, so every
 * theme (morning to night) and every subject accent reaches them. Illustrations
 * (the sky, the owl and its props, the medal, the clock faces, the cauldron and train scenes, the dots,
 * confetti) draw with their own palettes and are listed here.
 */
const ILLUSTRATIONS = new Set([
  'lib/components/CauldronFire.svelte',
  'lib/components/CauldronPot.svelte',
  'lib/components/ClockDial.svelte',
  'lib/components/ClockDigital.svelte',
  'lib/components/Confetti.svelte',
  'lib/components/MathLearnDots.svelte',
  'lib/components/Medal.svelte',
  'lib/components/Owl.svelte',
  'lib/components/OwlGuide.svelte',
  'lib/components/SkyScene.svelte',
  'lib/components/ThemeIcon.svelte',
  'lib/components/TrainScene.svelte',
]);

/** Folders of illustrations: the owl guide's props (src/lib/owl/props). */
const ILLUSTRATION_DIRS = ['lib/owl/props/'];
const isIllustration = (file: string) =>
  ILLUSTRATIONS.has(file) || ILLUSTRATION_DIRS.some((dir) => file.startsWith(dir));

/** #rgb, #rgba, #rrggbb, #rrggbbaa; `{#each}` and friends never match (no hex letters after #). */
const HEX = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi;

const src = join(import.meta.dirname, '..', '..');
const files = (readdirSync(src, { recursive: true }) as string[])
  .map((f) => f.split('\\').join('/'))
  .filter((f) => f.endsWith('.svelte'));

describe('colours in components', () => {
  it('finds the components and every allowlisted illustration', () => {
    expect(files.length).toBeGreaterThan(10);
    for (const file of ILLUSTRATIONS) expect(files, file).toContain(file);
    for (const dir of ILLUSTRATION_DIRS)
      expect(
        files.some((f) => f.startsWith(dir)),
        dir,
      ).toBe(true);
  });

  it.each(files.filter((f) => !isIllustration(f)))('%s uses tokens, not hex colours', (file) => {
    const source = readFileSync(join(src, file), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    const found = [...source.matchAll(HEX)].map((m) => m[0]);
    expect(found, `${file}: use a token from global.css`).toEqual([]);
  });
});

/*
 * Sizes from the viewport's height use the small (`svh`) or dynamic (`dvh`)
 * viewport: `vh` is the large one on phones (address bar hidden), so a page of
 * `min-height: 100vh` is taller than what is visible and scrolls by the bar's
 * height. A transform (confetti falling off the screen) may use it.
 */
describe('viewport heights', () => {
  const sources = [...files.map((f) => join(src, f)), join(import.meta.dirname, 'global.css')];
  it.each(sources)('%s sizes nothing by vh', (file) => {
    const source = readFileSync(file, 'utf8')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\/\*[\s\S]*?\*\//g, '');
    const found = source
      .split('\n')
      .filter((line) => /\d(?:\.\d+)?vh\b/.test(line) && !/^\s*transform:/.test(line))
      .map((line) => line.trim());
    expect(found, 'use svh or dvh').toEqual([]);
  });
});

/*
 * A right or wrong frame (a border, a filled tag) is a shape, not text: it takes
 * --success-frame / --danger-frame (3:1, glass.test.ts). --success and --danger
 * are text colours for their tinted chips.
 */
describe('right and wrong frames', () => {
  it.each(files)('%s frames with the frame tokens', (file) => {
    const found = readFileSync(join(src, file), 'utf8')
      .split('\n')
      .filter((line) =>
        /^\s*(border[\w-]*|background|box-shadow|--btn-bg|outline[\w-]*):.*var\(--(success|danger)(-border)?\)/.test(
          line,
        ),
      )
      .map((line) => line.trim());
    expect(found, 'use --success-frame or --danger-frame').toEqual([]);
  });
});

/*
 * The read-aloud highlight is defined once (global.css, `.speaking`): a component
 * marks the card with `class:speaking` and never draws the look itself, so every
 * game has the same border, background, ring and pulse.
 */
describe('the read-aloud highlight', () => {
  it.each(files)('%s leaves the speaking look to global.css', (file) => {
    const found = readFileSync(join(src, file), 'utf8')
      .split('\n')
      .filter((line) => /--speaking-(border|bg|ring)|speakPulse/.test(line))
      .map((line) => line.trim());
    expect(found, 'use class:speaking').toEqual([]);
  });

  it('global.css defines it once, with the ring and the pulse', () => {
    const css = readFileSync(join(import.meta.dirname, 'global.css'), 'utf8');
    const rule = css.match(/\n\.speaking:not\(#\\#\) \{([^}]*)\}/)![1];
    for (const part of [
      'var(--speaking-border)',
      'var(--speaking-bg)',
      'var(--speaking-ring)',
      'animation: speakPulse',
    ])
      expect(rule).toContain(part);
  });
});

describe('right and wrong', () => {
  // A rule that sets a state frame and the state fill is the answered look: global.css.
  // A hover preview (True/False) borrows the colours and stays the component's.
  const frame = /border-color: var\(--(success|danger)-frame\)/;
  const fill = /background: var\(--(correct|wrong)-bg\)/;
  it.each(files)('%s leaves the answered look to .is-right / .is-wrong', (file) => {
    const source = readFileSync(join(src, file), 'utf8');
    const style = source.slice(source.indexOf('<style'));
    const own = [...style.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(
        ([, selector, body]) => frame.test(body) && fill.test(body) && !/:hover/.test(selector),
      )
      .map(([, selector]) => selector.trim());
    expect(own, 'use class:is-right / class:is-wrong').toEqual([]);
  });

  it('global.css defines both', () => {
    const css = readFileSync(join(import.meta.dirname, 'global.css'), 'utf8');
    expect(css).toMatch(/\n\.is-right:not\(#\\#\) \{[^}]*--success-frame[^}]*--correct-bg/);
    expect(css).toMatch(/\n\.is-wrong:not\(#\\#\) \{[^}]*--danger-frame[^}]*--wrong-bg/);
  });
});

describe('the shared states stay shared', () => {
  // `!important` on a shared state would beat the one definition (and its id weight).
  it.each(files)('%s puts no !important on a shared state', (file) => {
    const source = readFileSync(join(src, file), 'utf8');
    const style = source.slice(source.indexOf('<style'));
    const forced = [...style.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(
        ([, selector, body]) =>
          /\.(speaking|is-right|is-wrong)\b/.test(selector) && body.includes('!important'),
      )
      .map(([, selector]) => selector.trim());
    expect(forced).toEqual([]);
  });

  it('global.css puts none on them either', () => {
    const css = readFileSync(join(import.meta.dirname, 'global.css'), 'utf8');
    const forced = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(
      ([, selector, body]) =>
        /\.(speaking|is-right|is-wrong)\b/.test(selector) && body.includes('!important'),
    );
    expect(forced.map(([, selector]) => selector.trim())).toEqual([]);
  });

  /*
   * Every element with class:is-right / class:is-wrong is checked by
   * e2e/app/states.spec.ts. A new one changes a count here: add its row there.
   */
  const CHECKED: Record<string, number> = {
    'lib/components/ClockWords.svelte': 1,
    'lib/components/MathLearnEquation.svelte': 2,
    'lib/components/MemoryChain.svelte': 2,
    'lib/components/Pexeso.svelte': 2,
    'lib/components/ProblemLine.svelte': 2,
    'lib/components/PyramidBoard.svelte': 2,
    'lib/components/Quiz.svelte': 4,
    'lib/components/SpeechRecognition.svelte': 2,
    'lib/components/TrueFalse.svelte': 6,
  };
  it('every right/wrong binding has its row in states.spec', () => {
    const found = Object.fromEntries(
      files
        .map((f) => [f, readFileSync(join(src, f), 'utf8').match(/class:is-(right|wrong)=/g)])
        .filter(([, m]) => m)
        .map(([f, m]) => [f, (m as RegExpMatchArray).length]),
    );
    expect(found).toEqual(CHECKED);
  });
});

/*
 * Glass is one class (.glass in global.css, its fallbacks included): a component
 * puts `glass` on its card and sets at most --glass-border-width. The sticky
 * header has its own blur (a bar, not a glass card).
 */
const OWN_BLUR = new Set(['lib/components/AppHeader.svelte']);
describe('glass cards', () => {
  it.each(files)('%s draws no glass of its own', (file) => {
    const source = readFileSync(join(src, file), 'utf8')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\/\*[\s\S]*?\*\//g, '');
    const pattern = OWN_BLUR.has(file)
      ? /--glass-(?:fill|blur|shadow|tint|sheen)\b/g
      : /--glass-(?:fill|blur|shadow|tint|sheen)\b|backdrop-filter/g;
    const found = [...source.matchAll(pattern)].map((m) => m[0]);
    expect(found, `${file}: put class="glass" on the card instead`).toEqual([]);
  });

  it('global.css defines .glass once, with the blur and the border width', () => {
    const css = readFileSync(join(import.meta.dirname, 'global.css'), 'utf8');
    const rules = css.match(/\n\.glass \{[^}]*\}/g) ?? [];
    expect(rules).toHaveLength(1);
    for (const part of [
      'background: var(--glass-fill)',
      'backdrop-filter: var(--glass-blur)',
      'var(--glass-border-width, 1px) solid var(--glass-border)',
      'box-shadow: var(--glass-shadow)',
    ])
      expect(rules[0]).toContain(part);
  });
});
