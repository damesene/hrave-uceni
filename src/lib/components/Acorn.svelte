<script lang="ts">
  /**
   * The acorn (owner: the points are acorns): one drawing for every amount, price
   * and line about them, never the chestnut emoji. A cap with a cross-hatch
   * under a stalk, the nut below with a tip; flat fills, inks from the `--acorn-*`
   * tokens in global.css (a light rim in the dark themes). Decorative: the words
   * come from `AcornAmount` or the text around it.
   */
  interface Props {
    /** Its height: a length (inline, the default follows the text) or pixels. */
    size?: number | string;
  }

  let { size = '1.2em' }: Props = $props();
  const uid = $props.id();
  const height = $derived(typeof size === 'number' ? `${size}px` : size);
</script>

<svg
  class="acorn"
  viewBox="0 0 24 26"
  style:height
  aria-hidden="true"
  focusable="false"
  data-testid="acorn"
>
  <defs>
    <clipPath id="{uid}-cap">
      <path
        d="M3 11.2C3 6.6 7 4.6 12 4.6s9 2 9 6.6c0 .9-.7 1.5-1.6 1.5H4.6C3.7 12.7 3 12.1 3 11.2Z"
      />
    </clipPath>
  </defs>
  <!-- Stalk -->
  <path
    d="M12 5.4V3.2c0-.9.5-1.6 1.6-2"
    fill="none"
    stroke="var(--acorn-rim)"
    stroke-width="2"
    stroke-linecap="round"
  />
  <!-- Nut, with its shade, a highlight and the tip -->
  <path
    d="M5 12c0 6.4 3.3 10.6 7 12.6 3.7-2 7-6.2 7-12.6Z"
    fill="var(--acorn-nut)"
    stroke="var(--acorn-rim)"
    stroke-width="1.2"
    stroke-linejoin="round"
  />
  <path
    d="M14.6 12.4h3.7c-.2 5.4-2.8 9-5.6 10.8 2.2-2.6 2.7-6.2 1.9-10.8Z"
    fill="var(--acorn-nut-shade)"
  />
  <path
    d="M7.6 13.6c.1 2.6.8 4.6 1.9 6.1"
    fill="none"
    stroke="var(--acorn-shine)"
    stroke-width="1.5"
    stroke-linecap="round"
  />
  <!-- Cap with its cross-hatch -->
  <path
    d="M3 11.2C3 6.6 7 4.6 12 4.6s9 2 9 6.6c0 .9-.7 1.5-1.6 1.5H4.6C3.7 12.7 3 12.1 3 11.2Z"
    fill="var(--acorn-cap)"
  />
  <g clip-path="url(#{uid}-cap)" stroke="var(--acorn-cap-ink)" stroke-width="1" fill="none">
    <path d="M1 9l8-6M1 14l12-10M5 14l12-10M9 14l12-10M13 14l10-8M17 14l6-5" />
    <path d="M3 3l11 11M7 3l11 11M11 3l11 11M15 3l9 9M-1 5l9 9" />
  </g>
  <path
    d="M3 11.2C3 6.6 7 4.6 12 4.6s9 2 9 6.6c0 .9-.7 1.5-1.6 1.5H4.6C3.7 12.7 3 12.1 3 11.2Z"
    fill="none"
    stroke="var(--acorn-rim)"
    stroke-width="1.2"
  />
</svg>

<style>
  .acorn {
    display: inline-block;
    width: auto;
    aspect-ratio: 24 / 26;
    /* The nut's tip sits a little under the baseline, like a letter's descender. */
    vertical-align: -0.22em;
    /* After a word or a number; AcornAmount's `lead` puts it first. */
    margin-left: 0.15em;
    flex: none;
  }
</style>
