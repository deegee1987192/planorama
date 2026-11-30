import { addDays, weekStart } from "@/lib/dates";
import { isFinished } from "@/lib/data/logs";
import type { GoalAction, GoalLog, GoalWithParts } from "@/lib/types";

export type Period = "week" | "month";

export interface Range {
  start: string;
  end: string;
}

export function weekRange(today: string): Range {
  const start = weekStart(today);
  return { start, end: addDays(start, 6) };
}

export function monthRange(today: string): Range {
  const start = `${today.slice(0, 7)}-01`;
  const [y, m] = today.split("-").map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { start, end: `${today.slice(0, 7)}-${String(days).padStart(2, "0")}` };
}

const daysIn = (r: Range) => Math.round((Date.parse(r.end) - Date.parse(r.start)) / 86400000) + 1;

/**
 * Each weekly step is measured one of two ways (chosen when editing it):
 * - time: a weekly time target (stored as hours_per_week); every log adds minutes.
 * - days: a number of days a week (per_week); a day counts once something is logged.
 */
export type Measure = "time" | "days";
export const measureOf = (a: Pick<GoalAction, "hours_per_week">): Measure => (a.hours_per_week ? "time" : "days");

export const weeklyMinutes = (a: Pick<GoalAction, "hours_per_week">) => Math.round(Number(a.hours_per_week ?? 0) * 60);

/** Minutes a tick (or a number log) counts for a time step: the weekly time split over its sessions. */
export function sessionMinutes(a: Pick<GoalAction, "hours_per_week" | "per_week">): number | null {
  if (!a.hours_per_week) return null;
  return Math.max(1, Math.round(weeklyMinutes(a) / Math.max(1, a.per_week ?? 1)));
}

/** "1h 5m", "45m", "2h" */
export function formatMinutes(min: number): string {
  const m = Math.max(0, Math.round(min));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return `${r}m`;
  return r ? `${h}h ${r}m` : `${h}h`;
}

export interface StepProgress {
  action: GoalAction;
  measure: Measure;
  /** Minutes (time) or days (days). */
  done: number;
  target: number;
}

/** One weekly step in a range. A month's target is the weekly target × the weeks in that month. */
export function stepProgress(action: GoalAction, logs: GoalLog[], range: Range, period: Period): StepProgress {
  const mine = logs.filter((l) => l.goal_action_id === action.id && isFinished(l) && l.date >= range.start && l.date <= range.end);
  const measure = measureOf(action);
  const scale = period === "week" ? 1 : daysIn(range) / 7;
  if (measure === "time") {
    return {
      action,
      measure,
      done: mine.reduce((s, l) => s + Number(l.minutes ?? 0), 0),
      target: Math.round(weeklyMinutes(action) * scale),
    };
  }
  return { action, measure, done: new Set(mine.map((l) => l.date)).size, target: Math.max(1, Math.round((action.per_week ?? 1) * scale)) };
}

/** "25m of 1h 30m", "3 of 5 days" */
export function stepLabel(p: StepProgress): string {
  return p.measure === "time" ? `${formatMinutes(p.done)} of ${formatMinutes(p.target)}` : `${p.done} of ${p.target} days`;
}

/** "1h 5m left", "2 days left", "Done" */
export function leftLabel(p: { measure: Measure; done: number; target: number }): string {
  const left = p.target - p.done;
  if (left <= 0) return "Done";
  return p.measure === "time" ? `${formatMinutes(left)} left` : `${left} day${left === 1 ? "" : "s"} left`;
}

export interface GoalProgress {
  steps: StepProgress[];
  /** 0–1, each step capped at its target, steps weighted equally. */
  fraction: number;
  time: { done: number; target: number } | null;
  days: { done: number; target: number } | null;
}

export function goalProgress(goal: GoalWithParts, logs: GoalLog[], range: Range, period: Period): GoalProgress {
  const steps = goal.goal_actions.map((a) => stepProgress(a, logs, range, period));
  const fraction = steps.length ? steps.reduce((s, p) => s + Math.min(1, p.target ? p.done / p.target : 0), 0) / steps.length : 0;
  const sum = (m: Measure) => {
    const list = steps.filter((s) => s.measure === m);
    if (!list.length) return null;
    return { done: list.reduce((s, p) => s + Math.min(p.done, p.target), 0), target: list.reduce((s, p) => s + p.target, 0) };
  };
  return { steps, fraction, time: sum("time"), days: sum("days") };
}

/** Totals for the top card: time across all time steps, days across all day steps, and a % score. */
export function overallScore(progress: GoalProgress[]) {
  const steps = progress.flatMap((g) => g.steps);
  const time = steps.filter((s) => s.measure === "time");
  const days = steps.filter((s) => s.measure === "days");
  const pct = steps.length ? Math.round((steps.reduce((s, p) => s + Math.min(1, p.target ? p.done / p.target : 0), 0) / steps.length) * 100) : 0;
  return {
    pct,
    time: { done: time.reduce((s, p) => s + Math.min(p.done, p.target), 0), target: time.reduce((s, p) => s + p.target, 0) },
    days: { done: days.reduce((s, p) => s + Math.min(p.done, p.target), 0), target: days.reduce((s, p) => s + p.target, 0) },
  };
}
