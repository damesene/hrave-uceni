<script lang="ts">
  import { primaryLanguage } from '#lib/state/language.svelte.js';
  import type { ResolvedPathname } from '$app/types';
  import type { Word } from '#lib/content/types.js';
  import {
    describe,
    isPlayable,
    type EnglishGame,
    type GameDef,
    wordsNeeded,
  } from '#lib/curriculum/games.js';
  import MenuCard from '#lib/components/MenuCard.svelte';
  import type { EnglishSettings } from '#lib/curriculum/settings.js';
  import type { SubjectSettings } from '#lib/state/settings.svelte.js';
  import SettingsPanel from '#lib/components/SettingsPanel.svelte';
  import SettingRow from '#lib/components/SettingRow.svelte';
  import Stepper from '#lib/components/Stepper.svelte';

  interface Props {
    /** The grade's English settings (the route page picks them). */
    settings: SubjectSettings<EnglishSettings>;
    /** The grade's games, in menu order. */
    games: readonly GameDef<EnglishGame>[];
    /** Link of each game, built by the route page. */
    links: Record<EnglishGame, ResolvedPathname>;
    /** The word set's words: a game needing more distinct words shows disabled. */
    words: readonly Word[];
    /** Logged in: a game's stars in this word set (A11); undefined shows none. */
    stars?: (game: EnglishGame) => number | undefined;
  }

  let { links, words, games, settings, stars }: Props = $props();
</script>

<div class="menu-grid mode-select">
  {#each games as game (game.slug)}
    {@const needed = wordsNeeded(game)}
    <MenuCard
      href={links[game.slug]}
      name={game.name}
      icon={game.icon}
      description={describe(game, primaryLanguage.value)}
      wide={game.wide}
      large={game.large}
      testid="menu-{game.slug}"
      stars={stars?.(game.slug)}
      disabledReason={!isPlayable(game, words)
        ? `Potřebuje aspoň ${needed} ${needed === 1 ? 'slovíčko' : needed < 5 ? 'různá slovíčka' : 'různých slovíček'}`
        : undefined}
    />
  {/each}
</div>

<!-- Under the games: opening the settings never pushes the games down. -->
<div class="settings">
  <SettingsPanel>
    <SettingRow label="Jazyk karet">
      <button
        class="btn btn-secondary btn-sm lang-toggle-btn"
        data-testid="setting-en-language"
        onclick={() => (primaryLanguage.value = primaryLanguage.value === 'cs' ? 'en' : 'cs')}
      >
        {primaryLanguage.value === 'cs' ? '🇨🇿 česky → 🇬🇧 anglicky' : '🇬🇧 anglicky → 🇨🇿 česky'}
      </button>
    </SettingRow>
    <SettingRow label="Kvíz, Pravda/Lež, Výslovnost" description="Max. počet slovíček ve hře">
      <Stepper
        testid="setting-en-max-game"
        value={settings.get('max-game')}
        min={settings.def('max-game').min}
        max={settings.def('max-game').max}
        onchange={(v) => settings.set('max-game', v)}
      />
    </SettingRow>
    <SettingRow label="Pexeso" description="Max. počet párů">
      <Stepper
        testid="setting-en-max-pexeso"
        value={settings.get('max-pexeso')}
        min={settings.def('max-pexeso').min}
        max={settings.def('max-pexeso').max}
        onchange={(v) => settings.set('max-pexeso', v)}
      />
    </SettingRow>
    <SettingRow label="Paměťový řetěz" description="Max. počet slovíček">
      <Stepper
        testid="setting-en-max-chain"
        value={settings.get('max-chain')}
        min={settings.def('max-chain').min}
        max={settings.def('max-chain').max}
        onchange={(v) => settings.set('max-chain', v)}
      />
    </SettingRow>
  </SettingsPanel>
</div>

<style>
  .settings {
    margin-top: 20px;
  }
</style>
