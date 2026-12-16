"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BarChart3, Pause, Plus, Settings2, Target } from "lucide-react";
import { useApp, useSyncedLoad } from "@/components/providers/AppProviders";
import { useToast } from "@/components/providers/ToastProvider";
import { EmptyState, LoadingCards, PageHeader, Sheet } from "@/components/ui";
import { GoalForm } from "@/components/goals/GoalForms";
import { GoalPanel } from "@/components/goals/GoalPanel";
import { GoalRingCard } from "@/components/goals/GoalRingCard";
import { HeatMap } from "@/components/goals/HeatMap";
import { useRunningTimer } from "@/components/goals/TimerBanner";
import { createGoal, deleteGoal, listGoals, logStepFor, restoreGoal, updateGoal } from "@/lib/data/goals";
import { deleteLog, listLogsForActions, logCheck, startTimer, stopTimer } from "@/lib/data/logs";
import { monthDay } from "@/lib/dates";
import { formatMinutes } from "@/lib/goal-progress";
import { goalMeasure, goalRings, weeklyTarget, type GoalRings } from "@/lib/goal-rings";
import type { GoalLog, GoalWithParts } from "@/lib/types";

type SheetState = { kind: "new" } | { kind: "edit"; goal: GoalWithParts } | null;

/** Goals: a ring card per goal (week, month, whole goal) with a timer or +1; tap one to see its signposts and entries. */
export default function GoalsPage() {
  const toast = useToast();
  const { today, refreshData } = useApp();
  const [goals, setGoals] = useState<GoalWithParts[] | null>(null);
  const [logs, setLogs] = useState<GoalLog[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetState>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const { timer, reload: reloadTimer } = useRunningTimer();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!timer) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [timer]);

  const load = useCallback(async () => {
    try {
      const g = (await listGoals()).filter((x) => x.status !== "archived");
      const l = await listLogsForActions(g.flatMap((x) => x.goal_actions.map((a) => a.id)));
      setGoals(g);
      setLogs(l);
    } catch (e) {
      toast.error("Couldn't load goals", e);
    }
  }, [toast]);

  useSyncedLoad(load, [load]);

  const active = (goals ?? []).filter((g) => g.status === "active");
  const paused = (goals ?? []).filter((g) => g.status === "paused");

  const rings = useMemo(() => {
    const map = new Map<string, GoalRings>();
    for (const g of goals ?? []) map.set(g.id, goalRings(g, logs, today));
    return map;
  }, [goals, logs, today]);

  const timerGoalId = timer ? (goals ?? []).find((g) => g.goal_actions.some((a) => a.id === timer.goal_action_id))?.id ?? null : null;
  const elapsed = timer?.started_at ? Math.max(0, now - Date.parse(timer.started_at)) : 0;

  async function refresh() {
    await Promise.all([load(), reloadTimer()]);
    refreshData();
  }

  /** Play/Stop on a time goal, +1 on a count goal. */
  async function logOn(goal: GoalWithParts) {
    const measure = goalMeasure(goal);
    setBusy(goal.id);
    try {
      if (measure === "count") {
        const step = await logStepFor(goal, measure);
        const log = await logCheck(step.id, today);
        toast.show({
          message: `+1 ${goal.name}`,
          actionLabel: "Undo",
          onAction: async () => {
            try {
              await deleteLog(log.id);
            } catch (e) {
              toast.error("Couldn't undo", e);
            }
            await refresh();
          },
        });
      } else if (timer && timerGoalId === goal.id) {
        const minutes = Math.max(1, Math.round(elapsed / 60000));
        await stopTimer(timer, minutes, null);
        toast.show({ message: `Logged ${formatMinutes(minutes)} of ${goal.name}. Open the goal to change it.` });
      } else {
        let note = "";
        if (timer?.started_at) {
          // One timer at a time: log the one that's running, then start this one.
          const minutes = Math.max(1, Math.round(elapsed / 60000));
          await stopTimer(timer, minutes, null);
          note = ` (logged ${formatMinutes(minutes)} of ${timer.goal_actions.goals.name})`;
        }
        const step = await logStepFor(goal, measure);
        await startTimer(step.id);
        setNow(Date.now());
        toast.show({ message: `Timer started: ${goal.name}${note}` });
      }
    } catch (e) {
      toast.error(e instanceof Error && e.message.startsWith("A timer") ? e.message : "Couldn't log it", e);
    } finally {
      setBusy(null);
    }
    await refresh();
  }

  async function remove(goal: GoalWithParts) {
    if (!window.confirm(`Delete "${goal.name}" with all its signposts and logged time? You can undo for a few seconds.`)) return;
    setOpen(null);
    try {
      const saved = await deleteGoal(goal);
      toast.show({
        message: `Deleted ${goal.name}`,
        actionLabel: "Undo",
        onAction: async () => {
          try {
            await restoreGoal(saved);
          } catch (e) {
            toast.error("Couldn't undo", e);
          }
          await refresh();
        },
      });
    } catch (e) {
      toast.error("Couldn't delete the goal", e);
    }
    await refresh();
  }

  async function save(work: () => Promise<unknown>, message: string) {
    setSheet(null);
    try {
      await work();
      toast.show({ message });
    } catch (e) {
      const missing = e && typeof e === "object" && "message" in e && /measure|weekly_target|total_target/.test(String((e as { message: unknown }).message));
      toast.error(missing ? "Run migration 007 in Supabase first" : "Couldn't save", e);
    }
    await refresh();
  }

  return (
    <>
      <PageHeader title="Goals" colorClass="text-goals-text">
        <div className="flex gap-2">
          <Link href="/goals/history" aria-label="History" className="icon-btn bg-white text-ink shadow-card">
            <BarChart3 size={18} />
          </Link>
          <Link href="/goals/edit" aria-label="Manage goals" className="icon-btn bg-white text-ink shadow-card">
            <Settings2 size={18} />
          </Link>
          <button type="button" onClick={() => setSheet({ kind: "new" })} className="btn bg-ink px-4 text-white">
            <Plus size={16} /> New goal
          </button>
        </div>
      </PageHeader>

      {goals === null ? (
        <LoadingCards count={4} />
      ) : goals.length === 0 ? (
        <EmptyState icon={<Target size={32} />} title="Add your first goal" hint='Tap "New goal" to create one.' />
      ) : (
        <>
          <div className="grid grid-flow-row-dense grid-cols-2 gap-2.5 sm:grid-cols-3">
            {active.map((g) => {
              const r = rings.get(g.id)!;
              return (
                <Fragment key={g.id}>
                  <GoalRingCard
                    goal={g}
                    rings={r}
                    open={open === g.id}
                    runningMs={timerGoalId === g.id && r.measure === "time" ? elapsed : null}
                    busy={busy === g.id}
                    onToggle={() => setOpen(open === g.id ? null : g.id)}
                    onLog={() => void logOn(g)}
                  />
                  {open === g.id && (
                    <div className="col-span-full">
                      <GoalPanel
                        goal={g}
                        rings={r}
                        logs={logs}
                        today={today}
                        onChanged={refresh}
                        onEdit={() => setSheet({ kind: "edit", goal: g })}
                        onDelete={() => void remove(g)}
                      />
                    </div>
                  )}
                </Fragment>
              );
            })}
          </div>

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

      <Sheet open={sheet?.kind === "new"} onClose={() => setSheet(null)} title="New goal">
        {sheet?.kind === "new" && (
          <GoalForm
            submitLabel="Create goal"
            onSave={(values) =>
              save(async () => {
                const g = await createGoal(values, goals?.length ?? 0);
                setOpen(g.id);
              }, "Goal created. Add signposts below it.")
            }
          />
        )}
      </Sheet>

      <Sheet open={sheet?.kind === "edit"} onClose={() => setSheet(null)} title={sheet?.kind === "edit" ? sheet.goal.name : "Edit goal"}>
        {sheet?.kind === "edit" && (
          <GoalForm
            initial={{ ...sheet.goal, measure: goalMeasure(sheet.goal), weekly_target: weeklyTarget(sheet.goal) || null }}
            submitLabel="Save"
            onSave={(values) => save(() => updateGoal(sheet.goal.id, values), "Saved")}
          />
        )}
      </Sheet>
    </>
  );
}
