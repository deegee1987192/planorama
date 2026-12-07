"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { CalendarPlus, ChevronRight, Lightbulb, PanelRightClose, Plus } from "lucide-react";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useApp, useSyncedLoad } from "@/components/providers/AppProviders";
import { useToast } from "@/components/providers/ToastProvider";
import { Sheet } from "@/components/ui";
import { relativeDayLabel } from "@/lib/dates";
import {
  clearTasks,
  createTask,
  listSomedayTasks,
  moveTaskTo,
  moveTaskToSomeday,
  reorderTasks,
  setTaskDone,
  setTaskPartial,
  unclearTasks,
} from "@/lib/data/tasks";
import { useStoredBoolean } from "@/lib/use-local-storage";
import type { TaskSummary } from "@/lib/types";
import { AddTaskRow, TaskExtras } from "./DayCard";
import { DayPicker } from "./DeadlinesView";
import { SOMEDAY, dayDropId, useDropTargetDate } from "./TaskBoard";
import { TaskCheckbox } from "./TaskCheckbox";
import { TaskRow } from "./TaskRow";
import { TaskTags } from "./TaskTags";

/** Someday: tasks with no day yet, plus everything the panel and the phone sheet need. */
export function useSomeday() {
  const toast = useToast();
  const [tasks, setTasks] = useState<TaskSummary[] | null>(null);

  const load = useCallback(async () => {
    try {
      setTasks(await listSomedayTasks());
    } catch (e) {
      toast.error("Couldn't load Someday", e);
    }
  }, [toast]);

  useSyncedLoad(load, [load]);

  const forget = (id: string) => setTasks((prev) => prev?.filter((t) => t.id !== id) ?? null);

  async function add(title: string) {
    try {
      await createTask({ title, do_on: null });
      await load();
    } catch (e) {
      toast.error("Couldn't add to Someday", e);
    }
  }

  async function toggle(task: TaskSummary) {
    const done = !task.done;
    setTasks((prev) => prev?.map((t) => (t.id === task.id ? { ...t, done, partial: done ? false : t.partial } : t)) ?? null);
    try {
      await setTaskDone(task, done);
    } catch (e) {
      toast.error("Couldn't update task", e);
      void load();
    }
  }

  async function togglePartial(task: TaskSummary) {
    const partial = !task.partial;
    setTasks((prev) => prev?.map((t) => (t.id === task.id ? { ...t, partial, done: false } : t)) ?? null);
    try {
      if (task.done) await setTaskDone(task, false);
      await setTaskPartial(task.id, partial);
    } catch (e) {
      toast.error("Couldn't update task", e);
      void load();
    }
  }

  /** Removes a task from Someday, finished or not (it moves to Done for 7 days). */
  async function remove(task: TaskSummary) {
    forget(task.id);
    try {
      if (!task.done) await setTaskDone({ ...task, repeat: "none" }, true);
      await clearTasks([task.id]);
      toast.show({
        message: "Removed. It's under Done for 7 days.",
        actionLabel: "Undo",
        onAction: async () => {
          try {
            if (task.done) await unclearTasks([task.id]);
            else await setTaskDone({ ...task, repeat: "none" }, false);
          } catch (e) {
            toast.error("Couldn't undo", e);
          }
          void load();
        },
      });
    } catch (e) {
      toast.error("Couldn't remove", e);
      void load();
    }
  }

  async function reorder(orderedIds: string[]) {
    setTasks((prev) => prev?.map((t) => (orderedIds.includes(t.id) ? { ...t, sort_order: orderedIds.indexOf(t.id) } : t)) ?? null);
    try {
      await reorderTasks(orderedIds);
    } catch (e) {
      toast.error("Couldn't save the new order", e);
      void load();
    }
  }

  /** A task dragged in from a day. */
  async function take(task: TaskSummary, orderedIds: string[]) {
    setTasks((prev) => {
      const list = (prev ?? []).filter((t) => t.id !== task.id);
      const moved = { ...task, do_on: null, carried_over: false, rolled_from: null };
      return [...list, moved].map((t) => ({ ...t, sort_order: orderedIds.indexOf(t.id) }));
    });
    try {
      await moveTaskToSomeday(task.id, orderedIds);
      toast.show({ message: "Moved to Someday" });
    } catch (e) {
      toast.error("Couldn't move task", e);
      void load();
    }
  }

  /** Gives a task a day (the phone's Schedule button). */
  async function schedule(task: TaskSummary, date: string) {
    forget(task.id);
    try {
      await moveTaskTo(task.id, date);
      toast.show({ message: `Moved to ${relativeDayLabel(date)}` });
    } catch (e) {
      toast.error("Couldn't move task", e);
      void load();
    }
  }

  const sorted = tasks ? [...tasks].sort((a, b) => a.sort_order - b.sort_order) : null;
  const openCount = (tasks ?? []).filter((t) => !t.done).length;

  return { tasks: sorted, openCount, load, forget, add, toggle, togglePartial, remove, reorder, take, schedule };
}

export type SomedayState = ReturnType<typeof useSomeday>;

/**
 * Laptop: the Someday column beside the week. Must be inside a <TaskBoard> whose
 * byDay includes SOMEDAY, so tasks drag between it and the days.
 */
export function SomedayPanel({ someday }: { someday: SomedayState }) {
  const { today } = useApp();
  const [open, setOpen] = useStoredBoolean("planorama.somedayOpen", true);
  const { setNodeRef } = useDroppable({ id: dayDropId(SOMEDAY) });
  const isDropTarget = useDropTargetDate() === SOMEDAY;
  const tasks = someday.tasks ?? [];

  if (!open) {
    return (
      <button
        ref={setNodeRef}
        type="button"
        onClick={() => setOpen(true)}
        className={`card hidden w-11 shrink-0 flex-col items-center gap-2 self-start py-4 text-sm font-bold text-todo-text lg:flex ${
          isDropTarget ? "bg-todo-soft ring-2 ring-todo/50" : ""
        }`}
        aria-label={`Show Someday (${someday.openCount})`}
        title="Show Someday"
      >
        <Lightbulb size={18} />
        <span className="[writing-mode:vertical-rl]">Someday</span>
        {someday.openCount > 0 && <span className="text-xs text-ink-soft">{someday.openCount}</span>}
      </button>
    );
  }

  return (
    <aside
      ref={setNodeRef}
      className={`card hidden w-64 shrink-0 flex-col self-start px-1.5 pb-2 pt-3 transition lg:sticky lg:top-4 lg:flex ${
        isDropTarget ? "bg-todo-soft/60 ring-2 ring-todo/50" : ""
      }`}
      aria-label="Someday"
    >
      <div className="flex items-center justify-between px-2">
        <h2 className="flex items-center gap-1.5 text-lg font-bold text-ink">
          <Lightbulb size={18} className="text-todo-text" /> Someday
        </h2>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="icon-btn -mr-1 h-9 w-9 text-ink-faint hover:bg-black/5"
          aria-label="Hide Someday"
          title="Hide Someday"
        >
          <PanelRightClose size={18} />
        </button>
      </div>
      <p className="px-2 pb-1 text-xs text-ink-soft">No day yet. Drag onto a day when you know.</p>

      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <ul className="min-h-[8px]">
          {tasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              today={today}
              onToggle={someday.toggle}
              onPartial={someday.togglePartial}
              onRemove={someday.remove}
              extras={<TaskExtras task={task} />}
            />
          ))}
        </ul>
      </SortableContext>

      <AddTaskRow date={SOMEDAY} onAdd={(_, title) => someday.add(title)} label="Add to Someday" />
    </aside>
  );
}

/** Opens the Someday sheet (phone, and laptop views without the side column). */
export function SomedayButton({ count, onClick, className = "" }: { count: number; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={count > 0 ? `Someday, ${count} waiting` : "Someday"}
      className={`btn relative bg-white px-3 text-ink-soft shadow-card ${className}`}
    >
      <Lightbulb size={18} />
      <span className="hidden sm:inline">Someday</span>
      {count > 0 && (
        <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-todo px-1 text-[10px] font-bold text-white">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </button>
  );
}

/** Phone: Someday as a sheet. Each item has a Schedule button to give it a day. */
export function SomedaySheet({ open, onClose, someday }: { open: boolean; onClose: () => void; someday: SomedayState }) {
  const { today, refreshData } = useApp();
  const [title, setTitle] = useState("");
  const [picking, setPicking] = useState<string | null>(null);
  const tasks = someday.tasks ?? [];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = title.trim();
    if (!value) return;
    setTitle("");
    await someday.add(value);
  }

  async function schedule(task: TaskSummary, date: string) {
    setPicking(null);
    await someday.schedule(task, date);
    refreshData(); // so the day views pick it up
  }

  return (
    <Sheet open={open} onClose={onClose} title="Someday">
      <p className="-mt-2 mb-3 text-sm text-ink-soft">Things with no day yet. Schedule one when you know where it goes.</p>

      <form onSubmit={submit} className="mb-3 flex gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add something"
          enterKeyHint="done"
          className="field"
          aria-label="Add to Someday"
        />
        <button type="submit" className="icon-btn bg-todo text-white" aria-label="Add" disabled={!title.trim()}>
          <Plus size={20} />
        </button>
      </form>

      {someday.tasks === null ? (
        <div className="h-14 animate-pulse rounded-2xl bg-cream" />
      ) : tasks.length === 0 ? (
        <p className="rounded-2xl bg-cream px-4 py-6 text-center text-sm text-ink-soft">Nothing here yet. Add the things you want to get to.</p>
      ) : (
        <ul className="divide-y divide-black/5">
          {tasks.map((task) => (
            <li key={task.id} className="py-1">
              <div className="flex items-start">
                <TaskCheckbox
                  checked={task.done}
                  partial={task.partial}
                  onChange={() => someday.toggle(task)}
                  onPartial={() => someday.togglePartial(task)}
                  label={`Mark "${task.title}" done`}
                />
                <Link href={`/task/${task.id}`} onClick={onClose} className="min-h-[44px] min-w-0 flex-1 py-2.5">
                  <span className={`block break-words text-[15px] leading-snug ${task.done ? "text-ink-faint line-through" : "text-ink"}`}>
                    {task.title}
                  </span>
                  <TaskTags task={task} today={today} />
                </Link>
                {task.done ? (
                  <button type="button" onClick={() => someday.remove(task)} className="btn px-3 text-xs text-ink-soft hover:bg-black/5">
                    Remove
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPicking(picking === task.id ? null : task.id)}
                    aria-expanded={picking === task.id}
                    aria-label={`Schedule "${task.title}"`}
                    className={`icon-btn ${picking === task.id ? "bg-todo-soft text-todo-text" : "text-todo-text hover:bg-todo-soft/60"}`}
                  >
                    {picking === task.id ? <ChevronRight size={20} className="rotate-90" /> : <CalendarPlus size={20} />}
                  </button>
                )}
              </div>
              {picking === task.id && (
                <div className="mb-2 rounded-2xl bg-cream p-3">
                  <DayPicker today={today} deadline={task.deadline} onPick={(d) => schedule(task, d)} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
