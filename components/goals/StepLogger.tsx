"use client";

import { useState } from "react";
import { Check, Play } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { useToast } from "@/components/providers/ToastProvider";
import { deleteLog, isFinished, logCheck, logNumber, startTimer } from "@/lib/data/logs";
import type { GoalAction, GoalLog, RunningTimer } from "@/lib/types";
import { sessionMinutes } from "@/lib/goal-progress";

/**
 * The log control for one weekly step, depending on how it's tracked:
 * check = tick for today, timer = Start timer, number = type a number and Log.
 */
export function StepLogger({
  action,
  colour,
  logs,
  today,
  running,
  onChanged,
}: {
  action: GoalAction;
  colour: string;
  logs: GoalLog[];
  today: string;
  running: RunningTimer | null;
  onChanged: () => void | Promise<void>;
}) {
  const toast = useToast();
  const { refreshData } = useApp();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);

  const todays = logs.filter((l) => l.goal_action_id === action.id && l.date === today && isFinished(l));
  const isRunningHere = running?.goal_action_id === action.id;

  async function run(work: () => Promise<unknown>, message?: string, undo?: () => Promise<unknown>) {
    setBusy(true);
    try {
      await work();
      if (message)
        toast.show({
          message,
          ...(undo
            ? {
                actionLabel: "Undo",
                onAction: async () => {
                  try {
                    await undo();
                  } catch (e) {
                    toast.error("Couldn't undo", e);
                  }
                  await onChanged();
                  refreshData();
                },
              }
            : {}),
        });
    } catch (e) {
      toast.error(e instanceof Error && e.message.startsWith("A timer") ? e.message : "Couldn't log it", e);
    } finally {
      setBusy(false);
    }
    await onChanged();
    refreshData();
  }

  if (action.track_by === "check") {
    const done = todays.length > 0;
    return (
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={done ? `${action.name} done today. Tap to undo` : `Mark ${action.name} done today`}
        disabled={busy}
        onClick={() =>
          done
            ? run(() => deleteLog(todays[todays.length - 1].id), "Unticked", () => logCheck(action.id, today, sessionMinutes(action)))
            : run(async () => {
                const log = await logCheck(action.id, today, sessionMinutes(action));
                undoId = log.id;
              }, `${action.name}: done`, () => deleteLog(undoId))
        }
        className="flex h-11 w-11 shrink-0 items-center justify-center"
      >
        <span
          className="flex h-[26px] w-[26px] items-center justify-center rounded-lg border-2"
          style={done ? { backgroundColor: colour, borderColor: colour } : { borderColor: "#A39587", backgroundColor: "#fff" }}
        >
          {done && <Check size={16} strokeWidth={3} className="text-white" />}
        </span>
      </button>
    );
  }

  if (action.track_by === "timer") {
    if (isRunningHere) return <span className="shrink-0 rounded-full bg-black/[0.06] px-3 py-1.5 text-xs font-extrabold text-ink-soft">Running…</span>;
    return (
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          if (running) return toast.error("A timer is already running. Stop it first.");
          void run(() => startTimer(action.id), `Timer started: ${action.name}`);
        }}
        className="btn min-h-[38px] shrink-0 bg-ink px-3 text-xs text-white"
      >
        <Play size={12} fill="currentColor" /> Start timer
      </button>
    );
  }

  // number
  const n = Number(value);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!value.trim() || !Number.isFinite(n)) return;
        setValue("");
        void run(async () => {
          const log = await logNumber(action.id, n, today, sessionMinutes(action));
          undoId = log.id;
        }, `Logged ${n}${action.unit ? ` ${action.unit}` : ""}`, () => deleteLog(undoId));
      }}
      className="flex shrink-0 items-center gap-1"
    >
      <input
        type="number"
        inputMode="decimal"
        step="any"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={action.unit || "0"}
        aria-label={`${action.name}${action.unit ? ` in ${action.unit}` : ""}`}
        className="h-[38px] w-20 rounded-xl bg-cream px-2 text-center text-sm outline-none focus:ring-2 focus:ring-ink/20"
      />
      <button type="submit" disabled={busy || !value.trim()} className="btn min-h-[38px] bg-ink px-3 text-xs text-white">
        Log
      </button>
    </form>
  );
}

// Id of the log just made, for the toast's Undo (one toast at a time).
let undoId = "";
