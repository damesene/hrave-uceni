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
  'lib/components/OwlGuide.svelte',
  'lib/components/SkyScene.svelte',
  'lib/components/ThemeIcon.svelte',
  'lib/components/TrainScene.svelte',
]);

/** Folders of illustrations: the owl guide's props (src/lib/owl/props). */
const ILLUSTRATION_DIRS = ['lib/owl/props/', 'lib/nest/art/', 'lib/garden/art/', 'lib/world/'];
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

  /*
   * The pulse is the `animation` of the card being read, so it replaces the
   * card's own; when the reading ends the card's animation starts again (a
   * Memory Chain card slid in anew). A card that can be read has no CSS
   * animation of its own: animate it in with a Svelte transition (Web
   * Animations, untouched by `.speaking`) or animate a child.
   */
  const comments = (text: string) =>
    text.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  /** [selector, body] of every innermost rule. */
  const cssRules = (css: string) =>
    [...comments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => [sel, body]);
  /** Classes of every element that takes class:speaking, static and directive. */
  const speakingElements = (source: string) =>
    [...source.matchAll(/class:speaking\b/g)].map((m) => {
      const start = [...source.slice(0, m.index).matchAll(/<[a-zA-Z]/g)].pop()!.index;
      const tag = source.slice(start, source.slice(m.index).search(/\n\s*\/?>/) + m.index);
      const names = new Set<string>();
      for (const [, list] of tag.matchAll(/\sclass="([^"]*)"/g))
        for (const name of list.split(/\s+/)) if (/^[\w-]+$/.test(name)) names.add(name);
      for (const [, name] of tag.matchAll(/\sclass:([\w-]+)/g)) names.add(name);
      return names;
    });
  const globalRules = cssRules(readFileSync(join(import.meta.dirname, 'global.css'), 'utf8'));
  const reading = files.filter((f) =>
    readFileSync(join(src, f), 'utf8').includes('class:speaking'),
  );

  it('finds every card that can be read', () => {
    expect(reading.length).toBeGreaterThanOrEqual(9);
  });

  it.each(reading)('%s gives no card being read a CSS animation of its own', (file) => {
    const source = readFileSync(join(src, file), 'utf8');
    const rules = [...cssRules(source.slice(source.indexOf('<style'))), ...globalRules];
    const found: string[] = [];
    for (const names of speakingElements(source)) {
      expect(names.size, file).toBeGreaterThan(1);
      for (const [selectors, body] of rules) {
        if (!/(^|[\s;])animation(-name)?\s*:/.test(body)) continue;
        for (const selector of selectors.split(',')) {
          if (selector.includes('.speaking')) continue; // the pulse itself
          const last =
            selector
              .trim()
              .split(/[\s>+~]+/)
              .pop() ?? '';
          const classes = [...last.matchAll(/\.([\w-]+)/g)].map(([, c]) => c);
          if (classes.length > 0 && classes.every((c) => names.has(c))) found.push(selector.trim());
        }
      }
    }
    expect(found, 'animate the card in with a Svelte transition').toEqual([]);
  });

  it('the check catches a card with an entry animation', () => {
    const source = `<button\n    class="card memorize"\n    class:speaking={r}\n  >x</button>\n<style>\n  .card.memorize {\n    animation: slideUp 0.4s;\n  }\n</style>`;
    const [names] = speakingElements(source);
    expect([...names]).toEqual(['card', 'memorize', 'speaking']);
    const hit = cssRules(source.slice(source.indexOf('<style'))).some(
      ([sel, body]) => sel.includes('.memorize') && /animation/.test(body),
    );
    expect(hit).toBe(true);
  });
});

/*
 * Answer states (global.css .is-empty ... .is-wrong): each look is drawn once.
 * A component rule that draws one itself fails here (a hover preview, such as
 * True/False's, borrows the colours and stays the component's).
 */
const STATE_LOOKS: [
  state: string,
  draws: (body: string, selector: string) => boolean,
  allowed: string[],
][] = [
  [
    'right and wrong',
    (b) =>
      /border-color: var\(--(success|danger)-frame\)/.test(b) &&
      /background: var\(--(correct|wrong)-bg\)/.test(b),
    [],
  ],
  [
    'chosen',
    (b) =>
      /border-color: var\(--text(-light)?\)/.test(b) ||
      (/border-color: var\(--subject-(ink|accent)\)/.test(b) && /var\(--subject-tint\)/.test(b)),
    [],
  ],
  [
    'typed',
    (b) =>
      /border-color: var\(--(hover-border|border-strong)\)/.test(b) &&
      /background: var\(--(hover-bg|card-solid)\)/.test(b),
    [],
  ],
  ['empty', (b) => /dashed/.test(b) && /var\(--border-strong\)/.test(b), []],
  // An answered control dimmed, or greyed in the disabled colours. Controls
  // that are off before any answer keep their own look (like .btn:disabled):
  // the keypad, the spoons, a menu card the word set cannot fill, the slider.
  [
    'off',
    (b, selector) =>
      (/:disabled|\.disabled/.test(selector) && /opacity:/.test(b)) ||
      (/var\(--disabled-text\)/.test(b) && /var\(--disabled-bg\)/.test(b)),
    [
      'lib/components/NumPad.svelte',
      'lib/components/CauldronWeighing.svelte',
      'lib/components/MenuCard.svelte',
      'lib/components/TrainSlider.svelte',
    ],
  ],
];

describe('answer states are drawn once, in global.css', () => {
  for (const [state, draws, allowed] of STATE_LOOKS)
    it.each(files.filter((f) => !allowed.includes(f)))(`${state}: %s sets the class`, (file) => {
      const source = readFileSync(join(src, file), 'utf8');
      const style = source.slice(source.indexOf('<style'));
      const own = [...style.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(([, selector, body]) => draws(body, selector) && !/:hover/.test(selector))
        .map(([, selector]) => selector.trim());
      expect(own, 'use the shared class (class:is-...)').toEqual([]);
    });

  it('global.css defines each of them', () => {
    const css = readFileSync(join(import.meta.dirname, 'global.css'), 'utf8');
    const rule = (cls: string) =>
      css.match(new RegExp(`\\n\\.is-${cls}:not\\(#\\\\#\\) \\{[^}]*\\}`))?.[0];
    expect(rule('right')).toMatch(/--success-frame[^}]*--correct-bg/);
    expect(rule('wrong')).toMatch(/--danger-frame[^}]*--wrong-bg/);
    expect(rule('empty')).toMatch(/dashed[^}]*--border-strong/);
    expect(rule('typed')).toMatch(/--border-strong[^}]*--card-solid[^}]*--text/);
    // Chosen is neutral (a subject colour reads as right or wrong) and keeps the fill.
    expect(rule('chosen')).toMatch(/border-color: var\(--text-light\)[^}]*var\(--text\) 16%/);
    expect(rule('chosen')).not.toMatch(/--subject-|background/);
    // Off dims the element's own look; it never paints a fill of its own.
    expect(rule('off')).toMatch(/opacity: 0\.5/);
    expect(rule('off')).not.toMatch(/background|color:/);
    // Right and wrong after the others (they win where both apply), .speaking last.
    const at = (cls: string) => css.indexOf(`\n.${cls}:not(#\\#) {`);
    for (const before of ['is-empty', 'is-typed', 'is-chosen', 'is-off'])
      expect(at(before)).toBeLessThan(at('is-right'));
    expect(at('is-wrong')).toBeLessThan(at('speaking'));
    expect(css).toMatch(
      /\n\.is-wrong\.is-chosen:not\(#\\#\) \{[^}]*outline: 3px solid var\(--text\)/,
    );
  });
});

/*
 * The feedback line ("✓ Správně!", "Zkus to znovu") is one component,
 * Feedback.svelte. A rule elsewhere that draws its chip (the success or danger
 * text on the right or wrong fill), or a feedback/verdict rule in those text
 * colours, fails here: use <Feedback kind=...>.
 */
describe('the feedback line is drawn once, in Feedback.svelte', () => {
  const draws = (selector: string, body: string) =>
    (/color: var\(--(success|danger)\)/.test(body) &&
      /background: var\(--(correct|wrong)-bg\)/.test(body)) ||
    (/feedback|verdict/i.test(selector) && /var\(--(success|danger)\)/.test(body));
  const rules = (file: string) => {
    const source = readFileSync(join(src, file), 'utf8');
    const style = source.slice(source.indexOf('<style')).replace(/\/\*[\s\S]*?\*\//g, '');
    return [...style.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  };

  it.each(files.filter((f) => f !== 'lib/components/Feedback.svelte'))(
    '%s uses <Feedback>',
    (file) => {
      const own = rules(file)
        .filter(([, selector, body]) => draws(selector, body))
        .map(([, selector]) => selector.trim());
      expect(own, 'use <Feedback kind=...>').toEqual([]);
    },
  );

  it('Feedback.svelte draws right and wrong from the tokens', () => {
    const found = rules('lib/components/Feedback.svelte').filter(([s, , b]) => draws(s, b));
    expect(found.map(([, selector]) => selector.trim())).toEqual(['.right', '.wrong']);

    // Info and the named answer use the colours glass.test.ts checks (4.5:1).
    const body = (sel: string) =>
      rules('lib/components/Feedback.svelte').find(([, s]) => s.trim() === sel)?.[2] ?? '';
    expect(body('.info')).toMatch(/color: var\(--text\);\s*background: var\(--card-solid\)/);
    expect(body('.answer')).toMatch(/color: var\(--success\)/);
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
          /\.(speaking|is-(right|wrong|chosen|off|typed|empty))\b/.test(selector) &&
          body.includes('!important'),
      )
      .map(([, selector]) => selector.trim());
    expect(forced).toEqual([]);
  });

  it('global.css puts none on them either', () => {
    const css = readFileSync(join(import.meta.dirname, 'global.css'), 'utf8');
    const forced = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(
      ([, selector, body]) =>
        /\.(speaking|is-(right|wrong|chosen|off|typed|empty))\b/.test(selector) &&
        body.includes('!important'),
    );
    expect(forced.map(([, selector]) => selector.trim())).toEqual([]);
  });

  /*
   * Every element with a shared state class is checked by e2e/app/states.spec.ts.
   * A new one changes a count here: add its row there.
   */
  const CHECKED: Record<string, Record<string, number>> = {
    'lib/components/CauldronRecipe.svelte': { empty: 1, typed: 1 },
    'lib/components/ClockWords.svelte': { wrong: 3, chosen: 3, typed: 1, empty: 1 },
    'lib/components/MathLearnEquation.svelte': { right: 1, wrong: 1, empty: 1, typed: 1 },
    'lib/components/MemoryChain.svelte': { right: 1, wrong: 1, chosen: 1 },
    'lib/components/Pexeso.svelte': { right: 1, wrong: 1 },
    'lib/components/ProblemLine.svelte': { right: 1, wrong: 1, empty: 1, typed: 1 },
    'lib/components/PyramidBoard.svelte': { right: 1, wrong: 1, chosen: 1, empty: 1, typed: 1 },
    'lib/components/Quiz.svelte': { right: 2, wrong: 2, chosen: 1, off: 1 },
    'lib/components/SpeechRecognition.svelte': { right: 1, wrong: 1 },
    'lib/components/TrueFalse.svelte': { right: 3, wrong: 3, off: 2 },
    'lib/components/parent/ParentItems.svelte': { chosen: 1 },
    'lib/world/World.svelte': { chosen: 1 },
    'lib/world/WorldBed.svelte': { chosen: 1, off: 2 },
    'routes/[grade=grade]/me/+page.svelte': { right: 1 },
    'routes/[grade=grade]/me/nest/+page.svelte': { chosen: 3, empty: 1 },
  };
  it('every state binding has its row in states.spec', () => {
    const found: Record<string, Record<string, number>> = {};
    for (const f of files)
      for (const [, state] of readFileSync(join(src, f), 'utf8').matchAll(
        /class:is-(right|wrong|chosen|off|typed|empty)=/g,
      )) {
        const counts = (found[f] ??= {});
        counts[state] = (counts[state] ?? 0) + 1;
      }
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
