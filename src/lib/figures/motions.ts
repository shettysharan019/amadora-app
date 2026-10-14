/**
 * Keyframes for every exercise's figure. Units and conventions are in `rig.ts`: the floor
 * is y = 0, the figure is ~95 tall (1 unit ≈ 1.85 cm), and in side view it faces +x.
 * Furniture is drawn to scale: a chair seat is 24 high, a table 40, a door-frame bar 118.
 *
 * Check a change with `npm run figures`, which renders every motion to a contact sheet.
 */
import type { Limb, Motion, Pose, Vec } from "./rig";
import { BONES, joints } from "./rig";

const RAD = Math.PI / 180;
const dir = (deg: number): Vec => [Math.cos(deg * RAD), Math.sin(deg * RAD)];
const along = (p: Vec, deg: number, len: number): Vec => [p[0] + Math.cos(deg * RAD) * len, p[1] + Math.sin(deg * RAD) * len];

const A = (upper: number, lower: number): Limb => ({ a: [upper, lower] });
const T = (x: number, y: number, bend: 1 | -1): Limb => ({ t: [x, y], bend });
const BODY = BONES.torso + BONES.thigh + BONES.shin; // shoulder to ankle, 75

const CHAIR = 24;
const SOFA = 23;
const TABLE = 40;
const BAR = 118;

/** Standing tall, arms relaxed. Every standing pose starts from this. */
function stand(over: Partial<Pose> = {}): Pose {
  return { hip: [0, 48], torso: 90, armN: A(266, 272), armF: A(272, 266), legN: A(270, 270), legF: A(270, 270), ...over };
}

/** Same, but with feet planted by IK so the hips can move. */
function planted(hip: Vec, torso: number, over: Partial<Pose> = {}, feet: [Vec, Vec] = [[0, 3], [0, 3]]): Pose {
  return {
    hip,
    torso,
    armN: A(266, 272),
    armF: A(272, 266),
    legN: T(feet[0][0], feet[0][1], 1),
    legF: T(feet[1][0], feet[1][1], 1),
    ...over,
  };
}

/**
 * A rigid body line (heels to shoulders) pivoting on the toes, as in a push-up or plank.
 * `sy` is the shoulder height; hands are placed by IK so they stay planted.
 */
function plank(toe: Vec, sy: number, hands: Vec, foot = 290, bend: 1 | -1 = -1): Pose {
  const ankle = along(toe, foot, -BONES.foot);
  const a = Math.asin((sy - ankle[1]) / BODY) / RAD;
  const hip = along(ankle, a, BONES.thigh + BONES.shin);
  return {
    hip,
    torso: a,
    armN: T(hands[0], hands[1], bend),
    armF: T(hands[0] - 1.5, hands[1], bend),
    legN: A(180 + a, 180 + a),
    legF: A(180 + a, 180 + a),
    footN: foot,
    footF: foot,
  };
}

/** Where a rigid plank's shoulder lands, to put hands or furniture under it. */
function plankShoulderX(toe: Vec, sy: number, foot = 290) {
  const ankle = along(toe, foot, -BONES.foot);
  const a = Math.asin((sy - ankle[1]) / BODY) / RAD;
  return ankle[0] + Math.cos(a * RAD) * BODY;
}

/** Plank on the knees: shins rest on the floor behind. */
function kneePlank(knee: Vec, sy: number, hands: Vec): Pose {
  const len = BONES.torso + BONES.thigh;
  const a = Math.asin((sy - knee[1]) / len) / RAD;
  const hip = along(knee, a, BONES.thigh);
  return {
    hip,
    torso: a,
    armN: T(hands[0], hands[1], -1),
    armF: T(hands[0] - 1.5, hands[1], -1),
    legN: A(180 + a, 172),
    legF: A(180 + a, 168),
    footN: 178,
    footF: 175,
  };
}

/** Lying on the back, head toward -x, with the hips placed from the shoulders. */
function supine(shoulder: Vec, torso: number, over: Partial<Pose>): Pose {
  // `torso` is the hip → shoulder direction, so the hip sits behind the shoulder along it.
  const hip = along(shoulder, torso, -BONES.torso);
  return {
    hip,
    torso,
    head: torso,
    armN: T(shoulder[0] + 26, 2.5, 1),
    armF: T(shoulder[0] + 25, 2.5, 1),
    legN: A(0, 0),
    legF: A(0, 0),
    ...over,
  };
}

/** A pose's arm angles rotated with the torso (hands behind head, arms crossed...). */
const rel = (torso: number, du: number, dl: number) => A(torso + du, torso + dl);

const SIDE: Pick<Motion, "view"> = { view: "side" };
const FRONT: Pick<Motion, "view"> = { view: "front" };

/** Down, a beat, up, a beat: the shape of most strength reps. */
const rep = (down: number, up: number, bottom = 0.3, top = 0.4) => [
  { to: 1, s: down },
  { to: 1, s: bottom },
  { to: 0, s: up },
  { to: 0, s: top },
];

/** A held position that breathes: shoulders rise and fall a touch. */
function hold(p: Pose, lift: Partial<Pose>, props?: Motion["props"], view: Motion["view"] = "side"): Motion {
  return { view, frames: [p, { ...p, ...lift }], cycle: [{ to: 1, s: 2 }, { to: 0, s: 2 }], hold: true, props };
}

// ---------------------------------------------------------------- push (horizontal)

const TOE: Vec = [-40, 0.6];
const PUSH_HANDS: Vec = [plankShoulderX(TOE, 32), 1];

const pushup: Motion = {
  ...SIDE,
  frames: [plank(TOE, 32, PUSH_HANDS), plank(TOE, 12.5, PUSH_HANDS)],
  cycle: rep(1.6, 1.1),
};

const kneeHands: Vec = [16, 1];
const kneePushup: Motion = {
  ...SIDE,
  frames: [kneePlank([-24, 4], 32, kneeHands), kneePlank([-24, 4], 12.5, kneeHands)],
  cycle: rep(1.6, 1.1),
};

const inclineX = plankShoulderX(TOE, 32 + CHAIR - 6);
const inclinePushup: Motion = {
  ...SIDE,
  frames: [plank(TOE, CHAIR + 30, [inclineX, CHAIR + 1]), plank(TOE, CHAIR + 12, [inclineX, CHAIR + 1])],
  cycle: rep(1.6, 1.1),
  props: [{ kind: "box", x: inclineX - 12, w: 30, h: CHAIR, label: "chair" }],
};

/** Standing lean into a wall: feet flat, the body a straight line from the ankles. */
function wallLean(angle: number, hand: Vec): Pose {
  const ankle: Vec = [-34, 3];
  const hip = along(ankle, angle, BONES.thigh + BONES.shin);
  return { hip, torso: angle, armN: T(hand[0], hand[1], -1), armF: T(hand[0] - 1, hand[1] - 1, -1), legN: A(180 + angle, 180 + angle), legF: A(180 + angle, 180 + angle), footN: -8, footF: -8 };
}
const wallHand: Vec = [38, 64];
const wallPushup: Motion = {
  ...SIDE,
  frames: [wallLean(62, wallHand), wallLean(49, wallHand)],
  cycle: rep(1.6, 1.1),
  props: [{ kind: "wall", x: 40.5 }],
};

const DECLINE_TOE: Vec = [-46, CHAIR + 0.6];
const declineHands: Vec = [plankShoulderX(DECLINE_TOE, 32), 1];
const declinePushup: Motion = {
  ...SIDE,
  frames: [plank(DECLINE_TOE, 32, declineHands), { ...plank(DECLINE_TOE, 16, declineHands), head: -2 }],
  cycle: rep(1.6, 1.1),
  props: [{ kind: "box", x: -62, w: 28, h: CHAIR, label: "chair" }],
};

const diamondHands: Vec = [PUSH_HANDS[0] - 4, 1];
const diamondPushup: Motion = {
  ...SIDE,
  frames: [plank(TOE, 31, diamondHands), plank(TOE, 13, diamondHands)],
  cycle: rep(1.6, 1.1),
};

/** Archer: the near arm bends while the far arm stays straight, reaching forward. */
const archerTop = plank(TOE, 32, PUSH_HANDS);
const archerBottom = plank(TOE, 14, PUSH_HANDS);
const archerReach: Vec = [PUSH_HANDS[0] + 24, 1];
const archerPushup: Motion = {
  ...SIDE,
  frames: [{ ...archerTop, armF: T(archerReach[0], archerReach[1], -1) }, { ...archerBottom, armF: T(archerReach[0], archerReach[1], -1) }],
  cycle: rep(1.8, 1.2),
};

// DB floor press: lying, elbows on the floor, dumbbells pressed to the ceiling.
const floorShoulder: Vec = [-26, 6];
const floorPress: Motion = {
  ...SIDE,
  frames: [
    supine(floorShoulder, 180, { legN: T(20, 3, 1), legF: T(19, 3, 1), armN: A(-20, 90), armF: A(-22, 90) }),
    supine(floorShoulder, 180, { legN: T(20, 3, 1), legF: T(19, 3, 1), armN: A(88, 90), armF: A(86, 90) }),
  ],
  cycle: rep(1.6, 1.1, 0.4),
  dumbbells: true,
};

// ---------------------------------------------------------------- push (vertical)

function pike(hip: Vec, torso: number, hands: Vec, feet: Vec): Pose {
  return { hip, torso, head: torso - 8, armN: T(hands[0], hands[1], 1), armF: T(hands[0] - 1.5, hands[1], 1), legN: T(feet[0], feet[1], -1), legF: T(feet[0] - 1, feet[1], -1), footN: 322, footF: 322 };
}
const pikeHands: Vec = [30, 1];
const pikeFeet: Vec = [-22, 5.5];
const pikePushup: Motion = {
  ...SIDE,
  frames: [pike([-4, 48], -50, pikeHands, pikeFeet), pike([3, 44], -68, pikeHands, pikeFeet)],
  cycle: rep(1.8, 1.2),
};

const inclinePikeHands: Vec = [30, CHAIR + 1];
const inclinePike: Motion = {
  ...SIDE,
  frames: [pike([-8, 56], -28, inclinePikeHands, [-26, 5.5]), pike([-3, 54], -50, inclinePikeHands, [-26, 5.5])],
  cycle: rep(1.8, 1.2),
  props: [{ kind: "box", x: 18, w: 28, h: CHAIR, label: "chair" }],
};

const elevatedPikeFeet: Vec = [-28, CHAIR + 5];
const elevatedPike: Motion = {
  ...SIDE,
  frames: [
    { ...pike([6, 60], -80, [14, 1], elevatedPikeFeet), footN: 330, footF: 330 },
    { ...pike([8, 54], -85, [14, 1], elevatedPikeFeet), footN: 330, footF: 330 },
  ],
  cycle: rep(1.8, 1.2),
  props: [{ kind: "box", x: -40, w: 26, h: CHAIR, label: "chair" }],
};

const ohp: Motion = {
  ...SIDE,
  frames: [stand({ armN: A(290, 96), armF: A(292, 96) }), stand({ armN: A(92, 92), armF: A(94, 94) })],
  cycle: [
    { to: 1, s: 1.1 },
    { to: 1, s: 0.3 },
    { to: 0, s: 1.6 },
    { to: 0, s: 0.4 },
  ],
  dumbbells: true,
};

// ---------------------------------------------------------------- pull (vertical)

const barHand: Vec = [0, BAR - 1];
function hang(shoulderY: number, shoulderX = -3, over: Partial<Pose> = {}): Pose {
  const hip: Vec = [shoulderX - 1, shoulderY - BONES.torso];
  return {
    hip,
    torso: 88,
    armN: T(barHand[0], barHand[1], -1),
    armF: T(barHand[0] - 1, barHand[1], -1),
    legN: A(278, 240),
    legF: A(280, 236),
    footN: 250,
    footF: 246,
    ...over,
  };
}
const barProps: Motion["props"] = [{ kind: "bar", at: [0, BAR] }];
const deadHang = hold(hang(BAR - 31.5, -1), { hip: [-2, BAR - 32 - BONES.torso] }, barProps);
const scapPull: Motion = { ...SIDE, frames: [hang(BAR - 31.5, -1), hang(BAR - 27.5, -1)], cycle: rep(1, 1, 0.6, 0.4), props: barProps };
const pullupFrames = [hang(BAR - 31.5, -2), hang(BAR - 12, -9, { torso: 84 })];
const pullup: Motion = { ...SIDE, frames: pullupFrames, cycle: rep(1.4, 2, 0.4, 0.4).map((s, i) => (i === 0 ? { to: 1, s: 1.2 } : i === 2 ? { to: 0, s: 2 } : s)), props: barProps };
const chinup: Motion = { ...pullup };
const negativePullup: Motion = {
  ...SIDE,
  frames: [pullupFrames[1], pullupFrames[0]],
  cycle: [
    { to: 0, s: 0.6 },
    { to: 1, s: 4 },
    { to: 1, s: 0.6 },
    { to: 0, s: 0.8 },
  ],
  props: barProps,
};

// ---------------------------------------------------------------- pull (horizontal)

/** Body a straight line from the heels, hands on a table edge above the chest. */
function tableRow(sy: number, hand: Vec): Pose {
  const heel: Vec = [-64, 3];
  const a = Math.asin((sy - heel[1]) / BODY) / RAD;
  const hip = along(heel, a, BONES.thigh + BONES.shin);
  return { hip, torso: a, head: a, armN: T(hand[0], hand[1], 1), armF: T(hand[0] - 1, hand[1], 1), legN: A(180 + a, 180 + a), legF: A(180 + a, 180 + a), footN: a + 90, footF: a + 90 };
}
const tableHand: Vec = [4, TABLE + 0.5];
const tableRowMotion: Motion = {
  ...SIDE,
  frames: [tableRow(11, tableHand), tableRow(29, tableHand)],
  cycle: rep(1.1, 1.8, 0.5, 0.3),
  props: [{ kind: "table", x: -2, w: 46, h: TABLE }],
};

function doorLean(angle: number, hand: Vec): Pose {
  const ankle: Vec = [-6, 3];
  const hip = along(ankle, angle, BONES.thigh + BONES.shin);
  return { hip, torso: angle, armN: T(hand[0], hand[1], -1), armF: T(hand[0], hand[1] - 2, -1), legN: A(180 + angle, 180 + angle), legF: A(180 + angle, 180 + angle) };
}
const doorHand: Vec = [-1, 64];
const doorRow: Motion = {
  ...SIDE,
  frames: [doorLean(116, doorHand), doorLean(101, doorHand)],
  cycle: rep(1.1, 1.8, 0.5, 0.3),
  props: [{ kind: "wall", x: 1.5 }],
};

const proneHip: Vec = [0, 6];
const superman: Motion = {
  ...SIDE,
  frames: [
    { hip: proneHip, torso: 0, head: 0, armN: A(2, 0), armF: A(1, -1), legN: A(180, 180), legF: A(180, 180), footN: 180, footF: 180 },
    { hip: proneHip, torso: 13, head: 18, armN: A(22, 20), armF: A(20, 18), legN: A(170, 172), legF: A(171, 173), footN: 175, footF: 175 },
  ],
  cycle: rep(1, 1.2, 1.2, 0.5),
};

/** Hinged forward over a chair, far hand braced on it, near arm rowing. */
function rowPose(elbowUp: boolean): Pose {
  return {
    hip: [-14, 46],
    torso: 18,
    head: 30,
    armN: elbowUp ? A(196, 280) : A(272, 270),
    armF: T(22, CHAIR + 1, -1),
    legN: T(-6, 3, 1),
    legF: T(-24, 3, 1),
  };
}
const dbRow: Motion = {
  ...SIDE,
  frames: [rowPose(false), rowPose(true)],
  cycle: rep(1.1, 1.8, 0.5, 0.3),
  dumbbells: true,
  props: [{ kind: "box", x: 10, w: 28, h: CHAIR, label: "chair" }],
};

const bentRow: Motion = {
  ...SIDE,
  frames: [
    planted([-14, 44], 25, { head: 35, armN: A(268, 270), armF: A(270, 272) }, [[0, 3], [-1, 3]]),
    planted([-14, 44], 25, { head: 35, armN: A(200, 282), armF: A(202, 284) }, [[0, 3], [-1, 3]]),
  ],
  cycle: rep(1.1, 1.8, 0.5, 0.3),
  dumbbells: true,
};

// ---------------------------------------------------------------- squat

const squat: Motion = {
  ...SIDE,
  frames: [
    planted([0, 48], 90, { armN: A(272, 270), armF: A(270, 268) }),
    planted([-17, 26], 52, { head: 72, armN: A(4, 2), armF: A(2, 0) }),
  ],
  cycle: rep(1.8, 1.2),
};

const chairSquat: Motion = {
  ...SIDE,
  frames: [
    planted([0, 48], 90, { armN: A(10, 6), armF: A(8, 4) }),
    planted([-17, CHAIR + 5], 55, { head: 72, armN: A(10, 6), armF: A(8, 4) }),
  ],
  cycle: rep(1.8, 1.2, 0.6),
  props: [{ kind: "box", x: -36, w: 24, h: CHAIR, label: "chair" }],
};

const gobletSquat: Motion = {
  ...SIDE,
  frames: [
    planted([0, 48], 90, { armN: A(285, 95), armF: A(287, 97) }),
    planted([-15, 25], 60, { head: 76, armN: A(262, 62), armF: A(264, 64) }),
  ],
  cycle: rep(1.8, 1.2),
  dumbbells: true,
};

/** Staggered stance: near foot forward, far foot back on its toes. */
function split(hipY: number, frontFoot: Vec = [17, 3], backAnkle: Vec = [-25, 6], over: Partial<Pose> = {}): Pose {
  return {
    hip: [-3, hipY],
    torso: 90,
    armN: A(268, 272),
    armF: A(272, 268),
    legN: T(frontFoot[0], frontFoot[1], 1),
    legF: T(backAnkle[0], backAnkle[1], 1),
    footF: 300,
    ...over,
  };
}
const splitSquat: Motion = { ...SIDE, frames: [split(45), split(26)], cycle: rep(1.8, 1.2) };
const dbSplitSquat: Motion = { ...splitSquat, dumbbells: true };

const reverseLunge: Motion = {
  ...SIDE,
  frames: [
    stand(),
    split(26, [3, 3], [-38, 6]),
    stand(),
    { ...split(26, [3, 3], [-38, 6]), legN: T(-38, 6, 1), legF: T(3, 3, 1), footN: 300, footF: undefined },
  ],
  cycle: [
    { to: 1, s: 1.6 },
    { to: 0, s: 1.1 },
    { to: 3, s: 1.6 },
    { to: 2, s: 1.1 },
  ],
  count: [1, 3],
};

const bulgarianBack: Vec = [-36, CHAIR + 4];
const bulgarian: Motion = {
  ...SIDE,
  frames: [
    { ...split(45, [12, 3], bulgarianBack), hip: [-9, 45], footF: 190 },
    { ...split(26, [12, 3], bulgarianBack), hip: [-10, 26], torso: 82, footF: 190 },
  ],
  cycle: rep(1.8, 1.2),
  props: [{ kind: "box", x: -60, w: 26, h: CHAIR, label: "chair" }],
};

const pistol: Motion = {
  ...SIDE,
  frames: [
    planted([0, 48], 90, { armN: A(10, 8), armF: T(30, 60, -1), legF: A(285, 280) }, [[0, 3], [0, 3]]),
    planted([-18, 21], 48, { head: 70, armN: A(12, 8), armF: T(30, 44, -1), legF: A(4, 2), footF: 40 }, [[0, 3], [0, 3]]),
  ],
  cycle: rep(2.2, 1.4),
  props: [{ kind: "wall", x: 33 }],
};

const calfRaise: Motion = {
  ...SIDE,
  frames: [stand({ armF: T(30, 70, -1) }), { ...stand({ armF: T(30, 70, -1) }), hip: [0, 54], footN: -58, footF: -58, pin: { point: "toeN", at: along([0, 3], -8, BONES.foot) } }],
  cycle: rep(0.9, 1.4, 0.6, 0.3),
  props: [{ kind: "wall", x: 33 }],
};
const slCalfRaise: Motion = {
  ...SIDE,
  frames: [
    stand({ armF: T(30, 70, -1), legF: A(262, 200), footF: 210 }),
    { ...stand({ armF: T(30, 70, -1), legF: A(262, 200), footF: 210 }), hip: [0, 54], footN: -58, pin: { point: "toeN", at: along([0, 3], -8, BONES.foot) } },
  ],
  cycle: rep(0.9, 1.4, 0.6, 0.3),
  props: [{ kind: "wall", x: 33 }],
};

// ---------------------------------------------------------------- hinge

const bridgeShoulder: Vec = [-30, 6];
const bridgeFeet = { legN: T(16, 3, 1), legF: T(15, 3, 1) };
const gluteBridge: Motion = {
  ...SIDE,
  frames: [supine(bridgeShoulder, 180, bridgeFeet), supine(bridgeShoulder, 213, bridgeFeet)],
  cycle: rep(1, 1.6, 1, 0.4),
};
const slBridge: Motion = {
  ...SIDE,
  frames: [supine(bridgeShoulder, 180, { legN: T(16, 3, 1), legF: A(40, 40) }), supine(bridgeShoulder, 213, { legN: T(16, 3, 1), legF: A(33, 33) })],
  cycle: rep(1, 1.6, 1, 0.4),
};

const thrustShoulder: Vec = [-26, SOFA + 4];
const thrustProps: Motion["props"] = [{ kind: "box", x: -60, w: 30, h: SOFA, label: "couch" }];
const hipThrust: Motion = {
  ...SIDE,
  frames: [
    supine(thrustShoulder, 140, { head: 150, legN: T(20, 3, 1), legF: T(19, 3, 1), armN: A(180, 200), armF: A(185, 205) }),
    supine(thrustShoulder, 180, { head: 165, legN: T(20, 3, 1), legF: T(19, 3, 1), armN: A(180, 200), armF: A(185, 205) }),
  ],
  cycle: rep(1, 1.6, 1, 0.4),
  props: thrustProps,
};
const slHipThrust: Motion = {
  ...SIDE,
  frames: [
    supine(thrustShoulder, 140, { head: 150, legN: T(20, 3, 1), legF: A(60, 10), armN: A(180, 200), armF: A(185, 205) }),
    supine(thrustShoulder, 180, { head: 165, legN: T(20, 3, 1), legF: A(0, 0), armN: A(180, 200), armF: A(185, 205) }),
  ],
  cycle: rep(1, 1.6, 1, 0.4),
  props: thrustProps,
};

const rdl: Motion = {
  ...SIDE,
  frames: [
    planted([0, 47], 90, { armN: A(270, 270), armF: A(270, 270) }),
    planted([-16, 43], 18, { head: 28, armN: A(268, 270), armF: A(270, 272) }),
  ],
  cycle: rep(1.8, 1.2),
  dumbbells: true,
};

const slRdl: Motion = {
  ...SIDE,
  frames: [
    { ...planted([0, 47.5], 90, { armN: A(270, 270), armF: A(270, 270) }), legF: A(268, 260), footF: 270 },
    { ...planted([-6, 45], 8, { head: 14, armN: A(270, 270), armF: A(272, 272) }), legF: A(186, 188), footF: 280 },
  ],
  cycle: rep(1.8, 1.2),
};

const goodMorning: Motion = {
  ...SIDE,
  frames: [
    planted([0, 47.5], 90, { armN: rel(90, -50, 75), armF: rel(90, -48, 77) }),
    planted([-14, 44], 15, { head: 25, armN: rel(15, -50, 75), armF: rel(15, -48, 77) }),
  ],
  cycle: rep(1.8, 1.2),
};

// ---------------------------------------------------------------- core

const deadBugHip: Vec = [0, 6];
function deadBug(armN: Limb, armF: Limb, legN: Limb, legF: Limb): Pose {
  return { hip: deadBugHip, torso: 180, head: 175, armN, armF, legN, legF };
}
const tabletop = { leg: A(90, 0), arm: A(90, 90) };
const deadBugMotion: Motion = {
  ...SIDE,
  frames: [
    deadBug(tabletop.arm, A(92, 92), tabletop.leg, A(92, 2)),
    deadBug(tabletop.arm, A(170, 172), A(8, 6), A(92, 2)),
    deadBug(A(170, 172), A(92, 92), tabletop.leg, A(8, 6)),
  ],
  cycle: [
    { to: 1, s: 1.4 },
    { to: 0, s: 1.1 },
    { to: 2, s: 1.4 },
    { to: 0, s: 1.1 },
  ],
  count: [1, 3],
};

const forearmPlankPose = (sy: number): Pose => {
  const p = plank(TOE, sy, [0, 0]);
  const sx = plankShoulderX(TOE, sy);
  return { ...p, armN: T(sx + BONES.forearm, 2.6, -1), armF: T(sx + BONES.forearm - 1.5, 2.6, -1) };
};
const forearmPlank = hold(forearmPlankPose(19), forearmPlankPose(19.6));

const tapHands: Vec = [PUSH_HANDS[0], 1];
const shoulderTap: Motion = {
  ...SIDE,
  frames: [
    plank(TOE, 32, tapHands),
    { ...plank(TOE, 32, tapHands), armN: A(110, 225) },
    { ...plank(TOE, 32, tapHands), armF: A(112, 227) },
  ],
  cycle: [
    { to: 1, s: 0.7 },
    { to: 0, s: 0.7 },
    { to: 2, s: 0.7 },
    { to: 0, s: 0.7 },
  ],
  count: [1, 3],
};

const hollowPose: Pose = { hip: [0, 5], torso: 168, head: 158, armN: A(172, 170), armF: A(170, 168), legN: A(12, 10), legF: A(13, 11) };
const hollowHold = hold(hollowPose, { legN: A(14, 12), legF: A(15, 13) });

/** Side plank seen from the front: propped on the near forearm, body in a line. */
function sidePlank(lift: number, knees = false): Pose {
  const torso = 180 - lift;
  return {
    hip: [0, 0],
    torso,
    head: torso,
    armN: A(272, 196),
    armF: A(torso - 90, torso - 90),
    legN: knees ? A(-lift, 150) : A(-lift, -lift),
    legF: knees ? A(-lift + 4, 154) : A(-lift + 2, -lift + 2),
    footN: knees ? 150 : -lift - 70,
    footF: knees ? 154 : -lift - 66,
    pin: { point: "handN", at: [-38, 2.5] },
  };
}
/** The lift at which the feet (or knees) just touch the floor, found by search. */
function sidePlankLift(knees: boolean): number {
  let best = 10;
  let err = Infinity;
  for (let lift = 4; lift <= 60; lift += 0.25) {
    const j = joints(sidePlank(lift, knees), "front");
    const e = Math.abs((knees ? j.kneeN : j.ankleN)[1] - 4);
    if (e < err) [err, best] = [e, lift];
  }
  return best;
}
const fullLift = sidePlankLift(false);
const kneeLift = sidePlankLift(true);
const sidePlankMotion = hold(sidePlank(fullLift), sidePlank(fullLift + 1.5), undefined, "front");
const kneeSidePlank = hold(sidePlank(kneeLift, true), sidePlank(kneeLift + 1.5, true), undefined, "front");

const birdDogBase: Pose = { hip: [-20, 27], torso: 8, head: 14, armN: T(9.5, 1, -1), armF: T(8.5, 1, -1), legN: A(270, 182), legF: A(270, 180), footN: 182, footF: 180 };
const birdDog: Motion = {
  ...SIDE,
  frames: [birdDogBase, { ...birdDogBase, armN: A(10, 8), legF: A(186, 186), footF: 186 }, { ...birdDogBase, armF: A(10, 8), legN: A(186, 186), footN: 186 }],
  cycle: [
    { to: 1, s: 1.3 },
    { to: 1, s: 0.8 },
    { to: 0, s: 1 },
    { to: 2, s: 1.3 },
    { to: 2, s: 0.8 },
    { to: 0, s: 1 },
  ],
  count: [2, 5],
};

const climberBase = plank(TOE, 32, PUSH_HANDS);
const mountainClimber: Motion = {
  ...SIDE,
  frames: [
    { ...climberBase, legN: A(-14, 198), footN: 235 },
    { ...climberBase, legF: A(-14, 198), footF: 235 },
  ],
  cycle: [
    { to: 1, s: 0.45 },
    { to: 0, s: 0.45 },
  ],
  count: [0, 1],
};

// ---------------------------------------------------------------- conditioning

const jackOut = (): Pose => ({ hip: [0, 46], torso: 90, armN: A(118, 106), armF: A(62, 74), legN: A(254, 254), legF: A(286, 286) });
const jackIn = (): Pose => ({ hip: [0, 48], torso: 90, armN: A(262, 266), armF: A(278, 274), legN: A(268, 268), legF: A(272, 272) });
const jumpingJack: Motion = { ...FRONT, frames: [jackIn(), jackOut()], cycle: [{ to: 1, s: 0.5 }, { to: 0, s: 0.5 }] };
const stepJack: Motion = {
  ...FRONT,
  frames: [jackIn(), { ...jackOut(), hip: [-2, 47], legF: A(270, 270) }, jackIn(), { ...jackOut(), hip: [2, 47], legN: A(270, 270) }],
  cycle: [
    { to: 1, s: 0.8 },
    { to: 0, s: 0.8 },
    { to: 3, s: 0.8 },
    { to: 2, s: 0.8 },
  ],
  count: [1, 3],
};

const kneeUp = (side: "N" | "F", high: boolean): Pose => {
  const up = high ? A(-5, 268) : A(-30, 265);
  const armFwd = A(290, 40);
  const armBack = A(240, 300);
  return stand({
    hip: [0, 48],
    legN: side === "N" ? up : A(270, 270),
    legF: side === "F" ? up : A(270, 270),
    armN: side === "N" ? armBack : armFwd,
    armF: side === "N" ? armFwd : armBack,
    footN: side === "N" ? -40 : -8,
    footF: side === "F" ? -40 : -8,
  });
};
const highKnees: Motion = { ...SIDE, frames: [kneeUp("N", true), kneeUp("F", true)], cycle: [{ to: 1, s: 0.4 }, { to: 0, s: 0.4 }], count: [0, 1] };
const march: Motion = { ...SIDE, frames: [kneeUp("N", false), kneeUp("F", false)], cycle: [{ to: 1, s: 0.7 }, { to: 0, s: 0.7 }], count: [0, 1] };

const crouch = planted([-12, 20], 40, { head: 50, armN: T(16, 1, -1), armF: T(15, 1, -1) });
const squatThrust: Motion = {
  ...SIDE,
  frames: [stand(), crouch, plank([-38, 0.6], 32, [16, 1])],
  cycle: [
    { to: 1, s: 0.7 },
    { to: 2, s: 0.5 },
    { to: 1, s: 0.5 },
    { to: 0, s: 0.7 },
  ],
};
const burpee: Motion = {
  ...SIDE,
  frames: [stand(), crouch, plank([-38, 0.6], 32, [16, 1]), plank([-38, 0.6], 13, [16, 1]), { ...stand({ armN: A(96, 94), armF: A(94, 92), footN: -50, footF: -50 }), hip: [0, 56] }],
  cycle: [
    { to: 1, s: 0.5 },
    { to: 2, s: 0.4 },
    { to: 3, s: 0.6 },
    { to: 2, s: 0.5 },
    { to: 1, s: 0.4 },
    { to: 4, s: 0.5 },
    { to: 0, s: 0.4 },
  ],
};
const squatJump: Motion = {
  ...SIDE,
  frames: [squat.frames[1], { ...stand({ armN: A(250, 250), armF: A(252, 252), footN: -55, footF: -55 }), hip: [0, 56] }],
  cycle: [
    { to: 1, s: 0.45 },
    { to: 0, s: 0.75 },
    { to: 0, s: 0.4 },
  ],
};

// ---------------------------------------------------------------- warm-up

const armCircles: Motion = {
  ...FRONT,
  frames: [
    stand({ armN: A(180, 180), armF: A(0, 0) }),
    stand({ armN: A(168, 166), armF: A(12, 14) }),
    stand({ armN: A(180, 180), armF: A(0, 0) }),
    stand({ armN: A(192, 194), armF: A(-12, -14) }),
  ],
  cycle: [
    { to: 1, s: 0.35 },
    { to: 2, s: 0.35 },
    { to: 3, s: 0.35 },
    { to: 0, s: 0.35 },
  ],
};

const hipCircles: Motion = {
  ...FRONT,
  frames: [
    stand({ hip: [-4, 48], torso: 96, armN: T(-12, 48, -1), armF: T(12, 48, 1), legN: T(-6, 3, -1), legF: T(6, 3, 1) }),
    stand({ hip: [0, 47], torso: 90, armN: T(-12, 48, -1), armF: T(12, 48, 1), legN: T(-6, 3, -1), legF: T(6, 3, 1) }),
    stand({ hip: [4, 48], torso: 84, armN: T(-12, 48, -1), armF: T(12, 48, 1), legN: T(-6, 3, -1), legF: T(6, 3, 1) }),
  ],
  cycle: [
    { to: 1, s: 0.8 },
    { to: 2, s: 0.8 },
    { to: 1, s: 0.8 },
    { to: 0, s: 0.8 },
  ],
};

const quadStand = (fold: boolean): Pose => ({ hip: [-20, 27], torso: 8, head: fold ? -40 : 40, armN: T(9.5, 1, -1), armF: T(8.5, 1, -1), legN: A(270, 182), legF: A(270, 180), footN: 182, footF: 180 });
const catCow: Motion = {
  ...SIDE,
  frames: [
    { ...quadStand(true), hip: [-20, 26], torso: 14 },
    { ...quadStand(false), hip: [-20, 28], torso: 2 },
  ],
  cycle: [
    { to: 1, s: 2 },
    { to: 0, s: 2 },
  ],
};

const legSwings: Motion = {
  ...SIDE,
  frames: [
    stand({ armF: T(-30, 70, 1), legN: A(312, 304), footN: 10 }),
    stand({ armF: T(-30, 70, 1), legN: A(238, 250), footN: -40 }),
  ],
  cycle: [
    { to: 1, s: 0.8 },
    { to: 0, s: 0.8 },
  ],
  props: [{ kind: "wall", x: -33 }],
};

const inchworm: Motion = {
  ...SIDE,
  frames: [
    planted([0, 48], 90, {}, [[0, 3], [0, 3]]),
    planted([-12, 46], -74, { head: -78, armN: T(13, 1, 1), armF: T(12, 1, 1) }, [[0, 3], [0, 3]]),
    { ...plank([-2, 0.6], 32, [70, 1]) },
  ],
  cycle: [
    { to: 1, s: 1.2 },
    { to: 2, s: 1.6 },
    { to: 2, s: 0.6 },
    { to: 1, s: 1.6 },
    { to: 0, s: 1.2 },
  ],
};

const lungeLow = (): Pose => ({ ...split(24, [24, 3], [-30, 4.5]), hip: [-6, 24], torso: 48, head: 60, footF: 300 });
const worldsGreatest: Motion = {
  ...SIDE,
  frames: [
    { ...lungeLow(), armN: T(20, 10, -1), armF: T(27, 1, -1) },
    { ...lungeLow(), armN: A(95, 95), armF: T(27, 1, -1) },
  ],
  cycle: [
    { to: 1, s: 1.4 },
    { to: 1, s: 1 },
    { to: 0, s: 1.4 },
    { to: 0, s: 0.6 },
  ],
};

// ---------------------------------------------------------------- cool-down (holds)

const childsPose = hold(
  { hip: [-21, 15], torso: -9, head: -30, armN: T(42, 2, 1), armF: T(41, 2, 1), legN: A(-30, 182), legF: A(-31, 180), footN: 180, footF: 180 },
  { hip: [-21, 15.5], torso: -8 },
);

const cobra = hold(
  { hip: [0, 6], torso: 52, head: 66, armN: T(20, 1.5, -1), armF: T(19, 1.5, -1), legN: A(180, 180), legF: A(180, 180), footN: 180, footF: 180 },
  { torso: 54, head: 70 },
);

const hipFlexor = hold(
  { hip: [-10, 28], torso: 92, armN: T(14, 30, 1), armF: T(13, 30, 1), legN: T(22, 3, 1), legF: A(242, 182), footF: 182, head: 92 },
  { hip: [-8, 27], torso: 94 },
);

const seatedHamstring = hold(
  { hip: [0, 6], torso: 38, head: 25, armN: T(42, 7, -1), armF: T(41, 7, -1), legN: A(-1, -1), legF: A(-1, -1), footN: 80, footF: 80 },
  { torso: 33, head: 22, armN: T(45, 7, -1), armF: T(44, 7, -1) },
);

const kneesToChest = hold(
  { hip: [0, 6], torso: 180, head: 175, armN: T(-2, 18, -1), armF: T(-3, 18, -1), legN: A(118, -38), legF: A(116, -40), footN: 40, footF: 40 },
  { legN: A(124, -32), legF: A(122, -34) },
);

const quadStretch = hold(
  stand({ armN: T(-20, 46, -1), armF: T(28, 66, -1), legN: A(268, 98), footN: 175 }),
  { armF: T(28, 67, -1) },
  [{ kind: "wall", x: 31 }],
);

const chestOpener = hold(stand({ armN: A(235, 250), armF: A(237, 252), head: 95 }), { armN: A(228, 244), armF: A(230, 246), head: 98 });

const calfStretch = hold(
  { ...split(44, [12, 3], [-30, 3]), hip: [-4, 44], torso: 70, armN: T(30, 66, -1), armF: T(29, 64, -1), footF: -8 },
  { hip: [-2, 43.5] },
  [{ kind: "wall", x: 32 }],
);

const shoulderStretch = hold(
  stand({ armN: A(-6, -4), armF: T(-6, 69, 1) }),
  { armN: A(-4, -2) },
  undefined,
  "front",
);

// ---------------------------------------------------------------- arms

const curl: Motion = {
  ...SIDE,
  frames: [stand({ armN: A(278, 276), armF: A(280, 278) }), stand({ armN: A(280, 96), armF: A(282, 98) })],
  cycle: rep(1.1, 1.8, 0.4, 0.3),
  dumbbells: true,
};

const overheadTriceps: Motion = {
  ...SIDE,
  frames: [stand({ armN: A(100, 250), armF: A(102, 252) }), stand({ armN: A(96, 94), armF: A(98, 96) })],
  cycle: rep(1.1, 1.8, 0.4, 0.3).map((s, i) => (i === 0 ? { to: 1, s: 1.1 } : s)),
  dumbbells: true,
};

const dipHand: Vec = [-8, CHAIR + 1];
const chairDip: Motion = {
  ...SIDE,
  frames: [
    { hip: [-1, 26], torso: 92, armN: T(dipHand[0], dipHand[1], -1), armF: T(dipHand[0] - 1, dipHand[1], -1), legN: T(30, 3, 1), legF: T(29, 3, 1) },
    { hip: [0, 12], torso: 88, armN: T(dipHand[0], dipHand[1], -1), armF: T(dipHand[0] - 1, dipHand[1], -1), legN: T(30, 3, 1), legF: T(29, 3, 1) },
  ],
  cycle: rep(1.6, 1.1),
  props: [{ kind: "box", x: -36, w: 28, h: CHAIR, label: "chair" }],
};

export const MOTIONS: Record<string, Motion> = {
  "wall-pushup": wallPushup,
  "incline-pushup": inclinePushup,
  "knee-pushup": kneePushup,
  pushup,
  "diamond-pushup": diamondPushup,
  "decline-pushup": declinePushup,
  "archer-pushup": archerPushup,
  "db-floor-press": floorPress,
  "incline-pike-pushup": inclinePike,
  "pike-pushup": pikePushup,
  "elevated-pike-pushup": elevatedPike,
  "db-overhead-press": ohp,
  "dead-hang": deadHang,
  "scap-pullup": scapPull,
  "negative-pullup": negativePullup,
  chinup,
  pullup,
  superman,
  "door-row": doorRow,
  "table-row": tableRowMotion,
  "db-row": dbRow,
  "db-bent-row": bentRow,
  "chair-squat": chairSquat,
  squat,
  "split-squat": splitSquat,
  "reverse-lunge": reverseLunge,
  "bulgarian-split-squat": bulgarian,
  "assisted-pistol": pistol,
  "goblet-squat": gobletSquat,
  "db-split-squat": dbSplitSquat,
  "glute-bridge": gluteBridge,
  "hip-thrust": hipThrust,
  "single-leg-bridge": slBridge,
  "single-leg-hip-thrust": slHipThrust,
  "single-leg-rdl": slRdl,
  "db-rdl": rdl,
  "calf-raise": calfRaise,
  "single-leg-calf-raise": slCalfRaise,
  "dead-bug": deadBugMotion,
  plank: forearmPlank,
  "plank-shoulder-tap": shoulderTap,
  "hollow-hold": hollowHold,
  "knee-side-plank": kneeSidePlank,
  "side-plank": sidePlankMotion,
  "bird-dog": birdDog,
  "mountain-climber": mountainClimber,
  "jumping-jack": jumpingJack,
  "step-jack": stepJack,
  "high-knees": highKnees,
  march,
  "squat-thrust": squatThrust,
  burpee,
  "squat-jump": squatJump,
  "arm-circles": armCircles,
  "hip-circles": hipCircles,
  "cat-cow": catCow,
  "leg-swings": legSwings,
  inchworm,
  "worlds-greatest-stretch": worldsGreatest,
  "good-morning": goodMorning,
  "childs-pose": childsPose,
  cobra,
  "hip-flexor-stretch": hipFlexor,
  "seated-hamstring-stretch": seatedHamstring,
  "knees-to-chest": kneesToChest,
  "quad-stretch": quadStretch,
  "chest-opener": chestOpener,
  "calf-stretch": calfStretch,
  "shoulder-stretch": shoulderStretch,
  "db-curl": curl,
  "db-hammer-curl": { ...curl },
  "db-overhead-triceps": overheadTriceps,
  "chair-dip": chairDip,
};

/** Scale for the unit → screen mapping; exported for the render script and tests. */
export const FIGURE_UNIT_CM = 1.85;
export { dir };
