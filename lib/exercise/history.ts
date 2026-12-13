// "Last time" and "Best" for a part of a workout, from your finished workouts.

import type { ExerciseLog, ExercisePartEntry, ExerciseSet } from "@/lib/types";
import type { Part } from "./plan";

export interface PastEntry {
  log: ExerciseLog;
  entry: ExercisePartEntry;
}

const filled = (n: number | null | undefined): n is number => n != null && !Number.isNaN(n) && n > 0;
const setsWithData = (sets: ExerciseSet[] | undefined) => (sets ?? []).filter((s) => filled(s.w) || filled(s.r));

export function hasData(e: ExercisePartEntry | undefined): boolean {
  if (!e) return false;
  return (
    filled(e.miles) ||
    filled(e.cal) ||
    filled(e.minutes) ||
    filled(e.time) ||
    setsWithData(e.sets).length > 0 ||
    (e.secs ?? []).some(filled) ||
    !!e.link?.trim()
  );
}

/** Finished workouts' entries with this key, newest first (leaving out the workout being edited). */
export function pastEntries(logs: ExerciseLog[], key: string, excludeLogId?: string): PastEntry[] {
  const out: PastEntry[] = [];
  for (const log of logs) {
    if (log.status !== "done" || log.id === excludeLogId) continue;
    for (const entry of Object.values(log.entries ?? {})) {
      if (entry.k === key && hasData(entry)) out.push({ log, entry });
    }
  }
  return out.sort((a, b) => b.log.date.localeCompare(a.log.date) || b.log.created_at.localeCompare(a.log.created_at));
}

export const round = (n: number, places = 2) => String(Math.round(n * 10 ** places) / 10 ** places);

export function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function formatSets(sets: ExerciseSet[], unit: string): string {
  const real = setsWithData(sets);
  if (!real.length) return "";
  const weights = new Set(real.map((s) => s.w ?? 0));
  const reps = (s: ExerciseSet) => (filled(s.r) ? String(s.r) : "?");
  if (!real.some((s) => filled(s.w))) return `${real.map(reps).join(", ")} reps`;
  if (weights.size === 1) {
    const w = real[0].w ?? 0;
    return `${unit === "dial" ? `dial ${w}` : `${w} lb`} × ${real.map(reps).join(", ")}`;
  }
  return real.map((s) => `${s.w ?? 0}×${reps(s)}`).join(", ") + (unit === "dial" ? " (dial)" : " lb");
}

/** One line describing an entry, e.g. "0.66 mi · 58 cal" or "30 lb × 10, 10, 9". */
export function describeEntry(e: ExercisePartEntry): string {
  switch (e.kind) {
    case "cardio": {
      const bits = [filled(e.miles) ? `${round(e.miles)} mi` : "", filled(e.cal) ? `${round(e.cal, 0)} cal` : ""].filter(Boolean);
      const mins = filled(e.minutes) ? `${round(e.minutes, 1)} min` : "";
      return [mins, ...bits].filter(Boolean).join(" · ");
    }
    case "weights":
      return formatSets(e.sets ?? [], "lb");
    case "maxpro":
      return formatSets(e.sets ?? [], "dial");
    case "body":
      return formatSets(e.sets ?? [], "");
    case "hold":
      return (e.secs ?? []).filter(filled).map((s) => `${s} s`).join(", ");
    case "circuit":
      return filled(e.time) ? formatClock(e.time) : "";
    case "video":
      return e.link?.trim() ?? "";
    default:
      return "";
  }
}

export interface Comparison {
  last?: { no: number; date: string; text: string; detail: string };
  best?: string;
}

/** Last time and best for this part. */
export function compare(part: Part, logs: ExerciseLog[], excludeLogId?: string): Comparison {
  const past = pastEntries(logs, part.key, excludeLogId);
  if (!past.length) return {};
  const lastOne = past[0];
  const out: Comparison = {
    last: { no: lastOne.log.workout_no, date: lastOne.log.date, text: describeEntry(lastOne.entry), detail: lastOne.entry.d },
  };

  if (part.kind === "cardio") {
    // Best distance at the same length and effort.
    const same = past.filter((p) => p.entry.d === part.detail && filled(p.entry.miles) && (p.entry.minutes == null || p.entry.minutes === part.minutes));
    const best = same.reduce<number>((m, p) => Math.max(m, p.entry.miles ?? 0), 0);
    if (best > 0 && same.length > 1) out.best = `${round(best)} mi`;
  } else if (part.kind === "weights" || part.kind === "maxpro") {
    let bw = 0;
    let br = 0;
    for (const p of past)
      for (const s of setsWithData(p.entry.sets)) {
        const w = s.w ?? 0;
        const r = s.r ?? 0;
        if (w > bw || (w === bw && r > br)) {
          bw = w;
          br = r;
        }
      }
    if (bw > 0) out.best = `${part.kind === "maxpro" ? `dial ${bw}` : `${bw} lb`}${br ? ` × ${br}` : ""}`;
  } else if (part.kind === "body") {
    const best = Math.max(0, ...past.flatMap((p) => setsWithData(p.entry.sets).map((s) => s.r ?? 0)));
    if (best > 0) out.best = `${best} reps`;
  } else if (part.kind === "hold") {
    const best = Math.max(0, ...past.flatMap((p) => (p.entry.secs ?? []).filter(filled)));
    if (best > 0) out.best = `${best} s`;
  } else if (part.kind === "circuit") {
    const same = past.filter((p) => p.entry.d === part.detail && filled(p.entry.time));
    const best = same.reduce<number>((m, p) => Math.min(m, p.entry.time ?? Infinity), Infinity);
    if (Number.isFinite(best)) out.best = `${formatClock(best)} (${part.sets} rounds)`;
  }
  return out;
}
