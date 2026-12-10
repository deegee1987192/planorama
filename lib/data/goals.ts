import { getSupabase } from "@/lib/supabase/client";
import { addDays, daysBetween, todayISO } from "@/lib/dates";
import type { Checkpoint, CheckpointStatus, Goal, GoalAction, GoalLog, GoalMeasure, GoalWithParts } from "@/lib/types";

const db = () => getSupabase();

const WITH_PARTS = "*, checkpoints(*), goal_actions(*)";

function tidy(goal: GoalWithParts): GoalWithParts {
  goal.checkpoints.sort((a, b) => a.due_date.localeCompare(b.due_date) || a.created_at.localeCompare(b.created_at));
  goal.goal_actions.sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));
  return goal;
}

// ---- Goals ------------------------------------------------------------------

/** Every goal (archived ones too), in your order, with checkpoints and actions. */
export async function listGoals(): Promise<GoalWithParts[]> {
  const { data, error } = await db().from("goals").select(WITH_PARTS).order("sort_order").order("created_at");
  if (error) throw error;
  return (data as GoalWithParts[]).map(tidy);
}

export async function getGoal(id: string): Promise<GoalWithParts | null> {
  const { data, error } = await db().from("goals").select(WITH_PARTS).eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? tidy(data as GoalWithParts) : null;
}

export type GoalInput = Pick<Goal, "name" | "result" | "tier" | "colour" | "start_date" | "measure" | "weekly_target" | "total_target">;

export async function createGoal(input: GoalInput, sortOrder: number): Promise<Goal> {
  const { data, error } = await db()
    .from("goals")
    .insert({ ...input, sort_order: sortOrder })
    .select()
    .single();
  if (error) throw error;
  return data as Goal;
}

export async function updateGoal(id: string, patch: Partial<Goal>): Promise<void> {
  const { error } = await db().from("goals").update(patch).eq("id", id);
  if (error) throw error;
}

export async function reorderGoals(ids: string[]): Promise<void> {
  const results = await Promise.all(ids.map((id, i) => db().from("goals").update({ sort_order: i }).eq("id", id)));
  const failed = results.find((r) => r.error);
  if (failed?.error) throw failed.error;
}

/**
 * Archive: off Today, Goals and future weeks. Only its future *planned* scheduled
 * actions are deleted; logs and history stay.
 */
export async function archiveGoal(goal: GoalWithParts): Promise<void> {
  const actionIds = goal.goal_actions.map((a) => a.id);
  if (actionIds.length) {
    const { error } = await db()
      .from("scheduled_actions")
      .delete()
      .in("goal_action_id", actionIds)
      .eq("status", "planned")
      .gte("date", todayISO());
    if (error) throw error;
  }
  await updateGoal(goal.id, { status: "archived", paused_until: null, paused_at: null });
}

export async function unarchiveGoal(id: string): Promise<void> {
  await updateGoal(id, { status: "active" });
}

/** Pause until a date. Checkpoints move when it resumes (see resumeGoal). */
export async function pauseGoal(id: string, until: string): Promise<void> {
  await updateGoal(id, { status: "paused", paused_until: until, paused_at: todayISO() });
}

/**
 * Resume a paused goal (by hand, or automatically on its paused-until day).
 * Its not-done checkpoints move later by the real pause length. Goals that were
 * loaded already paused have no pause start, so theirs stay put.
 * Returns how many days they moved.
 */
export async function resumeGoal(goal: GoalWithParts, on = todayISO()): Promise<number> {
  const shift = goal.paused_at ? Math.max(0, daysBetween(goal.paused_at, on)) : 0;
  if (shift > 0) await shiftCheckpoints(goal.checkpoints.filter((c) => c.status !== "done"), shift);
  await updateGoal(goal.id, { status: "active", paused_until: null, paused_at: null });
  return shift;
}

/** Runs on app load: goals whose pause has ended become active again. */
export async function resumeEndedPauses(today = todayISO()): Promise<void> {
  const { data, error } = await db()
    .from("goals")
    .select(WITH_PARTS)
    .eq("status", "paused")
    .lte("paused_until", today);
  if (error) throw error;
  for (const g of (data as GoalWithParts[]).map(tidy)) await resumeGoal(g, g.paused_until ?? today);
}

/** Everything a deleted goal had, so Undo can put it back exactly. */
export interface DeletedGoal {
  goal: Record<string, unknown>;
  checkpoints: Checkpoint[];
  actions: GoalAction[];
  scheduled: Record<string, unknown>[];
  logs: GoalLog[];
}

/** Deletes a goal for good: its logs, scheduled steps, steps and signposts go too. Returns them for Undo. */
export async function deleteGoal(goal: GoalWithParts): Promise<DeletedGoal> {
  const actionIds = goal.goal_actions.map((a) => a.id);
  let logs: GoalLog[] = [];
  let scheduled: Record<string, unknown>[] = [];
  if (actionIds.length) {
    const [l, s] = await Promise.all([
      db().from("logs").select("*").in("goal_action_id", actionIds),
      db().from("scheduled_actions").select("*").in("goal_action_id", actionIds),
    ]);
    if (l.error) throw l.error;
    if (s.error) throw s.error;
    logs = l.data as GoalLog[];
    scheduled = s.data as Record<string, unknown>[];
    // Logs block deleting their step, so they go first.
    const { error } = await db().from("logs").delete().in("goal_action_id", actionIds);
    if (error) throw error;
  }
  const { error } = await db().from("goals").delete().eq("id", goal.id);
  if (error) throw error;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { checkpoints, goal_actions, ...row } = goal;
  return { goal: row, checkpoints, actions: goal_actions, scheduled, logs };
}

/** Undo for deleteGoal. */
export async function restoreGoal(d: DeletedGoal): Promise<void> {
  const steps: [string, unknown[]][] = [
    ["goals", [d.goal]],
    ["goal_actions", d.actions],
    ["checkpoints", d.checkpoints],
    ["scheduled_actions", d.scheduled],
    ["logs", d.logs],
  ];
  for (const [table, rows] of steps) {
    if (!rows.length) continue;
    const { error } = await db().from(table).insert(rows);
    if (error) throw error;
  }
}

/**
 * The step a goal's ring card logs to: its first weekly step, or a new one
 * named after the goal when it has none yet.
 */
export async function logStepFor(goal: GoalWithParts, measure: GoalMeasure): Promise<GoalAction> {
  if (goal.goal_actions.length) return goal.goal_actions[0];
  const { data, error } = await db()
    .from("goal_actions")
    .insert({
      goal_id: goal.id,
      name: goal.name,
      per_week: null,
      hours_per_week: null,
      track_by: measure === "time" ? "timer" : "check",
      unit: "",
      preferred_days: [],
      preferred_time: null,
      sort_order: 0,
    })
    .select()
    .single();
  if (error) throw error;
  goal.goal_actions.push(data as GoalAction);
  return data as GoalAction;
}

// ---- Checkpoints ------------------------------------------------------------

/** First not-done checkpoint in date order (the one you're working on). */
export function activeCheckpoint(checkpoints: Checkpoint[]): Checkpoint | undefined {
  return checkpoints.find((c) => c.status !== "done");
}

async function shiftCheckpoints(list: Checkpoint[], days: number): Promise<void> {
  if (!days || !list.length) return;
  const results = await Promise.all(
    list.map((c) => db().from("checkpoints").update({ due_date: addDays(c.due_date, days) }).eq("id", c.id)),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) throw failed.error;
}

/** Keeps the stored status in step: done stays done, first not-done = active, the rest upcoming. */
export async function syncCheckpointStatuses(goalId: string): Promise<void> {
  const { data, error } = await db().from("checkpoints").select("*").eq("goal_id", goalId).order("due_date").order("created_at");
  if (error) throw error;
  let activeSet = false;
  const updates: { id: string; status: CheckpointStatus }[] = [];
  for (const c of data as Checkpoint[]) {
    let want: CheckpointStatus = "done";
    if (c.status !== "done") {
      want = activeSet ? "upcoming" : "active";
      activeSet = true;
    }
    if (want !== c.status) updates.push({ id: c.id, status: want });
  }
  const results = await Promise.all(updates.map((u) => db().from("checkpoints").update({ status: u.status }).eq("id", u.id)));
  const failed = results.find((r) => r.error);
  if (failed?.error) throw failed.error;
}

/** Checkpoints that move when this one is rescheduled: it and every later not-done one. */
export function checkpointsToShift(checkpoints: Checkpoint[], from: Checkpoint): Checkpoint[] {
  return checkpoints.filter((c) => c.status !== "done" && (c.id === from.id || c.due_date >= from.due_date));
}

/** Reschedule: this checkpoint and all later ones move by the same number of days. */
export async function rescheduleCheckpoint(goal: GoalWithParts, checkpoint: Checkpoint, newDate: string): Promise<number> {
  const days = daysBetween(checkpoint.due_date, newDate);
  await shiftCheckpoints(checkpointsToShift(goal.checkpoints, checkpoint), days);
  await syncCheckpointStatuses(goal.id);
  return days;
}

export type CheckpointInput = Pick<Checkpoint, "due_date" | "title" | "how_youll_know">;

export async function createCheckpoint(goalId: string, input: CheckpointInput): Promise<void> {
  const { error } = await db().from("checkpoints").insert({ goal_id: goalId, ...input });
  if (error) throw error;
  await syncCheckpointStatuses(goalId);
}

/** Adds several signposts at once (Paste signposts). Returns their ids for Undo. */
export async function createCheckpoints(goalId: string, inputs: CheckpointInput[]): Promise<string[]> {
  if (!inputs.length) return [];
  const { data, error } = await db()
    .from("checkpoints")
    .insert(inputs.map((i) => ({ goal_id: goalId, ...i })))
    .select("id");
  if (error) throw error;
  await syncCheckpointStatuses(goalId);
  return (data as { id: string }[]).map((r) => r.id);
}

/** Undo for createCheckpoints. */
export async function deleteCheckpoints(goalId: string, ids: string[]): Promise<void> {
  if (!ids.length) return;
  const { error } = await db().from("checkpoints").delete().in("id", ids);
  if (error) throw error;
  await syncCheckpointStatuses(goalId);
}

export async function updateCheckpoint(checkpoint: Checkpoint, patch: Partial<Checkpoint>): Promise<void> {
  const { error } = await db().from("checkpoints").update(patch).eq("id", checkpoint.id);
  if (error) throw error;
  if (patch.due_date !== undefined || patch.status !== undefined) await syncCheckpointStatuses(checkpoint.goal_id);
}

export async function setCheckpointReached(checkpoint: Checkpoint, reached: boolean): Promise<void> {
  await updateCheckpoint(checkpoint, reached ? { status: "done", done_at: new Date().toISOString() } : { status: "upcoming", done_at: null });
}

export async function deleteCheckpoint(checkpoint: Checkpoint): Promise<void> {
  const { error } = await db().from("checkpoints").delete().eq("id", checkpoint.id);
  if (error) throw error;
  await syncCheckpointStatuses(checkpoint.goal_id);
}

// ---- Actions ----------------------------------------------------------------

export type ActionInput = Pick<GoalAction, "name" | "per_week" | "hours_per_week" | "track_by" | "unit" | "preferred_days" | "preferred_time">;

export async function createAction(goalId: string, input: ActionInput, sortOrder: number): Promise<void> {
  const { error } = await db().from("goal_actions").insert({ goal_id: goalId, ...input, sort_order: sortOrder });
  if (error) throw error;
}

export async function updateAction(id: string, patch: Partial<GoalAction>): Promise<void> {
  const { error } = await db().from("goal_actions").update(patch).eq("id", id);
  if (error) throw error;
}

/** Deletes an action that has no logged history. Throws a friendly error if it has some. */
export async function deleteAction(id: string): Promise<void> {
  const { error } = await db().from("goal_actions").delete().eq("id", id);
  if (error) {
    if (error.code === "23503") throw new Error("This step has logged history, so it can't be deleted. Archive the goal instead.");
    throw error;
  }
}

// ---- Undo -------------------------------------------------------------------

/** Puts back a deleted signpost exactly as it was (for Undo). */
export async function restoreCheckpoint(c: Checkpoint): Promise<void> {
  const { error } = await db().from("checkpoints").insert({
    id: c.id,
    goal_id: c.goal_id,
    due_date: c.due_date,
    title: c.title,
    how_youll_know: c.how_youll_know,
    status: c.status,
    done_at: c.done_at,
    best_result: c.best_result,
  });
  if (error) throw error;
  await syncCheckpointStatuses(c.goal_id);
}

/** Puts back a deleted weekly step exactly as it was (for Undo). */
export async function restoreAction(a: GoalAction): Promise<void> {
  const { error } = await db().from("goal_actions").insert({
    id: a.id,
    goal_id: a.goal_id,
    name: a.name,
    per_week: a.per_week,
    hours_per_week: a.hours_per_week,
    track_by: a.track_by,
    unit: a.unit,
    preferred_days: a.preferred_days,
    preferred_time: a.preferred_time,
    sort_order: a.sort_order,
  });
  if (error) throw error;
}
