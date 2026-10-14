/**
 * The body map's drawing: a front and a back silhouette, 160 × 360 each, with one smooth
 * closed shape per muscle. Shapes are drawn on the viewer's left and mirrored, so the two
 * sides always match. Check changes with `npm run body`.
 */
import type { Muscle } from "@/lib/exercises/catalog";

type Pt = [number, number];
const W = 160;
const mirror = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [W - x, y] as Pt).reverse();

/** Catmull-Rom through the points, as a closed cubic Bézier path. */
export function smooth(pts: Pt[], tension = 0.5): string {
  const n = pts.length;
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1: Pt = [p1[0] + ((p2[0] - p0[0]) * tension) / 3, p1[1] + ((p2[1] - p0[1]) * tension) / 3];
    const c2: Pt = [p2[0] - ((p3[0] - p1[0]) * tension) / 3, p2[1] - ((p3[1] - p1[1]) * tension) / 3];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0]},${p2[1]}`;
  }
  return `${d} Z`;
}

const both = (pts: Pt[]) => [smooth(pts), smooth(mirror(pts))];

/** The neutral body underneath: head, neck, torso, limbs. Same outline front and back. */
export const SILHOUETTE: string[] = [
  // head
  smooth([[80, 6], [93, 11], [97, 26], [93, 42], [80, 48], [67, 42], [63, 26], [67, 11]]),
  // neck + trapezius slope + torso
  smooth([
    [72, 46], [88, 46], [90, 56], [108, 61], [121, 66], [126, 80], [122, 100], [114, 112], [112, 140], [108, 168], [112, 186], [100, 192], [80, 190],
    [60, 192], [48, 186], [52, 168], [48, 140], [46, 112], [38, 100], [34, 80], [39, 66], [52, 61], [70, 56],
  ]),
  // arms
  ...both([[40, 70], [50, 84], [50, 110], [46, 138], [42, 158], [36, 200], [30, 214], [22, 212], [20, 200], [24, 158], [28, 136], [30, 104], [32, 82]]),
  // legs
  ...both([[50, 180], [80, 186], [78, 222], [74, 256], [72, 290], [70, 330], [68, 344], [56, 348], [52, 336], [54, 300], [52, 262], [48, 222]]),
];

type Shape = { muscle: Muscle; d: string };

const pair = (muscle: Muscle, pts: Pt[]): Shape[] => both(pts).map((d) => ({ muscle, d }));

export const FRONT: Shape[] = [
  ...pair("sideDelts", [[44, 64], [36, 74], [34, 90], [38, 98], [44, 88], [46, 74]]),
  ...pair("frontDelts", [[58, 62], [48, 66], [44, 78], [44, 92], [50, 96], [56, 84], [60, 72]]),
  ...pair("chest", [[78, 66], [62, 66], [54, 76], [54, 94], [62, 104], [78, 106]]),
  ...pair("biceps", [[44, 98], [38, 104], [34, 120], [34, 134], [40, 138], [46, 124], [48, 106]]),
  ...pair("forearms", [[36, 146], [30, 156], [26, 176], [24, 198], [30, 200], [36, 178], [42, 154]]),
  ...pair("obliques", [[60, 112], [54, 122], [54, 150], [58, 168], [66, 164], [68, 118]]),
  { muscle: "abs", d: smooth([[70, 110], [90, 110], [93, 140], [91, 168], [80, 176], [69, 168], [67, 140]]) },
  ...pair("quads", [[56, 192], [52, 210], [52, 236], [58, 254], [70, 256], [76, 236], [78, 204], [72, 192]]),
  ...pair("calves", [[56, 268], [54, 286], [56, 314], [60, 330], [66, 328], [70, 300], [68, 270]]),
];

export const BACK: Shape[] = [
  { muscle: "traps", d: smooth([[80, 50], [70, 56], [56, 64], [66, 76], [74, 100], [80, 112], [86, 100], [94, 76], [104, 64], [90, 56]]) },
  ...pair("sideDelts", [[44, 64], [36, 74], [34, 90], [38, 98], [44, 88], [46, 74]]),
  ...pair("rearDelts", [[56, 64], [48, 68], [44, 80], [46, 92], [54, 86], [60, 74]]),
  ...pair("triceps", [[44, 98], [38, 104], [34, 120], [34, 134], [40, 138], [46, 124], [48, 106]]),
  ...pair("forearms", [[36, 146], [30, 156], [26, 176], [24, 198], [30, 200], [36, 178], [42, 154]]),
  ...pair("lats", [[62, 80], [54, 96], [56, 124], [64, 146], [72, 148], [74, 120], [70, 94]]),
  { muscle: "lowerBack", d: smooth([[72, 132], [88, 132], [92, 154], [88, 172], [80, 176], [72, 172], [68, 154]]) },
  ...pair("glutes", [[78, 178], [64, 176], [54, 186], [54, 204], [64, 214], [78, 210]]),
  ...pair("hamstrings", [[56, 218], [52, 234], [54, 252], [62, 260], [72, 256], [76, 236], [74, 218]]),
  ...pair("calves", [[56, 266], [52, 282], [54, 302], [60, 314], [68, 310], [70, 286], [68, 268]]),
];

export const BODY_VIEWBOX = { w: W, h: 356 };
