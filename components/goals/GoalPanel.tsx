"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarCheck, Check, ClipboardPaste, Flag, Inbox, Minus, Pencil, Plus, Settings2, Trash2, X } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { useToast } from "@/components/providers/ToastProvider";
import { Sheet } from "@/components/ui";
import { CheckpointForm } from "@/components/goals/GoalForms";
import { GoalHistorySection } from "@/components/goals/GoalHistory";
import { PasteSignposts } from "@/components/goals/PasteSignposts";
import { createCheckpoint, createCheckpoints, deleteCheckpoints, logStepFor, setCheckpointReached } from "@/lib/data/goals";
import { deleteLog, isFinished, logCheck, restoreLog, updateLog } from "@/lib/data/logs";
import { createTask, deleteTask } from "@/lib/data/tasks";
import { daysBetween, monthDay, relativeDayLabel } from "@/lib/dates";
import { goalHistory } from "@/lib/goal-history";
import type { GoalRings } from "@/lib/goal-rings";
import type { Checkpoint, GoalLog, GoalWithParts } from "@/lib/types";

const RECENT = 8;

/** An opened goal: its signposts (reach, add to Someday or onto their due day), recent time or counts to fix, Edit and Delete. */
export function GoalPanel({
  goal,
  rings,
  logs,
  today,
  onChanged,
  onEdit,
  onDelete,
}: {
  goal: GoalWithParts;
  rings: GoalRings;
  /** All of this goal's logs. */
  logs: GoalLog[];
  today: string;
  onChanged: () => Promise<void>;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const toast = useToast();
  const { refreshData } = useApp();
  const [addingSignpost, setAddingSignpost] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [adding, setAdding] = useState(false);
  const measure = rings.measure;

  async function run(work: () => Promise<unknown>, message: string | null, undo?: () => Promise<unknown>) {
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
      toast.error("Couldn't save that", e);
    }
    await onChanged();
    refreshData();
  }

  const ids = new Set(goal.goal_actions.map((a) => a.id));
  const finished = logs.filter((l) => ids.has(l.goal_action_id) && isFinished(l)).sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));

  return (
    <section className="card p-4" style={{ borderLeft: `5px solid ${goal.colour}` }} aria-label={`${goal.name} details`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg font-extrabold leading-tight">{goal.name}</h2>
          {goal.result && <p className="text-xs text-ink-soft">Done looks like: {goal.result}</p>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={onEdit} className="btn min-h-[38px] bg-cream px-3 text-xs text-ink">
            <Pencil size={14} /> Edit
          </button>
          <Link href={`/goals/${goal.id}`} className="btn min-h-[38px] bg-cream px-3 text-xs text-ink">
            <Settings2 size={14} /> Steps, pause
          </Link>
          <button type="button" onClick={onDelete} className="btn min-h-[38px] bg-danger-soft px-3 text-xs text-danger-text">
            <Trash2 size={14} /> Delete
          </button>
        </div>
      </div>

      {/* Signposts */}
      <div className="mt-4 flex items-center justify-between">
        <h3 className="text-xs font-extrabold uppercase tracking-wide text-ink-soft">Signposts</h3>
        <div className="flex">
          <button type="button" onClick={() => setPasting(true)} className="btn min-h-[34px] px-2 text-xs text-ink-soft">
            <ClipboardPaste size={14} /> Paste list
          </button>
          <button type="button" onClick={() => setAddingSignpost(true)} className="btn min-h-[34px] px-2 text-xs text-ink-soft">
            <Plus size={14} /> Add
          </button>
        </div>
      </div>
      {goal.checkpoints.length === 0 ? (
        <p className="py-2 text-sm text-ink-soft">No signposts yet. Add them one by one, or paste a list from an AI chat.</p>
      ) : (
        <ul>
          {goal.checkpoints.map((c) => (
            <SignpostRow
              key={c.id}
              goal={goal}
              checkpoint={c}
              today={today}
              onReached={(reached) =>
                run(() => setCheckpointReached(c, reached), reached ? `Reached: ${c.title}` : "Marked not reached", () => setCheckpointReached(c, !reached))
              }
              onAdd={(doOn) => {
                let id = "";
                return run(
                  async () => {
                    const t = await createTask({ title: `${goal.name}: ${c.title}`, do_on: doOn, deadline: c.due_date });
                    id = t.id;
                  },
                  doOn ? `Added to To-Do on ${doOn === today ? "today" : monthDay(doOn)}` : "Added to Someday. Drag it onto a day in Week.",
                  () => deleteTask(id),
                );
              }}
            />
          ))}
        </ul>
      )}

      <div className="mt-4">
        <GoalHistorySection history={goalHistory(goal, logs, today)} colour={goal.colour} />
      </div>

      {/* Recent entries */}
      <div className="mt-4 flex items-center justify-between">
        <h3 className="text-xs font-extrabold uppercase tracking-wide text-ink-soft">Recent {measure === "time" ? "time" : "counts"}</h3>
        <button type="button" onClick={() => setAdding(true)} className="btn min-h-[34px] px-2 text-xs text-ink-soft">
          <Plus size={14} /> Add by hand
        </button>
      </div>
      {finished.length === 0 ? (
        <p className="py-2 text-sm text-ink-soft">Nothing logged yet. {measure === "time" ? "Tap play on the ring to start a timer." : "Tap +1 on the ring."}</p>
      ) : measure === "time" ? (
        <ul>
          {finished.slice(0, RECENT).map((l) => (
            <TimeEntry
              key={l.id}
              log={l}
              today={today}
              onSave={(minutes) => run(() => updateLog(l.id, { minutes }), `Changed to ${minutes} min`, () => updateLog(l.id, { minutes: l.minutes }))}
              onRemove={() => run(() => deleteLog(l.id), "Entry removed", () => restoreLog(l))}
            />
          ))}
        </ul>
      ) : (
        <ul>
          {groupByDate(finished)
            .slice(0, RECENT)
            .map(([date, list]) => (
              <li key={date} className="flex min-h-[44px] items-center gap-2 border-t border-line text-sm">
                <span className="flex-1">{relativeDayLabel(date, today)}</span>
                <button
                  type="button"
                  aria-label={`Remove one from ${relativeDayLabel(date, today)}`}
                  onClick={() => run(() => deleteLog(list[0].id), "Removed one", () => restoreLog(list[0]))}
                  className="icon-btn h-9 w-9 bg-cream text-ink-soft"
                >
                  <Minus size={16} />
                </button>
                <span className="w-8 text-center font-extrabold tabular-nums">{list.length}</span>
                <button
                  type="button"
                  aria-label={`Add one to ${relativeDayLabel(date, today)}`}
                  onClick={() =>
                    run(async () => {
                      const step = await logStepFor(goal, measure);
                      await logCheck(step.id, date);
                    }, null)
                  }
                  className="icon-btn h-9 w-9 bg-cream text-ink-soft"
                >
                  <Plus size={16} />
                </button>
              </li>
            ))}
        </ul>
      )}

      <Sheet open={addingSignpost} onClose={() => setAddingSignpost(false)} title="New signpost">
        {addingSignpost && (
          <CheckpointForm
            onSave={(values) => {
              setAddingSignpost(false);
              void run(() => createCheckpoint(goal.id, values), "Signpost added");
            }}
          />
        )}
      </Sheet>

      <Sheet open={pasting} onClose={() => setPasting(false)} title="Paste signposts">
        {pasting && (
          <PasteSignposts
            goalName={goal.name}
            today={today}
            onSave={(items) => {
              setPasting(false);
              let ids: string[] = [];
              void run(
                async () => {
                  ids = await createCheckpoints(goal.id, items.map((i) => ({ ...i, how_youll_know: "" })));
                },
                `Added ${items.length} signpost${items.length === 1 ? "" : "s"}`,
                () => deleteCheckpoints(goal.id, ids),
              );
            }}
          />
        )}
      </Sheet>

      <Sheet open={adding} onClose={() => setAdding(false)} title={measure === "time" ? "Add time" : "Add to the count"}>
        {adding && (
          <AddByHand
            measure={measure}
            today={today}
            onSave={async (date, value) => {
              setAdding(false);
              const made: GoalLog[] = [];
              await run(
                async () => {
                  const step = await logStepFor(goal, measure);
                  if (measure === "time") made.push(await logCheck(step.id, date, value));
                  else for (let i = 0; i < value; i++) made.push(await logCheck(step.id, date));
                },
                measure === "time" ? `Added ${value} min` : `Added ${value}`,
                () => Promise.all(made.map((l) => deleteLog(l.id))),
              );
            }}
          />
        )}
      </Sheet>
    </section>
  );
}

function groupByDate(logs: GoalLog[]): [string, GoalLog[]][] {
  const map = new Map<string, GoalLog[]>();
  for (const l of logs) map.set(l.date, [...(map.get(l.date) ?? []), l]);
  return Array.from(map.entries());
}

function SignpostRow({
  goal,
  checkpoint: c,
  today,
  onReached,
  onAdd,
}: {
  goal: GoalWithParts;
  checkpoint: Checkpoint;
  today: string;
  onReached: (reached: boolean) => void;
  /** Make a To-Do task: on this day, or Someday when null. */
  onAdd: (doOn: string | null) => void;
}) {
  const done = c.status === "done";
  const left = daysBetween(today, c.due_date);
  // Overdue signposts go on today rather than a day that has passed.
  const doOn = c.due_date < today ? today : c.due_date;
  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line py-2">
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={done ? `${c.title} reached. Tap to undo` : `Mark ${c.title} reached`}
        onClick={() => onReached(!done)}
        className="flex h-9 w-9 shrink-0 items-center justify-center"
      >
        <span
          className="flex h-6 w-6 items-center justify-center rounded-full border-2"
          style={done ? { backgroundColor: goal.colour, borderColor: goal.colour } : { borderColor: goal.colour }}
        >
          {done ? <Check size={14} strokeWidth={3} className="text-white" /> : <Flag size={11} style={{ color: goal.colour }} />}
        </span>
      </button>
      <div className={`min-w-0 flex-1 ${done ? "text-ink-faint line-through" : ""}`}>
        <p className="text-sm font-bold leading-snug">{c.title}</p>
        <p className="text-xs text-ink-soft no-underline">
          by {monthDay(c.due_date)}
          {!done && (
            <span className={left < 0 ? "font-bold text-danger-text" : left <= 7 ? "font-bold text-[#8F2F12]" : ""}>
              {" · "}
              {left > 0 ? `${left} day${left === 1 ? "" : "s"} left` : left === 0 ? "due today" : `${-left} day${left === -1 ? "" : "s"} over`}
            </span>
          )}
        </p>
      </div>
      {!done && (
        <div className="ml-11 flex basis-full gap-1.5">
          <button type="button" onClick={() => onAdd(doOn)} className="btn min-h-[36px] border border-line bg-white px-3 text-xs text-ink">
            <CalendarCheck size={14} /> {doOn === today ? "Today" : `On ${monthDay(doOn)}`}
          </button>
          <button type="button" onClick={() => onAdd(null)} className="btn min-h-[36px] border border-line bg-white px-3 text-xs text-ink">
            <Inbox size={14} /> Someday
          </button>
        </div>
      )}
    </li>
  );
}

function TimeEntry({ log, today, onSave, onRemove }: { log: GoalLog; today: string; onSave: (minutes: number) => void; onRemove: () => void }) {
  const [value, setValue] = useState(String(log.minutes ?? 0));
  const commit = () => {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n) || n <= 0) return setValue(String(log.minutes ?? 0));
    if (n !== Number(log.minutes ?? 0)) onSave(n);
  };
  return (
    <li className="flex min-h-[44px] items-center gap-2 border-t border-line text-sm">
      <span className="flex-1">{relativeDayLabel(log.date, today)}</span>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
        aria-label={`Minutes on ${relativeDayLabel(log.date, today)}`}
        className="h-9 w-16 rounded-xl bg-cream px-2 text-right text-sm outline-none focus:ring-2 focus:ring-ink/20"
      />
      <span className="w-7 text-xs text-ink-soft">min</span>
      <button type="button" onClick={onRemove} aria-label="Remove entry" className="icon-btn h-9 w-9 text-ink-soft hover:bg-black/5">
        <X size={16} />
      </button>
    </li>
  );
}

function AddByHand({ measure, today, onSave }: { measure: "time" | "count"; today: string; onSave: (date: string, value: number) => void }) {
  const [date, setDate] = useState(today);
  const [value, setValue] = useState(measure === "time" ? "30" : "1");
  const n = Math.round(Number(value));
  const valid = Boolean(date) && Number.isFinite(n) && n > 0 && (measure === "time" || n <= 50);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSave(date, n);
      }}
      className="space-y-4"
    >
      <div>
        <label className="label" htmlFor="add-date">
          Day
        </label>
        <input id="add-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} className="field" />
      </div>
      <div>
        <label className="label" htmlFor="add-value">
          {measure === "time" ? "Minutes" : "How many times"}
        </label>
        <input id="add-value" type="number" inputMode="numeric" min={1} value={value} onChange={(e) => setValue(e.target.value)} className="field" />
      </div>
      <button type="submit" disabled={!valid} className="btn w-full bg-ink text-white">
        Add
      </button>
    </form>
  );
}
