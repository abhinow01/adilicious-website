// Geometry of the "Our Work" compositions.
//
// Every slide is laid out inside one golden rectangle, 21 × 13 square units, cut the way the
// classic Fibonacci-spiral diagram is cut: a 13² square, then 8², 5², 3², and the 3 × 2 tail.
//
//   ┌─────────────┬────────┐
//   │             │   B    │      A 13×13   B 8×8   C 5×5   D 3×3   E 3×2
//   │      A      │  8×8   │
//   │    13×13    ├──┬─────┤      ● = the spiral's eye (its pole): every tile spirals around
//   │             │E●│  C  │          this point when it assembles or leaves.
//   │             ├──┤ 5×5 │
//   │             │D │     │
//   └─────────────┴──┴─────┘
//
// - Fewer than five items: the tail of the spiral merges into one tile (4 items: D+E becomes
//   a 3×5 tile; 3 items: C+D+E becomes 8×5; …), so the composition stays a golden rectangle.
// - Variants: 'spiral' (as drawn), 'mirror' (flipped left↔right), 'flip' (flipped top↔bottom),
//   so each carousel slide can have its own arrangement while sharing the same language.
// - Orientation: in a stage that is taller than wide, the whole rectangle is turned 90°
//   (13 × 21 units). On narrow phones ('compact') at most four tiles are shown, so the
//   smallest one stays legible.

export const PHI = (1 + Math.sqrt(5)) / 2;
export const LONG = 21;
export const SHORT = 13;

/** Base cut, landscape, [x, y, w, h] in units, largest first. */
const BASE = [
  [0, 0, 13, 13],
  [13, 0, 8, 8],
  [16, 8, 5, 5],
  [13, 10, 3, 3],
  [13, 8, 3, 2],
];
/** The spiral's pole: where the diagonals of the whole rectangle and of the 8×13 remainder cross. */
const POLE = [(LONG * 21) / 29, (SHORT * 21) / 29];

export const MAX_TILES = { landscape: 5, portrait: 5, compact: 4 };

const union = (rects) => {
  const x = Math.min(...rects.map((r) => r[0]));
  const y = Math.min(...rects.map((r) => r[1]));
  const x2 = Math.max(...rects.map((r) => r[0] + r[2]));
  const y2 = Math.max(...rects.map((r) => r[1] + r[3]));
  return [x, y, x2 - x, y2 - y];
};

const variantRect = ([x, y, w, h], variant) => {
  if (variant === 'mirror') return [LONG - x - w, y, w, h];
  if (variant === 'flip') return [x, SHORT - y - h, w, h];
  return [x, y, w, h];
};
const variantPoint = ([x, y], variant) => {
  if (variant === 'mirror') return [LONG - x, y];
  if (variant === 'flip') return [x, SHORT - y];
  return [x, y];
};
// Turn the landscape rectangle 90° clockwise into a 13 × 21 portrait one.
const turnRect = ([x, y, w, h]) => [SHORT - y - h, x, h, w];
const turnPoint = ([x, y]) => [SHORT - y, x];

/**
 * Tile rectangles [x, y, w, h] (in units) for `count` items, for one orientation.
 * Items beyond what the orientation can show get `null` (hidden there).
 */
export function tileRects(count, variant, orient) {
  const shown = Math.min(count, MAX_TILES[orient], BASE.length);
  const rects = BASE.slice(0, shown - 1);
  rects.push(union(BASE.slice(shown - 1)));
  return Array.from({ length: count }, (_, i) => {
    if (i >= shown) return null;
    const r = variantRect(rects[i], variant);
    return orient === 'landscape' ? r : turnRect(r);
  });
}

/** The spiral's pole for a variant and orientation, in units. */
export function pole(variant, orient) {
  const p = variantPoint(POLE, variant);
  return orient === 'landscape' ? p : turnPoint(p);
}

export const gridSize = (orient) => (orient === 'landscape' ? [LONG, SHORT] : [SHORT, LONG]);

/**
 * Offset (px) that puts a tile on a logarithmic spiral around the pole: its offset from the
 * pole `v` (px) is turned by `angle` (radians) and scaled by φ^grow. A golden spiral grows by
 * φ every quarter turn, so callers pass grow = ±angle / (π/2).
 */
export function spiralOffset(vx, vy, angle, grow) {
  const f = Math.pow(PHI, grow);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [(vx * c - vy * s) * f - vx, (vx * s + vy * c) * f - vy];
}

/**
 * next/image `sizes` for an item, from its share of the composition in each orientation.
 * Wide screens: the composition is at most ~72% of the viewport and ~1150px wide.
 */
export function imageSizes(count, index, variant) {
  const l = tileRects(count, variant, 'landscape')[index];
  const p = tileRects(count, variant, 'portrait')[index];
  const parts = [];
  if (l) parts.push(`(min-width: 1000px) min(${Math.ceil((l[2] / LONG) * 72)}vw, ${Math.ceil((l[2] / LONG) * 1150)}px)`);
  parts.push(p ? `${Math.ceil((p[2] / SHORT) * 100)}vw` : '50vw');
  return parts.join(', ');
}