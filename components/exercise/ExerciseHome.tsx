"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Dumbbell, Target } from "lucide-react";
import { useSyncedLoad } from "@/components/providers/AppProviders";
import { useToast } from "@/components/providers/ToastProvider";
import { LoadingCards, PageHeader, Sheet } from "@/components/ui";
import { monthDay, todayISO } from "@/lib/dates";
import { getExerciseState, listExerciseLogs, nextWorkoutNo, saveExerciseState, skipWorkout } from "@/lib/data/exercise";
import { listGoals } from "@/lib/data/goals";
import { goalMeasure } from "@/lib/goal-rings";
import { formatMinutes } from "@/lib/goal-progress";
import { round } from "@/lib/exercise/history";
import { equipmentSummary, FEELINGS, PHASES, PLAN_SIZE, workoutByNo } from "@/lib/exercise/plan";
import type { ExerciseLog, ExerciseState, GoalWithParts } from "@/lib/types";

export function ExerciseHome() {
  const toast = useToast();
  const [logs, setLogs] = useState<ExerciseLog[] | null>(null);
  const [state, setState] = useState<ExerciseState | null>(null);
  const [goals, setGoals] = useState<GoalWithParts[]>([]);
  const [picking, setPicking] = useState(false);

  const load = useCallback(async () => {
    try {
      const [l, s, g] = await Promise.all([listExerciseLogs(), getExerciseState(), listGoals()]);
      setLogs(l);
      setState(s);
      setGoals(g);
    } catch (e) {
      toast.error("Couldn't load your workouts", e);
    }
  }, [toast]);

  useSyncedLoad(load, [load]);

  const done = useMemo(() => (logs ?? []).filter((l) => l.status === "done"), [logs]);
  const draft = useMemo(() => [...(logs ?? [])].reverse().find((l) => l.status === "draft"), [logs]);

  if (!logs) {
    return (
      <>
        <PageHeader title="Exercise" colorClass="text-exercise-text" />
        <LoadingCards />
      </>
    );
  }

  const nextNo = nextWorkoutNo(state, logs);
  const next = nextNo ? workoutByNo(nextNo) : undefined;
  const phaseNo = next?.phase ?? 4;
  const phase = PHASES[phaseNo];
  const doneNos = new Set(done.map((l) => l.workout_no));
  const phaseDone = Array.from({ length: phase.range[1] - phase.range[0] + 1 }, (_, i) => phase.range[0] + i).filter((n) => doneNos.has(n)).length;
  const phaseSize = phase.range[1] - phase.range[0] + 1;
  const month = todayISO().slice(0, 7);
  const monthMinutes = done.filter((l) => l.date.startsWith(month)).reduce((s, l) => s + (l.minutes ?? 0), 0);

  const checkIns = done
    .map((l) => ({ log: l, e: Object.values(l.entries).find((e) => e.k === "row-checkin") }))
    .filter((c) => c.e && (c.e.miles || c.e.cal));
  const bestCheckIn = Math.max(0, ...checkIns.map((c) => c.e!.miles ?? 0));
  const recent = [...done].reverse().slice(0, 5);

  const timeGoals = goals.filter((g) => g.status === "active" && goalMeasure(g) === "time");
  const goal = goals.find((g) => g.id === state?.goal_id);

  async function skip() {
    if (!nextNo) return;
    const before = state?.workout_order ?? null;
    try {
      const order = await skipWorkout(state, nextNo);
      setState((s) => ({ user_id: s?.user_id ?? "", goal_id: s?.goal_id ?? null, workout_order: order }));
      toast.show({
        message: `Workout #${nextNo} moved to the end`,
        actionLabel: "Undo",
        onAction: () => {
          saveExerciseState({ workout_order: before })
            .then(load)
            .catch((e) => toast.error("Couldn't undo", e));
        },
      });
    } catch (e) {
      toast.error("Couldn't skip", e);
    }
  }

  async function chooseGoal(id: string | null) {
    setPicking(false);
    try {
      await saveExerciseState({ goal_id: id });
      setState((s) => ({ user_id: s?.user_id ?? "", workout_order: s?.workout_order ?? null, goal_id: id }));
    } catch (e) {
      toast.error("Couldn't save the goal", e);
    }
  }

  return (
    <>
      <PageHeader title="Exercise" colorClass="text-exercise-text" />

      {draft && draft.workout_no !== nextNo && (
        <Link href={`/exercise/${draft.workout_no}`} className="card mb-3 flex items-center justify-between gap-3 p-4">
          <span>
            <span className="block text-xs font-bold uppercase tracking-wide text-exercise-text">In progress</span>
            <span className="font-bold">
              #{draft.workout_no} {workoutByNo(draft.workout_no)?.name}
            </span>
          </span>
          <span className="btn min-h-[38px] bg-exercise-soft px-3 text-xs text-exercise-text">Continue</span>
        </Link>
      )}

      {next ? (
        <section className="card mb-3 border-2 border-exercise/60 p-4" aria-label="Next workout">
          <p className="text-xs font-bold uppercase tracking-wide text-exercise-text">
            {draft?.workout_no === next.no ? "In progress" : "Next up"} · workout {next.no} of {PLAN_SIZE}
          </p>
          <h2 className="mt-0.5 text-[22px] font-bold leading-tight">{next.name}</h2>
          <p className="text-sm text-ink-soft">
            {equipmentSummary(next)} · ~{next.minutes} min
          </p>
          <div className="mt-3 flex gap-2">
            <Link href={`/exercise/${next.no}`} className="btn flex-1 bg-exercise text-white">
              {draft?.workout_no === next.no ? "Continue" : "Start"}
            </Link>
            <button type="button" onClick={skip} className="btn bg-cream px-5 text-ink-soft">
              Skip
            </button>
          </div>
        </section>
      ) : (
        <section className="card mb-3 p-5 text-center">
          <Dumbbell className="mx-auto text-exercise" size={28} />
          <p className="mt-1 text-lg font-bold">All {PLAN_SIZE} workouts done</p>
          <p className="text-sm text-ink-soft">Compare check-in #5 with #1 below, then we&apos;ll plan what&apos;s next.</p>
        </section>
      )}

      <div className="mb-3 grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-exercise-soft px-4 py-3">
          <p className="text-xs font-semibold text-exercise-text">
            Phase {phaseNo}: {phase.name}
          </p>
          <p className="text-xl font-bold">
            {phaseDone} of {phaseSize}
          </p>
        </div>
        <div className="rounded-2xl bg-exercise-soft px-4 py-3">
          <p className="text-xs font-semibold text-exercise-text">{new Date().toLocaleString("en-CA", { month: "long" })}</p>
          <p className="text-xl font-bold">{formatMinutes(monthMinutes)}</p>
        </div>
      </div>

      <button type="button" onClick={() => setPicking(true)} className="mb-4 flex min-h-[44px] w-full items-center gap-2 rounded-2xl px-1 text-left text-sm text-ink-soft">
        <Target size={16} className="shrink-0" />
        <span className="min-w-0 flex-1">
          {goal ? (
            <>
              Minutes count toward <b className="text-ink">{goal.name}</b>
            </>
          ) : (
            <b className="text-exercise-text">Choose the goal your workout minutes count toward</b>
          )}
        </span>
        <ChevronRight size={16} />
      </button>

      <h2 className="mb-1.5 text-xs font-extrabold uppercase tracking-wide text-ink-soft">Row check-ins (10 min)</h2>
      {checkIns.length === 0 ? (
        <p className="card mb-4 p-4 text-sm text-ink-soft">Your first check-in is workout #1. Each one is the same 10-minute row, so you can see the trend.</p>
      ) : (
        <ul className="card mb-4 divide-y divide-line px-4">
          {checkIns.map(({ log, e }) => {
            const miles = e!.miles ?? 0;
            return (
              <li key={log.id} className="flex min-h-[48px] items-center gap-3 text-sm">
                <span className="w-20 shrink-0 font-semibold">
                  #{log.workout_no} · {monthDay(log.date)}
                </span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-cream">
                  <span className="block h-full rounded-full bg-exercise" style={{ width: `${bestCheckIn ? (miles / bestCheckIn) * 100 : 0}%` }} />
                </span>
                <span className="w-28 shrink-0 text-right text-ink-soft">
                  {miles ? `${round(miles)} mi` : ""}
                  {e!.cal ? ` · ${round(e!.cal, 0)} cal` : ""}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <h2 className="mb-1.5 text-xs font-extrabold uppercase tracking-wide text-ink-soft">Recent</h2>
      {recent.length === 0 ? (
        <p className="card mb-3 p-4 text-sm text-ink-soft">Finished workouts show up here. Tap one to see or change what you entered.</p>
      ) : (
        <ul className="card mb-3 divide-y divide-line">
          {recent.map((l) => (
            <li key={l.id}>
              <Link href={`/exercise/log/${l.id}`} className="flex min-h-[56px] items-center justify-between gap-2 px-4 py-2">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">
                    #{l.workout_no} {workoutByNo(l.workout_no)?.name}
                  </span>
                  <span className="text-xs text-ink-soft">
                    {[l.minutes ? `${round(l.minutes, 0)} min` : "", l.calories ? `${round(l.calories, 0)} cal` : "", l.feeling ? `felt ${FEELINGS[l.feeling - 1].toLowerCase()}` : ""]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-ink-faint">{monthDay(l.date)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Link href="/exercise/all" className="btn mb-4 w-full bg-white text-exercise-text shadow-card">
        See all {PLAN_SIZE} workouts <ChevronRight size={16} />
      </Link>

      <Sheet open={picking} onClose={() => setPicking(false)} title="Count minutes toward">
        <div className="space-y-2 pb-2">
          {timeGoals.length === 0 && <p className="text-sm text-ink-soft">You have no Time goals yet. Make one on the Goals tab (measured by Time), then pick it here.</p>}
          {timeGoals.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => chooseGoal(g.id)}
              className={`flex min-h-[48px] w-full items-center gap-3 rounded-2xl px-4 text-left font-semibold ${g.id === goal?.id ? "bg-exercise-soft" : "bg-cream"}`}
            >
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: g.colour }} />
              {g.name}
            </button>
          ))}
          <button type="button" onClick={() => chooseGoal(null)} className="btn w-full text-ink-soft">
            Don&apos;t count toward a goal
          </button>
          <p className="text-xs text-ink-faint">Only workouts you finish from now on are counted.</p>
        </div>
      </Sheet>
    </>
  );
}
