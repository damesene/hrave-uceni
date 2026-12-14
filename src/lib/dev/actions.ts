/**
 * The dev panel's actions (`pnpm dev` only), one entry each: id, group,
 * label and `run(app)`. The panel lists them by group; a new feature adds
 * its action here (or a stage step in `stages.ts`). `run` may return a line
 * for the panel's status. An action that changed the data loads the
 * account again in place (`app.refresh()`, the one request of an app start),
 * so the page stays where it is; only "Smazat vše" reloads the page.
 */
import { randomId } from '#lib/progress/batch.js';
import { account } from '#lib/state/account.svelte.js';
import { mathReach } from '#lib/state/album.js';
import { applyStage, clearAllDev, currentGrade, devLogIn, type DevApp } from './app.js';
import { gameSpecs, playGame, seeded } from './play.js';
import { STAGES, STAGE_IDS, addAcorns, growOnce, sendBatch } from './stages.js';
import { devUser } from './user.js';

export const DEV_GROUPS = ['Účet', 'Stav', 'Žaludy', 'Čas', 'Data'] as const;
export type DevGroup = (typeof DEV_GROUPS)[number];

export interface DevAction {
  id: string;
  group: DevGroup;
  label: string;
  run(app: DevApp): Promise<string | void>;
}

/** Logged in already: the account loads the new data in place; else the dev login, then home. */
async function showData(app: DevApp): Promise<void> {
  if (account.loggedIn && app.server.hasSession) return app.refresh();
  if ((await devLogIn(app)) === 'ok') app.home();
}

const login: DevAction = {
  id: 'login',
  group: 'Účet',
  label: 'Přihlásit jako Test',
  async run(app) {
    const result = await devLogIn(app);
    if (result !== 'ok') return `Přihlášení: ${result}`;
    app.home();
  },
};

const stages: DevAction[] = STAGE_IDS.map((id) => ({
  id: `stage-${id}`,
  group: 'Stav',
  label: STAGES[id].label,
  async run(app) {
    const log = await applyStage(app, id);
    console.info(`[dev] stage ${id}:`, log.join(', '));
    await showData(app);
  },
}));

const acorns = (count: number): DevAction => ({
  id: `acorns-${count}`,
  group: 'Žaludy',
  label: `🌰 +${count}`,
  async run(app) {
    await addAcorns(app.server, count, app.clock.now());
    await showData(app);
  },
});

const nextDay: DevAction = {
  id: 'next-day',
  group: 'Čas',
  label: 'Další den',
  async run(app) {
    // `Date` reads the days live: the account loads again at the new time and
    // what derives from it follows; anything else that read the date once
    // catches up on the next navigation.
    app.clock.setDays(app.clock.days + 1);
    if (account.loggedIn && app.server.hasSession) await app.refresh();
  },
};

const playOne: DevAction = {
  id: 'play-one',
  group: 'Data',
  label: '+1 hra',
  async run(app) {
    if (!(await devUser(app.store))) return 'Nejdřív se přihlas jako Test.';
    // Played in the app's current grade (the page's, else the stored one).
    const grade = currentGrade(app);
    const now = app.clock.now();
    const rng = seeded(now);
    const world = {
      grade,
      categories: await app.words(grade),
      units: 2,
      mathReach: mathReach(grade),
      days: 7,
    };
    const specs = gameSpecs(world);
    const game = playGame(world, specs[Math.floor(rng() * specs.length)], now - 3 * 60_000, rng);
    await sendBatch(app.server, { version: 1, id: randomId(), games: [game] }, now);
    await showData(app);
  },
};

/** One watering round through the API, as "💧 Zalít" sends it, then the can poured: a drop on each growing plant. */
const grow: DevAction = {
  id: 'grow',
  group: 'Data',
  label: '🌱 Vyrůst',
  async run(app) {
    if (!(await devUser(app.store))) return 'Nejdřív se přihlas jako Test.';
    const grade = currentGrade(app);
    await growOnce(app.server, grade, app.clock.now(), await app.words(grade));
    await showData(app);
  },
};

const clearAll: DevAction = {
  id: 'clear',
  group: 'Data',
  label: 'Smazat vše',
  async run(app) {
    clearAllDev(app.storage);
    app.reload();
  },
};

/** Every action of the panel, in order. */
export const ACTIONS: readonly DevAction[] = [
  login,
  ...stages,
  acorns(10),
  acorns(50),
  nextDay,
  playOne,
  grow,
  clearAll,
];
