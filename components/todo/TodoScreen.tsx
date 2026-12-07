"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, CalendarOff, ChevronLeft, ChevronRight, UserRound, X } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { AskSoonButton, InboxButton, LoadingCards, PageHeader, Segmented } from "@/components/ui";
import { addDays, dateRange, monthDay } from "@/lib/dates";
import type { TaskSummary } from "@/lib/types";
import { useStoredBoolean } from "@/lib/use-local-storage";
import { DayCard } from "./DayCard";
import { DayEvents } from "./DayEvents";
import { DayView } from "./DayView";
import { SOMEDAY, TaskBoard } from "./TaskBoard";
import { SomedayButton, SomedayPanel, SomedaySheet, useSomeday, type SomedayState } from "./Someday";
import { DeadlinesView } from "./DeadlinesView";
import { DoneView } from "./DoneView";
import { MonthView } from "./MonthView";
import { useCalendarEvents, useDayTasks } from "./useDayTasks";

type Mode = "day" | "week" | "month" | "deadlines" | "done";

export function TodoScreen() {
  const [mode, setMode] = useState<Mode>("week");
  // Shows read-only events from the calendar feeds (see lib/calendar) in the day cards.
  const [calendarOn, setCalendarOn] = useStoredBoolean("planorama.calendarOn", false);
  const someday = useSomeday();
  const [somedayOpen, setSomedayOpen] = useState(false);

  return (
    <>
      <PageHeader title="Today" colorClass="text-todo-text">
        <AskSoonButton />
        <InboxButton />
        {/* In Week view laptops show Someday as a column instead. */}
        <SomedayButton
          count={someday.openCount}
          onClick={() => setSomedayOpen(true)}
          className={mode === "week" ? "lg:hidden" : ""}
        />
        <button
          type="button"
          onClick={() => setCalendarOn(!calendarOn)}
          aria-pressed={calendarOn}
          className={`btn px-3 ${calendarOn ? "bg-todo-soft text-todo-text" : "bg-white text-ink-soft shadow-card"}`}
        >
          {calendarOn ? <CalendarDays size={18} /> : <CalendarOff size={18} />}
          <span className="hidden sm:inline">Calendar</span> {calendarOn ? "on" : "off"}
        </button>
        <Link href="/account" aria-label="Account" className="icon-btn bg-white text-ink-soft shadow-card">
          <UserRound size={18} />
        </Link>
      </PageHeader>

      <Segmented<Mode>
        label="View"
        options={[
          { value: "day", label: "Day" },
          { value: "week", label: "Week" },
          { value: "month", label: "Calendar" },
          { value: "deadlines", label: "Deadlines" },
          { value: "done", label: "Done" },
        ]}
        value={mode}
        onChange={setMode}
        activeClass="bg-todo text-white shadow-card"
        className="mx-auto mb-4 max-w-2xl"
      />

      {mode === "day" && <DayView calendarOn={calendarOn} />}
      {mode === "week" && <WeekView calendarOn={calendarOn} someday={someday} />}
      {mode === "month" && <MonthView calendarOn={calendarOn} />}
      {mode === "deadlines" && (
        <div className="mx-auto max-w-2xl">
          <DeadlinesView />
        </div>
      )}
      {mode === "done" && (
        <div className="mx-auto max-w-2xl">
          <DoneView />
        </div>
      )}

      <SomedaySheet open={somedayOpen} onClose={() => setSomedayOpen(false)} someday={someday} />
    </>
  );
}

function WeekView({ calendarOn, someday }: { calendarOn: boolean; someday: SomedayState }) {
  const { today } = useApp();
  const [weekOffset, setWeekOffset] = useState(0);

  // Rolling two weeks: today is always the first (top-left) day, so the view shifts by a day every morning.
  const start = addDays(today, weekOffset * 7);
  const days = useMemo(() => dateRange(start, 14), [start]);
  const firstWeek = days.slice(0, 7);
  const secondWeek = days.slice(7);
  const end = days[13];

  const { tasks, byDay, crossedOff, toggle, togglePartial, clear, remove, reorder, move, add, forget } = useDayTasks(start, end);

  // The board sees Someday as one more list, so tasks drag between it and the days.
  const board = useMemo(() => new Map([...byDay, [SOMEDAY, someday.tasks ?? []]]), [byDay, someday.tasks]);

  function handleReorder(date: string, orderedIds: string[]) {
    if (date === SOMEDAY) void someday.reorder(orderedIds);
    else void reorder(date, orderedIds);
  }

  function handleMove(task: TaskSummary, toDate: string, orderedIds: string[]) {
    if (toDate === SOMEDAY) {
      forget(task.id);
      void someday.take(task, orderedIds);
      return;
    }
    if (task.do_on === null) someday.forget(task.id);
    void move(task, toDate, orderedIds);
  }
  const { calendars, eventsByDay } = useCalendarEvents(calendarOn, start, end);

  const renderDays = (list: string[]) =>
    list.map((d) => (
      <DayCard
        key={d}
        date={d}
        today={today}
        tasks={byDay.get(d) ?? []}
        onToggle={toggle}
        onPartial={togglePartial}
        onClear={clear}
        onRemove={remove}
        onAdd={add}
        calendarSlot={calendarOn ? <DayEvents events={eventsByDay.get(d) ?? []} calendars={calendars} /> : null}
      />
    ));

  // Phones: one day per row. Desktop: 7 days side by side.
  const gridClass = "grid gap-3 lg:grid-cols-7 lg:items-start lg:gap-2";

  return (
    <>
      <div className="mx-auto mb-3 flex max-w-2xl items-center justify-between">
        <button
          type="button"
          onClick={() => setWeekOffset((w) => w - 1)}
          aria-label="Previous week"
          className="icon-btn bg-white text-ink-soft shadow-card"
        >
          <ChevronLeft size={20} />
        </button>
        <button
          type="button"
          onClick={() => setWeekOffset(0)}
          className="min-h-[44px] px-3 text-center"
          disabled={weekOffset === 0}
        >
          <span className="block font-display text-base font-semibold">
            {weekOffset === 0 ? "Next two weeks" : `${monthDay(start)} – ${monthDay(end)}`}
          </span>
          {weekOffset !== 0 && <span className="block text-xs font-medium text-todo-text">Back to today</span>}
        </button>
        <button
          type="button"
          onClick={() => setWeekOffset((w) => w + 1)}
          aria-label="Next week"
          className="icon-btn bg-white text-ink-soft shadow-card"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      {tasks === null ? (
        <LoadingCards count={4} />
      ) : (
        <>
          {crossedOff.length > 0 && (
            <div className="mx-auto mb-3 flex max-w-2xl justify-end lg:max-w-none">
              <button type="button" onClick={() => clear(crossedOff)} className="btn bg-white px-4 text-ink-soft shadow-card">
                <X size={16} /> Remove all crossed off ({crossedOff.length})
              </button>
            </div>
          )}
          <TaskBoard byDay={board} onReorder={handleReorder} onMove={handleMove}>
            <div className="lg:flex lg:items-start lg:gap-3">
              <div className="mx-auto max-w-2xl lg:min-w-0 lg:max-w-none lg:flex-1">
                <WeekHeading title={weekOffset === 0 ? "This week" : "Week 1"} from={firstWeek[0]} to={firstWeek[6]} />
                <div className={gridClass}>{renderDays(firstWeek)}</div>

                {/* Second week sits in its own darker panel so the two weeks read as separate. */}
                <div className="mt-6 rounded-[24px] bg-[#E6D8C6] p-2 ring-1 ring-ink/15 lg:p-2.5">
                  <WeekHeading title={weekOffset === 0 ? "Next week" : "Week 2"} from={secondWeek[0]} to={secondWeek[6]} />
                  <div className={gridClass}>{renderDays(secondWeek)}</div>
                </div>
              </div>
              <SomedayPanel someday={someday} />
            </div>
          </TaskBoard>
        </>
      )}

      <p className="mx-auto mt-4 max-w-2xl px-1 text-center text-xs text-ink-faint">
        Tips: swipe a task left (or hover on a laptop) for Partly done and Remove. Drag the dotted handle to move it to another day, or into Someday.
      </p>
    </>
  );
}

function WeekHeading({ title, from, to }: { title: string; from: string; to: string }) {
  return (
    <div className="flex items-baseline gap-2 px-2 pb-2">
      <h2 className="font-display text-base font-semibold text-ink">{title}</h2>
      <span className="text-xs font-medium text-ink-soft">
        {monthDay(from)} – {monthDay(to)}
      </span>
    </div>
  );
}
