import { getSupabase } from "@/lib/supabase/client";
import { dateOfTimestamp, todayISO } from "@/lib/dates";
import type { GoalLog, RunningTimer } from "@/lib/types";

const db = () => getSupabase();

/** A running timer isn't counted until it's stopped. */
export const isFinished = (l: GoalLog) => !(l.started_at && !l.ended_at);

/** Logs between two dates (inclusive), running timers included. */
export async function listLogsBetween(start: string, end: string): Promise<GoalLog[]> {
  const { data, error } = await db().from("logs").select("*").gte("date", start).lte("date", end).order("created_at");
  if (error) throw error;
  return data as GoalLog[];
}

/** Every log for these steps, all time (for a goal's overall ring). */
export async function listLogsForActions(actionIds: string[]): Promise<GoalLog[]> {
  if (!actionIds.length) return [];
  const { data, error } = await db().from("logs").select("*").in("goal_action_id", actionIds).order("date").order("created_at");
  if (error) throw error;
  return data as GoalLog[];
}

/** Change a logged entry (minutes, date). */
export async function updateLog(id: string, patch: Partial<Pick<GoalLog, "minutes" | "amount" | "date">>): Promise<void> {
  const { error } = await db().from("logs").update(patch).eq("id", id);
  if (error) throw error;
}

/** Puts back a deleted log exactly as it was (for Undo). */
export async function restoreLog(log: GoalLog): Promise<void> {
  const { error } = await db().from("logs").insert(log);
  if (error) throw error;
}

/** The one running timer, if any (it lives in the database, so every device sees it). */
export async function getRunningTimer(): Promise<RunningTimer | null> {
  const { data, error } = await db()
    .from("logs")
    .select("*, goal_actions(name, unit, goals(id, name, colour))")
    .not("started_at", "is", null)
    .is("ended_at", null)
    .maybeSingle();
  if (error) throw error;
  return data as RunningTimer | null;
}

export async function startTimer(goalActionId: string): Promise<void> {
  const { error } = await db().from("logs").insert({ goal_action_id: goalActionId, date: todayISO(), started_at: new Date().toISOString() });
  if (error) {
    if (error.code === "23505") throw new Error("A timer is already running. Stop it first.");
    throw error;
  }
}

/** Stops the timer and logs it; the log counts on the day the timer started. */
export async function stopTimer(log: GoalLog, minutes: number, amount: number | null): Promise<void> {
  const { error } = await db()
    .from("logs")
    .update({ ended_at: new Date().toISOString(), minutes, amount, date: log.started_at ? dateOfTimestamp(log.started_at) : log.date })
    .eq("id", log.id);
  if (error) throw error;
}

export async function logCheck(goalActionId: string, date = todayISO(), minutes: number | null = null): Promise<GoalLog> {
  const { data, error } = await db().from("logs").insert({ goal_action_id: goalActionId, date, minutes }).select().single();
  if (error) throw error;
  return data as GoalLog;
}

export async function logNumber(goalActionId: string, amount: number, date = todayISO(), minutes: number | null = null): Promise<GoalLog> {
  const { data, error } = await db().from("logs").insert({ goal_action_id: goalActionId, date, amount, minutes }).select().single();
  if (error) throw error;
  return data as GoalLog;
}

/** Undo a log you just made, or throw away a running timer. */
export async function deleteLog(id: string): Promise<void> {
  const { error } = await db().from("logs").delete().eq("id", id);
  if (error) throw error;
}
