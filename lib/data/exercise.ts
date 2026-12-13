import { getSupabase } from "@/lib/supabase/client";
import { todayISO } from "@/lib/dates";
import { logStepFor } from "@/lib/data/goals";
import { deleteLog, logCheck, restoreLog, updateLog } from "@/lib/data/logs";
import { PLAN_SIZE } from "@/lib/exercise/plan";
import type { ExerciseLog, ExerciseState, GoalLog, GoalWithParts } from "@/lib/types";

const db = () => getSupabase();

const num = (v: unknown) => (v == null ? null : Number(v));
const tidy = (l: ExerciseLog): ExerciseLog => ({ ...l, minutes: num(l.minutes), calories: num(l.calories), entries: l.entries ?? {} });

/** Every workout logged (drafts too), oldest first. */
export async function listExerciseLogs(): Promise<ExerciseLog[]> {
  const { data, error } = await db().from("exercise_logs").select("*").order("date").order("created_at");
  if (error) throw error;
  return (data as ExerciseLog[]).map(tidy);
}

export async function createExerciseDraft(workoutNo: number, patch: Partial<ExerciseLog>): Promise<ExerciseLog> {
  const { data, error } = await db()
    .from("exercise_logs")
    .insert({ workout_no: workoutNo, status: "draft", date: todayISO(), ...patch })
    .select()
    .single();
  if (error) throw error;
  return tidy(data as ExerciseLog);
}

export async function updateExerciseLog(id: string, patch: Partial<ExerciseLog>): Promise<void> {
  const { error } = await db().from("exercise_logs").update(patch).eq("id", id);
  if (error) throw error;
}

type Finish = Pick<ExerciseLog, "date" | "minutes" | "calories" | "feeling" | "note" | "entries">;

/**
 * Saves a workout as done (or saves changes to one already done) and keeps its minutes
 * on the chosen goal: updates the goal log it already has, or adds one.
 * Returns the goal's name when minutes were counted.
 */
export async function finishExerciseLog(log: ExerciseLog, values: Finish, goal: GoalWithParts | null): Promise<string | null> {
  let goalLogId = log.goal_log_id;
  let counted: string | null = null;
  const minutes = values.minutes ?? 0;
  if (goalLogId) {
    try {
      await updateLog(goalLogId, { minutes, date: values.date });
      counted = goal?.name ?? "your goal";
    } catch {
      goalLogId = null;
    }
  } else if (goal && minutes > 0) {
    const step = await logStepFor(goal, "time");
    const gl = await logCheck(step.id, values.date, minutes);
    goalLogId = gl.id;
    counted = goal.name;
  }
  await updateExerciseLog(log.id, { ...values, status: "done", goal_log_id: goalLogId });
  return counted;
}

export interface DeletedWorkout {
  log: ExerciseLog;
  goalLog: GoalLog | null;
}

/** Deletes a workout and the minutes it added to a goal. Keep the result for Undo. */
export async function deleteExerciseLog(log: ExerciseLog): Promise<DeletedWorkout> {
  let goalLog: GoalLog | null = null;
  if (log.goal_log_id) {
    const { data } = await db().from("logs").select("*").eq("id", log.goal_log_id).maybeSingle();
    goalLog = (data as GoalLog | null) ?? null;
  }
  const { error } = await db().from("exercise_logs").delete().eq("id", log.id);
  if (error) throw error;
  if (goalLog) await deleteLog(goalLog.id);
  return { log, goalLog };
}

export async function restoreExerciseLog({ log, goalLog }: DeletedWorkout): Promise<void> {
  if (goalLog) await restoreLog(goalLog);
  const { error } = await db().from("exercise_logs").insert({ ...log, goal_log_id: goalLog ? log.goal_log_id : null });
  if (error) throw error;
}

// ---- Plan order and goal ------------------------------------------------------

export async function getExerciseState(): Promise<ExerciseState | null> {
  const { data, error } = await db().from("exercise_state").select("*").maybeSingle();
  if (error) throw error;
  return data as ExerciseState | null;
}

export async function saveExerciseState(patch: Partial<Pick<ExerciseState, "workout_order" | "goal_id">>): Promise<void> {
  const { data, error } = await db().from("exercise_state").update(patch).not("user_id", "is", null).select("user_id");
  if (error) throw error;
  if (data && data.length) return;
  const { error: insertError } = await db().from("exercise_state").insert(patch);
  if (insertError) throw insertError;
}

export const planOrder = (state: ExerciseState | null): number[] => {
  const saved = (state?.workout_order ?? []).filter((n) => n >= 1 && n <= PLAN_SIZE);
  const missing = Array.from({ length: PLAN_SIZE }, (_, i) => i + 1).filter((n) => !saved.includes(n));
  return [...saved, ...missing];
};

/** The first workout in plan order that hasn't been done. */
export function nextWorkoutNo(state: ExerciseState | null, logs: ExerciseLog[]): number | null {
  const done = new Set(logs.filter((l) => l.status === "done").map((l) => l.workout_no));
  return planOrder(state).find((n) => !done.has(n)) ?? null;
}

/** Moves a workout to the end of the plan. */
export async function skipWorkout(state: ExerciseState | null, no: number): Promise<number[]> {
  const order = planOrder(state).filter((n) => n !== no);
  order.push(no);
  await saveExerciseState({ workout_order: order });
  return order;
}
