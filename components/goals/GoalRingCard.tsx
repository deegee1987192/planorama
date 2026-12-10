"use client";

import { ChevronDown, Play, Square } from "lucide-react";
import { formatElapsed } from "@/components/goals/TimerBanner";
import { formatValue, type GoalRings } from "@/lib/goal-rings";
import type { GoalWithParts } from "@/lib/types";

const SIZE = 132;
const C = SIZE / 2;
const STROKE = 9;

function Arc({ r, fraction, colour, opacity }: { r: number; fraction: number; colour: string; opacity: number }) {
  const len = 2 * Math.PI * r;
  return (
    <>
      <circle cx={C} cy={C} r={r} fill="none" stroke={colour} strokeOpacity={0.13} strokeWidth={STROKE} />
      {fraction > 0 && (
        <circle
          cx={C}
          cy={C}
          r={r}
          fill="none"
          stroke={colour}
          strokeOpacity={opacity}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={`${len * fraction} ${len}`}
          transform={`rotate(-90 ${C} ${C})`}
          className="transition-[stroke-dasharray] duration-500"
        />
      )}
    </>
  );
}

const pct = (f: number) => `${Math.round(f * 100)}%`;

/**
 * One goal: three rings (week outside, month, whole goal inside) around a
 * Start/Stop timer (time goals) or +1 (count goals). Tap the card to open it.
 */
export function GoalRingCard({
  goal,
  rings,
  open,
  runningMs,
  busy,
  onToggle,
  onLog,
}: {
  goal: GoalWithParts;
  rings: GoalRings;
  open: boolean;
  /** Elapsed ms when this goal's timer is running, else null. */
  runningMs: number | null;
  busy: boolean;
  onToggle: () => void;
  onLog: () => void;
}) {
  const { measure, week, month, total } = rings;
  const running = runningMs !== null;
  // While the timer runs, the week ring and numbers include the time so far.
  const liveMins = running ? Math.floor(runningMs / 60000) : 0;
  const weekDone = week.done + liveMins;
  const weekFraction = week.target > 0 ? Math.min(1, weekDone / week.target) : 0;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-expanded={open}
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onToggle();
        }
      }}
      className="card cursor-pointer p-3 outline-none focus-visible:ring-2 focus-visible:ring-ink/30"
      style={open ? { boxShadow: `0 0 0 2px ${goal.colour}` } : undefined}
    >
      <div className="flex items-start justify-between gap-1">
        <h3 className="min-w-0 text-[15px] font-extrabold leading-tight">{goal.name}</h3>
        <span className="shrink-0 rounded-full bg-cream px-2 py-0.5 text-[11px] font-bold text-ink-soft">{measure === "time" ? "Time" : "Count"}</span>
      </div>

      <div className="relative mx-auto mt-1" style={{ width: SIZE, height: SIZE }}>
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
          <Arc r={C - STROKE / 2 - 1} fraction={weekFraction} colour={goal.colour} opacity={1} />
          <Arc r={C - STROKE * 1.5 - 3} fraction={month.fraction} colour={goal.colour} opacity={0.65} />
          <Arc r={C - STROKE * 2.5 - 5} fraction={total.fraction} colour={goal.colour} opacity={0.38} />
        </svg>
        <button
          type="button"
          disabled={busy}
          onClick={(e) => {
            e.stopPropagation();
            onLog();
          }}
          aria-label={measure === "count" ? `Add one to ${goal.name}` : running ? `Stop timer for ${goal.name}` : `Start timer for ${goal.name}`}
          className="absolute left-1/2 top-1/2 flex h-[52px] w-[52px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-white transition active:scale-95 disabled:opacity-60"
          style={{ backgroundColor: running ? "#C4441F" : goal.colour }}
        >
          {measure === "count" ? (
            <span className="text-base font-extrabold">+1</span>
          ) : running ? (
            <Square size={18} fill="currentColor" />
          ) : (
            <Play size={20} fill="currentColor" className="ml-0.5" />
          )}
        </button>
      </div>

      <p className="mt-1 text-center text-[13px]">
        {running ? (
          <span className="font-extrabold tabular-nums text-[#C4441F]">{formatElapsed(runningMs)} running</span>
        ) : (
          <>
            <span className="font-extrabold">{formatValue(weekDone, measure)}</span>
            {week.target > 0 && <span className="text-ink-soft"> of {formatValue(week.target, measure)}</span>}
            <span className="text-ink-soft"> this week</span>
          </>
        )}
      </p>

      <div className="mt-1 flex flex-wrap justify-center gap-x-2.5 gap-y-0.5 text-[11px] font-semibold text-ink-soft">
        <Legend colour={goal.colour} opacity={1} label={`Wk ${week.target ? pct(weekFraction) : "–"}`} />
        <Legend colour={goal.colour} opacity={0.65} label={`Mo ${month.target ? pct(month.fraction) : "–"}`} />
        <Legend
          colour={goal.colour}
          opacity={0.38}
          label={total.bySignposts ? `${total.done}/${total.target} signposts` : `Goal ${pct(total.fraction)}`}
        />
      </div>

      <p className="mt-2 flex items-center justify-center gap-1 border-t border-line pt-1.5 text-[11px] font-bold text-ink-soft">
        {open ? "Close" : `Signposts${goal.checkpoints.length ? ` (${goal.checkpoints.length})` : ""}`}
        <ChevronDown size={13} className={open ? "rotate-180" : ""} aria-hidden="true" />
      </p>
    </div>
  );
}

function Legend({ colour, opacity, label }: { colour: string; opacity: number; label: string }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: colour, opacity }} aria-hidden="true" />
      {label}
    </span>
  );
}
