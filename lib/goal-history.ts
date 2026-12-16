// A goal's history: totals by week and by month, plus averages, from its finished logs.

import { addDays, addMonths, weekStart } from "@/lib/dates";
import { isFinished } from "@/lib/data/logs";
import { monthRange, weekRange } from "@/lib/goal-progress";
import { goalMeasure, logValue, weeklyTarget } from "@/lib/goal-rings";
import type { GoalLog, GoalMeasure, GoalWithParts } from "@/lib/types";

export interface Period {
  /** First day of the week (Monday) or month. */
  start: string;
  value: number;
}

export interface GoalHistory {
  measure: GoalMeasure;
  thisWeek: number;
  lastWeek: number;
  thisMonth: number;
  lastMonth: number;
  total: number;
  /** Per week / per month since the first entry (this week / month included). */
  avgWeek: number;
  avgMonth: number;
  /** Date of the first entry, or null when nothing is logged. */
  since: string | null;
  /** Oldest first, ending with this week / this month. */
  weeks: Period[];
  months: Period[];
  weekTarget: number;
}

const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`;

export function goalHistory(goal: GoalWithParts, logs: GoalLog[], today: string, count = 12): GoalHistory {
  const measure = goalMeasure(goal);
  const ids = new Set(goal.goal_actions.map((a) => a.id));
  const mine = logs.filter((l) => ids.has(l.goal_action_id) && isFinished(l) && l.date <= today);

  const byWeek = new Map<string, number>();
  const byMonth = new Map<string, number>();
  let total = 0;
  let since: string | null = null;
  for (const l of mine) {
    const v = logValue(l, measure);
    total += v;
    byWeek.set(weekStart(l.date), (byWeek.get(weekStart(l.date)) ?? 0) + v);
    byMonth.set(monthStart(l.date), (byMonth.get(monthStart(l.date)) ?? 0) + v);
    if (!since || l.date < since) since = l.date;
  }

  const thisWeekStart = weekRange(today).start;
  const thisMonthStart = monthRange(today).start;
  const weeks: Period[] = Array.from({ length: count }, (_, i) => {
    const start = addDays(thisWeekStart, -7 * (count - 1 - i));
    return { start, value: byWeek.get(start) ?? 0 };
  });
  const months: Period[] = Array.from({ length: count }, (_, i) => {
    const start = addMonths(thisMonthStart, -(count - 1 - i));
    return { start, value: byMonth.get(start) ?? 0 };
  });

  let avgWeek = 0;
  let avgMonth = 0;
  if (since) {
    const weekSpan = Math.round((Date.parse(thisWeekStart) - Date.parse(weekStart(since))) / (7 * 86400000)) + 1;
    const [y1, m1] = since.split("-").map(Number);
    const [y2, m2] = today.split("-").map(Number);
    const monthSpan = (y2 - y1) * 12 + (m2 - m1) + 1;
    avgWeek = total / Math.max(1, weekSpan);
    avgMonth = total / Math.max(1, monthSpan);
  }

  return {
    measure,
    thisWeek: byWeek.get(thisWeekStart) ?? 0,
    lastWeek: byWeek.get(addDays(thisWeekStart, -7)) ?? 0,
    thisMonth: byMonth.get(thisMonthStart) ?? 0,
    lastMonth: byMonth.get(addMonths(thisMonthStart, -1)) ?? 0,
    total,
    avgWeek,
    avgMonth,
    since,
    weeks,
    months,
    weekTarget: weeklyTarget(goal, measure),
  };
}
