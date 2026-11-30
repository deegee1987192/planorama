"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { Flag, Pause, Settings2, Target } from "lucide-react";
import { useApp, useSyncedLoad } from "@/components/providers/AppProviders";
import { useToast } from "@/components/providers/ToastProvider";
import { EmptyState, LoadingCards, PageHeader, Segmented } from "@/components/ui";
import { HeatMap } from "@/components/goals/HeatMap";
import { TimerBanner } from "@/components/goals/TimerBanner";
import { TodayGoals } from "@/components/goals/TodayGoals";
import { activeCheckpoint, listGoals } from "@/lib/data/goals";
import { listLogsBetween } from "@/lib/data/logs";
import { getSettings } from "@/lib/data/settings";
import { daysBetween, monthDay } from "@/lib/dates";
import { formatMinutes, goalProgress, leftLabel, monthRange, overallScore, weekRange, type GoalProgress } from "@/lib/goal-progress";
import type { GoalLog, GoalWithParts } from "@/lib/types";

type View = "week" | "month" | "year";

/** Goals: time done and time left (or days) per goal for this week or month, plus each goal's next signpost. */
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
    const period = view === "month" ? "month" : "week";
    for (const g of active) map.set(g.id, goalProgress(g, logs, period === "week" ? week : month, period));
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goals, logs, view, week, month]);

  const score = overallScore(Array.from(progress.values()));
  const allSignposts = active.flatMap((g) => g.checkpoints);
  const reachedSignposts = allSignposts.filter((c) => c.status === "done").length;

  return (
    <>
      <PageHeader title="Goals" colorClass="text-goals-text">
        <Link href="/goals/edit" className="btn bg-white px-4 text-ink shadow-card">
          <Settings2 size={16} /> Manage
        </Link>
      </PageHeader>

      <TimerBanner />

      <TodayGoals today={today} />

      <Segmented<View>
        label="Show progress for"
        options={[
          { value: "week", label: "This week" },
          { value: "month", label: "This month" },
          { value: "year", label: "Signposts" },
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
          {view === "year" ? (
            <div className="card mb-3 p-4">
              <p className="text-xs font-bold text-ink-soft">Signposts reached</p>
              <p className="text-[28px] font-extrabold leading-tight">
                {reachedSignposts} of {allSignposts.length}
              </p>
            </div>
          ) : (
            <div className="card mb-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-ink-soft">Time on goals {view === "week" ? "this week" : "this month"}</p>
                  <p className="text-[28px] font-extrabold leading-tight">{formatMinutes(score.time.done)}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-extrabold text-[#8F2F12]">{leftLabel({ measure: "time", ...score.time })}</p>
                  {view === "week" && score.pct >= goodPct && (
                    <span className="mt-1 inline-block rounded-full bg-[#E3F4F1] px-2.5 py-1 text-xs font-extrabold text-[#0F5E57]">Good week</span>
                  )}
                </div>
              </div>
              <Bar pct={score.time.target ? score.time.done / score.time.target : 0} colour="#2A2320" />
              <p className="mt-1.5 text-xs text-ink-soft">
                Goal: {formatMinutes(score.time.target)}
                {score.days.target > 0 && ` · Day habits: ${score.days.done} of ${score.days.target} days`}
                {view === "week" && ` · Score ${score.pct}%`}
              </p>
            </div>
          )}

          <ul className="card px-4 py-1" aria-label="Progress per goal">
            {active.map((g) => (
              <GoalRow key={g.id} goal={g} view={view} today={today} progress={progress.get(g.id)} />
            ))}
          </ul>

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

function Bar({ pct, colour, thin }: { pct: number; colour: string; thin?: boolean }) {
  const w = Math.round(Math.min(1, Math.max(0, pct)) * 100);
  return (
    <span className={`mt-1.5 block overflow-hidden rounded-full bg-[#F3E8DC] ${thin ? "h-1.5" : "h-2.5"}`} role="progressbar" aria-valuenow={w} aria-valuemin={0} aria-valuemax={100}>
      <span className={`block rounded-full ${thin ? "h-1.5" : "h-2.5"}`} style={{ width: `${w}%`, backgroundColor: colour }} />
    </span>
  );
}

function GoalRow({ goal, view, today, progress }: { goal: GoalWithParts; view: View; today: string; progress?: GoalProgress }) {
  const next = activeCheckpoint(goal.checkpoints);
  const daysLeft = next ? daysBetween(today, next.due_date) : 0;
  const total = goal.checkpoints.length;
  const reached = goal.checkpoints.filter((c) => c.status === "done").length;

  let headline = "";
  let left = "";
  let fraction = 0;
  if (view === "year") {
    fraction = total ? reached / total : 0;
    headline = total ? `${reached} of ${total} reached` : "No signposts";
  } else if (progress) {
    fraction = progress.fraction;
    if (progress.time) {
      headline = `${formatMinutes(progress.time.done)} of ${formatMinutes(progress.time.target)}`;
      left = leftLabel({ measure: "time", ...progress.time });
    }
    if (progress.days) {
      const d = `${progress.days.done} of ${progress.days.target} days`;
      headline = headline ? `${headline} · ${d}` : d;
      if (!progress.time) left = leftLabel({ measure: "days", ...progress.days });
    }
    if (!progress.steps.length) headline = "No weekly steps yet";
  }

  return (
    <li className="border-b border-[#F0E3D6] last:border-b-0">
      <Link href={`/goals/${goal.id}`} className="block py-3">
        <span className="flex items-baseline justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2 text-[15px] font-extrabold">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: goal.colour }} aria-hidden="true" />
            <span className="truncate">{goal.name}</span>
          </span>
          <span className="shrink-0 text-xs font-bold text-ink-soft">{headline}</span>
        </span>
        <Bar pct={fraction} colour={goal.colour} />
        {left && <span className={`mt-1 block text-xs font-bold ${left === "Done" ? "text-[#0F5E57]" : "text-[#8F2F12]"}`}>{left === "Done" ? "Done for the " + (view === "week" ? "week" : "month") : left}</span>}
        <span className="mt-1 flex items-start gap-1.5 text-xs text-ink-soft">
          <Flag size={12} className="mt-[2px] shrink-0" aria-hidden="true" />
          {next ? (
            <span className="min-w-0">
              Next signpost: <span className="font-semibold text-ink">{next.title}</span> · {monthDay(next.due_date)}{" "}
              <span className={daysLeft < 0 ? "font-bold text-danger-text" : daysLeft <= 7 ? "font-bold text-[#8F2F12]" : ""}>
                ({daysLeft > 0 ? `${daysLeft} day${daysLeft === 1 ? "" : "s"} left` : daysLeft === 0 ? "due today" : `${-daysLeft} day${daysLeft === -1 ? "" : "s"} over`})
              </span>
            </span>
          ) : (
            <span>{total ? "All signposts reached" : "No signposts, just weekly steps"}</span>
          )}
        </span>
      </Link>
    </li>
  );
}
