"use client";

import { useState } from "react";
import { Segmented } from "@/components/ui";
import { monthDay } from "@/lib/dates";
import { formatMinutes } from "@/lib/goal-progress";
import type { GoalHistory as History, Period } from "@/lib/goal-history";
import type { GoalMeasure } from "@/lib/types";

type View = "weeks" | "months";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthShort = (iso: string) => MONTHS[Number(iso.slice(5, 7)) - 1];
const monthLong = (iso: string) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${iso}T00:00:00Z`));

/** "2h 10m" for time goals; "3" or "2.5" times for count goals. */
export function fmt(n: number, measure: GoalMeasure): string {
  if (measure === "time") return formatMinutes(n);
  const r = Math.round(n * 10) / 10;
  return `${r}×`;
}

function periodLabel(p: Period, view: View, isCurrent: boolean): string {
  if (view === "months") return isCurrent ? "This month" : monthLong(p.start);
  return isCurrent ? "This week" : `Week of ${monthDay(p.start)}`;
}

/** Bar chart of a goal's weeks or months, in the goal's colour. Tap a bar to read it. */
export function HistoryChart({
  history,
  view,
  colour,
  height = 120,
}: {
  history: History;
  view: View;
  colour: string;
  height?: number;
}) {
  const periods = view === "weeks" ? history.weeks : history.months;
  const last = periods.length - 1;
  const [picked, setPicked] = useState<number | null>(null);
  const sel = picked ?? last;
  const target = view === "weeks" ? history.weekTarget : Math.round((history.weekTarget * 30.44) / 7);
  const max = Math.max(1, target, ...periods.map((p) => p.value));
  const p = periods[sel];

  return (
    <div>
      <p className="mb-1 text-sm">
        <span className="font-semibold text-ink-soft">{periodLabel(p, view, sel === last)}:</span>{" "}
        <span className="font-extrabold tabular-nums">{fmt(p.value, history.measure)}</span>
        {target > 0 && <span className="text-xs text-ink-soft"> of {fmt(target, history.measure)} goal</span>}
      </p>
      <div className="relative" style={{ height }}>
        {target > 0 && (
          <div
            className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-ink/25"
            style={{ bottom: `${(target / max) * 100}%` }}
            aria-hidden="true"
          />
        )}
        <div className="absolute inset-0 flex items-end gap-[3px] border-b border-ink/15" role="list" aria-label={view === "weeks" ? "Minutes by week" : "Minutes by month"}>
          {periods.map((q, i) => (
            <button
              key={q.start}
              type="button"
              role="listitem"
              onClick={() => setPicked(i)}
              aria-label={`${periodLabel(q, view, i === last)}: ${fmt(q.value, history.measure)}`}
              className="flex h-full flex-1 items-end justify-center"
            >
              <span
                className="block w-full max-w-[22px] rounded-t-[4px] transition-opacity"
                style={{
                  height: q.value > 0 ? `max(3px, ${(q.value / max) * 100}%)` : 0,
                  backgroundColor: colour,
                  opacity: i === sel ? 1 : 0.5,
                }}
              />
            </button>
          ))}
        </div>
      </div>
      <div className="mt-1 flex gap-[3px] text-[10px] text-ink-faint">
        {periods.map((q, i) => (
          <span key={q.start} className="flex flex-1 justify-center whitespace-nowrap">
            {(last - i) % 3 === 0 ? (view === "months" ? monthShort(q.start) : monthDay(q.start)) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-cream px-2.5 py-2">
      <p className="text-[11px] font-semibold text-ink-soft">{label}</p>
      <p className="text-base font-extrabold tabular-nums leading-tight">{value}</p>
    </div>
  );
}

export function HistoryStats({ history }: { history: History }) {
  const m = history.measure;
  return (
    <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
      <Stat label="This week" value={fmt(history.thisWeek, m)} />
      <Stat label="Last week" value={fmt(history.lastWeek, m)} />
      <Stat label="Avg / week" value={fmt(history.avgWeek, m)} />
      <Stat label="This month" value={fmt(history.thisMonth, m)} />
      <Stat label="Last month" value={fmt(history.lastMonth, m)} />
      <Stat label="Avg / month" value={fmt(history.avgMonth, m)} />
      <Stat label="Total" value={fmt(history.total, m)} />
    </div>
  );
}

/** The History section inside a goal's panel. */
export function GoalHistorySection({ history, colour }: { history: History; colour: string }) {
  const [view, setView] = useState<View>("weeks");
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-extrabold uppercase tracking-wide text-ink-soft">History</h3>
        <Segmented
          options={[
            { value: "weeks", label: "Weeks" },
            { value: "months", label: "Months" },
          ]}
          value={view}
          onChange={setView}
          className="w-44"
          label="Show weeks or months"
        />
      </div>
      {history.since ? (
        <div className="mt-2 space-y-3">
          <HistoryChart key={view} history={history} view={view} colour={colour} />
          <HistoryStats history={history} />
          <p className="text-[11px] text-ink-faint">Averages count every week and month since your first entry ({monthDay(history.since)}).</p>
        </div>
      ) : (
        <p className="py-2 text-sm text-ink-soft">Nothing logged yet. Your weeks and months will show here.</p>
      )}
    </div>
  );
}
