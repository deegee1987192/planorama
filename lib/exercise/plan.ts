// The 50-workout plan (docs/EXERCISE_PLAN.md), as data. Workouts repeat on purpose so that
// "Last time" and "Best" have something to compare with: each part carries a `key`, and parts
// with the same key are compared (e.g. every Goblet squat, or every 10-minute row check-in).

import { FOCUS, MOVES, type Focus, type MoveId, type MoveKind } from "./moves";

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
  /** The muscle group it works (workout 3 onward). */
  focus?: Focus;
  parts: Part[];
}

export const PHASES: Record<Workout["phase"], { name: string; range: [number, number]; about: string }> = {
  1: { name: "Start the habit", range: [1, 12], about: "Easy cardio, then one muscle group, light weights while you learn the moves." },
  2: { name: "Build the engine", range: [13, 24], about: "Longer steady cardio, first intervals, 3 sets per move." },
  3: { name: "Get stronger", range: [25, 37], about: "Interval cardio and supersets: two moves back to back." },
  4: { name: "Push your heart", range: [38, 50], about: "Longer hard intervals and heavier lifts (4 sets of 8)." },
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

// Workouts 1 and 2: full body (already done when the plan moved to a muscle rotation).
const fullBody1 = checkIn(1, [lift("goblet-squat", 1, 10, "learn it, light"), lift("db-bench", 1, 10, "learn it, light"), lift("mp-row", 1, 10, "learn it, light"), lift("glute-bridge", 1, 10)]);
const fullBody2: W = {
  name: "Row & Press",
  parts: [cardio("row", 8, "easy"), lift("db-bench", 2, 10), lift("mp-row", 2, 12), lift("glute-bridge", 2, 12), lift("dead-bug", 2, "6/side")],
};

// ---- Workout 3 onward: cardio first, then one muscle group --------------------
// The groups rotate Back -> Chest -> Legs -> Shoulders, so no muscle group comes up in
// two workouts in a row. Check-ins and cardio videos don't use a group, so the rotation
// just carries on after them.

const ROTATION: Focus[] = ["back", "chest", "legs", "shoulders"];

/** Two versions of each group, used in turn, so Last time / Best have something to compare with. */
function groupMoves(focus: Focus, variant: number, phase: Workout["phase"]): MoveId[] {
  const late = phase >= 3;
  switch (focus) {
    case "back":
      return variant === 0 ? ["db-row", "db-pullover", "db-curl", "reverse-fly"] : ["incline-row", "mp-row", "mp-curl", "hammer-curl"];
    case "chest":
      return variant === 0 ? ["db-bench", "db-fly", "mp-triceps", "push-up"] : ["db-incline", "mp-press", "db-overhead-triceps", "push-up"];
    case "legs":
      return variant === 0
        ? ["goblet-squat", "db-rdl", late ? "hip-thrust" : "glute-bridge", "calf-raise"]
        : [late ? "split-squat" : "lunge", "db-rdl", "hip-thrust", "calf-raise"];
    case "shoulders":
      return variant === 0 ? ["db-press", "lateral-raise", "dead-bug", "plank"] : ["db-press", "lateral-raise", ...(late ? (["carry"] as MoveId[]) : []), "mp-chop", "side-plank"];
  }
}

/** Small or stretchy moves: kept light, 12 reps, at most 3 sets. */
const LIGHT: MoveId[] = ["lateral-raise", "reverse-fly", "db-fly", "db-pullover"];

const PER_SIDE: MoveId[] = ["db-row", "lunge", "split-squat", "dead-bug", "bird-dog", "mp-chop"];

/** Sets and reps for a move: lighter and fewer early on, heavier and more later. */
function liftFor(move: MoveId, index: number, phase: Workout["phase"], step: number, group?: string, rounds?: number): Part {
  const kind = MOVES[move].kind;
  const early = step < 4; // first few strength days of a phase
  if (kind === "hold") {
    const secs = move === "carry" ? 40 : [0, 20, 30, 35, 40][phase] + (early ? 0 : 5);
    return hold(move, phase === 1 && early ? 2 : 3, secs, move === "side-plank");
  }
  let sets = phase === 1 ? (early ? 2 : 3) : phase === 4 && index < 2 ? 4 : phase === 3 && !early ? 4 : 3;
  let reps: number;
  if (move === "calf-raise") reps = 15;
  else if (LIGHT.includes(move)) reps = 12;
  else if (move === "dead-bug" || move === "bird-dog") reps = [0, 6, 8, 10, 10][phase];
  else if (move === "push-up") reps = [0, 8, 10, 12, 12][phase];
  else if (phase === 4 && index < 2) reps = 8;
  else if (phase === 1) reps = early ? 12 : 10;
  else reps = 10;
  if (move === "mp-chop" || LIGHT.includes(move)) sets = Math.min(sets, 3);
  if (group && rounds) sets = rounds; // moves in a superset share its rounds
  const r = PER_SIDE.includes(move) ? `${reps}/side` : reps;
  const extra = kind === "weights" && phase >= 2 && !early ? "go up in weight if the last set felt easy" : undefined;
  return lift(move, sets, r, extra, group);
}

/** The cardio that opens a workout. `step` counts this phase's strength days, from 0. */
function cardioFor(phase: Workout["phase"], step: number): Part {
  const machine: "row" | "bike" = step % 2 === 0 ? "row" : "bike";
  const name = MOVES[machine].name;
  switch (phase) {
    case 1:
      return cardio(machine, Math.min(14, 8 + step), step < 4 ? "easy" : "steady");
    case 2:
      if (step % 3 === 2) {
        const n = 5 + Math.min(2, Math.floor(step / 3));
        return cardio(machine, 5 + n * 2, intervals(n, "1 min"), { title: `${name} intervals` });
      }
      return cardio(machine, Math.min(20, 15 + step), "steady");
    case 3:
      if (step % 2 === 0) {
        const n = 6 + Math.min(2, Math.floor(step / 3));
        return cardio(machine, 5 + n * 2, intervals(n, "1 min"), { title: `${name} intervals` });
      }
      return cardio(machine, Math.min(25, 20 + step), "steady", { title: `Long ${name.toLowerCase()} ${Math.min(25, 20 + step)} min` });
    case 4:
      if (machine === "row") {
        const pyramid = step < 4 ? "1-2-3-2-1" : "1-2-3-3-2-1";
        const hard = step < 4 ? 9 : 12;
        return cardio("row", 5 + hard * 2, `5 min easy, then ${pyramid} min hard, same time easy between`, { title: "Row pyramid", key: `row-pyramid-${pyramid}` });
      }
      {
        const n = step < 4 ? 3 : 4;
        return cardio("bike", 5 + n * 7, `5 min easy, then ${n} × (4 min hard / 3 min easy)`, { title: `Bike ${n}×4 intervals`, key: `bike-${n}x4` });
      }
  }
}

function strengthWorkout(focus: Focus, variant: number, phase: Workout["phase"], step: number): W {
  const c = cardioFor(phase, step);
  const moves = groupMoves(focus, variant, phase);
  const rounds = phase === 1 || step < 4 ? 3 : 4;
  // Phase 3+: pair the moves (not holds) into supersets; an odd one out stays on its own.
  const pairable = moves.filter((m) => MOVES[m].kind !== "hold");
  const lifts = moves.map((m, i) => {
    const at = pairable.indexOf(m);
    const paired = phase >= 3 && at >= 0 && at < pairable.length - (pairable.length % 2);
    return liftFor(m, i, phase, step, paired ? `Superset ${Math.floor(at / 2) + 1} · ${rounds} rounds` : undefined, rounds);
  });
  const cardioName = c.title.replace(/ \d+ min$/, "");
  return { name: `${cardioName} + ${FOCUS[focus].label}`, focus, parts: [c, ...lifts] };
}

const neutralCheckIn = (n: number): W => ({ ...checkIn(n, []), name: `Check-in #${n}` });

type Slot =
  | { t: "checkin"; n: number }
  | { t: "cardio-video"; focus: string; level: string; length: string; minutes: number }
  | { t: "group-video"; level: string; length: string; minutes: number }
  | { t: "strength" };

/** What each workout from 3 to 50 is. */
const SLOTS: Record<number, Slot> = {
  5: { t: "cardio-video", focus: "Low-impact cardio", level: "Beginner", length: "20 min", minutes: 20 },
  9: { t: "group-video", level: "Beginner", length: "20 min", minutes: 20 },
  13: { t: "checkin", n: 2 },
  17: { t: "cardio-video", focus: "HIIT", level: "Beginner", length: "15–20 min", minutes: 20 },
  21: { t: "group-video", level: "Beginner", length: "20 min", minutes: 20 },
  25: { t: "checkin", n: 3 },
  29: { t: "cardio-video", focus: "HIIT", level: "Intermediate", length: "20 min", minutes: 20 },
  33: { t: "group-video", level: "Intermediate", length: "25 min", minutes: 25 },
  37: { t: "group-video", level: "Intermediate", length: "20 min", minutes: 20 },
  38: { t: "checkin", n: 4 },
  42: { t: "cardio-video", focus: "HIIT", level: "Intermediate", length: "25–30 min", minutes: 30 },
  46: { t: "group-video", level: "Intermediate", length: "25 min", minutes: 25 },
};

function buildRest(): W[] {
  const out: W[] = [];
  let turn = 0;
  const seen: Record<Focus, number> = { back: 0, chest: 0, legs: 0, shoulders: 0 };
  const stepInPhase: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (let no = 3; no <= 49; no++) {
    const phase = phaseOf(no);
    const slot = SLOTS[no] ?? { t: "strength" };
    if (slot.t === "checkin") out.push(neutralCheckIn(slot.n));
    else if (slot.t === "cardio-video") out.push(videoW(slot.focus, slot.level, slot.length, slot.minutes));
    else {
      const focus = ROTATION[turn++ % ROTATION.length];
      if (slot.t === "group-video") out.push({ ...videoW(FOCUS[focus].label, slot.level, slot.length, slot.minutes), focus });
      else out.push(strengthWorkout(focus, seen[focus]++ % 2, phase, stepInPhase[phase]++));
    }
  }
  out.push({ name: "Final check-in #5", checkIn: true, minutes: 20, parts: [rowCheckIn(), cardio("bike", 5, "easy"), stretch()] });
  return out;
}

const LIST: W[] = [fullBody1, fullBody2, ...buildRest()];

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

/** The part with another move swapped in: same sets, reps (or seconds) carried over. */
export function swapPart(part: Part, move: MoveId): Part {
  const m = MOVES[move];
  const from = part.move;
  if (!from || from === move) return part;
  const sets = part.sets ?? 1;
  if (m.kind === "cardio") {
    return {
      ...part,
      move,
      title: part.title.replace(new RegExp(MOVES[from].name, "i"), (t) => (t[0] === t[0].toUpperCase() ? m.name : m.name.toLowerCase())),
      key: part.key.replace(/^(row|bike)/, move),
    };
  }
  if (m.kind === "hold") {
    const secs = part.secs ?? 30;
    return { ...part, kind: "hold", move, title: m.name, key: move, secs, reps: undefined, detail: `${sets} × ${secs} s` };
  }
  const n = part.reps?.match(/\d+/)?.[0] ?? "10";
  const reps = PER_SIDE.includes(move) ? `${n}/side` : n;
  return { ...part, kind: m.kind, move, title: m.name, key: move, reps, secs: undefined, detail: `${sets} × ${reps}` };
}
