"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { useSyncedLoad } from "@/components/providers/AppProviders";
import { useToast } from "@/components/providers/ToastProvider";
import { LoadingCards } from "@/components/ui";
import { monthDay } from "@/lib/dates";
import { getExerciseState, listExerciseLogs, nextWorkoutNo, planOrder } from "@/lib/data/exercise";
import { equipmentSummary, PHASES, PLAN_SIZE, WORKOUTS } from "@/lib/exercise/plan";
import type { ExerciseLog, ExerciseState } from "@/lib/types";

/** All 50 workouts by phase, with what's done, what's next and what was skipped. Tap one to do it. */
export function WorkoutList() {
  const toast = useToast();
  const [logs, setLogs] = useState<ExerciseLog[] | null>(null);
  const [state, setState] = useState<ExerciseState | null>(null);

  const load = useCallback(async () => {
    try {
      const [l, s] = await Promise.all([listExerciseLogs(), getExerciseState()]);
      setLogs(l);
      setState(s);
    } catch (e) {
      toast.error("Couldn't load your workouts", e);
    }
  }, [toast]);

  useSyncedLoad(load, [load]);

  const nextNo = logs ? nextWorkoutNo(state, logs) : null;
  const order = planOrder(state);
  // Skipped = moved behind workouts that come after it in the plan.
  const skipped = new Set(order.filter((n, i) => order.slice(0, i).some((m) => m > n)));
  const doneLog = (no: number) => [...(logs ?? [])].reverse().find((l) => l.status === "done" && l.workout_no === no);

  return (
    <div className="pb-6">
      <Link href="/exercise" className="-ml-2 mt-4 inline-flex min-h-[40px] items-center gap-1 px-2 text-sm font-semibold text-ink-soft">
        <ChevronLeft size={18} /> Exercise
      </Link>
      <h1 className="pb-3 text-[28px] font-bold leading-tight tracking-tight text-exercise-text">All {PLAN_SIZE} workouts</h1>
      {!logs ? (
        <LoadingCards />
      ) : (
        ([1, 2, 3, 4] as const).map((p) => (
          <section key={p} className="mb-5">
            <h2 className="text-lg font-bold">
              Phase {p}: {PHASES[p].name}
            </h2>
            <p className="mb-2 text-sm text-ink-soft">
              Workouts {PHASES[p].range[0]}–{PHASES[p].range[1]}. {PHASES[p].about}
            </p>
            <ul className="card divide-y divide-line">
              {WORKOUTS.filter((w) => w.phase === p).map((w) => {
                const d = doneLog(w.no);
                return (
                  <li key={w.no} className="flex items-center gap-2 pr-3">
                    <Link href={`/exercise/${w.no}`} className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 py-2 pl-4">
                      <span className={`w-7 shrink-0 text-sm font-bold ${d ? "text-ink-faint" : "text-exercise-text"}`}>{w.no}</span>
                      <span className="min-w-0">
                        <span className={`block truncate font-semibold ${d ? "text-ink-soft" : ""}`}>{w.name}</span>
                        <span className="block truncate text-xs text-ink-soft">
                          {equipmentSummary(w)} · ~{w.minutes} min
                        </span>
                      </span>
                    </Link>
                    {d ? (
                      <Link href={`/exercise/log/${d.id}`} className="shrink-0 rounded-full bg-exercise-soft px-2.5 py-1 text-xs font-bold text-exercise-text">
                        Done {monthDay(d.date)}
                      </Link>
                    ) : w.no === nextNo ? (
                      <span className="shrink-0 rounded-full bg-exercise px-2.5 py-1 text-xs font-bold text-white">Next</span>
                    ) : skipped.has(w.no) ? (
                      <span className="shrink-0 rounded-full bg-cream px-2.5 py-1 text-xs font-bold text-ink-soft">Skipped</span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
