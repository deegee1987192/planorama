"use client";

import { useState } from "react";
import { Check, Trash2 } from "lucide-react";
import { Segmented } from "@/components/ui";
import { GOAL_COLOURS } from "@/lib/goal-colours";
import type { ActionInput, CheckpointInput, GoalInput } from "@/lib/data/goals";
import type { Checkpoint, GoalAction, GoalMeasure, GoalTier, TrackBy } from "@/lib/types";

export const TIERS: { value: GoalTier; label: string }[] = [
  { value: "big_goal", label: "Big goal" },
  { value: "give_back", label: "Give back" },
  { value: "social", label: "Social" },
  { value: "foundation", label: "Foundation" },
];

export const tierLabel = (tier: GoalTier) => TIERS.find((t) => t.value === tier)?.label ?? tier;

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** "3x a week · timer · km", "4 h a week · timer" */
export function actionSummary(a: Pick<GoalAction, "per_week" | "hours_per_week" | "track_by" | "unit" | "preferred_days" | "preferred_time">): string {
  const parts: string[] = [];
  if (a.hours_per_week) {
    const m = Math.round(Number(a.hours_per_week) * 60);
    parts.push(`${m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}` : `${m}m`} a week`);
    if (a.per_week) parts.push(`${a.per_week} sessions`);
  } else if (a.per_week) parts.push(`${a.per_week} days a week`);
  parts.push(a.track_by === "check" ? "tick" : a.track_by === "timer" ? "timer" : "number");
  if (a.unit) parts.push(a.unit);
  if (a.preferred_days.length) parts.push([...a.preferred_days].sort().map((d) => DAYS[d - 1]).join(", "));
  if (a.preferred_time) parts.push(a.preferred_time.slice(0, 5));
  return parts.join(" · ");
}

function Field({ label, htmlFor, children, hint }: { label: string; htmlFor?: string; children: React.ReactNode; hint?: string }) {
  return (
    <div>
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
    </div>
  );
}

/** Row of colour dots; the chosen one is ticked. */
export function ColourChoice({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Colour">
      {GOAL_COLOURS.map((c) => {
        const on = c.hex.toLowerCase() === value.toLowerCase();
        return (
          <button
            key={c.hex}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={c.name}
            title={c.name}
            onClick={() => onChange(c.hex)}
            className={`flex h-11 w-11 items-center justify-center rounded-full ${on ? "ring-2 ring-ink ring-offset-2" : ""}`}
            style={{ backgroundColor: c.hex }}
          >
            {on && <Check size={18} strokeWidth={3} className="text-white" />}
          </button>
        );
      })}
    </div>
  );
}

export function GoalForm({
  initial,
  submitLabel,
  onSave,
}: {
  initial?: Partial<GoalInput>;
  submitLabel: string;
  onSave: (values: GoalInput) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [result, setResult] = useState(initial?.result ?? "");
  const [colour, setColour] = useState(initial?.colour ?? GOAL_COLOURS[0].hex);
  const [tier, setTier] = useState<GoalTier>(initial?.tier ?? "big_goal");
  const [startDate, setStartDate] = useState(initial?.start_date ?? "");
  const [measure, setMeasure] = useState<GoalMeasure>(initial?.measure ?? "time");
  // Time targets are typed in hours, stored in minutes.
  const toField = (v: number | null | undefined, m: GoalMeasure) => (v ? String(m === "time" ? Math.round((Number(v) / 60) * 100) / 100 : Number(v)) : "");
  const [weekly, setWeekly] = useState(toField(initial?.weekly_target, initial?.measure ?? "time"));
  const [total, setTotal] = useState(toField(initial?.total_target, initial?.measure ?? "time"));
  const toStored = (s: string) => {
    const n = Number(s);
    if (!s.trim() || !Number.isFinite(n) || n <= 0) return null;
    return measure === "time" ? Math.round(n * 60) : Math.round(n);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim())
          onSave({
            name: name.trim(),
            result: result.trim(),
            colour,
            tier,
            start_date: startDate || null,
            measure,
            weekly_target: toStored(weekly),
            total_target: toStored(total),
          });
      }}
      className="space-y-4"
    >
      <Field label="Name" htmlFor="goal-name">
        <input id="goal-name" autoFocus={!initial?.name} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Half marathon" className="field" />
      </Field>
      <Field label="December result" htmlFor="goal-result" hint="What done looks like by the end of the year.">
        <input id="goal-result" value={result} onChange={(e) => setResult(e.target.value)} placeholder="e.g. Finish 21.1 km" className="field" />
      </Field>
      <Field label="Measure it by">
        <Segmented<GoalMeasure>
          label="Measure it by"
          options={[
            { value: "time", label: "Time" },
            { value: "count", label: "Count" },
          ]}
          value={measure}
          onChange={setMeasure}
          activeClass="bg-ink text-white shadow-card"
        />
        <p className="mt-1 text-xs text-ink-soft">
          {measure === "time" ? "Start and stop a timer; the rings fill with hours." : "Tap +1 each time you do it; the rings fill with the count."}
        </p>
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label={measure === "time" ? "Hours a week" : "Times a week"} htmlFor="goal-weekly">
          <input id="goal-weekly" type="number" inputMode="decimal" min={0} step={measure === "time" ? 0.25 : 1} value={weekly} onChange={(e) => setWeekly(e.target.value)} placeholder={measure === "time" ? "e.g. 3" : "e.g. 5"} className="field text-center" />
        </Field>
        <Field label={measure === "time" ? "Total hours" : "Total times"} htmlFor="goal-total">
          <input id="goal-total" type="number" inputMode="decimal" min={0} step={measure === "time" ? 0.5 : 1} value={total} onChange={(e) => setTotal(e.target.value)} placeholder="Optional" className="field text-center" />
        </Field>
        <p className="col-span-2 -mt-1 text-xs text-ink-soft">Outer ring: this week. Middle: this month. Inner: the total (or signposts reached if you leave it empty).</p>
      </div>
      <Field label="Colour">
        <ColourChoice value={colour} onChange={setColour} />
      </Field>
      <Field label="Tier">
        <Segmented<GoalTier> label="Tier" options={TIERS} value={tier} onChange={setTier} activeClass="bg-ink text-white shadow-card" />
      </Field>
      <Field label="Start date" htmlFor="goal-start">
        <input id="goal-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="field" />
      </Field>
      <button type="submit" className="btn w-full bg-ink text-white" disabled={!name.trim()}>
        {submitLabel}
      </button>
    </form>
  );
}

export function CheckpointForm({
  checkpoint,
  onSave,
  onDelete,
}: {
  checkpoint?: Checkpoint;
  onSave: (values: CheckpointInput & { best_result?: string }) => void;
  onDelete?: () => void;
}) {
  const [title, setTitle] = useState(checkpoint?.title ?? "");
  const [due, setDue] = useState(checkpoint?.due_date ?? "");
  const [how, setHow] = useState(checkpoint?.how_youll_know ?? "");
  const [best, setBest] = useState(checkpoint?.best_result ?? "");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim() && due)
          onSave({ title: title.trim(), due_date: due, how_youll_know: how.trim(), ...(checkpoint ? { best_result: best.trim() } : {}) });
      }}
      className="space-y-4"
    >
      <Field label="Due date" htmlFor="cp-due">
        <input id="cp-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} className="field" required />
      </Field>
      <Field label="Signpost" htmlFor="cp-title">
        <input id="cp-title" autoFocus={!checkpoint} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Run 30 minutes non-stop" className="field" />
      </Field>
      <Field label="How you'll know" htmlFor="cp-how">
        <input id="cp-how" value={how} onChange={(e) => setHow(e.target.value)} placeholder="Optional" className="field" />
      </Field>
      {checkpoint && (
        <Field label="Best so far" htmlFor="cp-best">
          <input id="cp-best" value={best} onChange={(e) => setBest(e.target.value)} placeholder="e.g. 24 min" className="field" />
        </Field>
      )}
      <button type="submit" className="btn w-full bg-ink text-white" disabled={!title.trim() || !due}>
        Save
      </button>
      {onDelete && (
        <button type="button" onClick={onDelete} className="btn w-full text-danger-text">
          <Trash2 size={18} /> Delete signpost
        </button>
      )}
    </form>
  );
}

type Measure = "time" | "days";

/**
 * A weekly step is measured by Time (minutes a week; every log adds minutes)
 * or by Days (days a week; a day counts once anything is logged).
 */
export function ActionForm({
  action,
  onSave,
  onDelete,
}: {
  action?: GoalAction;
  onSave: (values: ActionInput) => void;
  onDelete?: () => void;
}) {
  const [name, setName] = useState(action?.name ?? "");
  const [measure, setMeasure] = useState<Measure>(action && !action.hours_per_week ? "days" : "time");
  const [minutes, setMinutes] = useState(String(action?.hours_per_week ? Math.round(Number(action.hours_per_week) * 60) : 60));
  const [times, setTimes] = useState(String(action?.per_week ?? (action?.hours_per_week ? "" : 3)));
  const [trackBy, setTrackBy] = useState<TrackBy>(action?.track_by ?? "check");
  const [unit, setUnit] = useState(action?.unit ?? "");
  const [days, setDays] = useState<number[]>(action?.preferred_days ?? []);
  const [time, setTime] = useState(action?.preferred_time?.slice(0, 5) ?? "");

  const mins = Number(minutes);
  const count = times.trim() ? Number(times) : null;
  const valid =
    name.trim() &&
    (measure === "time" ? Number.isFinite(mins) && mins > 0 && (count === null || (Number.isFinite(count) && count > 0)) : count !== null && Number.isFinite(count) && count > 0 && count <= 7);
  const perSession = measure === "time" && valid ? Math.round(mins / Math.max(1, count ?? 1)) : null;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        onSave({
          name: name.trim(),
          per_week: count === null ? null : Math.round(count),
          hours_per_week: measure === "time" ? Math.round(mins) / 60 : null,
          track_by: trackBy,
          unit: unit.trim(),
          preferred_days: [...days].sort(),
          preferred_time: time || null,
        });
      }}
      className="space-y-4"
    >
      <Field label="Weekly step" htmlFor="act-name">
        <input id="act-name" autoFocus={!action} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Run" className="field" />
      </Field>

      <Field label="Measure it by">
        <Segmented<Measure>
          label="Measure it by"
          options={[
            { value: "time", label: "Time" },
            { value: "days", label: "Days" },
          ]}
          value={measure}
          onChange={(m) => {
            setMeasure(m);
            if (m === "days" && !times.trim()) setTimes("3");
          }}
          activeClass="bg-ink text-white shadow-card"
        />
        <p className="mt-1 text-xs text-ink-soft">
          {measure === "time" ? "Progress shows time done and time left." : "Progress shows how many days you did it."}
        </p>
      </Field>

      {measure === "time" ? (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Minutes a week" htmlFor="act-mins">
            <input id="act-mins" type="number" inputMode="numeric" min={5} step={5} value={minutes} onChange={(e) => setMinutes(e.target.value)} className="field text-center" />
          </Field>
          <Field label="Sessions (optional)" htmlFor="act-times">
            <input id="act-times" type="number" inputMode="numeric" min={1} value={times} onChange={(e) => setTimes(e.target.value)} placeholder="e.g. 3" className="field text-center" />
          </Field>
          <p className="col-span-2 -mt-1 text-xs text-ink-soft">
            {formatMins(Number.isFinite(mins) ? mins : 0)} a week{perSession && count ? ` · about ${formatMins(perSession)} each time` : ""}. A tick counts as one session.
          </p>
        </div>
      ) : (
        <Field label="Days a week" htmlFor="act-days">
          <input id="act-days" type="number" inputMode="numeric" min={1} max={7} value={times} onChange={(e) => setTimes(e.target.value)} className="field w-24 text-center" />
        </Field>
      )}

      <Field label="Log it with">
        <Segmented<TrackBy>
          label="Log it with"
          options={[
            { value: "check", label: "Tick" },
            { value: "timer", label: "Timer" },
            { value: "number", label: "Number" },
          ]}
          value={trackBy}
          onChange={setTrackBy}
          activeClass="bg-ink text-white shadow-card"
        />
      </Field>
      {trackBy !== "check" && (
        <Field label={trackBy === "timer" ? "Also note a number (optional)" : "Unit"} htmlFor="act-unit">
          <input id="act-unit" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="e.g. km, pages" className="field" />
        </Field>
      )}
      <Field label="Preferred days (optional)">
        <div className="flex flex-wrap gap-1.5">
          {DAYS.map((d, i) => {
            const day = i + 1;
            const on = days.includes(day);
            return (
              <button
                key={d}
                type="button"
                aria-pressed={on}
                onClick={() => setDays(on ? days.filter((x) => x !== day) : [...days, day])}
                className={`min-h-[44px] min-w-[44px] rounded-full px-2 text-sm font-bold ${on ? "bg-ink text-white" : "bg-cream text-ink-soft"}`}
              >
                {d}
              </button>
            );
          })}
        </div>
      </Field>
      <Field label="Preferred time (optional)" htmlFor="act-time">
        <input id="act-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} className="field" />
      </Field>
      <button type="submit" className="btn w-full bg-ink text-white" disabled={!valid}>
        Save
      </button>
      {onDelete && (
        <button type="button" onClick={onDelete} className="btn w-full text-danger-text">
          <Trash2 size={18} /> Delete weekly step
        </button>
      )}
    </form>
  );
}

function formatMins(m: number): string {
  const r = Math.max(0, Math.round(m));
  const h = Math.floor(r / 60);
  return h ? (r % 60 ? `${h}h ${r % 60}m` : `${h}h`) : `${r}m`;
}
