/**
 * Geometry → SVG primitives. Shared by the live `<Figure>` (which updates attributes every
 * animation frame) and `scripts/render-figures.ts` (which writes a contact sheet to check
 * the poses by eye). Coordinates come out already flipped to SVG's y-down space.
 */
import { bounds, joints, sample, strokes, BONES, type Joints, type Motion, type Pose, type Prop, type Stroke } from "./rig";

export type ViewBox = { x: number; y: number; w: number; h: number };

/** A stable, padded box around the whole motion, so the figure never jumps or clips. */
export function viewBoxFor(m: Motion, pad = 8): ViewBox {
  const b = bounds(m);
  const w = b.maxX - b.minX + pad * 2;
  const h = b.maxY - b.minY + pad * 2;
  // Keep a calm 4:3 (or squarer) frame; centre the figure in whatever is added.
  const targetW = Math.max(w, h * (4 / 3));
  const targetH = Math.max(h, targetW * (3 / 4));
  return {
    x: b.minX - pad - (targetW - w) / 2,
    y: -(b.maxY + pad) - (targetH - h),
    w: targetW,
    h: targetH,
  };
}

export const flip = (p: [number, number]): [number, number] => [p[0], -p[1]];

export type Frame = { strokes: Stroke[]; head: [number, number]; joints: Joints };

export function frameAt(m: Motion, t: number, speed = 1): Frame & { cycleIndex: number; segment: number } {
  const s = sample(m, t, speed);
  return { ...frameOf(s.pose, m), cycleIndex: s.cycleIndex, segment: s.segment };
}

export function frameOf(pose: Pose, m: Motion): Frame {
  const j = joints(pose, m.view);
  return { strokes: strokes(j, m.view), head: j.head, joints: j };
}

/**
 * Props as SVG element descriptions: [tag, attributes]. Drawn behind the figure. Attribute names
 * are React's (`strokeWidth`), since `<Figure>` spreads them onto elements; `figureSvg` converts
 * them to SVG's (`stroke-width`) when it writes markup.
 */
export function propShapes(m: Motion, vb: ViewBox): Array<[string, Record<string, string | number>]> {
  const out: Array<[string, Record<string, string | number>]> = [];
  out.push(["line", { x1: vb.x, y1: 0, x2: vb.x + vb.w, y2: 0, strokeWidth: 1.4 }]);
  for (const p of m.props ?? []) out.push(...prop(p));
  return out;
}

function prop(p: Prop): Array<[string, Record<string, string | number>]> {
  switch (p.kind) {
    case "box": {
      const y = -(p.y ?? 0) - p.h;
      if (p.label === "chair") {
        return [
          ["rect", { x: p.x, y, width: p.w, height: 3.2, rx: 1.6 }],
          ["line", { x1: p.x + 3, y1: y + 3, x2: p.x + 3, y2: 0, strokeWidth: 2.2 }],
          ["line", { x1: p.x + p.w - 3, y1: y + 3, x2: p.x + p.w - 3, y2: 0, strokeWidth: 2.2 }],
        ];
      }
      return [["rect", { x: p.x, y, width: p.w, height: p.h, rx: 3 }]];
    }
    case "table":
      return [
        ["rect", { x: p.x, y: -p.h, width: p.w, height: 3, rx: 1.5 }],
        ["line", { x1: p.x + 3, y1: -p.h + 3, x2: p.x + 3, y2: 0, strokeWidth: 2.2 }],
        ["line", { x1: p.x + p.w - 3, y1: -p.h + 3, x2: p.x + p.w - 3, y2: 0, strokeWidth: 2.2 }],
      ];
    case "wall":
      return [["rect", { x: p.x, y: -104, width: 3, height: 104, rx: 1 }]];
    case "bar":
      return [
        ["line", { x1: p.at[0] - 14, y1: -p.at[1], x2: p.at[0] + 14, y2: -p.at[1], strokeWidth: 3 }],
        ["line", { x1: p.at[0] - 14, y1: -p.at[1] - 6, x2: p.at[0] - 14, y2: -p.at[1] + 2, strokeWidth: 2 }],
        ["line", { x1: p.at[0] + 14, y1: -p.at[1] - 6, x2: p.at[0] + 14, y2: -p.at[1] + 2, strokeWidth: 2 }],
      ];
    case "mat":
      return [];
  }
}

/** Dumbbells: seen end-on in side view (a plate), lengthwise in front view. */
export function dumbbellShapes(f: Frame, m: Motion): Array<[string, Record<string, string | number>]> {
  if (!m.dumbbells) return [];
  const hands = [f.joints.handF, f.joints.handN];
  if (m.view === "side") return hands.map((h) => ["circle", { cx: h[0], cy: -h[1], r: 4.4 }]);
  return hands.map((h) => ["rect", { x: h[0] - 7, y: -h[1] - 2.4, width: 14, height: 4.8, rx: 2.4 }]);
}

export const HEAD_R = BONES.head;
/** A background-coloured outline round near limbs, so a limb crossing the body stays readable. */
export const HALO = 1.3;

/** One complete static SVG (used by the contact sheet; the app animates `<Figure>` instead). */
export function figureSvg(m: Motion, t: number, opts: { ink?: string; prop?: string; size?: number; bg?: string } = {}): string {
  const ink = opts.ink ?? "#1c1c1e";
  const bg = opts.bg ?? "#ffffff";
  const propInk = opts.prop ?? "#aeaeb2";
  const vb = viewBoxFor(m);
  const f = frameAt(m, t);
  const attrs = (a: Record<string, string | number>) => Object.entries(a).map(([k, v]) => `${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}="${v}"`).join(" ");
  const props = propShapes(m, vb)
    .map(([tag, a]) => `<${tag} ${attrs(a)} ${tag === "line" ? `stroke="${propInk}"` : `fill="${propInk}"`} stroke-linecap="round"/>`)
    .join("");
  const line = (s: Stroke, color: string, w: number, op = 1) => {
    const [x1, y1] = flip(s.from);
    const [x2, y2] = flip(s.to);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-opacity="${op}" stroke-width="${w}" stroke-linecap="round"/>`;
  };
  // Far side and body, then near-limb outlines, then near limbs (same order as <Figure>).
  const lines = [
    ...f.strokes.filter((s) => s.layer !== "near").map((s) => line(s, ink, s.w, s.layer === "far" ? 0.38 : 1)),
    ...f.strokes.filter((s) => s.layer === "near").map((s) => line(s, bg, s.w + HALO * 2)),
    ...f.strokes.filter((s) => s.layer === "near").map((s) => line(s, ink, s.w)),
  ].join("");
  const db = dumbbellShapes(f, m)
    .map(([tag, a]) => `<${tag} ${attrs(a)} fill="${ink}" stroke="${bg}" stroke-width="${HALO}"/>`)
    .join("");
  const [hx, hy] = flip(f.head);
  const size = opts.size ?? 240;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${(size * vb.h) / vb.w}" viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}"><rect x="${vb.x}" y="${vb.y}" width="${vb.w}" height="${vb.h}" fill="${bg}"/>${props}${lines}<circle cx="${hx}" cy="${hy}" r="${HEAD_R}" fill="${ink}"/>${db}</svg>`;
}
