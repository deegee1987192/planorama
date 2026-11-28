"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { Pause, Settings2, Target } from "lucide-react";
import { useApp, useSyncedLoad } from "@/components/providers/AppProviders";
import { useToast } from "@/components/providers/ToastProvider";
import { EmptyState, LoadingCards, PageHeader, Segmented } from "@/components/ui";
import { HeatMap } from "@/components/goals/HeatMap";
import { TimerBanner } from "@/components/goals/TimerBanner";
import { listGoals } from "@/lib/data/goals";
import { listLogsBetween } from "@/lib/data/logs";
import { getSettings } from "@/lib/data/settings";
import { monthDay } from "@/lib/dates";
import { goalProgress, monthRange, overallScore, stepLabel, weekRange, type GoalProgress } from "@/lib/goal-progress";
import type { GoalLog, GoalWithParts } from "@/lib/types";

type View = "week" | "month" | "year";

/** Goals: progress bars per goal for this week, this month, or the whole year (signposts). */
export default function GoalsPage() {
  const toast = useToast();
  const { today } = useApp();
  const [view, setView] = useState<View>("week");
  const [goals, setGoals] = useState<GoalWithParts[] | null>(null);
  const [logs, setLogs] = useState<GoalLog[]>([]);
  const [goodPct, setGoodPct] = useState(80);

  const week = useMemo(() => weekRange(today), [today]);
  const month = useMemo(() => monthRange(today), [today]);

  const load = useCallback(async () => {
    try {
      const start = week.start < month.start ? week.start : month.start;
      const end = week.end > month.end ? week.end : month.end;
      const [g, l, s] = await Promise.all([listGoals(), listLogsBetween(start, end), getSettings()]);
      setGoals(g.filter((x) => x.status !== "archived"));
      setLogs(l);
      setGoodPct(s.good_week_pct);
    } catch (e) {
      toast.error("Couldn't load goals", e);
    }
  }, [toast, week, month]);

  useSyncedLoad(load, [load]);

  const active = (goals ?? []).filter((g) => g.status === "active");
  const paused = (goals ?? []).filter((g) => g.status === "paused");

  const progress = useMemo(() => {
    const map = new Map<string, GoalProgress>();
    if (view === "year") return map;
    for (const g of active) map.set(g.id, goalProgress(g, logs, view === "week" ? week : month, view));
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goals, logs, view, week, month]);

  const summary = (() => {
    if (view === "year") {
      const all = active.flatMap((g) => g.checkpoints);
      const reached = all.filter((c) => c.status === "done").length;
      return { label: "Signposts reached", value: `${reached} of ${all.length}`, pct: all.length ? Math.round((reached / all.length) * 100) : 0, good: false };
    }
    const s = overallScore(Array.from(progress.values()));
    return {
      label: view === "week" ? "This week's score" : "This month so far",
      value: `${s.pct}%`,
      pct: s.pct,
      good: view === "week" && s.pct >= goodPct,
    };
  })();

  return (
    <>
      <PageHeader title="Goals" colorClass="text-goals-text">
        <Link href="/goals/edit" className="btn bg-white px-4 text-ink shadow-card">
          <Settings2 size={16} /> Manage
        </Link>
      </PageHeader>

      <TimerBanner />

      <Segmented<View>
        label="Show progress for"
        options={[
          { value: "week", label: "This week" },
          { value: "month", label: "This month" },
          { value: "year", label: "Whole year" },
        ]}
        value={view}
        onChange={setView}
        activeClass="bg-ink text-white shadow-card"
        className="mb-3"
      />

      {goals === null ? (
        <LoadingCards count={4} />
      ) : goals.length === 0 ? (
        <EmptyState icon={<Target size={32} />} title="Add your first goal" hint='Tap "Manage" to create one.' />
      ) : (
        <>
          <div className="card mb-3 flex items-center justify-between gap-3 p-4">
            <div>
              <p className="text-xs font-bold text-ink-soft">{summary.label}</p>
              <p className="text-[30px] font-extrabold leading-tight">{summary.value}</p>
            </div>
            {summary.good ? (
              <span className="rounded-full bg-[#E3F4F1] px-3 py-1.5 text-xs font-extrabold text-[#0F5E57]">Good week ({goodPct}%+)</span>
            ) : view === "year" ? (
              <span className="rounded-full bg-cream px-3 py-1.5 text-xs font-extrabold text-ink-soft">{summary.pct}%</span>
            ) : null}
          </div>

          <ul className="card px-4 py-1" aria-label="Progress per goal">
            {active.map((g) => (
              <GoalBar key={g.id} goal={g} view={view} progress={progress.get(g.id)} />
            ))}
          </ul>
          <p className="mt-2 px-1 text-center text-xs text-ink-faint">
            {view === "year"
              ? "Signposts are the milestones on the way to each December result."
              : "Bars show weekly steps done. Tap a goal to log, or to see its signposts."}
          </p>

          {paused.length > 0 && (
            <section className="mt-4">
              <h2 className="px-1 pb-1.5 text-xs font-extrabold uppercase tracking-wide text-ink-soft">Paused</h2>
              <ul className="space-y-1.5">
                {paused.map((g) => (
                  <li key={g.id}>
                    <Link href={`/goals/${g.id}`} className="card flex min-h-[48px] items-center gap-2 px-4 py-2 opacity-70">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: g.colour }} aria-hidden="true" />
                      <span className="flex-1 text-sm font-bold">{g.name}</span>
                      <span className="flex items-center gap-1 text-xs text-ink-soft">
                        <Pause size={12} /> until {g.paused_until ? monthDay(g.paused_until) : "?"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="mt-4">
            <HeatMap today={today} />
          </div>
        </>
      )}
    </>
  );
}

function GoalBar({ goal, view, progress }: { goal: GoalWithParts; view: View; progress?: GoalProgress }) {
  let fraction = 0;
  let label = "";
  let detail = "";
  if (view === "year") {
    const total = goal.checkpoints.length;
    const reached = goal.checkpoints.filter((c) => c.status === "done").length;
    fraction = total ? reached / total : 0;
    label = total ? `${reached} of ${total} signposts` : "Habit";
    const next = goal.checkpoints.find((c) => c.status !== "done");
    detail = next ? `Next: ${next.title} · ${monthDay(next.due_date)}` : total ? "All signposts reached" : "No signposts, just weekly steps";
  } else if (progress) {
    fraction = progress.fraction;
    if (progress.steps.length === 1) label = stepLabel(progress.steps[0]);
    else label = `${Math.round(fraction * 100)}%`;
    detail = progress.steps.map((s) => `${s.action.name} ${stepLabel(s)}`).join(" · ") || "No weekly steps yet";
  }
  const pct = Math.round(Math.min(1, fraction) * 100);

  return (
    <li className="border-b border-[#F0E3D6] last:border-b-0">
      <Link href={`/goals/${goal.id}`} className="block py-3">
        <span className="flex items-baseline justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2 text-[15px] font-extrabold">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: goal.colour }} aria-hidden="true" />
            <span className="truncate">{goal.name}</span>
          </span>
          <span className="shrink-0 text-xs font-bold text-ink-soft">{label}</span>
        </span>
        <span
          className="mt-1.5 block h-2.5 overflow-hidden rounded-full bg-[#F3E8DC]"
          role="progressbar"
          aria-label={`${goal.name} progress`}
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span className="block h-2.5 rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: goal.colour }} />
        </span>
        <span className="mt-1 block truncate text-xs text-ink-soft">{detail}</span>
      </Link>
    </li>
  );
}
