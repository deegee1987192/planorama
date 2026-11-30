"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useSyncedLoad } from "@/components/providers/AppProviders";
import { listGoals } from "@/lib/data/goals";
import { isFinished, listLogsBetween } from "@/lib/data/logs";
import { stepLabel, stepProgress, weekRange } from "@/lib/goal-progress";
import type { GoalLog, GoalWithParts } from "@/lib/types";
import { StepLogger } from "./StepLogger";
import { useRunningTimer } from "./TimerBanner";

/**
 * Today's goals: the weekly steps of your active goals that still need doing this
 * week (plus any you did today), each with its check, timer or number control.
 * Shown on the Goals tab. Once Sunday review schedules steps on days, this shows that day's plan.
 */
export function TodayGoals({ today }: { today: string }) {
  const [goals, setGoals] = useState<GoalWithParts[] | null>(null);
  const [logs, setLogs] = useState<GoalLog[]>([]);
  const [showFinished, setShowFinished] = useState(false);
  const { timer } = useRunningTimer();
  const week = useMemo(() => weekRange(today), [today]);

  const load = useCallback(async () => {
    try {
      const [g, l] = await Promise.all([listGoals(), listLogsBetween(week.start, week.end)]);
      setGoals(g.filter((x) => x.status === "active"));
      setLogs(l);
    } catch (e) {
      console.error("Couldn't load today's goals", e);
    }
  }, [week]);

  useSyncedLoad(load, [load]);

  if (!goals) return null;

  const rows = goals.flatMap((g) =>
    g.goal_actions.map((a) => {
      const p = stepProgress(a, logs, week, "week");
      const doneToday = logs.some((l) => l.goal_action_id === a.id && l.date === today && isFinished(l));
      return { goal: g, action: a, p, doneToday, weekDone: p.done >= p.target };
    }),
  );
  if (!rows.length) return null;

  const open = rows.filter((r) => !r.weekDone || r.doneToday);
  const finished = rows.filter((r) => r.weekDone && !r.doneToday);
  const shown = showFinished ? [...open, ...finished] : open;
  const doneTodayCount = rows.filter((r) => r.doneToday).length;

  return (
    <section className="card mb-4 px-4 pb-2 pt-3" aria-label="Today's goals">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-extrabold">Today&rsquo;s goals</h2>
        <span className="text-xs font-bold text-[#0F7C74]">{doneTodayCount ? `${doneTodayCount} done today` : "Steps still to do this week"}</span>
      </div>
      <ul className="divide-y divide-[#F3E8DC]">
        {shown.map(({ goal, action, p, weekDone }) => (
          <li key={action.id} className="flex min-h-[56px] items-center gap-3 py-1.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: goal.colour }} aria-hidden="true" />
            <Link href={`/goals/${goal.id}`} className="min-w-0 flex-1">
              <span className={`block truncate text-[14px] font-bold ${weekDone ? "text-ink-soft" : ""}`}>{action.name}</span>
              <span className="block truncate text-xs text-ink-soft">
                {goal.name} · {stepLabel(p)} this week{weekDone ? " ✓" : ""}
              </span>
            </Link>
            <StepLogger action={action} colour={goal.colour} logs={logs} today={today} running={timer} onChanged={load} />
          </li>
        ))}
      </ul>
      {finished.length > 0 && (
        <button type="button" onClick={() => setShowFinished(!showFinished)} className="min-h-[40px] text-xs font-bold text-ink-soft">
          {showFinished ? "Hide finished" : `+ ${finished.length} already done for the week`}
        </button>
      )}
      {open.length === 0 && !showFinished && <p className="py-2 text-sm text-ink-soft">Every weekly step is done. Great week.</p>}
    </section>
  );
}
