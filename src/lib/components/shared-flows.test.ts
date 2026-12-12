import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Click-to-speak and keypad keys are written once (`reader` in
 * `src/lib/speech/reader.svelte.ts`, `gameKeys` in `src/lib/keys.ts`); a
 * component that writes either flow itself fails here. Scope: every `.svelte`
 * and `.svelte.ts` file under `src/lib/components/`, subfolders included (tests
 * left out); route pages and other modules are not checked.
 */
const dir = import.meta.dirname;
const components = (readdirSync(dir, { recursive: true }) as string[])
  .filter((f) => f.endsWith('.svelte') || (f.endsWith('.svelte.ts') && !f.endsWith('.test.ts')))
  .map((file) => {
    const raw = readFileSync(join(dir, file), 'utf8');
    const isModule = file.endsWith('.ts');
    const source = isModule
      ? raw
      : raw.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '');
    const code = isModule
      ? raw
      : [...source.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
    const script = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    /** The variables holding a reader made in this file: only their `.read(` counts. */
    const readers = new Set([...script.matchAll(/\b(\w+)\s*=\s*reader\b/g)].map((m) => m[1]));
    return { file, source, script, readers };
  });

/** The names of the calls whose argument lists enclose `index` (innermost first). */
function enclosingCalls(text: string, index: number): string[] {
  const names: string[] = [];
  let depth = 0;
  for (let i = index - 1; i >= 0; i--) {
    if (text[i] === ')') depth++;
    else if (text[i] === '(') {
      if (depth > 0) depth--;
      else names.push(text.slice(0, i).match(/[\w.]*$/)![0]);
    }
  }
  return names;
}

/** The last argument of the call whose `(` is at `open`. */
function lastArgument(text: string, open: number): string {
  let depth = 0;
  let start = open + 1;
  for (let i = open; i < text.length; i++) {
    const c = text[i];
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) {
      depth--;
      if (depth === 0) return text.slice(start, i).trim();
    } else if (c === ',' && depth === 1) start = i + 1;
  }
  return '';
}

describe('components', () => {
  it('are found', () => {
    expect(components.length).toBeGreaterThan(20);
  });

  // The read-aloud highlight comes from a reader, so the "same card ignored,
  // another card interrupts, cleared when done" rules are the reader's.
  // GameProgress takes it as a prop (`speaking`) from the game's reader.
  it.each(components)('$file: a card read aloud takes its highlight from a reader', (c) => {
    for (const [directive] of c.source.matchAll(
      /(?:class:)?\bspeaking\b(=\{[^}]*\})?(?=[\s/>])/g,
    )) {
      if (!directive.includes('=')) continue;
      if (c.file === 'GameProgress.svelte' && directive === 'class:speaking={attached && speaking}')
        continue;
      expect(directive, `${c.file}: ${directive}`).toMatch(/^(class:)?speaking=\{\w+\.isReading\(/);
    }
  });

  // Speech either runs in a reader's step (a reading, stopped by the next one)
  // or on the destroy signal (an answer flow, which runs to its end). Speech on
  // a signal of its own (a `sequence` started by hand) is a reading written out.
  it.each(components)('$file: speaks only in a reader step or an answer flow', (c) => {
    for (const m of c.script.matchAll(/\b(speakWord|speakText)\(/g)) {
      const open = m.index + m[0].length - 1;
      const where = `${c.file}: ${c.script.slice(m.index, open + 40)}`;
      const inReader = enclosingCalls(c.script, m.index).some((name) => {
        const [owner, method] = name.split('.');
        return method === 'read' && c.readers.has(owner);
      });
      expect(inReader || lastArgument(c.script, open) === 'destroyed', where).toBe(true);
    }
  });

  // gameKeys calls gameKey and applies the Enter and preventDefault rules.
  it.each(components)('$file: handles digits, Backspace and Enter with gameKeys', (c) => {
    expect(c.script, `${c.file} calls gameKey itself`).not.toMatch(/\bgameKey\(/);
    if (!/<svelte:window[^>]*\bonkeydown=/.test(c.source)) return;
    const own = c.script.match(/['"](?:Enter|Backspace)['"]|['"]Digit\d?|[<>]=?\s*['"]\d['"]/);
    expect(own?.[0], `${c.file} handles ${own?.[0]} itself`).toBeUndefined();
  });
});
