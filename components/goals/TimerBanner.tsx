"use client";

import { useCallback, useEffect, useState } from "react";
import { Square } from "lucide-react";
import { useApp, useSyncedLoad } from "@/components/providers/AppProviders";
import { useToast } from "@/components/providers/ToastProvider";
import { Sheet } from "@/components/ui";
import { deleteLog, getRunningTimer, stopTimer } from "@/lib/data/logs";
import type { RunningTimer } from "@/lib/types";

/** The running timer, kept fresh: reloads when the app is opened and every 30 s while visible. */
export function useRunningTimer() {
  const [timer, setTimer] = useState<RunningTimer | null>(null);
  const load = useCallback(async () => {
    try {
      setTimer(await getRunningTimer());
    } catch (e) {
      console.error("Couldn't load the running timer", e);
    }
  }, []);
  useSyncedLoad(load, [load]);
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 30000);
    return () => window.clearInterval(id);
  }, [load]);
  return { timer, reload: load };
}

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

export function formatElapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

/** Shows while a timer runs (on any device): goal name, elapsed time, Stop and log. */
export function TimerBanner() {
  const { timer, reload } = useRunningTimer();
  const { refreshData } = useApp();
  const toast = useToast();
  const now = useNow(Boolean(timer));
  const [stopping, setStopping] = useState(false);

  if (!timer || !timer.started_at) return null;
  const elapsed = now - Date.parse(timer.started_at);
  const goal = timer.goal_actions.goals;

  return (
    <>
      <div className="mb-3 flex items-center gap-3 rounded-2xl px-3 py-2.5 text-white" style={{ backgroundColor: goal.colour }} role="status">
        <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#F2A541]" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-bold">
            Timer running · {goal.name} · {timer.goal_actions.name}
          </p>
          <p className="text-xl font-extrabold tabular-nums">{formatElapsed(elapsed)}</p>
        </div>
        <button type="button" onClick={() => setStopping(true)} className="btn shrink-0 bg-white px-4 text-ink">
          <Square size={14} fill="currentColor" /> Stop and log
        </button>
      </div>

      <Sheet open={stopping} onClose={() => setStopping(false)} title="Stop and log">
        {stopping && (
          <StopForm
            timer={timer}
            minutes={Math.max(1, Math.round(elapsed / 60000))}
            onSave={async (minutes, amount) => {
              setStopping(false);
              try {
                await stopTimer(timer, minutes, amount);
                toast.show({ message: `Logged ${minutes} min of ${timer.goal_actions.name}` });
              } catch (e) {
                toast.error("Couldn't log the timer", e);
              }
              await reload();
              refreshData();
            }}
            onDiscard={async () => {
              if (!window.confirm("Throw this timer away without logging it?")) return;
              setStopping(false);
              try {
                await deleteLog(timer.id);
              } catch (e) {
                toast.error("Couldn't discard the timer", e);
              }
              await reload();
              refreshData();
            }}
          />
        )}
      </Sheet>
    </>
  );
}

function StopForm({
  timer,
  minutes,
  onSave,
  onDiscard,
}: {
  timer: RunningTimer;
  minutes: number;
  onSave: (minutes: number, amount: number | null) => void;
  onDiscard: () => void;
}) {
  const [mins, setMins] = useState(String(minutes));
  const [amount, setAmount] = useState("");
  const unit = timer.goal_actions.unit;
  const m = Number(mins);
  const a = amount.trim() ? Number(amount) : null;
  const valid = Number.isFinite(m) && m > 0 && (a === null || Number.isFinite(a));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSave(Math.round(m), a);
      }}
      className="space-y-4"
    >
      <div>
        <label className="label" htmlFor="stop-mins">
          Minutes
        </label>
        <input id="stop-mins" type="number" inputMode="numeric" min={1} value={mins} onChange={(e) => setMins(e.target.value)} className="field" />
      </div>
      {unit && (
        <div>
          <label className="label" htmlFor="stop-amount">
            How many {unit}? (optional)
          </label>
          <input id="stop-amount" type="number" inputMode="decimal" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} className="field" />
        </div>
      )}
      <button type="submit" className="btn w-full bg-ink text-white" disabled={!valid}>
        Log it
      </button>
      <button type="button" onClick={onDiscard} className="btn w-full text-ink-soft">
        Discard timer
      </button>
    </form>
  );
}
