<script lang="ts" generics="Id extends string">
  import Icon from './Icon.svelte';
  import type { IconId } from '#lib/icons/icons.js';
  import type { SubjectId } from '#lib/curriculum/types.js';

  /**
   * A row of tabs (the tabs pattern): one `role="tab"` button per tab, the
   * selected one marked and the only one in the tab order, arrow keys (and
   * Home, End) moving between them. Each tab shows an icon of the app's set
   * or an emoji over its name; a tab with a `subject` takes its accent. The
   * page keeps the panel (`role="tabpanel"`, `id={panel}`, labelled by
   * `${prefix}-tab-${selected}`) and what is selected. The nest's things and
   * the album's subjects.
   */
  interface Tab {
    id: Id;
    name: string;
    icon?: IconId;
    emoji?: string;
    subject?: SubjectId;
  }
  interface Props {
    tabs: readonly Tab[];
    selected: Id;
    onselect: (id: Id) => void;
    /** The list's accessible name ("Druhy věcí"). */
    label: string;
    /** Ids and test ids: `${prefix}-tab-${id}`. */
    prefix: string;
    /** The panel's id. */
    panel: string;
    /** Tabs per row (default: all of them, at most 4). */
    columns?: number;
  }

  let { tabs, selected, onselect, label, prefix, panel, columns }: Props = $props();

  function key(e: KeyboardEvent) {
    const i = tabs.findIndex((t) => t.id === selected);
    const n = tabs.length;
    const to =
      e.key === 'ArrowRight'
        ? (i + 1) % n
        : e.key === 'ArrowLeft'
          ? (i - 1 + n) % n
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : -1;
    if (to < 0) return;
    e.preventDefault();
    onselect(tabs[to]!.id);
    document.getElementById(`${prefix}-tab-${tabs[to]!.id}`)?.focus();
  }
</script>

<div
  class="tabs"
  role="tablist"
  aria-label={label}
  tabindex="-1"
  onkeydown={key}
  style:--tab-columns={columns ?? Math.min(tabs.length, 4)}
>
  {#each tabs as tab (tab.id)}
    <button
      id="{prefix}-tab-{tab.id}"
      class="tab"
      class:active={selected === tab.id}
      role="tab"
      type="button"
      aria-selected={selected === tab.id}
      aria-controls={panel}
      tabindex={selected === tab.id ? 0 : -1}
      onclick={() => onselect(tab.id)}
      data-subject={tab.subject}
      data-testid="{prefix}-tab-{tab.id}"
    >
      {#if tab.icon}
        <Icon id={tab.icon} size={30} />
      {:else if tab.emoji}
        <span class="tab-icon" aria-hidden="true">{tab.emoji}</span>
      {/if}
      <span class="tab-name">{tab.name}</span>
    </button>
  {/each}
</div>

<style>
  .tabs {
    display: grid;
    grid-template-columns: repeat(var(--tab-columns), minmax(0, 1fr));
    gap: 6px;
  }
  .tab {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    min-height: 64px;
    padding: 4px 2px;
    border-radius: var(--radius-md);
    border: 2px solid var(--border);
    background: var(--card-solid);
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .tab.active {
    border-color: var(--subject-accent);
    box-shadow: inset 0 -4px 0 var(--subject-accent);
  }
  .tab-icon {
    font-size: 1.6rem;
    line-height: 1;
  }
  .tab-name {
    font-size: var(--fs-xs);
    font-weight: 700;
    line-height: 1.15;
    text-align: center;
  }
</style>
