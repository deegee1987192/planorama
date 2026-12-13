// The 50-workout plan (docs/EXERCISE_PLAN.md), as data. Workouts repeat on purpose so that
// "Last time" and "Best" have something to compare with: each part carries a `key`, and parts
// with the same key are compared (e.g. every Goblet squat, or every 10-minute row check-in).

import { MOVES, type MoveId, type MoveKind } from "./moves";

export type PartKind = MoveKind | "circuit" | "video" | "note";

export interface CircuitItem {
  move?: MoveId;
  text: string;
}

export interface Part {
  kind: PartKind;
  move?: MoveId;
  title: string;
  detail: string;
  /** Parts with the same key are compared for Last time / Best. */
  key: string;
  sets?: number;
  /** Target reps per set, e.g. "10" or "8/side". */
  reps?: string;
  /** Target seconds per set (holds). */
  secs?: number;
  /** Target minutes (cardio). */
  minutes?: number;
  /** Shown above parts done back to back, e.g. "Superset 1 · 3 rounds". */
  group?: string;
  circuit?: CircuitItem[];
  video?: { focus: string; level: string; length: string; query: string };
}

export interface Workout {
  no: number;
  name: string;
  phase: 1 | 2 | 3 | 4;
  /** Rough length including warm-up and cool-down. */
  minutes: number;
  checkIn?: boolean;
  video?: boolean;
  parts: Part[];
}

export const PHASES: Record<Workout["phase"], { name: string; range: [number, number]; about: string }> = {
  1: { name: "Start the habit", range: [1, 12], about: "Easy cardio, 2 sets, light weights while you learn the moves." },
  2: { name: "Build the engine", range: [13, 24], about: "Longer steady cardio, first intervals, 3 sets." },
  3: { name: "Get stronger", range: [25, 37], about: "Supersets and a timed circuit to beat." },
  4: { name: "Push your heart", range: [38, 50], about: "Longer hard intervals and heavier lifts." },
};

export const WARM_UP = "Warm-up (~4 min): easy row or bike, then 5 bodyweight squats and 10 arm circles.";
export const COOL_DOWN = "Cool-down (~3 min): easy pedal or row, then stretch hips, hamstrings, chest and shoulders.";

export const FEELINGS = ["Rough", "Meh", "OK", "Good", "Great"] as const;

// ---- Part builders ------------------------------------------------------------

function cardio(move: "row" | "bike", minutes: number, detail: string, opts: { title?: string; key?: string } = {}): Part {
  return { kind: "cardio", move, title: opts.title ?? `${MOVES[move].name} ${minutes} min`, detail, key: opts.key ?? move, minutes };
}

function lift(move: MoveId, sets: number, reps: string | number, extra?: string, group?: string): Part {
  return {
    kind: MOVES[move].kind,
    move,
    title: MOVES[move].name,
    detail: `${sets} × ${reps}${extra ? ` · ${extra}` : ""}`,
    key: move,
    sets,
    reps: String(reps),
    group,
  };
}

function hold(move: MoveId, sets: number, secs: number, eachSide = false): Part {
  return { kind: "hold", move, title: MOVES[move].name, detail: `${sets} × ${secs} s${eachSide ? " each side" : ""}`, key: move, sets, secs };
}

function note(title: string, detail: string): Part {
  return { kind: "note", title, detail, key: `note:${title}` };
}

function circuit(title: string, key: string, rounds: number, items: CircuitItem[]): Part {
  return { kind: "circuit", title, detail: `${rounds} rounds · 90 s rest between rounds · record your total time`, key, sets: rounds, circuit: items };
}

const rowCheckIn = () => cardio("row", 10, "steady: same effort every check-in", { title: "Row check-in: 10 min", key: "row-checkin" });
const stretch = () => note("Long stretch", "5 minutes: hips, hamstrings, chest, shoulders.");
const intervals = (n: number, hard: string) => `5 min easy, then ${n} × (${hard} hard / 1 min easy)`;

// ---- Workout templates --------------------------------------------------------

type W = Omit<Workout, "no" | "phase" | "minutes"> & { minutes?: number };

const checkIn = (n: number, extra: Part[]): W => ({ name: `Check-in #${n}`, checkIn: true, minutes: 20, parts: [rowCheckIn(), cardio("bike", 5, "easy"), ...extra, stretch()] });

const videoW = (focus: string, level: string, length: string, minutes: number): W => ({
  name: `Video: ${focus}`,
  video: true,
  minutes,
  parts: [
    {
      kind: "video",
      title: `${focus} video`,
      detail: `${level} · ${length}`,
      key: `video:${focus}`,
      minutes,
      video: { focus, level, length, query: `${length.replace("–", "-")} ${level.toLowerCase()} ${focus.toLowerCase()} workout` },
    },
  ],
});

// Phase 1
const p1A = (row: number, effort: string, sets: number, r: number, rMp: number, rBridge: number, rBug: number): W => ({
  name: "Row & Press",
  parts: [cardio("row", row, effort), lift("db-bench", sets, r), lift("mp-row", sets, rMp), lift("glute-bridge", sets, rBridge), lift("dead-bug", sets, `${rBug}/side`)],
});
const p1B = (bike: number, effort: string, sets: number, r: number, plank: number, extra?: string): W => ({
  name: "Bike & Squat",
  parts: [cardio("bike", bike, effort), lift("goblet-squat", sets, r, extra), lift("db-row", sets, `${r}/side`, extra), lift("db-press", sets, r, extra), hold("plank", sets, plank)],
});
const p1C = (each: number, effort: string, sets: number, r: number, rMp: number, extra?: string): W => ({
  name: "Mix & Hinge",
  parts: [cardio("row", each, effort), cardio("bike", each, effort), lift("db-rdl", sets, r, extra), lift("mp-press", sets, rMp), lift("mp-curl", sets, rMp), lift("bird-dog", sets, "6/side")],
});

// Phase 2
const p2A = (row: number, lungeSets: number, extra?: string): W => ({
  name: "Row & Incline",
  parts: [cardio("row", row, "steady"), lift("db-incline", 3, 10, extra), lift("mp-row", 3, 12), lift("lunge", lungeSets, "8/side"), lift("dead-bug", 3, "8/side")],
});
const p2B = (n: number, r: number, extra?: string): W => ({
  name: "Bike Intervals & Squat",
  parts: [
    cardio("bike", 5 + n * 2, intervals(n, "1 min"), { title: "Bike intervals" }),
    lift("goblet-squat", 3, r, extra),
    lift("db-row", 3, `${r}/side`, extra),
    lift("db-press", 3, r, extra),
    hold("side-plank", 2, 20, true),
  ],
});
const p2C = (each: number, r: number, extra?: string): W => ({
  name: "Mix & Hinge 2",
  parts: [cardio("row", each, "steady"), cardio("bike", each, "steady"), lift("db-rdl", 3, r, extra), lift("db-bench", 3, r, extra), lift("mp-triceps", 2, 12), lift("mp-curl", 2, 12), hold("plank", 3, 30)],
});

// Phase 3
const p3A = (n: number, rounds: number, extra?: string): W => {
  const s1 = `Superset 1 · ${rounds} rounds`;
  const s2 = `Superset 2 · ${rounds} rounds`;
  return {
    name: "Row Intervals & Supersets",
    parts: [
      cardio("row", 5 + n * 2, intervals(n, "1 min"), { title: "Row intervals" }),
      lift("db-bench", rounds, 10, extra, s1),
      lift("mp-row", rounds, 10, undefined, s1),
      lift("split-squat", rounds, "8/side", extra, s2),
      lift("dead-bug", rounds, "8/side", undefined, s2),
    ],
  };
};
const p3B = (bike: number, sets: number, extra?: string): W => ({
  name: "Long Bike & Legs",
  parts: [cardio("bike", bike, "steady"), lift("goblet-squat", sets, 12, extra), lift("db-rdl", sets, 10, extra), lift("hip-thrust", sets, 10, extra), lift("mp-chop", 2, "10/side")],
});
const p3C = (rounds: number, beat?: number): W => ({
  name: "Timed Circuit",
  minutes: 30,
  parts: [
    circuit(beat ? `Timed circuit: beat #${beat}` : "Timed circuit", "circuit-1", rounds, [
      { move: "row", text: "Row 0.15 mi hard" },
      { move: "goblet-squat", text: "Goblet squat × 10" },
      { move: "db-incline", text: "Incline DB press × 10" },
      { move: "db-row", text: "One-arm DB row × 10/side" },
      { move: "plank", text: "Plank 30 s" },
    ]),
  ],
});

// Phase 4
const p4A = (pyramid: string, hardMin: number, extra?: string): W => ({
  name: "Row Pyramid",
  parts: [
    cardio("row", 5 + hardMin * 2, `5 min easy, then ${pyramid} min hard, same time easy between`, { title: "Row pyramid", key: `row-pyramid-${pyramid}` }),
    lift("db-incline", 4, 8, extra, "Superset · 4 rounds"),
    lift("mp-row", 4, 10, undefined, "Superset · 4 rounds"),
    lift("split-squat", 3, "10/side", extra),
    hold("side-plank", 3, 25, true),
  ],
});
const p4B = (n: number, extra?: string): W => ({
  name: `Bike ${n}×4`,
  parts: [
    cardio("bike", 5 + n * 7, `5 min easy, then ${n} × (4 min hard / 3 min easy)`, { title: `Bike ${n}×4 intervals`, key: `bike-${n}x4` }),
    lift("goblet-squat", 3, 10, extra),
    lift("db-rdl", 3, 10, extra),
    lift("db-press", 3, 10, extra),
  ],
});
const p4C = (rounds: number, beat?: number): W => ({
  name: "Big Circuit",
  minutes: 35,
  parts: [
    circuit(beat ? `Big circuit: beat #${beat}` : "Big circuit", "circuit-2", rounds, [
      { move: "row", text: "Row 0.15 mi hard" },
      { move: "goblet-squat", text: "Goblet squat × 12" },
      { move: "db-bench", text: "DB bench press × 10" },
      { move: "db-row", text: "One-arm DB row × 10/side" },
      { move: "carry", text: "Farmer carry 40 s" },
      { move: "plank", text: "Plank 40 s" },
    ]),
  ],
});

const heavier = "go up in weight";

const LIST: W[] = [
  // Phase 1: 1–12
  checkIn(1, [lift("goblet-squat", 1, 10, "learn it, light"), lift("db-bench", 1, 10, "learn it, light"), lift("mp-row", 1, 10, "learn it, light"), lift("glute-bridge", 1, 10)]),
  p1A(8, "easy", 2, 10, 12, 12, 6),
  p1B(10, "easy", 2, 10, 20),
  p1C(5, "easy", 2, 10, 12),
  videoW("Full body", "Beginner", "15–20 min", 20),
  p1A(10, "easy", 2, 12, 12, 12, 8),
  p1B(12, "easy", 2, 12, 25),
  p1C(6, "easy", 2, 12, 12),
  videoW("Low-impact cardio", "Beginner", "20 min", 20),
  p1A(12, "steady", 3, 10, 10, 12, 6),
  p1B(14, "steady", 3, 10, 25, heavier),
  p1C(7, "steady", 3, 10, 10, heavier),
  // Phase 2: 13–24
  checkIn(2, [lift("dead-bug", 2, "8/side"), hold("plank", 2, 30)]),
  p2A(15, 2),
  p2B(5, 10),
  p2C(8, 10),
  videoW("Legs", "Beginner", "20 min", 20),
  p2A(17, 3),
  p2B(6, 12),
  p2C(9, 12),
  videoW("HIIT", "Beginner", "15–20 min", 20),
  p2A(20, 3, heavier),
  p2B(7, 10, heavier),
  p2C(10, 10, heavier),
  // Phase 3: 25–37
  checkIn(3, [hold("side-plank", 2, 25, true), lift("bird-dog", 2, "8/side")]),
  p3A(6, 3),
  p3B(20, 3),
  p3C(3),
  videoW("HIIT", "Intermediate", "20 min", 20),
  p3A(7, 3, heavier),
  p3B(22, 3, heavier),
  p3C(3, 28),
  videoW("Legs & glutes", "Intermediate", "25 min", 25),
  p3A(8, 4),
  p3B(25, 4),
  p3C(4),
  videoW("Core & abs", "Intermediate", "15 min", 15),
  // Phase 4: 38–50
  checkIn(4, [hold("plank", 2, 40), lift("bird-dog", 2, "10/side")]),
  p4A("1-2-3-2-1", 9),
  p4B(3),
  p4C(4),
  videoW("HIIT", "Intermediate", "25–30 min", 30),
  p4A("1-2-3-2-1", 9, heavier),
  p4B(4, heavier),
  p4C(4, 41),
  videoW("Arms & upper body", "Intermediate", "25 min", 25),
  p4A("1-2-3-3-2-1", 12),
  p4B(4, heavier),
  p4C(5),
  { name: "Final check-in #5", checkIn: true, minutes: 20, parts: [rowCheckIn(), cardio("bike", 5, "easy"), stretch()] },
];

const DEFAULT_MINUTES: Record<Workout["phase"], number> = { 1: 25, 2: 35, 3: 40, 4: 45 };

function phaseOf(no: number): Workout["phase"] {
  if (no <= 12) return 1;
  if (no <= 24) return 2;
  if (no <= 37) return 3;
  return 4;
}

export const WORKOUTS: Workout[] = LIST.map((w, i) => {
  const no = i + 1;
  const phase = phaseOf(no);
  return { ...w, no, phase, minutes: w.minutes ?? DEFAULT_MINUTES[phase] };
});

export const PLAN_SIZE = WORKOUTS.length;

export const workoutByNo = (no: number): Workout | undefined => WORKOUTS[no - 1];

/** "Row + bike · dumbbells · Maxpro" */
export function equipmentSummary(w: Workout): string {
  if (w.video) return "YouTube video";
  const kinds = new Set<string>();
  for (const p of w.parts) {
    const moves = p.circuit ? p.circuit.map((c) => c.move) : [p.move];
    for (const m of moves) {
      if (!m) continue;
      const k = MOVES[m].kind;
      if (m === "row") kinds.add("row");
      else if (m === "bike") kinds.add("bike");
      else if (k === "weights" || m === "carry") kinds.add("dumbbells");
      else if (k === "maxpro") kinds.add("Maxpro");
    }
  }
  const cardioBits = ["row", "bike"].filter((k) => kinds.has(k));
  const rest = ["dumbbells", "Maxpro"].filter((k) => kinds.has(k));
  const out: string[] = [];
  if (cardioBits.length) out.push(cardioBits.join(" + ").replace(/^./, (c) => c.toUpperCase()));
  out.push(...rest);
  if (w.parts.some((p) => p.kind === "circuit")) out.unshift("Circuit");
  return out.join(" · ");
}
