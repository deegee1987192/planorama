"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { useApp, useSyncedLoad } from "@/components/providers/AppProviders";
import { useToast } from "@/components/providers/ToastProvider";
import { LoadingCards, PageHeader, Segmented } from "@/components/ui";
import { HistoryChart, HistoryStats } from "@/components/goals/GoalHistory";
import { listGoals } from "@/lib/data/goals";
import { listLogsForActions } from "@/lib/data/logs";
import { goalHistory } from "@/lib/goal-history";
import type { GoalLog, GoalWithParts } from "@/lib/types";

/** Every goal's weeks or months side by side, with this/last week and month, totals and averages. */
export default function GoalsHistoryPage() {
  const toast = useToast();
  const { today } = useApp();
  const [goals, setGoals] = useState<GoalWithParts[] | null>(null);
  const [logs, setLogs] = useState<GoalLog[]>([]);
  const [view, setView] = useState<"weeks" | "months">("weeks");

  const load = useCallback(async () => {
    try {
      const g = (await listGoals()).filter((x) => x.status !== "archived");
      setLogs(await listLogsForActions(g.flatMap((x) => x.goal_actions.map((a) => a.id))));
      setGoals(g);
    } catch (e) {
      toast.error("Couldn't load goals", e);
    }
  }, [toast]);

  useSyncedLoad(load, [load]);

  return (
    <>
      <div className="pt-4">
        <Link href="/goals" className="-ml-2 inline-flex min-h-[40px] items-center gap-1 px-2 text-sm font-semibold text-ink-soft">
          <ChevronLeft size={18} /> Goals
        </Link>
      </div>
      <PageHeader title="History" colorClass="text-goals-text">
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
      </PageHeader>

      {goals === null ? (
        <LoadingCards count={3} />
      ) : (
        <div className="space-y-3">
          {goals.map((g) => {
            const h = goalHistory(g, logs, today);
            return (
              <section key={`${g.id}-${view}`} className="card p-4" style={{ borderLeft: `5px solid ${g.colour}` }} aria-label={`${g.name} history`}>
                <h2 className="mb-2 text-lg font-extrabold leading-tight">{g.name}</h2>
                {h.since ? (
                  <div className="space-y-3">
                    <HistoryChart history={h} view={view} colour={g.colour} height={96} />
                    <HistoryStats history={h} />
                  </div>
                ) : (
                  <p className="text-sm text-ink-soft">Nothing logged yet.</p>
                )}
              </section>
            );
          })}
          <p className="px-1 text-[11px] text-ink-faint">Tap a bar to see that week or month. Averages count every week and month since a goal&apos;s first entry. The dashed line is the goal.</p>
        </div>
      )}
    </>
  );
}
