// The moves used in the exercise plan: name, how it's logged, three tips, and two
// simple stick-figure poses (start and finish) drawn by components/exercise/MoveDrawing.tsx.
// Drawings are side views in a 150 x 96 box (viewBox 0 -8 150 96), floor at y = 82.

export type MoveKind = "cardio" | "weights" | "maxpro" | "body" | "hold";

export type MoveId =
  | "row"
  | "bike"
  | "goblet-squat"
  | "db-rdl"
  | "db-bench"
  | "db-incline"
  | "db-row"
  | "db-press"
  | "lunge"
  | "split-squat"
  | "hip-thrust"
  | "carry"
  | "mp-row"
  | "mp-press"
  | "mp-curl"
  | "mp-triceps"
  | "mp-chop"
  | "plank"
  | "side-plank"
  | "dead-bug"
  | "bird-dog"
  | "glute-bridge"
  | "push-up"
  | "db-fly"
  | "db-overhead-triceps"
  | "db-curl"
  | "hammer-curl"
  | "incline-row"
  | "db-pullover"
  | "lateral-raise"
  | "reverse-fly"
  | "calf-raise";

/** A limb or the body as a line through points [x1, y1, x2, y2, ...]. `hl` = the part that moves. */
export interface Limb {
  pts: number[];
  hl?: boolean;
}

export interface Pose {
  head: [number, number];
  limbs: Limb[];
  /** Dumbbells, drawn at these points. */
  db?: [number, number][];
  /** Maxpro cables: [x1, y1, x2, y2]. */
  cables?: [number, number, number, number][];
}

export type Prop = { rect: [number, number, number, number] } | { line: [number, number, number, number] } | { circle: [number, number, number] };

export interface Move {
  id: MoveId;
  name: string;
  kind: MoveKind;
  tips: [string, string, string];
  /** YouTube search for "Watch how". */
  search: string;
  props?: Prop[];
  start: Pose;
  finish: Pose;
  captions?: [string, string];
}

const L = (...pts: number[]): Limb => ({ pts });
const H = (...pts: number[]): Limb => ({ pts, hl: true });

// Shared props
const flatBench: Prop[] = [{ rect: [30, 54, 82, 6] }, { line: [38, 60, 38, 82] }, { line: [104, 60, 104, 82] }];
const maxproUnderBench: Prop = { rect: [58, 68, 26, 12] };

export const MOVES: Record<MoveId, Move> = {
  row: {
    id: "row",
    name: "Row",
    kind: "cardio",
    tips: [
      "Push with your legs first, then lean back a little, then pull the handle to your lower ribs.",
      "On the way back: arms out, lean forward, then bend your knees.",
      "Keep your back tall and your shoulders relaxed. Smooth beats fast.",
    ],
    search: "how to use a rowing machine proper form beginner",
    props: [{ line: [10, 82, 140, 82] }, { rect: [118, 58, 8, 24] }],
    start: {
      head: [97, 40],
      limbs: [L(78, 74, 91, 47), H(78, 74, 96, 56, 112, 74), H(90, 49, 104, 55, 116, 60)],
      cables: [[116, 60, 120, 62]],
    },
    finish: {
      head: [40, 40],
      limbs: [L(52, 74, 45, 47), H(52, 74, 82, 70, 112, 74), H(46, 49, 42, 62, 58, 58)],
      cables: [[58, 58, 120, 62]],
    },
    captions: ["Catch", "Finish"],
  },
  bike: {
    id: "bike",
    name: "Bike",
    kind: "cardio",
    tips: [
      "Set the seat so your knee is only slightly bent at the bottom of the pedal stroke.",
      "Sit tall with a light grip on the handlebars.",
      "Add resistance for “hard” parts instead of spinning wildly.",
    ],
    search: "how to set up stationary bike proper form",
    props: [{ line: [40, 82, 120, 82] }, { line: [58, 46, 76, 70] }, { line: [76, 70, 100, 42] }, { circle: [76, 70, 10] }, { line: [52, 44, 66, 44] }],
    start: {
      head: [92, 14],
      limbs: [L(60, 42, 86, 22), L(86, 23, 96, 32, 100, 40), H(60, 42, 82, 42, 84, 62)],
    },
    finish: {
      head: [92, 14],
      limbs: [L(60, 42, 86, 22), L(86, 23, 96, 32, 100, 40), H(60, 42, 76, 56, 72, 79)],
    },
    captions: ["Pedal top", "Pedal bottom"],
  },
  "goblet-squat": {
    id: "goblet-squat",
    name: "Goblet squat",
    kind: "weights",
    tips: [
      "Hold one dumbbell upright against your chest, feet a bit wider than your hips.",
      "Sit down and back between your heels, chest up, knees following your toes.",
      "Go as low as feels good, then push through your whole foot to stand.",
    ],
    search: "how to do a dumbbell goblet squat",
    start: {
      head: [75, 11],
      limbs: [L(75, 18, 75, 46), L(75, 46, 75, 64, 75, 82), L(75, 22, 82, 34, 84, 29)],
      db: [[86, 29]],
    },
    finish: {
      head: [76, 29],
      limbs: [H(62, 62, 72, 37), H(62, 62, 84, 62, 78, 82), L(72, 39, 80, 49, 83, 43)],
      db: [[85, 43]],
    },
  },
  "db-rdl": {
    id: "db-rdl",
    name: "DB Romanian deadlift",
    kind: "weights",
    tips: [
      "Stand tall with dumbbells in front of your thighs, knees soft.",
      "Push your hips back and let the weights slide down your legs, back flat.",
      "Stop when you feel a stretch in your hamstrings, then squeeze your glutes to stand.",
    ],
    search: "how to do a dumbbell romanian deadlift",
    start: {
      head: [75, 11],
      limbs: [L(75, 18, 75, 46), L(75, 46, 76, 64, 75, 82), L(75, 22, 77, 36, 78, 48)],
      db: [[78, 51]],
    },
    finish: {
      head: [106, 30],
      limbs: [H(66, 46, 98, 35), L(66, 46, 71, 64, 73, 82), H(96, 36, 96, 50, 96, 62)],
      db: [[96, 65]],
    },
  },
  "db-bench": {
    id: "db-bench",
    name: "DB bench press",
    kind: "weights",
    tips: [
      "Lie on the flat bench, feet flat on the floor, dumbbells over your chest.",
      "Lower them slowly until your elbows are a little below the bench, elbows angled in slightly.",
      "Press back up until your arms are straight, without banging the weights together.",
    ],
    search: "how to do a dumbbell bench press",
    props: flatBench,
    start: {
      head: [36, 48],
      limbs: [L(44, 51, 88, 51), L(88, 51, 106, 50, 110, 82), H(48, 51, 40, 60, 48, 42)],
      db: [[48, 40]],
    },
    finish: {
      head: [36, 48],
      limbs: [L(44, 51, 88, 51), L(88, 51, 106, 50, 110, 82), H(48, 51, 48, 37, 48, 23)],
      db: [[48, 21]],
    },
    captions: ["Lowered", "Pressed"],
  },
  "db-incline": {
    id: "db-incline",
    name: "Incline DB press",
    kind: "weights",
    tips: [
      "Set the bench to a low incline (about 30°) and sit back with the dumbbells at your shoulders.",
      "Press up and slightly back until your arms are straight over your upper chest.",
      "Lower slowly to the start, keeping your shoulder blades pressed into the bench.",
    ],
    search: "how to do an incline dumbbell press",
    props: [{ line: [46, 32, 82, 62] }, { line: [70, 64, 98, 64] }, { line: [84, 64, 84, 82] }],
    start: {
      head: [45, 28],
      limbs: [L(82, 58, 51, 35), L(82, 58, 100, 56, 104, 82), H(53, 37, 46, 50, 58, 34)],
      db: [[59, 32]],
    },
    finish: {
      head: [45, 28],
      limbs: [L(82, 58, 51, 35), L(82, 58, 100, 56, 104, 82), H(53, 37, 60, 23, 67, 9)],
      db: [[68, 7]],
    },
    captions: ["Lowered", "Pressed"],
  },
  "db-row": {
    id: "db-row",
    name: "One-arm DB row",
    kind: "weights",
    tips: [
      "One knee and the same-side hand on the bench, back flat like a table.",
      "Pull the dumbbell up toward your hip, elbow close to your side.",
      "Lower it slowly until your arm is straight. Do all reps, then switch sides.",
    ],
    search: "how to do a one arm dumbbell row on a bench",
    props: [{ rect: [50, 56, 56, 6] }, { line: [56, 62, 56, 82] }, { line: [100, 62, 100, 82] }],
    start: {
      head: [104, 40],
      limbs: [L(60, 46, 96, 44), L(60, 46, 64, 55, 50, 54), L(60, 46, 44, 62, 32, 82), L(94, 44, 94, 55), H(88, 45, 88, 60, 88, 72)],
      db: [[88, 75]],
    },
    finish: {
      head: [104, 40],
      limbs: [L(60, 46, 96, 44), L(60, 46, 64, 55, 50, 54), L(60, 46, 44, 62, 32, 82), L(94, 44, 94, 55), H(88, 45, 76, 36, 80, 50)],
      db: [[80, 52]],
    },
  },
  "db-press": {
    id: "db-press",
    name: "Seated DB shoulder press",
    kind: "weights",
    tips: [
      "Set the bench upright and sit tall with the dumbbells at shoulder height.",
      "Press straight up until your arms are almost straight, without arching your lower back.",
      "Lower slowly back to your shoulders.",
    ],
    search: "how to do a seated dumbbell shoulder press",
    props: [{ line: [63, 24, 63, 60] }, { line: [58, 62, 86, 62] }, { line: [72, 62, 72, 82] }],
    start: {
      head: [70, 21],
      limbs: [L(70, 58, 70, 28), L(70, 58, 90, 58, 92, 82), H(70, 31, 80, 40, 80, 28)],
      db: [[80, 26]],
    },
    finish: {
      head: [70, 21],
      limbs: [L(70, 58, 70, 28), L(70, 58, 90, 58, 92, 82), H(70, 31, 74, 18, 75, 5)],
      db: [[75, 3]],
    },
  },
  lunge: {
    id: "lunge",
    name: "Reverse lunge",
    kind: "weights",
    tips: [
      "Stand tall holding dumbbells at your sides.",
      "Step one foot back and lower until both knees are bent about 90°.",
      "Push through the front heel to come back to standing. Alternate legs.",
    ],
    search: "how to do a dumbbell reverse lunge",
    start: {
      head: [75, 11],
      limbs: [L(75, 18, 75, 46), L(75, 46, 75, 64, 75, 82), L(75, 22, 75, 36, 75, 48)],
      db: [[75, 51]],
    },
    finish: {
      head: [72, 22],
      limbs: [L(72, 29, 72, 56), L(72, 56, 88, 58, 88, 82), H(72, 56, 64, 79, 46, 81), L(72, 32, 72, 46, 72, 58)],
      db: [[72, 61]],
    },
  },
  "split-squat": {
    id: "split-squat",
    name: "Bulgarian split squat",
    kind: "weights",
    tips: [
      "Stand in front of the bench and rest the top of your back foot on it.",
      "Lower straight down until your front thigh is about level, chest up.",
      "Push through the front heel to stand. Hold dumbbells only once it feels steady.",
    ],
    search: "how to do a bulgarian split squat beginner",
    props: [{ rect: [12, 60, 30, 6] }, { line: [18, 66, 18, 82] }, { line: [36, 66, 36, 82] }],
    start: {
      head: [74, 11],
      limbs: [L(74, 18, 74, 46), L(74, 46, 82, 64, 84, 82), L(74, 46, 56, 60, 38, 58), L(74, 22, 75, 36, 76, 48)],
    },
    finish: {
      head: [73, 28],
      limbs: [L(71, 62, 72, 36), H(71, 62, 88, 62, 86, 82), H(71, 62, 60, 78, 38, 58), L(72, 39, 73, 52, 74, 62)],
    },
  },
  "hip-thrust": {
    id: "hip-thrust",
    name: "Hip thrust",
    kind: "weights",
    tips: [
      "Sit on the floor with your upper back against the side of the bench, knees bent, feet flat.",
      "Rest a dumbbell on your hips and drive through your heels to lift them.",
      "At the top, shoulders to knees make a straight line. Squeeze, then lower.",
    ],
    search: "how to do a dumbbell hip thrust on a bench",
    props: [{ rect: [20, 50, 30, 8] }, { line: [26, 58, 26, 82] }, { line: [44, 58, 44, 82] }],
    start: {
      head: [40, 44],
      limbs: [L(48, 50, 72, 74), L(72, 74, 96, 58, 102, 82)],
      db: [[72, 70]],
    },
    finish: {
      head: [40, 44],
      limbs: [H(48, 50, 78, 50), H(78, 50, 100, 50, 102, 82)],
      db: [[78, 46]],
    },
  },
  carry: {
    id: "carry",
    name: "Farmer carry",
    kind: "hold",
    tips: [
      "Pick up heavy dumbbells, one in each hand, by bending your knees with a flat back.",
      "Stand tall, shoulders back and down, and walk with short steady steps.",
      "Keep your core tight and don't let the weights swing.",
    ],
    search: "how to do a dumbbell farmer carry",
    start: {
      head: [75, 11],
      limbs: [L(75, 18, 75, 46), H(75, 46, 70, 64, 66, 82), H(75, 46, 80, 64, 84, 82), L(75, 22, 75, 36, 75, 48)],
      db: [[75, 51]],
    },
    finish: {
      head: [79, 11],
      limbs: [L(79, 18, 79, 46), H(79, 46, 84, 64, 88, 82), H(79, 46, 74, 64, 70, 82), L(79, 22, 79, 36, 79, 48)],
      db: [[79, 51]],
    },
    captions: ["Step", "Step"],
  },
  "mp-row": {
    id: "mp-row",
    name: "Maxpro seated row",
    kind: "maxpro",
    tips: [
      "Sit tall facing the Maxpro, legs out in front with knees slightly bent.",
      "Pull the handles to your lower ribs, squeezing your shoulder blades together.",
      "Let your arms go straight again slowly. Don't lean back to help.",
    ],
    search: "maxpro fitness seated row",
    props: [{ rect: [98, 68, 16, 14] }],
    start: {
      head: [51, 39],
      limbs: [L(48, 76, 50, 46), L(48, 76, 72, 70, 94, 78), H(50, 49, 66, 53, 82, 57)],
      cables: [[82, 57, 100, 70]],
    },
    finish: {
      head: [51, 39],
      limbs: [L(48, 76, 50, 46), L(48, 76, 72, 70, 94, 78), H(50, 49, 38, 57, 54, 58)],
      cables: [[54, 58, 100, 70]],
    },
  },
  "mp-press": {
    id: "mp-press",
    name: "Maxpro chest press",
    kind: "maxpro",
    tips: [
      "Lie on the bench with the Maxpro underneath and a handle in each hand at chest level.",
      "Press straight up until your arms are straight over your chest.",
      "Lower slowly back to the start, keeping your feet flat on the floor.",
    ],
    search: "maxpro fitness chest press bench",
    props: [...flatBench, maxproUnderBench],
    start: {
      head: [36, 48],
      limbs: [L(44, 51, 88, 51), L(88, 51, 106, 50, 110, 82), H(56, 51, 48, 60, 56, 42)],
      cables: [[56, 42, 62, 68]],
    },
    finish: {
      head: [36, 48],
      limbs: [L(44, 51, 88, 51), L(88, 51, 106, 50, 110, 82), H(56, 51, 56, 37, 56, 23)],
      cables: [[56, 23, 62, 68]],
    },
    captions: ["Lowered", "Pressed"],
  },
  "mp-curl": {
    id: "mp-curl",
    name: "Maxpro curl",
    kind: "maxpro",
    tips: [
      "Stand (or sit on the bench) with the handles in your hands, palms up, elbows at your sides.",
      "Curl the handles up toward your shoulders without swinging.",
      "Lower slowly until your arms are straight.",
    ],
    search: "maxpro fitness bicep curl",
    props: [{ rect: [84, 74, 22, 8] }],
    start: {
      head: [75, 11],
      limbs: [L(75, 18, 75, 46), L(75, 46, 75, 64, 75, 82), H(75, 22, 75, 36, 79, 49)],
      cables: [[79, 49, 90, 74]],
    },
    finish: {
      head: [75, 11],
      limbs: [L(75, 18, 75, 46), L(75, 46, 75, 64, 75, 82), H(75, 22, 75, 36, 86, 26)],
      cables: [[86, 26, 90, 74]],
    },
  },
  "mp-triceps": {
    id: "mp-triceps",
    name: "Maxpro triceps extension",
    kind: "maxpro",
    tips: [
      "Face away from the Maxpro with the handle behind your head, elbows pointing up.",
      "Straighten your arms overhead, keeping your elbows close to your head.",
      "Bend your elbows slowly to lower the handle back behind your head.",
    ],
    search: "maxpro fitness overhead tricep extension",
    props: [{ rect: [40, 74, 18, 8] }],
    start: {
      head: [75, 11],
      limbs: [L(75, 18, 75, 46), L(75, 46, 75, 64, 75, 82), H(75, 22, 79, 6, 68, 14)],
      cables: [[68, 14, 50, 74]],
    },
    finish: {
      head: [75, 11],
      limbs: [L(75, 18, 75, 46), L(75, 46, 75, 64, 75, 82), H(75, 22, 78, 8, 80, -5)],
      cables: [[80, -5, 50, 74]],
    },
  },
  "mp-chop": {
    id: "mp-chop",
    name: "Maxpro woodchop",
    kind: "maxpro",
    tips: [
      "Stand side-on to the Maxpro, feet wide, holding the handle with both hands by your low knee.",
      "Pull it up and across your body to above the opposite shoulder, turning your chest.",
      "Return slowly. Do all reps, then switch sides.",
    ],
    search: "maxpro fitness woodchop",
    props: [{ rect: [28, 74, 18, 8] }],
    start: {
      head: [72, 15],
      limbs: [L(75, 48, 73, 22), L(75, 48, 78, 64, 76, 82), H(73, 25, 64, 42, 54, 58)],
      cables: [[54, 58, 42, 74]],
    },
    finish: {
      head: [75, 11],
      limbs: [L(75, 48, 75, 18), L(75, 48, 78, 64, 76, 82), H(75, 22, 88, 14, 100, 4)],
      cables: [[100, 4, 42, 74]],
    },
    captions: ["Low", "High"],
  },
  plank: {
    id: "plank",
    name: "Plank",
    kind: "hold",
    tips: [
      "Forearms on the floor, elbows under your shoulders.",
      "Make a straight line from head to heels (or to knees, the easier version). Squeeze your glutes.",
      "Breathe normally. Stop when your hips start to sag.",
    ],
    search: "how to do a plank correctly beginner",
    start: {
      head: [32, 63],
      limbs: [L(40, 67, 82, 74, 104, 82, 124, 76), L(40, 67, 40, 82, 24, 82)],
    },
    finish: {
      head: [32, 63],
      limbs: [H(40, 67, 82, 72, 126, 81), L(40, 67, 40, 82, 24, 82)],
    },
    captions: ["Easier: on knees", "Full plank"],
  },
  "side-plank": {
    id: "side-plank",
    name: "Side plank",
    kind: "hold",
    tips: [
      "Lie on your side with your elbow under your shoulder.",
      "Lift your hips so your body is a straight line (keep knees down for the easier version).",
      "Hold without letting your hips drop, then switch sides.",
    ],
    search: "how to do a side plank beginner",
    start: {
      head: [34, 58],
      limbs: [L(40, 64, 76, 72, 96, 82, 116, 80), L(42, 64, 42, 82), L(42, 64, 52, 48)],
    },
    finish: {
      head: [34, 58],
      limbs: [H(40, 64, 82, 72, 126, 81), L(42, 64, 42, 82), L(42, 64, 44, 38)],
    },
    captions: ["Easier: on knees", "Full side plank"],
  },
  "dead-bug": {
    id: "dead-bug",
    name: "Dead bug",
    kind: "body",
    tips: [
      "On your back, arms straight up, knees bent over your hips.",
      "Press your lower back into the floor the whole time.",
      "Slowly reach one arm back and the opposite leg out, then switch.",
    ],
    search: "how to do a dead bug exercise",
    start: {
      head: [22, 70],
      limbs: [L(30, 72, 82, 74), L(38, 73, 40, 34), L(82, 74, 84, 44, 112, 44)],
    },
    finish: {
      head: [22, 70],
      limbs: [L(30, 72, 82, 74), L(38, 73, 40, 34), H(36, 72, 6, 60), L(82, 74, 84, 44, 112, 44), H(82, 74, 142, 64)],
    },
    captions: ["Start", "Reach (switch sides)"],
  },
  "bird-dog": {
    id: "bird-dog",
    name: "Bird dog",
    kind: "body",
    tips: [
      "On hands and knees, hands under shoulders, knees under hips, back flat.",
      "Reach one arm forward and the opposite leg back until both are level with your body.",
      "Pause, return slowly, then switch sides. Don't let your hips twist.",
    ],
    search: "how to do a bird dog exercise",
    start: {
      head: [42, 47],
      limbs: [L(50, 52, 90, 52), L(52, 52, 52, 82), L(90, 52, 90, 82, 112, 82)],
    },
    finish: {
      head: [42, 47],
      limbs: [L(50, 52, 90, 52), L(52, 52, 52, 82), L(90, 52, 90, 82, 112, 82), H(50, 52, 30, 49, 12, 47), H(90, 52, 112, 51, 134, 50)],
    },
    captions: ["Start", "Reach (switch sides)"],
  },
  "glute-bridge": {
    id: "glute-bridge",
    name: "Glute bridge",
    kind: "body",
    tips: [
      "Lie on your back, knees bent, feet flat near your hips.",
      "Squeeze your glutes and push through your heels to lift your hips.",
      "Pause 1 second at the top, then lower slowly.",
    ],
    search: "how to do a glute bridge",
    start: {
      head: [22, 70],
      limbs: [L(30, 72, 80, 74, 104, 50, 120, 81), L(34, 73, 66, 77)],
    },
    finish: {
      head: [22, 70],
      limbs: [H(30, 72, 78, 54, 106, 44), L(106, 44, 120, 81), L(34, 73, 66, 77)],
    },
  },
  "push-up": {
    id: "push-up",
    name: "Push-up",
    kind: "body",
    tips: [
      "Hands a little wider than your shoulders, body in one straight line from head to heels.",
      "Lower your chest toward the floor, elbows angled back (not flared out).",
      "Push back up. Too hard? Do them with your knees down or hands on the bench.",
    ],
    search: "how to do a push up beginner",
    start: {
      head: [32, 51],
      limbs: [L(120, 82, 40, 56), H(40, 56, 40, 69, 40, 82)],
    },
    finish: {
      head: [31, 69],
      limbs: [L(120, 82, 40, 73), H(40, 73, 52, 67, 42, 82)],
    },
    captions: ["Up", "Down"],
  },
  "db-fly": {
    id: "db-fly",
    name: "DB chest fly",
    kind: "weights",
    tips: [
      "Lie on the flat bench with the dumbbells over your chest, palms facing each other, elbows slightly bent.",
      "Open your arms wide in a big arc until you feel a stretch across your chest.",
      "Squeeze your chest to bring them back together over you. Go light: this is a stretch move.",
    ],
    search: "how to do a dumbbell chest fly",
    props: flatBench,
    start: {
      head: [36, 48],
      limbs: [L(44, 51, 88, 51), L(88, 51, 106, 50, 110, 82), H(48, 51, 48, 37, 48, 23)],
      db: [[48, 21]],
    },
    finish: {
      head: [36, 48],
      limbs: [L(44, 51, 88, 51), L(88, 51, 106, 50, 110, 82), H(48, 51, 51, 60, 50, 68)],
      db: [[50, 70]],
    },
    captions: ["Together", "Open wide (arms out to the sides)"],
  },
  "db-overhead-triceps": {
    id: "db-overhead-triceps",
    name: "DB overhead triceps extension",
    kind: "weights",
    tips: [
      "Sit or stand tall holding one dumbbell with both hands above your head.",
      "Bend your elbows to lower it behind your head, elbows pointing up and close in.",
      "Straighten your arms to lift it back up. Only your forearms move.",
    ],
    search: "how to do a seated dumbbell overhead tricep extension",
    start: {
      head: [75, 11],
      limbs: [L(75, 18, 75, 46), L(75, 46, 75, 64, 75, 82), H(75, 22, 79, 6, 68, 14)],
      db: [[66, 16]],
    },
    finish: {
      head: [75, 11],
      limbs: [L(75, 18, 75, 46), L(75, 46, 75, 64, 75, 82), H(75, 22, 78, 8, 80, -3)],
      db: [[80, -5]],
    },
    captions: ["Behind head", "Arms straight"],
  },
  "db-curl": {
    id: "db-curl",
    name: "DB biceps curl",
    kind: "weights",
    tips: [
      "Stand tall, dumbbells at your sides, palms facing forward.",
      "Curl them up toward your shoulders, keeping your elbows pinned to your sides.",
      "Lower slowly all the way down. No swinging.",
    ],
    search: "how to do a dumbbell bicep curl",
    start: {
      head: [75, 11],
      limbs: [L(75, 18, 75, 46), L(75, 46, 75, 64, 75, 82), H(75, 22, 75, 36, 77, 50)],
      db: [[77, 52]],
    },
    finish: {
      head: [75, 11],
      limbs: [L(75, 18, 75, 46), L(75, 46, 75, 64, 75, 82), H(75, 22, 75, 36, 86, 26)],
      db: [[87, 24]],
    },
  },
  "hammer-curl": {
    id: "hammer-curl",
    name: "Hammer curl",
    kind: "weights",
    tips: [
      "Stand tall, dumbbells at your sides, palms facing your legs (like holding hammers).",
      "Curl them up with your palms still facing in, elbows at your sides.",
      "Lower slowly. Works the biceps and forearms.",
    ],
    search: "how to do a dumbbell hammer curl",
    start: {
      head: [75, 11],
      limbs: [L(75, 18, 75, 46), L(75, 46, 75, 64, 75, 82), H(75, 22, 75, 36, 77, 50)],
      db: [[77, 52]],
    },
    finish: {
      head: [75, 11],
      limbs: [L(75, 18, 75, 46), L(75, 46, 75, 64, 75, 82), H(75, 22, 75, 36, 86, 26)],
      db: [[87, 24]],
    },
  },
  "incline-row": {
    id: "incline-row",
    name: "Chest-supported DB row",
    kind: "weights",
    tips: [
      "Set the bench to a low incline and lie face down on it, a dumbbell in each hand hanging straight down.",
      "Pull both dumbbells up toward your lower ribs, squeezing your shoulder blades together.",
      "Lower slowly until your arms are straight. Your chest stays on the bench.",
    ],
    search: "how to do a chest supported dumbbell row incline bench",
    props: [{ line: [50, 64, 100, 32] }, { line: [70, 52, 70, 82] }],
    start: {
      head: [100, 25],
      limbs: [L(56, 57, 93, 33), L(56, 57, 42, 70, 36, 82), H(90, 36, 90, 52, 90, 66)],
      db: [[90, 69]],
    },
    finish: {
      head: [100, 25],
      limbs: [L(56, 57, 93, 33), L(56, 57, 42, 70, 36, 82), H(90, 36, 76, 34, 80, 48)],
      db: [[80, 50]],
    },
    captions: ["Arms hanging", "Pulled"],
  },
  "db-pullover": {
    id: "db-pullover",
    name: "DB pullover",
    kind: "weights",
    tips: [
      "Lie on the flat bench holding one dumbbell with both hands straight above your chest.",
      "Keeping a slight bend in your elbows, lower it back over your head until you feel a stretch.",
      "Pull it back up over your chest using your back and chest. Go light at first.",
    ],
    search: "how to do a dumbbell pullover on a bench",
    props: flatBench,
    start: {
      head: [36, 48],
      limbs: [L(44, 51, 88, 51), L(88, 51, 106, 50, 110, 82), H(48, 51, 48, 37, 48, 23)],
      db: [[48, 21]],
    },
    finish: {
      head: [36, 48],
      limbs: [L(44, 51, 88, 51), L(88, 51, 106, 50, 110, 82), H(48, 51, 34, 40, 20, 44)],
      db: [[18, 45]],
    },
    captions: ["Over chest", "Over your head"],
  },
  "lateral-raise": {
    id: "lateral-raise",
    name: "Lateral raise",
    kind: "weights",
    tips: [
      "Stand tall, light dumbbells at your sides, elbows slightly bent.",
      "Raise your arms out to the sides until they're level with your shoulders.",
      "Lower slowly. Keep your shoulders down, away from your ears.",
    ],
    search: "how to do a dumbbell lateral raise",
    start: {
      head: [75, 11],
      limbs: [L(75, 18, 75, 46), L(75, 46, 68, 64, 66, 82), L(75, 46, 82, 64, 84, 82), H(75, 22, 68, 36, 66, 48), H(75, 22, 82, 36, 84, 48)],
      db: [[66, 50], [84, 50]],
    },
    finish: {
      head: [75, 11],
      limbs: [L(75, 18, 75, 46), L(75, 46, 68, 64, 66, 82), L(75, 46, 82, 64, 84, 82), H(75, 22, 90, 22, 104, 25), H(75, 22, 60, 22, 46, 25)],
      db: [[106, 25], [44, 25]],
    },
    captions: ["Start (front view)", "To shoulder height"],
  },
  "reverse-fly": {
    id: "reverse-fly",
    name: "Bent-over reverse fly",
    kind: "weights",
    tips: [
      "Hold light dumbbells, bend your knees a little and hinge forward until your back is nearly level, flat.",
      "Lift your arms out to the sides (elbows soft), squeezing your shoulder blades together.",
      "Lower slowly. Works your upper back and the backs of your shoulders.",
    ],
    search: "how to do a bent over dumbbell reverse fly",
    start: {
      head: [105, 33],
      limbs: [L(68, 46, 72, 64, 68, 82), L(68, 46, 98, 36), H(95, 37, 95, 52, 95, 64)],
      db: [[95, 67]],
    },
    finish: {
      head: [105, 33],
      limbs: [L(68, 46, 72, 64, 68, 82), L(68, 46, 98, 36), H(95, 37, 90, 34, 84, 36)],
      db: [[82, 36]],
    },
    captions: ["Arms hanging", "Out to the sides"],
  },
  "calf-raise": {
    id: "calf-raise",
    name: "Calf raise",
    kind: "body",
    tips: [
      "Stand tall, feet hip-width apart. Hold the bench or a wall for balance.",
      "Rise up onto your toes as high as you can and pause for a second.",
      "Lower slowly. Hold dumbbells at your sides once it gets easy.",
    ],
    search: "how to do a standing calf raise",
    start: {
      head: [75, 11],
      limbs: [L(75, 18, 75, 46), L(75, 46, 75, 64, 75, 80), L(72, 82, 86, 82), L(75, 22, 75, 36, 76, 50)],
    },
    finish: {
      head: [75, 5],
      limbs: [L(75, 12, 75, 40), H(75, 40, 75, 58, 76, 75), H(76, 75, 86, 82), L(75, 16, 75, 30, 76, 44)],
    },
    captions: ["Heels down", "On your toes"],
  },
};

export const youtubeSearch = (query: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;

// ---- Muscles, for the plan's rotation and for Swap -----------------------------

export type Area = "cardio" | "chest" | "triceps" | "back" | "biceps" | "legs" | "glutes" | "shoulders" | "core";

export const AREA: Record<MoveId, Area> = {
  row: "cardio",
  bike: "cardio",
  "goblet-squat": "legs",
  "db-rdl": "glutes",
  "db-bench": "chest",
  "db-incline": "chest",
  "db-row": "back",
  "db-press": "shoulders",
  lunge: "legs",
  "split-squat": "legs",
  "hip-thrust": "glutes",
  carry: "core",
  "mp-row": "back",
  "mp-press": "chest",
  "mp-curl": "biceps",
  "mp-triceps": "triceps",
  "mp-chop": "core",
  plank: "core",
  "side-plank": "core",
  "dead-bug": "core",
  "bird-dog": "core",
  "glute-bridge": "glutes",
  "push-up": "chest",
  "db-fly": "chest",
  "db-overhead-triceps": "triceps",
  "db-curl": "biceps",
  "hammer-curl": "biceps",
  "incline-row": "back",
  "db-pullover": "back",
  "lateral-raise": "shoulders",
  "reverse-fly": "back",
  "calf-raise": "legs",
};

/** The four muscle groups the plan rotates through (workout 3 onward). */
export type Focus = "back" | "chest" | "legs" | "shoulders";

export const FOCUS: Record<Focus, { label: string; areas: Area[] }> = {
  back: { label: "Back & biceps", areas: ["back", "biceps"] },
  chest: { label: "Chest & triceps", areas: ["chest", "triceps"] },
  legs: { label: "Legs & glutes", areas: ["legs", "glutes"] },
  shoulders: { label: "Shoulders & core", areas: ["shoulders", "core"] },
};

const focusOfArea = (a: Area): Focus | null => (Object.keys(FOCUS) as Focus[]).find((f) => FOCUS[f].areas.includes(a)) ?? null;

/** Moves to swap in: same muscle first, then the rest of the same group (row <-> bike for cardio). */
export function swapOptions(id: MoveId): MoveId[] {
  const area = AREA[id];
  const all = Object.keys(MOVES) as MoveId[];
  if (area === "cardio") return all.filter((m) => m !== id && AREA[m] === "cardio");
  const focus = focusOfArea(area);
  const same = all.filter((m) => m !== id && AREA[m] === area);
  const group = focus ? all.filter((m) => m !== id && AREA[m] !== area && FOCUS[focus].areas.includes(AREA[m])) : [];
  return [...same, ...group];
}
