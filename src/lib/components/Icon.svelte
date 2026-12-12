<script lang="ts">
  import { ICON_BG, ICONS, SMALL_ICON, themed, type IconId } from '#lib/icons/icons.js';

  /**
   * One icon of the app's own set (src/lib/icons/icons.ts): a disc in the
   * subject's colour with the drawing inside. Decorative (aria-hidden): the
   * name beside it says what it is. Its size is `--icon-size` when the parent
   * sets one (for breakpoints), else `size` pixels.
   */
  interface Props {
    id: IconId;
    size?: number;
  }

  let { id, size = 56 }: Props = $props();

  // Unique per instance: the clip ids of two icons on one page never clash.
  const uid = $props.id();
  const icon = $derived(ICONS[id]);
  const body = $derived(size <= SMALL_ICON && icon.small ? icon.small : icon.body);
</script>

<svg
  class="icon"
  viewBox="0 0 64 64"
  aria-hidden="true"
  focusable="false"
  data-icon={id}
  style:--size="{size}px"
>
  <defs><clipPath id="{uid}-disc"><circle cx="32" cy="32" r="30" /></clipPath></defs>
  <g clip-path="url(#{uid}-disc)">
    <rect
      width="64"
      height="64"
      style:fill="var(--icon-bg-{icon.subject}, {ICON_BG[icon.subject]})"
    />
    <!-- eslint-disable-next-line svelte/no-at-html-tags -- our own static drawings (icons.ts) -->
    {@html themed(body(uid))}
    <rect class="veil" class:loud={icon.loud} width="64" height="64" />
  </g>
  <circle class="rim" cx="32" cy="32" r="30" fill="none" stroke-width="2" />
</svg>

<style>
  .icon {
    display: block;
    flex-shrink: 0;
    width: var(--icon-size, var(--size));
    height: var(--icon-size, var(--size));
  }
  /* The dark themes mute the drawing a little (global.css sets the veil and the rim). */
  .veil {
    fill: var(--icon-veil, transparent);
  }
  .veil.loud {
    fill: var(--icon-veil-loud, transparent);
  }
  .rim {
    stroke: var(--icon-rim, rgba(15, 23, 42, 0.15));
  }
</style>
