<svelte:options namespace="svg" />

<script lang="ts">
  /**
   * One veil of the northern lights (drawing units, across `width` ×
   * `height`): veil `index` of `count` at its own height, its waves as long
   * as the scale makes them (so a wide sky has more of them, not wider
   * ones), shifted by `phase`; its ends fade out, so it never ends in a cut.
   */
  interface Props {
    color: string;
    index: number;
    count: number;
    width: number;
    height: number;
    scale: number;
    phase: number;
  }
  let { color, index, count, width, height, scale, phase }: Props = $props();
  const uid = $props.id();

  const d = $derived.by(() => {
    const half = 70 * scale;
    const amp = 22 * scale;
    const thick = height * 0.32;
    const mid = height * (0.2 + (0.55 * index) / Math.max(1, count - 1));
    const top = mid - thick / 2;
    const start = -half * 2 * phase - 10;
    const steps = Math.ceil((width + 10 - start) / half) + 1;
    /** An edge as quadratic segments from `start`: each its control point and its end. */
    const edge = (y: number, a: number) =>
      Array.from({ length: steps }, (_, i) => ({
        c: [start + (i + 0.5) * half, y + (i % 2 ? a : -a)],
        p: [start + (i + 1) * half, y],
      }));
    const upper = edge(top, amp);
    const lower = edge(top + thick, amp * 0.6);
    const end = start + steps * half;
    const there = upper.map(({ c, p }) => `Q${c.join(' ')} ${p.join(' ')}`).join('');
    const back = lower
      .map(
        ({ c }, i) =>
          `Q${c.join(' ')} ${i ? lower[i - 1]!.p.join(' ') : `${start} ${top + thick}`}`,
      )
      .reverse()
      .join('');
    return `M${start} ${top}${there}L${end} ${top + thick}${back}Z`;
  });
</script>

<defs>
  <linearGradient id="{uid}-fade" x1="0" x2={width} y1="0" y2="0" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color={color} stop-opacity="0" />
    <stop offset="0.12" stop-color={color} stop-opacity="0.4" />
    <stop offset="0.88" stop-color={color} stop-opacity="0.4" />
    <stop offset="1" stop-color={color} stop-opacity="0" />
  </linearGradient>
</defs>
<path {d} fill="url(#{uid}-fade)" />
