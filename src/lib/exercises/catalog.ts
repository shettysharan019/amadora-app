/**
 * The exercise library. It ships with the app and never changes at runtime, so nothing about
 * an exercise is ever fetched or stored: a workout log keeps only the exercise `id`.
 *
 * `load` is the share of body weight an exercise moves, as a bilateral equivalent, used by the
 * strength score (docs/arch-strength-score.md says where each number comes from).
 * Never rename an `id`: every saved workout and backup refers to it.
 */

export const MUSCLES = [
  "chest",
  "frontDelts",
  "sideDelts",
  "rearDelts",
  "biceps",
  "triceps",
  "forearms",
  "traps",
  "lats",
  "lowerBack",
  "abs",
  "obliques",
  "glutes",
  "quads",
  "hamstrings",
  "calves",
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const MUSCLE_NAMES: Record<Muscle, string> = {
  chest: "Chest",
  frontDelts: "Front shoulders",
  sideDelts: "Side shoulders",
  rearDelts: "Rear shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  forearms: "Forearms",
  traps: "Upper back",
  lats: "Lats",
  lowerBack: "Lower back",
  abs: "Abs",
  obliques: "Obliques",
  glutes: "Glutes",
  quads: "Quads",
  hamstrings: "Hamstrings",
  calves: "Calves",
};

export const JOINTS = ["wrists", "shoulders", "lowerBack", "knees"] as const;
export type Joint = (typeof JOINTS)[number];
export const JOINT_NAMES: Record<Joint, string> = { wrists: "Wrists", shoulders: "Shoulders", lowerBack: "Lower back", knees: "Knees" };

/** A progression track: one movement, with a ladder of exercises from easiest to hardest. */
export const TRACKS = ["pushH", "pushV", "pullV", "pullH", "squat", "hinge", "coreFront", "coreSide", "calf", "biceps", "triceps"] as const;
export type Track = (typeof TRACKS)[number];

export const TRACK_NAMES: Record<Track, string> = {
  pushH: "Push",
  pushV: "Overhead push",
  pullV: "Pull-up",
  pullH: "Row",
  squat: "Squat",
  hinge: "Hip hinge",
  coreFront: "Core",
  coreSide: "Side core",
  calf: "Calves",
  biceps: "Biceps",
  triceps: "Triceps",
};

export type Role = "strength" | "conditioning" | "warmup" | "cooldown";
export type Measure = "reps" | "hold";
export type Gear = "bar" | "dumbbells";

export type Exercise = {
  id: string;
  name: string;
  role: Role;
  track?: Track;
  measure: Measure;
  /** Reps count each side (a lunge on both legs is two reps). */
  perSide?: boolean;
  needs?: Gear;
  /** Household furniture the figure uses; shown as a reminder before the set. */
  uses?: "chair" | "wall" | "table" | "couch" | "door";
  muscles: Partial<Record<Muscle, number>>;
  /** Joints this loads hard enough to leave out when someone flags them. */
  stress?: Joint[];
  /** Weight on the hands: gets the fists-or-handles tip for sensitive wrists. */
  hands?: boolean;
  /** Jumping or bounding. Left out for sensitive knees. */
  impact?: boolean;
  /** Share of body weight moved (bilateral equivalent), for the strength score. */
  load?: number;
  cues: string[];
};

const ex = (e: Exercise) => e;

export const EXERCISES: Exercise[] = [
  // ------------------------------------------------------------ push (horizontal)
  ex({
    id: "wall-pushup",
    name: "Wall push-up",
    role: "strength",
    track: "pushH",
    measure: "reps",
    uses: "wall",
    muscles: { chest: 1, triceps: 0.5, frontDelts: 0.5 },
    load: 0.2,
    cues: ["Hands on the wall at chest height", "Body straight from heels to head", "Lower your chest to the wall, press back"],
  }),
  ex({
    id: "incline-pushup",
    name: "Incline push-up",
    role: "strength",
    track: "pushH",
    measure: "reps",
    uses: "chair",
    hands: true,
    muscles: { chest: 1, triceps: 0.5, frontDelts: 0.5, abs: 0.25 },
    load: 0.41,
    cues: ["Hands on a sturdy chair, wall behind it", "Squeeze your glutes so the hips don't sag", "Chest to the seat edge, then press away"],
  }),
  ex({
    id: "knee-pushup",
    name: "Knee push-up",
    role: "strength",
    track: "pushH",
    measure: "reps",
    hands: true,
    muscles: { chest: 1, triceps: 0.5, frontDelts: 0.5, abs: 0.25 },
    load: 0.49,
    cues: ["Knees down, hips in line with your back", "Hands just wider than shoulders", "Elbows about 45° from your body"],
  }),
  ex({
    id: "pushup",
    name: "Push-up",
    role: "strength",
    track: "pushH",
    measure: "reps",
    hands: true,
    muscles: { chest: 1, triceps: 0.6, frontDelts: 0.5, abs: 0.3 },
    load: 0.64,
    cues: ["One straight line from heels to head", "Lower until your chest is a fist from the floor", "Elbows about 45°, push the floor away"],
  }),
  ex({
    id: "diamond-pushup",
    name: "Diamond push-up",
    role: "strength",
    track: "pushH",
    measure: "reps",
    hands: true,
    stress: ["wrists"],
    muscles: { triceps: 1, chest: 0.8, frontDelts: 0.5, abs: 0.3 },
    load: 0.66,
    cues: ["Thumbs and index fingers make a diamond", "Hands under your chest", "Elbows brush your ribs on the way down"],
  }),
  ex({
    id: "decline-pushup",
    name: "Decline push-up",
    role: "strength",
    track: "pushH",
    measure: "reps",
    uses: "chair",
    hands: true,
    muscles: { chest: 1, frontDelts: 0.7, triceps: 0.6, abs: 0.3 },
    load: 0.72,
    cues: ["Feet on a chair, hands on the floor", "Keep your hips level, not piked", "Lower your forehead toward the floor ahead of your hands"],
  }),
  ex({
    id: "archer-pushup",
    name: "Archer push-up",
    role: "strength",
    track: "pushH",
    measure: "reps",
    perSide: true,
    hands: true,
    stress: ["shoulders"],
    muscles: { chest: 1, triceps: 0.7, frontDelts: 0.6, abs: 0.3 },
    load: 0.85,
    cues: ["Hands very wide", "Shift down onto one arm, the other stays straight", "Alternate sides each rep"],
  }),
  ex({
    id: "db-floor-press",
    name: "Dumbbell floor press",
    role: "strength",
    track: "pushH",
    measure: "reps",
    needs: "dumbbells",
    muscles: { chest: 1, triceps: 0.6, frontDelts: 0.5 },
    load: 0,
    cues: ["Lie with knees bent, a dumbbell in each hand", "Lower until your upper arms touch the floor", "Press straight up over your chest"],
  }),

  // ------------------------------------------------------------ push (vertical)
  ex({
    id: "incline-pike-pushup",
    name: "Incline pike push-up",
    role: "strength",
    track: "pushV",
    measure: "reps",
    uses: "chair",
    hands: true,
    muscles: { frontDelts: 1, sideDelts: 0.6, triceps: 0.6 },
    load: 0.35,
    cues: ["Hands on a chair, hips high", "Lower the top of your head toward the seat", "Press back up through your shoulders"],
  }),
  ex({
    id: "pike-pushup",
    name: "Pike push-up",
    role: "strength",
    track: "pushV",
    measure: "reps",
    hands: true,
    stress: ["shoulders"],
    muscles: { frontDelts: 1, sideDelts: 0.6, triceps: 0.7, traps: 0.3 },
    load: 0.5,
    cues: ["Hips high, an upside-down V", "Head goes down in front of your hands", "Elbows back, not flared out"],
  }),
  ex({
    id: "elevated-pike-pushup",
    name: "Elevated pike push-up",
    role: "strength",
    track: "pushV",
    measure: "reps",
    uses: "chair",
    hands: true,
    stress: ["shoulders"],
    muscles: { frontDelts: 1, sideDelts: 0.7, triceps: 0.7, traps: 0.4 },
    load: 0.68,
    cues: ["Feet on a chair, hips stacked over shoulders", "Lower your head to the floor slowly", "Push the floor away to straight arms"],
  }),
  ex({
    id: "db-overhead-press",
    name: "Dumbbell overhead press",
    role: "strength",
    track: "pushV",
    measure: "reps",
    needs: "dumbbells",
    muscles: { frontDelts: 1, sideDelts: 0.7, triceps: 0.6, abs: 0.25 },
    load: 0,
    cues: ["Dumbbells at shoulder height, ribs down", "Press straight up until your arms are by your ears", "Lower under control"],
  }),

  // ------------------------------------------------------------ pull (vertical)
  ex({
    id: "dead-hang",
    name: "Dead hang",
    role: "strength",
    track: "pullV",
    measure: "hold",
    needs: "bar",
    muscles: { forearms: 1, lats: 0.4 },
    cues: ["Grip the bar shoulder-width", "Hang with long arms, shoulders gently engaged", "Breathe slowly"],
  }),
  ex({
    id: "scap-pullup",
    name: "Scapular pull-up",
    role: "strength",
    track: "pullV",
    measure: "reps",
    needs: "bar",
    muscles: { lats: 0.8, traps: 1, forearms: 0.6 },
    cues: ["Start from a dead hang", "Pull your shoulders down and back, arms stay straight", "Your body rises a few centimetres"],
  }),
  ex({
    id: "negative-pullup",
    name: "Negative pull-up",
    role: "strength",
    track: "pullV",
    measure: "reps",
    needs: "bar",
    muscles: { lats: 1, biceps: 0.7, traps: 0.5, forearms: 0.6, rearDelts: 0.4 },
    load: 0.7,
    cues: ["Jump or step up so your chin is over the bar", "Lower yourself slowly — count four", "Step down and reset"],
  }),
  ex({
    id: "chinup",
    name: "Chin-up",
    role: "strength",
    track: "pullV",
    measure: "reps",
    needs: "bar",
    muscles: { lats: 1, biceps: 0.9, traps: 0.5, forearms: 0.6, rearDelts: 0.4 },
    load: 0.95,
    cues: ["Palms facing you, shoulder-width", "Pull your chest toward the bar", "Lower all the way to long arms"],
  }),
  ex({
    id: "pullup",
    name: "Pull-up",
    role: "strength",
    track: "pullV",
    measure: "reps",
    needs: "bar",
    muscles: { lats: 1, biceps: 0.6, traps: 0.6, forearms: 0.6, rearDelts: 0.5 },
    load: 0.95,
    cues: ["Palms away, a little wider than shoulders", "Drive your elbows down to your ribs", "Chin over the bar, then all the way down"],
  }),

  // ------------------------------------------------------------ pull (horizontal)
  ex({
    id: "superman",
    name: "Superman",
    role: "strength",
    track: "pullH",
    measure: "reps",
    muscles: { lowerBack: 1, traps: 0.6, rearDelts: 0.5, glutes: 0.5 },
    cues: ["Lie face down, arms overhead", "Lift arms, chest and legs a few centimetres", "Pause, then lower slowly"],
  }),
  ex({
    id: "door-row",
    name: "Door-frame row",
    role: "strength",
    track: "pullH",
    measure: "reps",
    uses: "door",
    muscles: { traps: 1, lats: 0.7, rearDelts: 0.7, biceps: 0.6, forearms: 0.4 },
    load: 0.3,
    cues: ["Hold both sides of a sturdy door frame", "Feet close to the frame, lean back with straight arms", "Pull your chest to the frame, squeeze shoulder blades"],
  }),
  ex({
    id: "table-row",
    name: "Table row",
    role: "strength",
    track: "pullH",
    measure: "reps",
    uses: "table",
    muscles: { traps: 1, lats: 0.8, rearDelts: 0.7, biceps: 0.6, forearms: 0.5 },
    load: 0.55,
    cues: ["Only under a solid table that can't tip", "Grip the edge, body straight, heels down", "Pull your chest to the table"],
  }),
  ex({
    id: "db-row",
    name: "One-arm dumbbell row",
    role: "strength",
    track: "pullH",
    measure: "reps",
    perSide: true,
    needs: "dumbbells",
    uses: "chair",
    muscles: { lats: 1, traps: 0.8, rearDelts: 0.6, biceps: 0.6, forearms: 0.4 },
    load: 0,
    cues: ["One hand on a chair, back flat", "Pull the dumbbell to your hip", "Lower until your arm is long"],
  }),
  ex({
    id: "db-bent-row",
    name: "Bent-over dumbbell row",
    role: "strength",
    track: "pullH",
    measure: "reps",
    needs: "dumbbells",
    stress: ["lowerBack"],
    muscles: { traps: 1, lats: 0.9, rearDelts: 0.7, biceps: 0.6, lowerBack: 0.4 },
    load: 0,
    cues: ["Hinge forward, back flat, knees soft", "Row both dumbbells to your ribs", "Lower slowly"],
  }),

  // ------------------------------------------------------------ squat
  ex({
    id: "chair-squat",
    name: "Chair squat",
    role: "strength",
    track: "squat",
    measure: "reps",
    uses: "chair",
    muscles: { quads: 1, glutes: 0.7, hamstrings: 0.3 },
    load: 0.75,
    cues: ["Stand in front of a chair, arms forward", "Sit back until you just touch the seat", "Stand up through your heels"],
  }),
  ex({
    id: "squat",
    name: "Bodyweight squat",
    role: "strength",
    track: "squat",
    measure: "reps",
    muscles: { quads: 1, glutes: 0.7, hamstrings: 0.3, abs: 0.2 },
    load: 0.88,
    cues: ["Feet shoulder-width, toes slightly out", "Hips back and down, knees follow your toes", "Thighs to parallel, chest up"],
  }),
  ex({
    id: "split-squat",
    name: "Split squat",
    role: "strength",
    track: "squat",
    measure: "reps",
    perSide: true,
    muscles: { quads: 1, glutes: 0.8, hamstrings: 0.3 },
    load: 1.0,
    cues: ["One foot forward, one back, both pointing ahead", "Drop your back knee toward the floor", "Push through the front heel"],
  }),
  ex({
    id: "reverse-lunge",
    name: "Reverse lunge",
    role: "strength",
    track: "squat",
    measure: "reps",
    perSide: true,
    muscles: { quads: 1, glutes: 0.9, hamstrings: 0.3 },
    load: 1.0,
    cues: ["Step one foot back", "Lower until both knees are bent about 90°", "Step back to standing, switch legs"],
  }),
  ex({
    id: "bulgarian-split-squat",
    name: "Bulgarian split squat",
    role: "strength",
    track: "squat",
    measure: "reps",
    perSide: true,
    uses: "chair",
    stress: ["knees"],
    muscles: { quads: 1, glutes: 1, hamstrings: 0.3 },
    load: 1.2,
    cues: ["Back foot laces-down on a chair", "Front foot far enough that your knee stays over it", "Lower straight down, drive back up"],
  }),
  ex({
    id: "assisted-pistol",
    name: "Assisted pistol squat",
    role: "strength",
    track: "squat",
    measure: "reps",
    perSide: true,
    uses: "door",
    stress: ["knees"],
    muscles: { quads: 1, glutes: 0.9, abs: 0.4 },
    load: 1.35,
    cues: ["Hold a door frame lightly", "Other leg straight out in front", "Sit as low as you can control, stand back up"],
  }),
  ex({
    id: "goblet-squat",
    name: "Goblet squat",
    role: "strength",
    track: "squat",
    measure: "reps",
    needs: "dumbbells",
    muscles: { quads: 1, glutes: 0.8, abs: 0.3 },
    load: 0.88,
    cues: ["Hold one dumbbell at your chest", "Squat between your knees, elbows inside them", "Stand tall at the top"],
  }),
  ex({
    id: "db-split-squat",
    name: "Dumbbell split squat",
    role: "strength",
    track: "squat",
    measure: "reps",
    perSide: true,
    needs: "dumbbells",
    muscles: { quads: 1, glutes: 0.8, forearms: 0.3 },
    load: 1.0,
    cues: ["A dumbbell in each hand", "Drop your back knee toward the floor", "Keep your torso upright"],
  }),

  // ------------------------------------------------------------ hinge
  ex({
    id: "glute-bridge",
    name: "Glute bridge",
    role: "strength",
    track: "hinge",
    measure: "reps",
    muscles: { glutes: 1, hamstrings: 0.6, lowerBack: 0.3 },
    load: 0.75,
    cues: ["Lie on your back, feet flat near your hips", "Drive through your heels, hips up", "Squeeze your glutes at the top for a second"],
  }),
  ex({
    id: "hip-thrust",
    name: "Hip thrust",
    role: "strength",
    track: "hinge",
    measure: "reps",
    uses: "couch",
    muscles: { glutes: 1, hamstrings: 0.6 },
    load: 0.9,
    cues: ["Upper back on the edge of a couch", "Feet flat, knees over ankles at the top", "Hips up until your body is a flat table"],
  }),
  ex({
    id: "single-leg-bridge",
    name: "Single-leg glute bridge",
    role: "strength",
    track: "hinge",
    measure: "reps",
    perSide: true,
    muscles: { glutes: 1, hamstrings: 0.7 },
    load: 1.35,
    cues: ["One foot flat, the other leg straight", "Lift your hips without twisting", "Lower slowly, switch sides after the set"],
  }),
  ex({
    id: "single-leg-hip-thrust",
    name: "Single-leg hip thrust",
    role: "strength",
    track: "hinge",
    measure: "reps",
    perSide: true,
    uses: "couch",
    muscles: { glutes: 1, hamstrings: 0.7 },
    load: 1.6,
    cues: ["Upper back on a couch, one foot planted", "Drive up until your hips are level", "Keep your pelvis square"],
  }),
  ex({
    id: "single-leg-rdl",
    name: "Single-leg Romanian deadlift",
    role: "strength",
    track: "hinge",
    measure: "reps",
    perSide: true,
    muscles: { hamstrings: 1, glutes: 0.9, lowerBack: 0.4 },
    load: 1.2,
    cues: ["Stand on one leg, knee soft", "Tip forward as the other leg reaches back", "Back flat, hips square, return tall"],
  }),
  ex({
    id: "db-rdl",
    name: "Dumbbell Romanian deadlift",
    role: "strength",
    track: "hinge",
    measure: "reps",
    needs: "dumbbells",
    stress: ["lowerBack"],
    muscles: { hamstrings: 1, glutes: 0.9, lowerBack: 0.6, forearms: 0.3 },
    load: 0,
    cues: ["Dumbbells in front of your thighs", "Push your hips back, dumbbells slide down your legs", "Stop when your back wants to round; stand tall"],
  }),

  // ------------------------------------------------------------ core
  ex({
    id: "dead-bug",
    name: "Dead bug",
    role: "strength",
    track: "coreFront",
    measure: "reps",
    perSide: true,
    muscles: { abs: 1, obliques: 0.5 },
    cues: ["Back flat on the floor, arms up, knees over hips", "Reach one arm back and the opposite leg out", "Keep your lower back pressed down"],
  }),
  ex({
    id: "plank",
    name: "Plank",
    role: "strength",
    track: "coreFront",
    measure: "hold",
    muscles: { abs: 1, obliques: 0.5, frontDelts: 0.3 },
    cues: ["Forearms down, elbows under shoulders", "Squeeze glutes, ribs down", "Straight line from heels to head"],
  }),
  ex({
    id: "plank-shoulder-tap",
    name: "Plank shoulder tap",
    role: "strength",
    track: "coreFront",
    measure: "reps",
    perSide: true,
    hands: true,
    muscles: { abs: 1, obliques: 0.8, frontDelts: 0.4 },
    cues: ["High plank, feet a little wider", "Tap the opposite shoulder", "Hips stay still — no rocking"],
  }),
  ex({
    id: "hollow-hold",
    name: "Hollow hold",
    role: "strength",
    track: "coreFront",
    measure: "hold",
    stress: ["lowerBack"],
    muscles: { abs: 1, obliques: 0.4 },
    cues: ["Lower back glued to the floor", "Arms overhead, legs long and low", "Bend your knees if your back lifts"],
  }),
  ex({
    id: "knee-side-plank",
    name: "Side plank on knees",
    role: "strength",
    track: "coreSide",
    measure: "hold",
    perSide: true,
    muscles: { obliques: 1, abs: 0.4, glutes: 0.3 },
    cues: ["On your side, elbow under shoulder, knees bent", "Lift your hips into a straight line", "Switch sides halfway"],
  }),
  ex({
    id: "side-plank",
    name: "Side plank",
    role: "strength",
    track: "coreSide",
    measure: "hold",
    perSide: true,
    muscles: { obliques: 1, abs: 0.4, glutes: 0.4 },
    cues: ["Elbow under shoulder, feet stacked", "Hips high, body in one line", "Switch sides halfway"],
  }),
  ex({
    id: "bird-dog",
    name: "Bird dog",
    role: "conditioning",
    measure: "reps",
    perSide: true,
    muscles: { lowerBack: 0.8, abs: 0.6, glutes: 0.6 },
    cues: ["On hands and knees, back flat", "Reach one arm and the opposite leg long", "Pause, return, switch"],
  }),

  // ------------------------------------------------------------ calves
  ex({
    id: "calf-raise",
    name: "Calf raise",
    role: "strength",
    track: "calf",
    measure: "reps",
    uses: "wall",
    muscles: { calves: 1 },
    load: 1,
    cues: ["Fingertips on a wall for balance", "Rise as high as you can onto the balls of your feet", "Lower slowly"],
  }),
  ex({
    id: "single-leg-calf-raise",
    name: "Single-leg calf raise",
    role: "strength",
    track: "calf",
    measure: "reps",
    perSide: true,
    uses: "wall",
    muscles: { calves: 1 },
    load: 2,
    cues: ["One foot lifted behind you", "Full rise, slow lower", "Switch legs after the set"],
  }),

  // ------------------------------------------------------------ arms
  ex({
    id: "db-curl",
    name: "Dumbbell curl",
    role: "strength",
    track: "biceps",
    measure: "reps",
    needs: "dumbbells",
    muscles: { biceps: 1, forearms: 0.5 },
    cues: ["Elbows pinned to your sides", "Curl up without swinging", "Lower all the way"],
  }),
  ex({
    id: "db-hammer-curl",
    name: "Hammer curl",
    role: "strength",
    track: "biceps",
    measure: "reps",
    needs: "dumbbells",
    muscles: { biceps: 0.8, forearms: 1 },
    cues: ["Palms facing each other", "Curl up, elbows still", "Lower slowly"],
  }),
  ex({
    id: "chair-dip",
    name: "Chair dip",
    role: "strength",
    track: "triceps",
    measure: "reps",
    uses: "chair",
    stress: ["shoulders", "wrists"],
    muscles: { triceps: 1, chest: 0.4, frontDelts: 0.5 },
    cues: ["Hands on a chair behind you, fingers forward", "Bend your elbows straight back to 90°", "Press up without shrugging"],
  }),
  ex({
    id: "db-overhead-triceps",
    name: "Overhead triceps extension",
    role: "strength",
    track: "triceps",
    measure: "reps",
    needs: "dumbbells",
    muscles: { triceps: 1 },
    cues: ["Hold one dumbbell overhead with both hands", "Lower it behind your head, elbows pointing up", "Straighten your arms"],
  }),

  // ------------------------------------------------------------ conditioning
  ex({
    id: "march",
    name: "March in place",
    role: "conditioning",
    measure: "reps",
    muscles: { quads: 0.3, abs: 0.2 },
    cues: ["Lift your knees to hip height", "Swing your arms", "Steady breathing"],
  }),
  ex({
    id: "step-jack",
    name: "Step jack",
    role: "conditioning",
    measure: "reps",
    muscles: { calves: 0.3, sideDelts: 0.3 },
    cues: ["Step one foot out as your arms go up", "Step in, then the other side", "No jumping"],
  }),
  ex({
    id: "jumping-jack",
    name: "Jumping jack",
    role: "conditioning",
    measure: "reps",
    impact: true,
    muscles: { calves: 0.4, sideDelts: 0.3 },
    cues: ["Jump feet out as your arms go up", "Land softly on the balls of your feet", "Keep a steady rhythm"],
  }),
  ex({
    id: "high-knees",
    name: "High knees",
    role: "conditioning",
    measure: "reps",
    impact: true,
    muscles: { quads: 0.4, abs: 0.3, calves: 0.4 },
    cues: ["Run in place", "Knees up to hip height", "Pump your arms"],
  }),
  ex({
    id: "mountain-climber",
    name: "Mountain climber",
    role: "conditioning",
    measure: "reps",
    hands: true,
    muscles: { abs: 0.6, quads: 0.3, frontDelts: 0.3 },
    cues: ["High plank, shoulders over hands", "Drive one knee toward your chest, then switch", "Hips stay low"],
  }),
  ex({
    id: "squat-thrust",
    name: "Squat thrust",
    role: "conditioning",
    measure: "reps",
    hands: true,
    muscles: { quads: 0.5, abs: 0.4, chest: 0.3 },
    cues: ["Squat and place your hands down", "Step or hop back to a plank", "Return to the squat, stand up"],
  }),
  ex({
    id: "burpee",
    name: "Burpee",
    role: "conditioning",
    measure: "reps",
    hands: true,
    impact: true,
    muscles: { quads: 0.5, chest: 0.5, abs: 0.4 },
    cues: ["Squat, hands down, jump back to a plank", "Chest to the floor, push up", "Jump your feet in and jump up"],
  }),
  ex({
    id: "squat-jump",
    name: "Squat jump",
    role: "conditioning",
    measure: "reps",
    impact: true,
    stress: ["knees"],
    muscles: { quads: 0.7, glutes: 0.5, calves: 0.5 },
    cues: ["Squat to parallel", "Jump straight up", "Land softly back into the squat"],
  }),

  // ------------------------------------------------------------ warm-up
  ex({ id: "arm-circles", name: "Arm circles", role: "warmup", measure: "hold", muscles: { sideDelts: 0.3 }, cues: ["Arms straight out to the sides", "Small circles, growing bigger", "Reverse halfway"] }),
  ex({ id: "hip-circles", name: "Hip circles", role: "warmup", measure: "hold", muscles: { lowerBack: 0.2 }, cues: ["Hands on hips, feet hip-width", "Draw big slow circles with your hips", "Change direction halfway"] }),
  ex({ id: "cat-cow", name: "Cat–cow", role: "warmup", measure: "hold", hands: true, muscles: { lowerBack: 0.3 }, cues: ["On hands and knees", "Round your back up, then let it sag as you look up", "Move with your breath"] }),
  ex({ id: "leg-swings", name: "Leg swings", role: "warmup", measure: "hold", perSide: true, uses: "wall", muscles: { hamstrings: 0.2 }, cues: ["Hold a wall, swing one leg forward and back", "Relaxed, growing range", "Switch legs halfway"] }),
  ex({ id: "inchworm", name: "Inchworm", role: "warmup", measure: "hold", hands: true, muscles: { hamstrings: 0.3, abs: 0.3 }, cues: ["Fold forward, hands to the floor", "Walk your hands out to a plank", "Walk them back and stand up"] }),
  ex({ id: "worlds-greatest-stretch", name: "World's greatest stretch", role: "warmup", measure: "hold", perSide: true, hands: true, muscles: { glutes: 0.2 }, cues: ["Deep lunge, both hands inside the front foot", "Reach the inside arm to the ceiling", "Switch sides halfway"] }),
  ex({ id: "good-morning", name: "Good morning", role: "warmup", measure: "hold", stress: ["lowerBack"], muscles: { hamstrings: 0.3 }, cues: ["Hands behind your head", "Push your hips back, back flat", "Stand tall by squeezing your glutes"] }),

  // ------------------------------------------------------------ cool-down
  ex({ id: "childs-pose", name: "Child's pose", role: "cooldown", measure: "hold", muscles: {}, cues: ["Sit back on your heels", "Reach your arms long on the floor", "Breathe into your back"] }),
  ex({ id: "cobra", name: "Cobra", role: "cooldown", measure: "hold", stress: ["lowerBack"], muscles: {}, cues: ["Lie face down, hands under shoulders", "Press your chest up, hips stay down", "Only as high as feels easy"] }),
  ex({ id: "hip-flexor-stretch", name: "Kneeling hip flexor stretch", role: "cooldown", measure: "hold", perSide: true, stress: ["knees"], muscles: {}, cues: ["Half-kneel, back knee on something soft", "Squeeze the back glute, shift forward", "Switch sides halfway"] }),
  ex({ id: "seated-hamstring-stretch", name: "Seated hamstring stretch", role: "cooldown", measure: "hold", muscles: {}, cues: ["Sit with legs straight", "Hinge from the hips toward your toes", "Long spine, no bouncing"] }),
  ex({ id: "knees-to-chest", name: "Knees to chest", role: "cooldown", measure: "hold", muscles: {}, cues: ["Lie on your back", "Hug both knees in", "Rock gently side to side"] }),
  ex({ id: "quad-stretch", name: "Standing quad stretch", role: "cooldown", measure: "hold", perSide: true, uses: "wall", muscles: {}, cues: ["Hold a wall, pull one heel to your glute", "Knees together, hips forward", "Switch sides halfway"] }),
  ex({ id: "chest-opener", name: "Chest opener", role: "cooldown", measure: "hold", muscles: {}, cues: ["Clasp your hands behind your back", "Lift your chest, draw your hands down and back", "Breathe slowly"] }),
  ex({ id: "calf-stretch", name: "Wall calf stretch", role: "cooldown", measure: "hold", perSide: true, uses: "wall", muscles: {}, cues: ["Hands on a wall, one foot back", "Back heel down, back knee straight", "Switch sides halfway"] }),
  ex({ id: "shoulder-stretch", name: "Cross-body shoulder stretch", role: "cooldown", measure: "hold", perSide: true, muscles: {}, cues: ["Bring one arm across your chest", "Hold it above the elbow with the other hand", "Switch sides halfway"] }),
];

export const EXERCISE_BY_ID: Record<string, Exercise> = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

export function exercise(id: string): Exercise {
  const e = EXERCISE_BY_ID[id];
  if (!e) throw new Error(`Unknown exercise ${id}`);
  return e;
}

/**
 * Each track's ladder, easiest first. Moving up a ladder is a "level up". Dumbbell ladders
 * are used in place of the bodyweight one when someone has dumbbells (see `ladderFor`).
 */
export const LADDERS: Record<Track, string[]> = {
  pushH: ["wall-pushup", "incline-pushup", "knee-pushup", "pushup", "diamond-pushup", "decline-pushup", "archer-pushup"],
  pushV: ["incline-pike-pushup", "pike-pushup", "elevated-pike-pushup"],
  pullV: ["dead-hang", "scap-pullup", "negative-pullup", "chinup", "pullup"],
  pullH: ["superman", "door-row", "table-row"],
  squat: ["chair-squat", "squat", "split-squat", "reverse-lunge", "bulgarian-split-squat", "assisted-pistol"],
  hinge: ["glute-bridge", "hip-thrust", "single-leg-bridge", "single-leg-hip-thrust"],
  coreFront: ["dead-bug", "plank", "plank-shoulder-tap", "hollow-hold"],
  coreSide: ["knee-side-plank", "side-plank"],
  calf: ["calf-raise", "single-leg-calf-raise"],
  biceps: ["db-hammer-curl", "db-curl"],
  triceps: ["chair-dip"],
};

/** Weighted versions that progress by load, not by a harder variation. */
export const DB_LADDERS: Partial<Record<Track, string[]>> = {
  pushV: ["db-overhead-press"],
  pullH: ["db-row", "db-bent-row"],
  hinge: ["db-rdl"],
  triceps: ["db-overhead-triceps"],
};

export const WARMUP_IDS = EXERCISES.filter((e) => e.role === "warmup").map((e) => e.id);
export const COOLDOWN_IDS = EXERCISES.filter((e) => e.role === "cooldown").map((e) => e.id);
