/**
 * The figure's skeleton: a 2D rig posed by keyframes and sampled at any moment of a rep.
 *
 * World units: the figure stands ~95 tall, y points UP, the floor is y = 0, and in side
 * view the figure faces +x. A limb is posed either by absolute bone directions (`a`) or by
 * an end target (`t`, solved with two-bone IK) so a planted hand or foot stays planted
 * while the rest of the body moves. See docs/arch-figures.md.
 */

export type Vec = [number, number];

/** `a`: [upper bone, lower bone] directions in degrees (0 = +x, 90 = up). `t`: end point + elbow/knee side. */
export type Limb = { a: [number, number] } | { t: Vec; bend: 1 | -1 };

export type PinPoint = "toeN" | "toeF" | "ankleN" | "ankleF" | "kneeN" | "kneeF" | "hip" | "handN" | "handF";

export type Pose = {
  hip: Vec;
  /** Direction hip → shoulders. 90 is upright. */
  torso: number;
  /** Direction neck → head centre; defaults to the torso's. */
  head?: number;
  armN: Limb;
  armF: Limb;
  legN: Limb;
  legF: Limb;
  /** Foot directions; side view defaults to flat forward (-8°), front view to splayed down. */
  footN?: number;
  footF?: number;
  /** Translate the whole body so this point lands here (resolved after legs, before arm IK). */
  pin?: { point: PinPoint; at: Vec };
};

export const BONES = {
  torso: 30,
  neck: 4,
  head: 6.5,
  upperArm: 16,
  forearm: 15,
  thigh: 23,
  shin: 22,
  foot: 8,
  footFront: 5,
};

/** Front view: where limbs attach either side of the spine. */
const FRONT = { shoulder: 9, hip: 5 };

export type View = "side" | "front";

export type Joints = {
  hip: Vec;
  hipN: Vec;
  hipF: Vec;
  shoulder: Vec;
  shoulderN: Vec;
  shoulderF: Vec;
  neck: Vec;
  head: Vec;
  elbowN: Vec;
  elbowF: Vec;
  handN: Vec;
  handF: Vec;
  kneeN: Vec;
  kneeF: Vec;
  ankleN: Vec;
  ankleF: Vec;
  toeN: Vec;
  toeF: Vec;
};

const RAD = Math.PI / 180;
const dir = (deg: number): Vec => [Math.cos(deg * RAD), Math.sin(deg * RAD)];
const add = (p: Vec, q: Vec): Vec => [p[0] + q[0], p[1] + q[1]];
const sub = (p: Vec, q: Vec): Vec => [p[0] - q[0], p[1] - q[1]];
const scale = (p: Vec, k: number): Vec => [p[0] * k, p[1] * k];
const along = (from: Vec, deg: number, len: number): Vec => add(from, scale(dir(deg), len));
const angleOf = (v: Vec) => Math.atan2(v[1], v[0]) / RAD;
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerpVec = (a: Vec, b: Vec, k: number): Vec => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

/** Shortest-way angle blend, so 350° → 10° turns 20°, not 340°. */
function lerpAngle(a: number, b: number, k: number) {
  let d = ((b - a) % 360 + 540) % 360 - 180;
  if (Math.abs(d) === 180) d = b > a ? 180 : -180;
  return a + d * k;
}

/** Two-bone IK. `bend` 1 puts the middle joint left (counter-clockwise) of root → target. */
function solve(root: Vec, target: Vec, l1: number, l2: number, bend: 1 | -1): [Vec, Vec] {
  const v = sub(target, root);
  const reach = l1 + l2 - 0.001;
  let d = Math.hypot(v[0], v[1]);
  const base = angleOf(v);
  d = Math.min(Math.max(d, Math.abs(l1 - l2) + 0.001), reach);
  const cos = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const a = Math.acos(Math.min(1, Math.max(-1, cos))) / RAD;
  const mid = along(root, base + bend * a, l1);
  const end = along(root, base, d);
  return [mid, end];
}

/** Turns a target limb into the bone directions it resolves to from `root`. */
function toAngles(limb: Limb, root: Vec, l1: number, l2: number): [number, number] {
  if ("a" in limb) return limb.a;
  const [mid, end] = solve(root, limb.t, l1, l2, limb.bend);
  return [angleOf(sub(mid, root)), angleOf(sub(end, mid))];
}

function place(limb: Limb, root: Vec, l1: number, l2: number): [Vec, Vec] {
  if ("t" in limb) return solve(root, limb.t, l1, l2, limb.bend);
  const mid = along(root, limb.a[0], l1);
  return [mid, along(mid, limb.a[1], l2)];
}

/** Blend two limb specs: targets slide in a straight line, anything else blends by angle. */
function blendLimb(a: Limb, b: Limb, k: number, rootA: Vec, rootB: Vec, l1: number, l2: number): Limb {
  if ("t" in a && "t" in b) return { t: lerpVec(a.t, b.t, k), bend: k < 0.5 ? a.bend : b.bend };
  const aa = toAngles(a, rootA, l1, l2);
  const bb = toAngles(b, rootB, l1, l2);
  return { a: [lerpAngle(aa[0], bb[0], k), lerpAngle(aa[1], bb[1], k)] };
}

function attachments(p: { hip: Vec; torso: number }, view: View) {
  const shoulder = along(p.hip, p.torso, BONES.torso);
  if (view === "side") return { shoulder, shoulderN: shoulder, shoulderF: shoulder, hipN: p.hip, hipF: p.hip };
  const across = p.torso - 90; // the figure's right (viewer's left) is N
  return {
    shoulder,
    shoulderN: along(shoulder, across + 180, FRONT.shoulder),
    shoulderF: along(shoulder, across, FRONT.shoulder),
    hipN: along(p.hip, across + 180, FRONT.hip),
    hipF: along(p.hip, across, FRONT.hip),
  };
}

export function blend(a: Pose, b: Pose, k: number, view: View): Pose {
  const atA = attachments(a, view);
  const atB = attachments(b, view);
  const torso = lerpAngle(a.torso, b.torso, k);
  return {
    hip: lerpVec(a.hip, b.hip, k),
    torso,
    head: lerpAngle(a.head ?? a.torso, b.head ?? b.torso, k),
    armN: blendLimb(a.armN, b.armN, k, atA.shoulderN, atB.shoulderN, BONES.upperArm, BONES.forearm),
    armF: blendLimb(a.armF, b.armF, k, atA.shoulderF, atB.shoulderF, BONES.upperArm, BONES.forearm),
    legN: blendLimb(a.legN, b.legN, k, atA.hipN, atB.hipN, BONES.thigh, BONES.shin),
    legF: blendLimb(a.legF, b.legF, k, atA.hipF, atB.hipF, BONES.thigh, BONES.shin),
    footN: a.footN !== undefined || b.footN !== undefined ? lerpAngle(a.footN ?? defaultFoot(view, "N"), b.footN ?? defaultFoot(view, "N"), k) : undefined,
    footF: a.footF !== undefined || b.footF !== undefined ? lerpAngle(a.footF ?? defaultFoot(view, "F"), b.footF ?? defaultFoot(view, "F"), k) : undefined,
    pin: a.pin && b.pin && a.pin.point === b.pin.point ? { point: a.pin.point, at: lerpVec(a.pin.at, b.pin.at, k) } : k < 0.5 ? a.pin : b.pin,
  };
}

function defaultFoot(view: View, side: "N" | "F") {
  if (view === "side") return -8;
  return side === "N" ? 200 : -20;
}

/** Forward kinematics: every joint position for one pose. */
export function joints(p: Pose, view: View): Joints {
  const at = attachments(p, view);
  const head = along(along(at.shoulder, p.head ?? p.torso, BONES.neck), p.head ?? p.torso, BONES.head);
  const neck = along(at.shoulder, p.head ?? p.torso, BONES.neck);
  const [kneeN, ankleN] = place(p.legN, at.hipN, BONES.thigh, BONES.shin);
  const [kneeF, ankleF] = place(p.legF, at.hipF, BONES.thigh, BONES.shin);
  const footLen = view === "side" ? BONES.foot : BONES.footFront;
  const toeN = along(ankleN, p.footN ?? defaultFoot(view, "N"), footLen);
  const toeF = along(ankleF, p.footF ?? defaultFoot(view, "F"), footLen);

  let j: Omit<Joints, "elbowN" | "elbowF" | "handN" | "handF"> & Partial<Joints> = {
    hip: p.hip,
    hipN: at.hipN,
    hipF: at.hipF,
    shoulder: at.shoulder,
    shoulderN: at.shoulderN,
    shoulderF: at.shoulderF,
    neck,
    head,
    kneeN,
    kneeF,
    ankleN,
    ankleF,
    toeN,
    toeF,
  };

  // A pin moves the body so a contact point stays put; hand pins are applied after the arms.
  const pinBody = p.pin && !p.pin.point.startsWith("hand");
  if (pinBody && p.pin) {
    const current = j[p.pin.point as keyof typeof j] as Vec;
    const shift = sub(p.pin.at, current);
    j = Object.fromEntries(Object.entries(j).map(([k, v]) => [k, add(v as Vec, shift)])) as typeof j;
  }

  const [elbowN, handN] = place(p.armN, j.shoulderN, BONES.upperArm, BONES.forearm);
  const [elbowF, handF] = place(p.armF, j.shoulderF, BONES.upperArm, BONES.forearm);
  let all: Joints = { ...(j as Joints), elbowN, elbowF, handN, handF };

  if (p.pin && p.pin.point.startsWith("hand")) {
    const shift = sub(p.pin.at, all[p.pin.point]);
    all = Object.fromEntries(Object.entries(all).map(([k, v]) => [k, add(v as Vec, shift)])) as Joints;
  }
  return all;
}

// ---------------------------------------------------------------- motion

export type Prop =
  | { kind: "box"; x: number; w: number; h: number; y?: number; label?: "chair" | "step" | "couch" }
  | { kind: "wall"; x: number }
  | { kind: "bar"; at: Vec }
  | { kind: "table"; x: number; w: number; h: number }
  | { kind: "mat" };

export type Motion = {
  view: View;
  frames: Pose[];
  /** One rep, starting at frames[0]: move to frame `to` over `s` seconds (a `to` equal to the current frame holds). */
  cycle: { to: number; s: number }[];
  /** Segment indices whose end counts a rep. Defaults to the last one. */
  count?: number[];
  props?: Prop[];
  dumbbells?: boolean;
  /** Held positions breathe instead of moving: the player shows a timer, not a counter. */
  hold?: boolean;
};

const ease = (k: number) => 0.5 - 0.5 * Math.cos(Math.PI * k);

export function cycleSeconds(m: Motion) {
  return m.cycle.reduce((s, c) => s + c.s, 0);
}

/**
 * The pose at `t` seconds into the loop. `speed` stretches the whole cycle (2 = half speed),
 * which is how a prescription's tempo reaches the figure.
 */
export function sample(m: Motion, t: number, speed = 1): { pose: Pose; segment: number; cycleIndex: number } {
  const total = cycleSeconds(m) * speed;
  const cycleIndex = Math.floor(t / total);
  let local = t - cycleIndex * total;
  let from = 0;
  for (let i = 0; i < m.cycle.length; i++) {
    const seg = m.cycle[i];
    const dur = seg.s * speed;
    if (local <= dur || i === m.cycle.length - 1) {
      const k = dur === 0 ? 1 : Math.min(1, local / dur);
      return { pose: blend(m.frames[from], m.frames[seg.to], ease(k), m.view), segment: i, cycleIndex };
    }
    local -= dur;
    from = seg.to;
  }
  return { pose: m.frames[0], segment: 0, cycleIndex };
}

// ---------------------------------------------------------------- geometry for drawing

export type Stroke = { from: Vec; to: Vec; w: number; layer: "far" | "near" | "body" };

export const WIDTHS = { torso: 12.5, neck: 5.5, upperArm: 6.6, forearm: 5.6, thigh: 8.6, shin: 7, foot: 4.6 };

/** Every stroke of the figure, far side first so near limbs paint over it. */
export function strokes(j: Joints, view: View): Stroke[] {
  const limb = (s: "N" | "F"): Stroke[] => {
    const layer = view === "side" && s === "F" ? "far" : "near";
    return [
      { from: j[`hip${s}`], to: j[`knee${s}`], w: WIDTHS.thigh, layer },
      { from: j[`knee${s}`], to: j[`ankle${s}`], w: WIDTHS.shin, layer },
      { from: j[`ankle${s}`], to: j[`toe${s}`], w: WIDTHS.foot, layer },
    ];
  };
  const arm = (s: "N" | "F"): Stroke[] => {
    const layer = view === "side" && s === "F" ? "far" : "near";
    return [
      { from: j[`shoulder${s}`], to: j[`elbow${s}`], w: WIDTHS.upperArm, layer },
      { from: j[`elbow${s}`], to: j[`hand${s}`], w: WIDTHS.forearm, layer },
    ];
  };
  const body: Stroke[] = [
    { from: j.hip, to: j.shoulder, w: WIDTHS.torso, layer: "body" },
    { from: j.shoulder, to: j.neck, w: WIDTHS.neck, layer: "body" },
  ];
  if (view === "front") {
    body.push({ from: j.shoulderN, to: j.shoulderF, w: WIDTHS.upperArm, layer: "body" });
    body.push({ from: j.hipN, to: j.hipF, w: WIDTHS.thigh, layer: "body" });
  }
  return [...arm("F"), ...limb("F"), ...body, ...limb("N"), ...arm("N")];
}

/** Bounding box over every frame and the props, for a stable viewBox. */
export function bounds(m: Motion): { minX: number; maxX: number; minY: number; maxY: number } {
  let minX = Infinity, maxX = -Infinity, minY = 0, maxY = -Infinity;
  const take = (p: Vec, pad = 0) => {
    minX = Math.min(minX, p[0] - pad);
    maxX = Math.max(maxX, p[0] + pad);
    minY = Math.min(minY, p[1] - pad);
    maxY = Math.max(maxY, p[1] + pad);
  };
  const total = cycleSeconds(m);
  const steps = Math.max(8, m.cycle.length * 6);
  for (let i = 0; i <= steps; i++) {
    const j = joints(sample(m, (total * i) / steps).pose, m.view);
    for (const [k, p] of Object.entries(j)) take(p, k === "head" ? BONES.head + 1 : 5);
  }
  for (const prop of m.props ?? []) {
    if (prop.kind === "box" || prop.kind === "table") {
      take([prop.x, (prop.kind === "box" ? prop.y ?? 0 : 0) + prop.h]);
      take([prop.x + prop.w, 0]);
    } else if (prop.kind === "bar") take(prop.at, 4);
    else if (prop.kind === "wall") take([prop.x, 100]);
  }
  return { minX, maxX, minY, maxY };
}
