"use client";

import { useState } from "react";
import { Archive, ArchiveRestore, Pause, Play, Trash2 } from "lucide-react";
import { useToast } from "@/components/providers/ToastProvider";
import { archiveGoal, deleteGoal, pauseGoal, restoreGoal, resumeGoal, unarchiveGoal, updateGoal } from "@/lib/data/goals";
import { addDays, monthDay, todayISO } from "@/lib/dates";
import type { GoalWithParts } from "@/lib/types";

/** Pause until a date / Resume, Archive / Unarchive, and Delete, for one goal. */
export function GoalStatusControls({
  goal,
  onChanged,
  onDeleted,
}: {
  goal: GoalWithParts;
  onChanged: () => void;
  /** Called after a delete instead of onChanged (e.g. to leave the goal's own page). */
  onDeleted?: () => void;
}) {
  const toast = useToast();
  const [pausing, setPausing] = useState(false);
  const [until, setUntil] = useState(addDays(todayISO(), 14));
  const [busy, setBusy] = useState(false);

  async function run(work: () => Promise<string>, undo?: () => Promise<unknown>) {
    setBusy(true);
    try {
      const message = await work();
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
                onChanged();
              },
            }
          : {}),
      });
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error && !("code" in e) ? e.message : "Couldn't update the goal", e);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete "${goal.name}" for good, with all its signposts and logged time? You can undo for a few seconds.`)) return;
    setBusy(true);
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
          onChanged();
        },
      });
      (onDeleted ?? onChanged)();
    } catch (e) {
      toast.error("Couldn't delete the goal", e);
    } finally {
      setBusy(false);
    }
  }

  const deleteButton = (
    <button type="button" disabled={busy} onClick={() => void remove()} className="btn w-full text-danger-text">
      <Trash2 size={18} /> Delete goal
    </button>
  );

  if (goal.status === "archived") {
    return (
      <div className="space-y-2">
        <button type="button" disabled={busy} onClick={() => run(async () => (await unarchiveGoal(goal.id), "Goal is back"))} className="btn w-full bg-white text-ink shadow-card">
          <ArchiveRestore size={18} /> Unarchive
        </button>
        {deleteButton}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {goal.status === "paused" ? (
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const moved = await resumeGoal(goal);
              return moved ? `Resumed. Signposts moved ${moved} day${moved === 1 ? "" : "s"} later.` : "Resumed";
            })
          }
          className="btn w-full bg-white text-ink shadow-card"
        >
          <Play size={18} /> Resume now{goal.paused_until ? ` (paused until ${monthDay(goal.paused_until)})` : ""}
        </button>
      ) : pausing ? (
        <div className="rounded-2xl bg-cream p-3">
          <label className="label" htmlFor="pause-until">
            Pause until
          </label>
          <input id="pause-until" type="date" min={addDays(todayISO(), 1)} value={until} onChange={(e) => setUntil(e.target.value)} className="field bg-white" />
          <p className="mt-1.5 text-xs text-ink-soft">When it resumes, its signposts not yet reached move later by the length of the pause.</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              disabled={busy || !until || until <= todayISO()}
              onClick={() => run(async () => (await pauseGoal(goal.id, until), `Paused until ${monthDay(until)}`), () => updateGoal(goal.id, { status: "active", paused_until: null, paused_at: null }))}
              className="btn flex-1 bg-ink text-white"
            >
              Pause
            </button>
            <button type="button" onClick={() => setPausing(false)} className="btn flex-1 bg-white text-ink">
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setPausing(true)} className="btn w-full bg-white text-ink shadow-card">
          <Pause size={18} /> Pause until a date
        </button>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          const before = { status: goal.status, paused_until: goal.paused_until, paused_at: goal.paused_at };
          void run(async () => (await archiveGoal(goal), `Archived "${goal.name}". Find it under Manage > Archived.`), () => updateGoal(goal.id, before));
        }}
        className="btn w-full text-ink-soft"
      >
        <Archive size={18} /> Archive
      </button>
      {deleteButton}
    </div>
  );
}
