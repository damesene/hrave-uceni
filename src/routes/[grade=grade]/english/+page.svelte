<script lang="ts">
  import MenuCard from '#lib/components/MenuCard.svelte';
  import OwlGuide from '#lib/components/OwlGuide.svelte';
  import { dressedOwl } from '#lib/state/owl-outfit.js';
  import { routes } from '#lib/routes.js';
  import { unitProgress } from '#lib/state/shown-progress.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();

  /** "Unit 1 – Škola": "Unit 1" above, "Škola" as the name; a name without " – " stays whole. */
  function split(name: string): { eyebrow?: string; title: string } {
    const at = name.indexOf(' – ');
    return at > 0 ? { eyebrow: name.slice(0, at), title: name.slice(at + 3) } : { title: name };
  }

  const count = (n: number) => `${n} ${n === 1 ? 'slovíčko' : n < 5 ? 'slovíčka' : 'slovíček'}`;
</script>

<OwlGuide subject="english" menu worn={dressedOwl()} />
<div class="menu-grid">
  {#each data.categories as cat (cat.id)}
    {@const { eyebrow, title } = split(cat.name)}
    <MenuCard
      href={routes.english.wordSet(data.grade, cat.id)}
      emoji={cat.icon}
      {eyebrow}
      name={title}
      description={count(cat.words.length)}
      testid="menu-category"
      category={cat.id}
      known={unitProgress(data.grade, cat.words)}
    />
  {/each}
  <!-- The child's units first, the own selection after them. -->
  <MenuCard
    href={routes.english.picker(data.grade)}
    emoji="✨"
    name="Vlastní výběr"
    description="Poskládej si slovíčka z různých lekcí"
    testid="menu-custom"
    wide
  />
</div>
