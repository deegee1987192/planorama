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

export interface StepProgress {
  action: GoalAction;
  done: number; // times, or hours
  target: number;
  hours: boolean;
}

/** One weekly step: how much was done in the range vs its target (month = weekly target × weeks in the month). */
export function stepProgress(action: GoalAction, logs: GoalLog[], range: Range, period: Period): StepProgress {
  const mine = logs.filter((l) => l.goal_action_id === action.id && isFinished(l) && l.date >= range.start && l.date <= range.end);
  const hours = Boolean(action.hours_per_week);
  const weekly = hours ? Number(action.hours_per_week) : action.per_week ?? 1;
  const target = period === "week" ? weekly : Math.round(weekly * (daysIn(range) / 7) * (hours ? 2 : 1)) / (hours ? 2 : 1);
  const done = hours ? Math.round((mine.reduce((s, l) => s + Number(l.minutes ?? 0), 0) / 60) * 10) / 10 : mine.length;
  return { action, done, target, hours };
}

export interface GoalProgress {
  steps: StepProgress[];
  /** 0–1, each step capped at its target, steps weighted equally. */
  fraction: number;
}

export function goalProgress(goal: GoalWithParts, logs: GoalLog[], range: Range, period: Period): GoalProgress {
  const steps = goal.goal_actions.map((a) => stepProgress(a, logs, range, period));
  const fraction = steps.length ? steps.reduce((s, p) => s + Math.min(1, p.target ? p.done / p.target : 0), 0) / steps.length : 0;
  return { steps, fraction };
}

/** "2 of 3", "2.5 of 4 h" */
export function stepLabel(p: StepProgress): string {
  return `${p.done} of ${p.target}${p.hours ? " h" : ""}`;
}

/** Score for the top card: done vs target across all active goals' steps (each step capped). */
export function overallScore(progress: GoalProgress[]): { done: number; target: number; pct: number } {
  let done = 0;
  let target = 0;
  for (const g of progress)
    for (const s of g.steps) {
      // Hour-based steps count as one unit each, so a 4-hour step weighs like a 1x step.
      const t = s.hours ? 1 : s.target;
      const d = s.hours ? Math.min(1, s.target ? s.done / s.target : 0) : Math.min(s.done, s.target);
      done += d;
      target += t;
    }
  return { done: Math.round(done * 10) / 10, target, pct: target ? Math.round((done / target) * 100) : 0 };
}
