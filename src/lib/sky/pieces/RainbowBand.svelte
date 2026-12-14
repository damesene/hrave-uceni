<svelte:options namespace="svg" />

<script lang="ts">
  /**
   * One band of the rainbow (drawing units, into `width` × `height`): band
   * `index` of `count`, the outermost first, an arc of one circle whose feet
   * stand on the box's foot. It is never taller than half its width (a
   * half circle at most), so in a wide sky it is a wide, low arc.
   */
  interface Props {
    color: string;
    index: number;
    width: number;
    height: number;
    scale: number;
  }
  let { color, index, width, height, scale }: Props = $props();

  const d = $derived.by(() => {
    const stroke = 7 * scale;
    const w = width;
    const h = Math.min(height, w / 2);
    const R0 = (w * w) / 4 / (2 * h) + h / 2;
    const cy = height - h + R0;
    const r = R0 - stroke / 2 - index * stroke;
    const dx = Math.sqrt(Math.max(0, r * r - (cy - height) ** 2));
    return `M${w / 2 - dx} ${height}A${r} ${r} 0 0 1 ${w / 2 + dx} ${height}`;
  });
</script>

<path {d} fill="none" stroke={color} stroke-width={7 * scale} opacity="0.8" />
