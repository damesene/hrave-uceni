<svelte:options namespace="svg" />

<script lang="ts">
  /**
   * The friends' book ("Kamarádi") standing on the grass by the owl's tree,
   * its foot on (0, 0), about 64 × 58: a green cover with a paw print and a
   * heart, the pages' edge on its right. Flat fills, no motion.
   */
</script>

<ellipse cx="2" cy="2" rx="38" ry="6" fill="#14532d" opacity="0.22" />
<!-- The pages' edge, a little behind the cover. -->
<path d="M18 -56L28 -50V-2L18 0Z" fill="#fef3c7" />
<path d="M21 -44V-6M24.5 -42V-4" stroke="#e7c97a" stroke-width="1.5" />
<!-- The cover and its spine. -->
<rect x="-28" y="-58" width="48" height="58" rx="5" fill="#15803d" />
<rect x="-28" y="-58" width="9" height="58" rx="4" fill="#166534" />
<path d="M-19 -50H14" stroke="#86efac" stroke-width="2" stroke-linecap="round" />
<!-- A paw print and a small heart on the cover. -->
<ellipse cx="0" cy="-24" rx="8" ry="6.5" fill="#fde68a" />
<circle cx="-9" cy="-34" r="3.4" fill="#fde68a" />
<circle cx="-3" cy="-39" r="3.4" fill="#fde68a" />
<circle cx="4" cy="-39" r="3.4" fill="#fde68a" />
<circle cx="10" cy="-34" r="3.4" fill="#fde68a" />
<path
  d="M0 -5C-6 -9 -6 -15 -2.5 -15C-1 -15 0 -14 0 -13C0 -14 1 -15 2.5 -15C6 -15 6 -9 0 -5Z"
  fill="#fb7185"
/>
