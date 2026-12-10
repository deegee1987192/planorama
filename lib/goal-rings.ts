import { isFinished } from "@/lib/data/logs";
import { formatMinutes, monthRange, weeklyMinutes, weekRange, type Range } from "@/lib/goal-progress";
import type { GoalLog, GoalMeasure, GoalWithParts } from "@/lib/types";

/** Time or Count: what's saved on the goal, else worked out from its weekly steps. */
export function goalMeasure(goal: GoalWithParts): GoalMeasure {
  if (goal.measure === "time" || goal.measure === "count") return goal.measure;
  return goal.goal_actions.some((a) => a.hours_per_week) ? "time" : "count";
}

/** Minutes (time) or times (count) a week: what's saved on the goal, else the steps' targets added up. */
export function weeklyTarget(goal: GoalWithParts, measure = goalMeasure(goal)): number {
  if (goal.weekly_target != null && Number(goal.weekly_target) > 0) return Number(goal.weekly_target);
  if (measure === "time") return goal.goal_actions.reduce((s, a) => s + weeklyMinutes(a), 0);
  return goal.goal_actions.reduce((s, a) => s + (a.hours_per_week ? 0 : Number(a.per_week ?? 0)), 0);
}

/** What one finished log adds: its minutes, or 1 for a count goal. */
export const logValue = (log: GoalLog, measure: GoalMeasure) => (measure === "time" ? Number(log.minutes ?? 0) : 1);

/** "2h 10m" or "3" */
export const formatValue = (n: number, measure: GoalMeasure) => (measure === "time" ? formatMinutes(n) : String(Math.round(n)));

export interface Ring {
  done: number;
  target: number;
  /** 0–1, capped. */
  fraction: number;
}

export interface GoalRings {
  measure: GoalMeasure;
  week: Ring;
  month: Ring;
  /** Whole goal: toward total_target, or signposts reached when there's no total. */
  total: Ring & { bySignposts: boolean };
}

const ring = (done: number, target: number): Ring => ({ done, target, fraction: target > 0 ? Math.min(1, done / target) : 0 });
const daysIn = (r: Range) => Math.round((Date.parse(r.end) - Date.parse(r.start)) / 86400000) + 1;

/** `logs` are all of this goal's logs (any date). */
export function goalRings(goal: GoalWithParts, logs: GoalLog[], today: string): GoalRings {
  const measure = goalMeasure(goal);
  const ids = new Set(goal.goal_actions.map((a) => a.id));
  const mine = logs.filter((l) => ids.has(l.goal_action_id) && isFinished(l));
  const sum = (r?: Range) => mine.filter((l) => !r || (l.date >= r.start && l.date <= r.end)).reduce((s, l) => s + logValue(l, measure), 0);

  const perWeek = weeklyTarget(goal, measure);
  const week = weekRange(today);
  const month = monthRange(today);
  const monthTarget = Math.round((perWeek * daysIn(month)) / 7);

  let total: GoalRings["total"];
  if (goal.total_target != null && Number(goal.total_target) > 0) {
    total = { ...ring(sum(), Number(goal.total_target)), bySignposts: false };
  } else {
    const reached = goal.checkpoints.filter((c) => c.status === "done").length;
    total = { ...ring(reached, goal.checkpoints.length), bySignposts: true };
  }

  return { measure, week: ring(sum(week), perWeek), month: ring(sum(month), monthTarget), total };
}

/** Google Calendar "new event" page with the signpost filled in; you pick the time and save. */
export function calendarLink(goalName: string, title: string, dueDate: string): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${goalName}: ${title}`,
    details: `Time for ${goalName}. Signpost due ${dueDate}.`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
