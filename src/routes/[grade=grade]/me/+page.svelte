<script lang="ts">
  import { plural } from '#lib/czech.js';
  import type { PageProps } from './$types';
  import AcornAmount from '#lib/components/AcornAmount.svelte';
  import Feedback from '#lib/components/Feedback.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import NestScene from '#lib/components/NestScene.svelte';
  import { gradeSubjects } from '#lib/curriculum/index.js';
  import { deviceOffset, localDayAt } from '#lib/economy/days.js';
  import { chooseSuggestion, practiceFirst } from '#lib/me.js';
  import { activeSpells } from '#lib/nest/spells.js';
  import { emptyNest } from '#lib/nest/state.js';
  import { subjectCounts, subjectStars, type Mastery } from '#lib/progress/summary.js';
  import { routes } from '#lib/routes.js';
  import { account } from '#lib/state/account.svelte.js';
  import { albumCounts, newThing } from '#lib/state/album.js';
  import { todayChallenges } from '#lib/state/challenges.js';
  import { gardenShown, homeArea } from '#lib/state/garden.js';
  import { giftNews } from '#lib/state/parent-gifts.js';
  import { playableIn, waitingIn } from '#lib/state/practice.js';
  import { gradeProgress } from '#lib/state/shown-progress.js';
  import { worldNews } from '#lib/state/thought.js';
  import WorldPreview from '#lib/world/WorldPreview.svelte';
  import { placeOfArea } from '#lib/world/places.js';

  /**
   * "Můj pokrok" (owner, 2026-12-14): what to do now, for a child who reads
   * little. The owl in her home with one line (news first: the parent's
   * acorns, a friend's wish, weeds, ripe fruit; then her suggestion) and one
   * big button; today's three stamps; the tiles to the owl's world, the album
   * and practice; the grade's subjects with a bar and the stars won; "Pro
   * rodiče" small at the end. Everything from what the account already shows
   * (the progress and the wallet loaded at the app start, the queue applied):
   * no request of its own. The nest is reached through the world only.
   */
  let { data }: PageProps = $props();

  const profile = $derived(account.profile);
  const progress = $derived(gradeProgress(data.grade));
  const words = $derived(data.categories.flatMap((c) => c.words));
  const counts = $derived(
    progress && subjectCounts(progress, Date.now(), playableIn(data.grade, words)),
  );
  const subjects = $derived(gradeSubjects(data.grade));
  const waiting = $derived(waitingIn(data.grade, words) ?? []);
  const waitingTotal = $derived(waiting.reduce((n, w) => n + w.count, 0));
  const practice = $derived(practiceFirst(waiting));
  const fresh = $derived(newThing(data.grade, data.categories));
  const stickers = $derived(albumCounts(data.grade, data.categories));
  const challenges = $derived(todayChallenges(data.grade));
  const garden = $derived(gardenShown());
  const news = $derived(worldNews());
  const nest = $derived(account.wallet?.nest ?? emptyNest());

  // The day moves on (today's spell ends at midnight): a look each half minute.
  let now = $state(Date.now());
  $effect(() => {
    const tick = setInterval(() => (now = Date.now()), 30_000);
    return () => clearInterval(tick);
  });
  const today = $derived(localDayAt(now, deviceOffset(new Date(now))));

  /** The child's own bed (the picture), and the world where the news is (else at that bed). */
  const homePlace = $derived(placeOfArea(homeArea(garden, data.grade)) ?? 'flowerbed');
  const worldHref = $derived(
    news?.thought.target.to === 'world'
      ? routes.garden(data.grade, { place: news.thought.target.place })
      : routes.garden(data.grade),
  );

  const suggestion = $derived(
    chooseSuggestion({
      challenges,
      practice: practice && {
        subject: practice.subject,
        count: practice.count,
        href: routes.practice(data.grade, practice.subject),
      },
      fresh,
      world: routes.garden(data.grade),
    }),
  );

  /** Acorns the parent sent since this device last said so (A19): told once. */
  let gift = $state(0);
  let giftNoted = false;
  $effect(() => {
    if (giftNoted || !account.walletLoaded) return;
    giftNoted = true;
    gift = giftNews();
  });

  /** What a subject's items are called (for screen readers: "umím 42 slovíček"). */
  const NOUNS = {
    english: ['slovíčko', 'slovíčka', 'slovíček'],
    math: ['příklad', 'příklady', 'příkladů'],
    world: ['úlohu', 'úlohy', 'úloh'],
  } as const;
  const ROWS: { key: Mastery; label: string }[] = [
    { key: 'known', label: 'umím' },
    { key: 'learning', label: 'učím se' },
    { key: 'struggling', label: 'nejde mi' },
  ];
</script>

<svelte:head>
  <title>Hravé učení: můj pokrok</title>
</svelte:head>

{#if profile}
  <div class="me" data-testid="me">
    <div class="side">
      <section class="hero glass" data-testid="me-hero">
        <div class="hero-top">
          <!-- The owl as she is at home; nothing to tap (owner: the nest is reached through the world). -->
          <div class="portrait" inert aria-hidden="true" data-testid="me-owl">
            <div class="crop">
              <NestScene state={nest} spells={activeSpells(nest, today)} bubble={false} />
            </div>
          </div>
          <p class="bubble" data-testid="me-bubble">
            Ahoj!
            {#if gift > 0}
              <span data-testid="me-parent-gift">
                Rodiče ti poslali <AcornAmount n={gift} /> 💛
              </span>
            {/if}
            {#if news}
              <span data-testid="me-news" data-kind={news.thought.kind}>{news.thought.text}</span>
            {/if}
            <span data-testid="me-suggest-line">{suggestion.line}</span>
          </p>
        </div>
        <a
          class="btn btn-primary btn-lg btn-block go"
          href={suggestion.href}
          data-testid="me-suggest"
          data-kind={suggestion.kind}
        >
          {#if suggestion.icon}<Icon
              id={suggestion.icon}
              size={34}
            />{:else if suggestion.emoji}<span class="go-emoji" aria-hidden="true">
              {suggestion.emoji}
            </span>{/if}
          <span>{suggestion.button}</span>
          {#if suggestion.pays}<span class="go-pays">
              <AcornAmount n={suggestion.pays} sign="+" />
            </span>{/if}
        </a>
        {#if account.savingLater}
          <Feedback kind="info" text="Ukládá se později" testid="me-saving-later" />
        {/if}
      </section>

      {#if challenges}
        <!-- Optional and calm (A17): no streak, nothing lost; a done one is a green stamp. -->
        <section class="stamps glass" data-testid="me-stamps">
          <h2>☀️ Dnešní razítka</h2>
          <ul>
            {#each challenges as c, i (c.id)}
              <li>
                <a
                  class="stamp"
                  href={c.href}
                  data-testid="me-stamp-{i}"
                  data-challenge={c.id}
                  data-done={c.done}
                >
                  <span
                    class="face"
                    class:is-right={c.done}
                    class:is-empty={!c.done}
                    aria-hidden="true"
                  >
                    {#if c.done}
                      <svg viewBox="0 0 24 24" class="check">
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    {:else if c.stamp.icon}
                      <Icon id={c.stamp.icon} size={48} />
                    {:else}
                      <span class="face-emoji">{c.stamp.emoji}</span>
                    {/if}
                  </span>
                  <span class="stamp-label" aria-hidden="true">{c.stamp.label}</span>
                  <span class="stamp-pays"><AcornAmount n={c.pays} sign="+" /></span>
                  <span class="sr-only">
                    {c.text}{c.done
                      ? ', hotovo'
                      : c.count > 0 && c.target > 1
                        ? `, ${c.count} z ${c.target}`
                        : ''}
                  </span>
                </a>
              </li>
            {/each}
          </ul>
        </section>
      {/if}
    </div>

    <div class="side">
      <div class="tiles">
        <a class="tile world glass" href={worldHref} data-testid="me-tile-world">
          <span class="pic world-pic">
            <WorldPreview {garden} place={homePlace} weedHref={worldHref} />
          </span>
          {#if news}
            <span class="badge" data-testid="me-tile-world-badge" data-kind={news.thought.kind}>
              {news.badge}
            </span>
          {/if}
          <span class="tile-name">🌳 U sovy</span>
        </a>
        <a
          class="tile glass"
          href={routes.album(data.grade)}
          data-testid="me-tile-album"
          data-stickers={stickers?.earned ?? 0}
        >
          <span class="pic album-pic" aria-hidden="true">📒</span>
          <span class="tile-name">Album</span>
        </a>
        {#if practice}
          <a
            class="tile glass"
            href={routes.practice(data.grade, practice.subject)}
            data-testid="me-tile-practice"
            data-subject={practice.subject}
            data-count={waitingTotal}
          >
            <span class="pic practice-pic" aria-hidden="true">🎯</span>
            <span class="badge count" aria-hidden="true">{waitingTotal}</span>
            <span class="tile-name">Procvičit</span>
            <span class="sr-only">: {plural(waitingTotal, ['věc', 'věci', 'věcí'])}</span>
          </a>
        {:else}
          <!-- Nothing waits: the tile stays, calm, with no badge and no way in. -->
          <div class="tile glass calm" data-testid="me-tile-practice" data-count="0">
            <span class="pic practice-pic" aria-hidden="true">🎯</span>
            <span class="tile-name">Procvičit</span>
          </div>
        {/if}
      </div>

      <section class="subjects glass" data-testid="me-subjects">
        {#each subjects as subject (subject.id)}
          {@const c = counts?.[subject.id] ?? { known: 0, learning: 0, struggling: 0 }}
          {@const played = c.known + c.learning + c.struggling}
          {@const stars = progress ? subjectStars(progress, subject.id) : 0}
          <a
            class="subject"
            href={routes.subjectHome(data.grade, subject.id)}
            data-subject={subject.id}
            data-testid="me-subject-{subject.id}"
            data-stars={stars}
          >
            <span class="subject-icon"><Icon id={subject.icon} size={44} /></span>
            <span class="subject-body">
              <span class="subject-name">{subject.name}</span>
              <!-- The share known of what was played: no numbers, no percentages. -->
              <span class="bar" aria-hidden="true">
                {#if c.known > 0}<span class="fill" style:width="{(c.known / played) * 100}%"
                  ></span>{/if}
              </span>
              <!-- Never a zero: only the parts with something in them (for screen readers). -->
              {#each ROWS.filter((r) => c[r.key] > 0) as row (row.key)}
                <span
                  class="sr-only"
                  data-testid="me-{subject.id}-{row.key}"
                  data-count={c[row.key]}
                >
                  {row.label}
                  {row.key === 'known' ? plural(c[row.key], NOUNS[subject.id]) : c[row.key]}
                </span>
              {/each}
            </span>
            {#if stars > 0}
              <span class="won" data-testid="me-{subject.id}-stars">
                {stars}
                <svg class="star" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    d="M12 2.6l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"
                  />
                </svg>
                <span class="sr-only">{plural(stars, ['hvězda', 'hvězdy', 'hvězd'])}</span>
              </span>
            {:else}
              <span class="won sprout" data-testid="me-{subject.id}-fresh" aria-hidden="true">
                🌱
              </span>
            {/if}
          </a>
        {/each}
      </section>

      <!-- Small and plain: a way for the parent, not a tile for the child. -->
      <a class="parent-link" href={routes.parent(data.grade)} data-testid="me-parent">
        Pro rodiče
      </a>
    </div>
  </div>
{/if}

<style>
  /* One column on a phone; two from about 1000px (hero and stamps, then tiles and subjects). */
  .me {
    width: 100%;
    max-width: 480px;
    margin: 0 auto;
    padding: 14px 14px 20px;
    display: grid;
    gap: 12px;
    align-items: start;
    color: var(--text);
  }
  @media (min-width: 1000px) {
    .me {
      max-width: 1120px;
      grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
      gap: 18px;
      padding: 24px 32px;
    }
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
  }
  @media (min-width: 1000px) {
    .side {
      gap: 16px;
    }
  }

  .glass {
    border-radius: var(--radius-lg);
  }

  /* ---- the owl and what to do now ---- */
  .hero {
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .hero-top {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .portrait {
    flex: none;
    width: clamp(100px, 30vw, 150px);
    aspect-ratio: 1;
    border-radius: 50%;
    overflow: hidden;
    border: 4px solid var(--card-solid);
    box-shadow: var(--shadow-md);
    position: relative;
    background: var(--sunken);
  }
  /* The nest scene, larger than the frame, its owl in the middle. */
  .crop {
    position: absolute;
    width: 200%;
    left: -50%;
    top: -22%;
  }
  .crop :global(.scene) {
    border-radius: 0;
    box-shadow: none;
  }
  .crop :global(.layer) {
    border-radius: 0;
  }
  /* Her speech bubble, its tail toward her. */
  .bubble {
    position: relative;
    flex: 1;
    min-width: 0;
    padding: 12px 14px;
    border-radius: var(--radius-lg);
    background: var(--card-solid);
    box-shadow: var(--shadow-sm);
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    font-weight: 700;
    line-height: 1.25;
    overflow-wrap: break-word;
  }
  @media (max-width: 420px) {
    .bubble {
      font-size: var(--fs-md);
      padding: 10px 12px;
    }
  }
  .bubble::before {
    content: '';
    position: absolute;
    left: -9px;
    top: 50%;
    width: 18px;
    height: 18px;
    background: var(--card-solid);
    transform: translateY(-50%) rotate(45deg);
    border-radius: 3px;
  }
  .go {
    gap: 10px;
  }
  .go-emoji {
    font-size: 1.1em;
    line-height: 1;
  }

  /* ---- today's stamps ---- */
  .stamps {
    padding: 12px 10px 10px;
  }
  .stamps h2 {
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    line-height: 1.2;
    text-align: center;
  }
  .stamps ul {
    list-style: none;
    margin: 8px 0 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }
  .stamp {
    min-height: 48px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 4px 2px 6px;
    border-radius: var(--radius-md);
    color: var(--text);
    text-decoration: none;
    text-align: center;
  }
  @media (hover: hover) and (pointer: fine) {
    .stamp:hover {
      background: var(--sunken);
    }
  }
  /* A ring still to stamp (the shared empty look), a done one the shared right look. */
  .face {
    width: 76px;
    height: 76px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    border: 3px solid;
    background: var(--card-solid);
  }
  .face.is-right {
    border-width: 4px;
  }
  .face-emoji {
    font-size: 36px;
    line-height: 1;
  }
  .check {
    width: 46px;
    height: 46px;
    fill: none;
    stroke: var(--success);
    stroke-width: 3.2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .stamp-label {
    font-size: var(--fs-sm);
    font-weight: 800;
    line-height: 1.15;
  }
  .stamp-pays {
    font-size: var(--fs-sm);
    font-weight: 800;
    color: var(--text-light);
  }

  /* ---- tiles ---- */
  .tiles {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  /* The world tile shows the whole world (owner, 2026-12-14): on a phone a
     wide card across the row, the picture left and its name beside it. */
  .tile.world {
    grid-column: 1 / -1;
    flex-direction: row;
    align-items: center;
    gap: 12px;
  }
  .tile.world .world-pic {
    flex: 0 0 52%;
  }
  .tile.world .tile-name {
    flex: 1;
  }
  @media (min-width: 1000px) {
    .tiles {
      grid-template-columns: 1.4fr 1fr 1fr;
    }
    .tile.world {
      grid-column: auto;
      flex-direction: column;
      align-items: stretch;
      gap: 4px;
    }
    .tile.world .world-pic {
      flex: none;
    }
  }
  .tile {
    position: relative;
    padding: 8px 8px 6px;
    min-height: 48px;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
    color: var(--text);
    text-decoration: none;
    transition:
      transform 0.15s,
      box-shadow 0.15s;
  }
  @media (hover: hover) {
    a.tile:hover {
      transform: translateY(-2px);
      box-shadow: var(--shadow-lg);
    }
  }
  a.tile:active {
    transform: scale(0.98);
  }
  .pic {
    display: grid;
    place-items: center;
    height: 104px;
    border-radius: var(--radius-md);
    overflow: hidden;
    font-size: 56px;
    line-height: 1;
  }
  .world-pic {
    display: block;
    height: auto;
    aspect-ratio: 1080 / 1000;
  }
  @media (min-width: 1000px) {
    .pic {
      height: 172px;
    }
  }
  .album-pic {
    background: color-mix(in srgb, var(--star) 24%, transparent);
  }
  .practice-pic {
    background: color-mix(in srgb, var(--accent) 12%, transparent);
  }
  .calm .pic {
    filter: saturate(0.4);
  }
  .tile-name {
    font-family: var(--font-display);
    font-size: var(--fs-xl);
    font-weight: 700;
    line-height: 1.2;
    text-align: center;
  }
  /* Something waits there: a red badge in the corner. */
  .badge {
    position: absolute;
    top: 14px;
    right: 14px;
    padding: 2px 10px;
    min-width: 32px;
    border-radius: var(--radius-pill);
    background: var(--danger-frame);
    color: var(--card-solid);
    font-family: var(--font-display);
    font-size: var(--fs-md);
    font-weight: 800;
    line-height: 1.5;
    text-align: center;
    box-shadow: var(--shadow-sm);
  }

  /* ---- the subjects ---- */
  .subjects {
    padding: 6px 10px;
    display: flex;
    flex-direction: column;
  }
  .subject {
    min-height: 56px;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 6px;
    border-radius: var(--radius-md);
    color: var(--text);
    text-decoration: none;
  }
  @media (hover: hover) and (pointer: fine) {
    .subject:hover {
      background: var(--sunken);
    }
  }
  .subject-icon {
    flex: none;
    display: grid;
  }
  .subject-body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .subject-name {
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    font-weight: 700;
    line-height: 1.15;
  }
  .bar {
    display: block;
    height: 12px;
    border-radius: var(--radius-pill);
    background: var(--progress-future);
    overflow: hidden;
  }
  .fill {
    display: block;
    height: 100%;
    min-width: 12px;
    border-radius: var(--radius-pill);
    background: var(--subject-accent);
  }
  .won {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-width: 52px;
    justify-content: flex-end;
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    font-weight: 800;
  }
  .star {
    width: 26px;
    height: 26px;
    fill: var(--star);
  }
  .sprout {
    font-size: 26px;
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
