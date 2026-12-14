/**
 * The dev account (`pnpm dev` only), CLAUDE.md "Dev account". Loaded by
 * `src/hooks.client.ts` alone, through a dynamic import behind
 * `import.meta.env.DEV`, so no build contains anything of `src/lib/dev/`
 * (`scripts/build-guard.ts` checks `build/`). It shifts `Date` by the dev
 * clock, answers `/api/*` in the page with the real server core over
 * `hrave-uceni-dev:` storage (the app's transport seam,
 * `#lib/state/api-transport.js`) and mounts the 🛠️ panel.
 */
import { mount } from 'svelte';
import { validateCategories } from '#lib/content/validate.js';
import { gradeContent, gradeHasSubject } from '#lib/curriculum/index.js';
import type { GradeId } from '#lib/curriculum/grades.js';
import { routes } from '#lib/routes.js';
import { setApiTransport } from '#lib/state/api-transport.js';
import { createStorage } from '#lib/state/storage.js';
import { createDevApp } from './app.js';
import DevPanel from './DevPanel.svelte';

async function words(grade: GradeId) {
  if (!gradeHasSubject(grade, 'english')) return [];
  const res = await fetch(gradeContent(grade, 'english', 'words'));
  return validateCategories(await res.json());
}

export function installDev(): void {
  const app = createDevApp({
    storage: createStorage(() => globalThis.localStorage),
    origin: location.origin,
    words,
    reload: () => location.reload(),
    home: () => location.assign(routes.home()),
    installClock: true,
    pageGrade: () => location.pathname.split('/')[1] ?? null,
  });
  setApiTransport(app.server.transport);
  mount(DevPanel, { target: document.body, props: { app } });
}
