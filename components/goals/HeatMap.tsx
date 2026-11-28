"use client";

import { useCallback, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useSyncedLoad } from "@/components/providers/AppProviders";
import { isFinished, listLogsBetween } from "@/lib/data/logs";
import { addMonths, monthName } from "@/lib/dates";
import { monthRange } from "@/lib/goal-progress";
import type { GoalLog } from "@/lib/types";

const SHADES = ["#F3E8DC", "#F7C6B4", "#EE8B66", "#C4441F"];
const shade = (n: number) => SHADES[Math.min(n, 3)];

/** One square per day of the month, darker for more goal steps logged that day. Swipe or use the arrows. */
export function HeatMap({ today }: { today: string }) {
  const [month, setMonth] = useState(`${today.slice(0, 7)}-01`);
  const [logs, setLogs] = useState<GoalLog[]>([]);
  const swipe = useRef<number | null>(null);
  const range = monthRange(month);

  const load = useCallback(async () => {
    try {
      setLogs(await listLogsBetween(range.start, range.end));
    } catch (e) {
      console.error("Couldn't load the heat map", e);
    }
  }, [range.start, range.end]);

  useSyncedLoad(load, [load]);

  const counts = new Map<string, number>();
  for (const l of logs) if (isFinished(l)) counts.set(l.date, (counts.get(l.date) ?? 0) + 1);

  const days = Number(range.end.slice(8));
  const lead = (new Date(`${range.start}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday first
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${month.slice(0, 7)}-${String(i + 1).padStart(2, "0")}`)];
  const isCurrent = month.slice(0, 7) === today.slice(0, 7);

  return (
    <section
      className="card p-4"
      aria-label="Heat map"
      onPointerDown={(e) => (swipe.current = e.clientX)}
      onPointerUp={(e) => {
        if (swipe.current === null) return;
        const dx = e.clientX - swipe.current;
        swipe.current = null;
        if (Math.abs(dx) > 60) setMonth(addMonths(month, dx < 0 ? 1 : -1));
      }}
    >
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month" className="icon-btn -ml-2 text-ink-soft hover:bg-black/5">
          <ChevronLeft size={18} />
        </button>
        <div className="text-center">
          <h2 className="text-[15px] font-extrabold">{monthName(month)}</h2>
          <p className="text-[11px] font-bold text-ink-soft">Days you showed up</p>
        </div>
        <button type="button" onClick={() => setMonth(addMonths(month, 1))} aria-label="Next month" className="icon-btn -mr-2 text-ink-soft hover:bg-black/5">
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1.5">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <span key={i} className="text-center text-[11px] font-bold text-ink-soft">
            {d}
          </span>
        ))}
        {cells.map((d, i) =>
          d ? (
            <span
              key={d}
              title={`${d.slice(8)}: ${counts.get(d) ?? 0} step${counts.get(d) === 1 ? "" : "s"}`}
              aria-label={`${monthName(month).split(" ")[0]} ${Number(d.slice(8))}: ${counts.get(d) ?? 0} steps`}
              className={`h-7 rounded-md ${d === today ? "outline outline-2 outline-offset-1 outline-ink" : ""} ${d > today ? "border border-dashed border-line bg-white" : ""}`}
              style={d > today ? undefined : { backgroundColor: shade(counts.get(d) ?? 0) }}
            />
          ) : (
            <span key={`b${i}`} />
          ),
        )}
      </div>
      <div className="mt-2 flex items-center justify-end gap-1 text-[11px] font-bold text-ink-soft">
        Less
        {SHADES.map((s) => (
          <span key={s} className="h-3 w-3 rounded-[3px]" style={{ backgroundColor: s }} />
        ))}
        More
      </div>
      {!isCurrent && (
        <button type="button" onClick={() => setMonth(`${today.slice(0, 7)}-01`)} className="mt-1 text-xs font-bold text-goals-text">
          Back to this month
        </button>
      )}
    </section>
  );
}
