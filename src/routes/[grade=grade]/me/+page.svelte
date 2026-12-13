<script lang="ts">
  import { plural } from '#lib/czech.js';
  import type { PageProps } from './$types';
  import Acorn from '#lib/components/Acorn.svelte';
  import AcornAmount from '#lib/components/AcornAmount.svelte';
  import Feedback from '#lib/components/Feedback.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import LandingScene from '#lib/components/LandingScene.svelte';
  import OwlGuide from '#lib/components/OwlGuide.svelte';
  import OwlThought from '#lib/components/OwlThought.svelte';
  import { gradeSubjects } from '#lib/curriculum/index.js';
  import { lastSubject, subjectCounts, thisWeek, type Mastery } from '#lib/progress/summary.js';
  import { routes } from '#lib/routes.js';
  import { account } from '#lib/state/account.svelte.js';
  import { gradeProgress } from '#lib/state/shown-progress.js';
  import { playableIn, waitingIn } from '#lib/state/practice.js';
  import { albumCounts, newThing, stickerCount } from '#lib/state/album.js';
  import { todayChallenges } from '#lib/state/challenges.js';
  import { dressedOwl } from '#lib/state/owl-outfit.js';
  import { gardenShown } from '#lib/state/garden.js';
  import { fruitWaiting } from '#lib/garden/garden.js';
  import { giftNews } from '#lib/state/parent-gifts.js';
  import { hideThought, owlThought, thoughtHref } from '#lib/state/thought.js';

  /**
   * "Můj pokrok" (accounts plan, A12, F2): the greeting and the owl, what the
   * child knows per subject in words (no percentages), "Tento týden" (only
   * this week, never compared), "Ukládá se později" when sending fails, and
   * the way for the parent (logging out is in the menu). All from the progress loaded at the app start: no request.
   * The account's items are one for every grade: the counts and what waits
   * are of this grade's content (its words, its clocks, its math).
   */
  let { data }: PageProps = $props();

  const profile = $derived(account.profile);
  const initial = $derived(profile ? profile.avatar || profile.name.charAt(0).toUpperCase() : '');
  const progress = $derived(gradeProgress(data.grade));
  const words = $derived(data.categories.flatMap((c) => c.words));
  const counts = $derived(
    progress && subjectCounts(progress, Date.now(), playableIn(data.grade, words)),
  );
  const week = $derived(progress ? thisWeek(progress, new Date()) : { games: 0, items: 0 });
  const owlSubject = $derived(progress ? lastSubject(progress) : null);
  const subjects = $derived(gradeSubjects(data.grade));
  /** What waits to be practised per subject (A13), never a zero. */
  const waiting = $derived(waitingIn(data.grade, words) ?? []);
  /** "✨ Něco nového" (A12) and the album's counts (A14): null without the grade's progress. */
  const fresh = $derived(newThing(data.grade, data.categories));
  const stickers = $derived(albumCounts(data.grade, data.categories));
  /** The nest tile's acorns (F6), and today's challenges (A17): null without the account's wallet. */
  const wallet = $derived(account.wallet);
  const challenges = $derived(todayChallenges(data.grade));
  /** The garden tile (F6b): the grade's garden in the wallet; what waits there, in words. */
  const garden = $derived(wallet && progress ? gardenShown() : null);
  const gardenLine = $derived(
    !garden
      ? ''
      : garden.weeds > 0
        ? 'Vyrostl plevel 🌿'
        : fruitWaiting(garden) > 0
          ? 'Dozrálo ovoce 🧺'
          : 'Sázej a zalévej 🌱',
  );
  /** The owl's one thought (a wish, the garden, hunger), from the wallet. */
  const thought = $derived(owlThought());

  /** Acorns the parent sent since this device last said so (A19): told once. */
  let gift = $state(0);
  let giftNoted = false;
  $effect(() => {
    if (giftNoted || !account.walletLoaded) return;
    giftNoted = true;
    gift = giftNews();
  });
  const playedAny = $derived(
    !!counts && Object.values(counts).some((c) => c.known + c.learning + c.struggling > 0),
  );

  /** "3 hry a 28 úkolů"; never a zero ("3 hry" after games with nothing answered). */
  const weekText = $derived(
    [
      plural(week.games, ['hra', 'hry', 'her']),
      week.items > 0 ? plural(week.items, ['úkol', 'úkoly', 'úkolů']) : '',
    ]
      .filter(Boolean)
      .join(' a '),
  );

  /** What a subject's items are called ("umím 42 slovíček"). */
  const NOUNS = {
    english: ['slovíčko', 'slovíčka', 'slovíček'],
    math: ['příklad', 'příklady', 'příkladů'],
    world: ['úlohu', 'úlohy', 'úloh'],
  } as const;

  /** The same things waiting ("7 slovíček a 3 příklady"). */
  const WAITING_NOUNS = {
    english: ['slovíčko', 'slovíčka', 'slovíček'],
    math: ['příklad', 'příklady', 'příkladů'],
    world: ['úloha', 'úlohy', 'úloh'],
  } as const;

  const waitingText = $derived.by(() => {
    // A number never ends a line apart from its noun.
    const parts = waiting.map((w) =>
      plural(w.count, WAITING_NOUNS[w.subject]).replace(' ', '\u00a0'),
    );
    return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} a ${parts.at(-1)}` : parts[0];
  });

  const ROWS: { key: Mastery; label: string }[] = [
    { key: 'known', label: 'umím' },
    { key: 'learning', label: 'učím se' },
    { key: 'struggling', label: 'nejde mi' },
  ];
</script>

<svelte:head>
  <title>Hravé učení: můj pokrok</title>
</svelte:head>

<LandingScene prompt="" framed>
  {#snippet owl()}
    <div class="owl-row">
      <div class="owl"><OwlGuide subject={owlSubject ?? undefined} worn={dressedOwl()} /></div>
      {#if thought}
        <div class="owl-thought">
          <OwlThought
            {thought}
            href={thoughtHref(data.grade, thought.target)}
            place="side"
            onhide={() => hideThought()}
          />
        </div>
      {/if}
    </div>
  {/snippet}
  {#if profile}
    <div class="me" data-testid="me">
      <section class="hello glass">
        <span class="avatar" aria-hidden="true">{initial}</span>
        <div class="hello-text">
          <h2>Ahoj, {profile.name}!</h2>
          <p class="week" data-testid="me-week">
            {#if week.games > 0}
              Tento týden: {weekText}&nbsp;💪
            {:else}
              Nový týden právě začal&nbsp;🌱
            {/if}
          </p>
        </div>
        {#if gift > 0}
          <div class="saving">
            <Feedback kind="info" testid="me-parent-gift">
              Rodiče ti poslali <AcornAmount n={gift} /> 💛
            </Feedback>
          </div>
        {/if}
        {#if account.savingLater}
          <div class="saving">
            <Feedback kind="info" text="Ukládá se později" testid="me-saving-later" />
          </div>
        {/if}
      </section>

      <!-- The page's main button (A12, A13): one per subject with something waiting. -->
      <section class="practice glass" data-testid="me-practice">
        <h3 class="practice-title">🎯 Procvičit, co mi nejde</h3>
        {#if waiting.length > 0}
          <p class="practice-what" data-testid="me-practice-what">Na procvičení: {waitingText}</p>
          <div class="practice-go">
            {#each waiting as w (w.subject)}
              {@const subject = subjects.find((s) => s.id === w.subject)}
              <a
                class="btn btn-primary"
                href={routes.practice(data.grade, w.subject)}
                data-subject={w.subject}
                data-count={w.count}
                data-testid="me-practice-{w.subject}"
              >
                {#if subject}<Icon id={subject.icon} size={26} />{subject.name}{/if}
              </a>
            {/each}
          </div>
        {:else if playedAny}
          <p class="practice-what" data-testid="me-practice-done">Všechno ti jde!&nbsp;🎉</p>
        {:else}
          <p class="practice-what" data-testid="me-practice-fresh">
            Až si zahraješ, najdeš tu, co procvičit&nbsp;🌱
          </p>
        {/if}
      </section>

      {#if fresh || stickers || wallet}
        <div class="tiles">
          {#if fresh}
            <a
              class="tile glass"
              href={fresh.href}
              data-subject={fresh.suggestion.kind === 'game' ? fresh.suggestion.subject : 'english'}
              data-testid="me-new"
            >
              <h3 class="tile-title">✨ Něco nového</h3>
              <span class="tile-what" data-testid="me-new-what">
                {#if fresh.icon}
                  <Icon id={fresh.icon} size={26} />
                {:else}
                  <span class="tile-emoji" aria-hidden="true">{fresh.emoji}</span>
                {/if}
                {fresh.name}
              </span>
              <span class="tile-line">{fresh.line}</span>
            </a>
          {/if}
          {#if stickers}
            <a class="tile glass" href={routes.album(data.grade)} data-testid="me-album">
              <h3 class="tile-title">📒 Moje album</h3>
              <span class="tile-what" data-testid="me-album-what">
                {#if stickers.earned > 0}
                  {stickerCount(stickers.earned)}{#if stickers.brave > 0}, {stickers.brave}&nbsp;🦁{/if}
                {:else}
                  Tady budou tvoje nálepky&nbsp;🌱
                {/if}
              </span>
            </a>
          {/if}
          {#if wallet}
            <a class="tile glass" href={routes.nest(data.grade)} data-testid="me-nest">
              <h3 class="tile-title">🪺 Hnízdo</h3>
              <span class="tile-what" data-testid="me-nest-acorns" data-acorns={wallet.acorns}>
                <!-- Never a zero: before the first acorn, what it is for. -->
                {#if wallet.acorns > 0}<AcornAmount n={wallet.acorns} lead />{:else}Tady utratíš
                  žaludy<Acorn />{/if}
              </span>
            </a>
          {/if}
          {#if garden}
            <a class="tile glass" href={routes.garden(data.grade)} data-testid="me-garden">
              <h3 class="tile-title">🌳 U sovy</h3>
              <span class="tile-what" data-testid="me-garden-what">{gardenLine}</span>
            </a>
          {/if}
        </div>
      {/if}

      {#if challenges}
        <!-- Optional and calm (A17): no streak, nothing lost; a done one just says so. -->
        <section class="challenges glass" data-testid="me-challenges">
          <h3 class="challenges-title">🌟 Výzvy na dnešek</h3>
          <ul>
            {#each challenges as c (c.id)}
              <li data-testid="me-challenge" data-challenge={c.id} data-done={c.done}>
                <a class="challenge" class:done={c.done} href={c.href}>
                  <span class="challenge-mark" class:is-right={c.done} aria-hidden="true">
                    {c.done ? '✓' : '○'}
                  </span>
                  <span class="challenge-text">{c.text}</span>
                  <span class="challenge-count">
                    {#if !c.done && c.count > 0 && c.target > 1}
                      <span class="challenge-step">{c.count}&nbsp;z&nbsp;{c.target}</span>
                    {/if}
                    <!-- Every row shows what it pays. -->
                    <AcornAmount n={c.pays} sign="+" />
                  </span>
                </a>
              </li>
            {/each}
          </ul>
        </section>
      {/if}

      {#each subjects as subject (subject.id)}
        {@const c = counts?.[subject.id] ?? { known: 0, learning: 0, struggling: 0 }}
        {@const played = c.known + c.learning + c.struggling}
        <a
          class="subject glass"
          href={routes.subjectHome(data.grade, subject.id)}
          data-subject={subject.id}
          data-testid="me-subject-{subject.id}"
        >
          <span class="subject-icon"><Icon id={subject.icon} size={40} /></span>
          <span class="subject-body">
            <span class="subject-name">{subject.name}</span>
            {#if played > 0}
              <span class="bar" aria-hidden="true">
                {#each ROWS as row (row.key)}
                  {#if c[row.key] > 0}
                    <span class="seg {row.key}" style:flex-grow={c[row.key]}></span>
                  {/if}
                {/each}
              </span>
              <span class="rows">
                <!-- Never a zero: only the parts with something in them. -->
                {#each ROWS.filter((r) => c[r.key] > 0) as row (row.key)}
                  <span class="row" data-testid="me-{subject.id}-{row.key}" data-count={c[row.key]}>
                    <span class="dot {row.key}" aria-hidden="true"></span>
                    {row.label}
                    {row.key === 'known' ? plural(c[row.key], NOUNS[subject.id]) : c[row.key]}
                  </span>
                {/each}
              </span>
            {:else}
              <span class="fresh" data-testid="me-{subject.id}-fresh">
                Tady teprve začneme&nbsp;🌱
              </span>
            {/if}
          </span>
        </a>
      {/each}

      <!-- Small and plain: a way for the parent, not a tile for the child. -->
      <a class="parent-link" href={routes.parent(data.grade)} data-testid="me-parent">
        Pro rodiče
      </a>
    </div>
  {/if}
</LandingScene>

<style>
  .owl {
    width: 120px;
    flex: none;
  }
  /* The owl, and her thought beside her (the puffs lead to her head). */
  .owl-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 28px;
    max-width: 100%;
  }
  .owl-thought {
    flex: 0 1 200px;
    min-width: 0;
    margin-top: 6px;
  }
  /* A phone has no room for the sun or the moon beside the owl and her thought. */
  @media (max-width: 500px) {
    .owl-row {
      gap: 22px;
    }
    :global(.sky-scene:has(.owl-thought) .sky-body) {
      display: none;
    }
  }

  /* One column of cards, as wide as a phone's even on a wide screen. */
  .me {
    grid-column: 1 / -1;
    justify-self: center;
    width: 100%;
    max-width: 440px;
    margin-top: 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    color: var(--text);
  }

  .hello,
  .subject {
    border-radius: var(--radius-lg);
    padding: 10px 14px;
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .hello {
    flex-wrap: wrap;
  }

  .avatar {
    width: 48px;
    height: 48px;
    flex-shrink: 0;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--accent);
    color: var(--on-accent);
    font-family: var(--font-display);
    font-weight: 700;
    font-size: 1.6rem;
    line-height: 1;
  }

  .hello-text {
    flex: 1;
    min-width: 0;
  }

  h2 {
    font-family: var(--font-display);
    font-size: var(--fs-xl);
    line-height: 1.2;
    overflow-wrap: anywhere;
  }

  .week {
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
  }

  .saving {
    width: 100%;
    display: flex;
    justify-content: center;
  }

  .subject {
    min-height: 48px;
    color: var(--text);
    text-decoration: none;
    transition:
      transform 0.15s,
      box-shadow 0.15s,
      border-color 0.15s;
  }
  @media (hover: hover) {
    .subject:hover {
      transform: translateY(-2px);
      box-shadow: var(--shadow-lg);
      border-color: var(--subject-accent);
    }
  }
  .subject:active {
    transform: scale(0.98);
  }

  .subject-icon {
    flex-shrink: 0;
  }

  .subject-body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .subject-name {
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    font-weight: 700;
    line-height: 1.2;
  }

  /* The three counts side by side: known, learning, hard (no track: every part is played). */
  .bar {
    display: flex;
    gap: 2px;
    height: 10px;
    border-radius: var(--radius-pill);
    overflow: hidden;
  }
  .seg {
    flex-basis: 0;
    min-width: 6px;
  }

  .rows {
    display: flex;
    flex-wrap: wrap;
    gap: 0 12px;
    font-size: var(--fs-sm);
    font-weight: 700;
  }
  .row {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
  }

  .known {
    background: var(--subject-accent);
  }
  /* A lighter accent; in the dark themes the light ink, so it never sinks into the glass. */
  .learning {
    background: color-mix(in srgb, var(--subject-accent) 45%, white);
  }
  :global(body:is(.evening, .night)) .learning {
    background: var(--subject-ink);
  }
  .struggling {
    background: var(--star);
  }

  /* The page's main action: right under the greeting, so it is in view on every screen. */
  .practice {
    border-radius: var(--radius-lg);
    padding: 10px 14px 12px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    text-align: center;
  }

  .practice-title {
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    line-height: 1.2;
  }

  .practice-what {
    font-size: var(--fs-sm);
    font-weight: 700;
  }

  .practice-go {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
    margin-top: 2px;
  }
  .practice-go .btn {
    gap: 6px;
    padding: 8px 14px;
    font-size: var(--fs-md);
  }

  /* "Něco nového" and the album: the practice tile's family, two big links side by side. */
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 10px;
  }

  .tile {
    border-radius: var(--radius-lg);
    padding: 10px 12px 12px;
    min-height: 48px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    text-align: center;
    color: var(--text);
    text-decoration: none;
    transition:
      transform 0.15s,
      box-shadow 0.15s,
      border-color 0.15s;
  }
  @media (hover: hover) {
    .tile:hover {
      transform: translateY(-2px);
      box-shadow: var(--shadow-lg);
      border-color: var(--subject-accent);
    }
  }
  .tile:active {
    transform: scale(0.98);
  }

  .tile-title {
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    line-height: 1.2;
  }
  /* Two tiles side by side on a phone: each title on one line. */
  @media (max-width: 420px) {
    .tile-title {
      font-size: var(--fs-md);
      white-space: nowrap;
    }
  }

  .tile-what {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 6px;
    font-size: var(--fs-sm);
    font-weight: 700;
  }

  .tile-emoji {
    font-size: 1.3rem;
    line-height: 1;
  }

  .tile-line {
    font-size: var(--fs-xs);
    font-weight: 700;
    color: var(--text-light);
  }

  .fresh {
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
  }

  .challenges {
    border-radius: var(--radius-lg);
    padding: 10px 14px 12px;
  }
  .challenges-title {
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    line-height: 1.2;
    text-align: center;
  }
  .challenges ul {
    list-style: none;
    margin: 6px 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  /* A row is a link to where it is played (44px at least). */
  .challenge {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 6px;
    border-radius: var(--radius-sm);
    color: var(--text);
    text-decoration: none;
    font-size: var(--fs-sm);
    font-weight: 700;
  }
  @media (hover: hover) and (pointer: fine) {
    .challenge:hover {
      background: var(--sunken);
    }
  }
  .challenge-mark {
    flex: none;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    border: 2px solid var(--border-strong);
    font-size: var(--fs-xs);
    line-height: 1;
    color: transparent;
  }
  .challenge.done .challenge-mark {
    color: var(--text);
  }
  .challenge-text {
    flex: 1;
    min-width: 0;
  }
  .challenge-count {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    color: var(--text-light);
    white-space: nowrap;
  }
  .challenge.done .challenge-count {
    color: var(--text);
  }

  /* Small and plain: a way for the parent at the page's end. */
  .parent-link {
    align-self: center;
    min-height: 44px;
    display: inline-flex;
    align-items: center;
    padding: 0 12px;
    font-size: var(--fs-sm);
    font-weight: 600;
    color: var(--text-light);
  }
</style>
