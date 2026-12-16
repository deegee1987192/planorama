"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, ChevronLeft, CircleHelp, PlayCircle, Plus, SkipForward, Trash2, X } from "lucide-react";
import { useSyncedLoad } from "@/components/providers/AppProviders";
import { useToast } from "@/components/providers/ToastProvider";
import { LoadingCards, Sheet } from "@/components/ui";
import { monthDay as formatDay, todayISO } from "@/lib/dates";
import {
  createExerciseDraft,
  deleteExerciseLog,
  finishExerciseLog,
  getExerciseState,
  listExerciseLogs,
  restoreExerciseLog,
  updateExerciseLog,
} from "@/lib/data/exercise";
import { listGoals } from "@/lib/data/goals";
import { compare, pastEntries } from "@/lib/exercise/history";
import { AREA, FOCUS, MOVES, swapOptions, youtubeSearch, type MoveId } from "@/lib/exercise/moves";
import { COOL_DOWN, FEELINGS, PHASES, WARM_UP, swapPart, workoutByNo, type Part, type Workout } from "@/lib/exercise/plan";
import type { ExerciseLog, ExercisePartEntry, ExerciseSet } from "@/lib/types";
import { HowToSheet } from "./HowTo";

type Entries = Record<string, ExercisePartEntry>;

interface FinishFields {
  date: string;
  minutes: number | null;
  calories: number | null;
  feeling: number | null;
  note: string;
}

const parseNum = (s: string): number | null => {
  const t = s.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

/** A number box that lets you type freely ("0." etc.) and reports the parsed number. */
function NumInput({
  value,
  onChange,
  placeholder,
  label,
  className = "w-16",
}: {
  value: number | null | undefined;
  onChange: (n: number | null) => void;
  placeholder?: string;
  label: string;
  className?: string;
}) {
  const [text, setText] = useState(value == null ? "" : String(value));
  useEffect(() => {
    if (parseNum(text) !== (value ?? null)) setText(value == null ? "" : String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={label}
      placeholder={placeholder}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        onChange(parseNum(e.target.value));
      }}
      className={`field min-h-[40px] rounded-xl px-2 py-1.5 text-center ${className}`}
    />
  );
}

export function WorkoutScreen({ no, logId }: { no?: number; logId?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [logs, setLogs] = useState<ExerciseLog[] | null>(null);
  const [log, setLog] = useState<ExerciseLog | null>(null);
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [entries, setEntries] = useState<Entries>({});
  const [fin, setFin] = useState<FinishFields>({ date: todayISO(), minutes: null, calories: null, feeling: null, note: "" });
  const [howTo, setHowTo] = useState<MoveId | null>(null);
  const [swapping, setSwapping] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<"" | "saving" | "saved">("");
  const [missing, setMissing] = useState(false);

  const loaded = useRef(false);
  const dirty = useRef(false);
  const logRef = useRef<ExerciseLog | null>(null);
  const creating = useRef<Promise<ExerciseLog> | null>(null);

  const load = useCallback(async () => {
    if (loaded.current) return; // load once, so a background sync never wipes what you're typing
    try {
      const all = await listExerciseLogs();
      loaded.current = true;
      let current: ExerciseLog | null = null;
      let w: Workout | undefined;
      if (logId) {
        current = all.find((l) => l.id === logId) ?? null;
        w = current ? workoutByNo(current.workout_no) : undefined;
      } else if (no) {
        w = workoutByNo(no);
        current = [...all].reverse().find((l) => l.status === "draft" && l.workout_no === no) ?? null;
      }
      if (!w || (logId && !current)) {
        setMissing(true);
        return;
      }
      setLogs(all);
      setWorkout(w);
      setLog(current);
      logRef.current = current;
      if (current) {
        setEntries(current.entries ?? {});
        setFin({
          date: current.status === "draft" ? todayISO() : current.date,
          minutes: current.minutes,
          calories: current.calories,
          feeling: current.feeling,
          note: current.note ?? "",
        });
      }
    } catch (e) {
      toast.error("Couldn't load the workout", e);
    }
  }, [logId, no, toast]);

  useSyncedLoad(load, [load]);

  const isDone = log?.status === "done";

  // Save a draft as you go (not for finished workouts: those save with "Save changes").
  const persist = useCallback(async () => {
    if (!workout || logRef.current?.status === "done") return;
    const payload = { entries, ...fin };
    setSaved("saving");
    try {
      if (logRef.current) {
        await updateExerciseLog(logRef.current.id, payload);
      } else {
        if (!creating.current) creating.current = createExerciseDraft(workout.no, payload);
        const created = await creating.current;
        logRef.current = created;
        setLog(created);
        await updateExerciseLog(created.id, payload);
      }
      setSaved("saved");
    } catch (e) {
      setSaved("");
      toast.error("Couldn't save your progress", e);
    }
  }, [entries, fin, workout, toast]);

  useEffect(() => {
    if (!dirty.current) return;
    const t = setTimeout(() => void persist(), 800);
    return () => clearTimeout(t);
  }, [persist]);

  /** `part` is the planned part; a swapped-in move (entry.swap) decides the key and detail saved. */
  function setEntry(index: number, part: Part, patch: Partial<ExercisePartEntry>) {
    dirty.current = true;
    setEntries((prev) => {
      const merged = { ...(prev[index] ?? (part.kind === "cardio" ? { minutes: part.minutes } : {})), ...patch };
      const eff = merged.swap ? swapPart(part, merged.swap as MoveId) : part;
      return { ...prev, [index]: { ...merged, k: eff.key, d: eff.detail, kind: eff.kind } };
    });
  }

  /** Swap in another move (or back to the planned one): starts that part fresh. */
  function swapTo(index: number, part: Part, move: MoveId | null) {
    dirty.current = true;
    const eff = move ? swapPart(part, move) : part;
    setEntries((prev) => ({
      ...prev,
      [index]: { k: eff.key, d: eff.detail, kind: eff.kind, ...(move ? { swap: move } : {}), ...(eff.kind === "cardio" ? { minutes: eff.minutes } : {}) },
    }));
    setSwapping(null);
  }

  function setFinish(patch: Partial<FinishFields>) {
    dirty.current = true;
    setError("");
    setFin((f) => ({ ...f, ...patch }));
  }

  async function finish() {
    if (!workout) return;
    if (!fin.minutes || fin.minutes <= 0) {
      setError("Enter how many minutes you worked out.");
      return;
    }
    setBusy(true);
    try {
      let current = logRef.current;
      if (!current) {
        if (!creating.current) creating.current = createExerciseDraft(workout.no, { entries, ...fin });
        current = await creating.current;
      }
      const state = await getExerciseState();
      const goal = state?.goal_id ? ((await listGoals()).find((g) => g.id === state.goal_id) ?? null) : null;
      const counted = await finishExerciseLog(current, { entries, ...fin }, goal);
      dirty.current = false;
      toast.show({
        message: isDone
          ? "Changes saved"
          : `Workout #${workout.no} saved${counted ? ` · ${Math.round(fin.minutes)} min added to ${counted}` : ""}`,
      });
      router.push("/exercise");
    } catch (e) {
      toast.error("Couldn't save the workout", e);
      setBusy(false);
    }
  }

  async function remove() {
    const current = logRef.current;
    dirty.current = false;
    if (!current) {
      router.push("/exercise");
      return;
    }
    setBusy(true);
    try {
      const deleted = await deleteExerciseLog(current);
      logRef.current = null;
      toast.show({
        message: current.status === "done" ? `Workout #${current.workout_no} deleted` : "Workout discarded",
        actionLabel: "Undo",
        onAction: () => {
          restoreExerciseLog(deleted).catch((e) => toast.error("Couldn't undo", e));
        },
      });
      router.push("/exercise");
    } catch (e) {
      toast.error("Couldn't delete the workout", e);
      setBusy(false);
    }
  }

  if (missing) {
    return (
      <div className="pt-6">
        <BackLink />
        <p className="card p-6 text-center text-ink-soft">That workout wasn&apos;t found.</p>
      </div>
    );
  }
  if (!workout || !logs) return <div className="pt-6"><LoadingCards /></div>;

  const phase = PHASES[workout.phase];

  return (
    <div className="pb-6">
      <div className="flex items-center justify-between pt-4">
        <BackLink />
        {!isDone && saved && <span className="text-xs text-ink-faint">{saved === "saving" ? "Saving…" : "Saved"}</span>}
      </div>
      <header className="pb-3 pt-1">
        <p className="text-xs font-bold uppercase tracking-wide text-exercise-text">
          {isDone ? `Done ${formatDay(log!.date)}` : `Workout ${workout.no} of 50`} · Phase {workout.phase}: {phase.name}
        </p>
        <h1 className="text-[26px] font-bold leading-tight tracking-tight">
          #{workout.no} {workout.name}
        </h1>
        <p className="text-sm text-ink-soft">
          About {workout.minutes} min{workout.focus ? ` · Focus: ${FOCUS[workout.focus].label}` : ""}
        </p>
      </header>

      {!workout.video && <p className="mb-3 rounded-2xl bg-exercise-soft px-4 py-2.5 text-sm text-exercise-text">{WARM_UP}</p>}

      <div className="space-y-3">
        {workout.parts.map((part, i) => {
          const entry = entries[i];
          const eff = entry?.swap ? swapPart(part, entry.swap as MoveId) : part;
          return (
          <div key={i}>
            {part.group && part.group !== workout.parts[i - 1]?.group && (
              <p className="mb-1.5 mt-1 text-xs font-extrabold uppercase tracking-wide text-ink-soft">
                {part.group}: do these back to back, then rest
              </p>
            )}
            <PartCard
              part={eff}
              planned={part}
              entry={entry}
              logs={logs}
              excludeId={log?.id}
              onChange={(patch) => setEntry(i, part, patch)}
              onHowTo={setHowTo}
              onSwap={part.move && part.kind !== "circuit" ? () => setSwapping(i) : undefined}
            />
          </div>
          );
        })}
      </div>

      {!workout.video && <p className="mt-3 rounded-2xl bg-exercise-soft px-4 py-2.5 text-sm text-exercise-text">{COOL_DOWN}</p>}

      <section className="card mt-4 space-y-3 p-4" aria-label="Finish">
        <h2 className="text-lg font-bold">{isDone ? "Workout" : "Finish"}</h2>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label className="flex items-center gap-1.5">
            <NumInput value={fin.minutes} onChange={(n) => setFinish({ minutes: n })} placeholder={String(workout.minutes)} label="Minutes" />
            min
          </label>
          <label className="flex items-center gap-1.5">
            <NumInput value={fin.calories} onChange={(n) => setFinish({ calories: n })} placeholder="0" label="Calories" className="w-20" />
            cal
          </label>
          <input
            type="date"
            aria-label="Date"
            value={fin.date}
            max={todayISO()}
            onChange={(e) => e.target.value && setFinish({ date: e.target.value })}
            className="field min-h-[40px] w-auto rounded-xl px-2 py-1.5"
          />
        </div>
        <div>
          <p className="mb-1.5 text-sm font-semibold text-ink-soft">How did you feel?</p>
          <div className="flex gap-1.5" role="radiogroup" aria-label="How did you feel">
            {FEELINGS.map((label, idx) => {
              const n = idx + 1;
              const on = fin.feeling === n;
              return (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setFinish({ feeling: on ? null : n })}
                  className={`flex min-h-[48px] flex-1 flex-col items-center justify-center rounded-xl text-xs font-semibold transition ${
                    on ? "bg-exercise text-white" : "bg-cream text-ink-soft"
                  }`}
                >
                  <span className="text-base font-bold">{n}</span>
                  {label}
                </button>
              );
            })}
          </div>
        </div>
        <textarea
          aria-label="Note"
          placeholder="Note (optional): what felt hard, what to change next time"
          value={fin.note}
          onChange={(e) => setFinish({ note: e.target.value })}
          rows={2}
          className="field rounded-xl"
        />
        {error && <p className="text-sm font-semibold text-danger-text">{error}</p>}
        <button type="button" disabled={busy} onClick={finish} className="btn w-full bg-exercise text-white">
          {isDone ? "Save changes" : "Done: save workout"}
        </button>
        <button type="button" disabled={busy} onClick={remove} className="btn w-full text-danger-text">
          <Trash2 size={16} /> {isDone ? "Delete this workout" : "Discard"}
        </button>
      </section>

      <HowToSheet move={howTo} onClose={() => setHowTo(null)} />

      <Sheet open={swapping !== null} onClose={() => setSwapping(null)} title="Swap for">
        {swapping !== null && workout.parts[swapping]?.move && (
          <SwapList
            planned={workout.parts[swapping]}
            current={(entries[swapping]?.swap as MoveId | undefined) ?? null}
            onPick={(m) => swapTo(swapping, workout.parts[swapping], m)}
            onHowTo={setHowTo}
          />
        )}
      </Sheet>
    </div>
  );
}

const AREA_LABEL: Record<string, string> = {
  cardio: "Cardio",
  chest: "Chest",
  triceps: "Triceps",
  back: "Back",
  biceps: "Biceps",
  legs: "Legs",
  glutes: "Glutes",
  shoulders: "Shoulders",
  core: "Core",
};

/** Moves for the same muscles, same muscle first. */
function SwapList({
  planned,
  current,
  onPick,
  onHowTo,
}: {
  planned: Part;
  current: MoveId | null;
  onPick: (m: MoveId | null) => void;
  onHowTo: (m: MoveId) => void;
}) {
  const from = planned.move!;
  const options = swapOptions(from);
  const row = (m: MoveId, onClick: () => void, note: string, on: boolean) => (
    <li key={m} className="flex items-center gap-1 border-t border-line first:border-t-0">
      <button type="button" onClick={onClick} className={`flex min-h-[52px] flex-1 flex-col items-start justify-center px-1 text-left ${on ? "text-exercise-text" : ""}`}>
        <span className="font-bold leading-tight">
          {MOVES[m].name}
          {on && " ✓"}
        </span>
        <span className="text-xs text-ink-soft">{note}</span>
      </button>
      <button type="button" onClick={() => onHowTo(m)} className="icon-btn text-ink-soft" aria-label={`How to do ${MOVES[m].name}`}>
        <CircleHelp size={20} />
      </button>
    </li>
  );
  return (
    <div>
      <p className="mb-2 text-sm text-ink-soft">
        Instead of <b>{MOVES[from].name}</b> today. Same sets and reps; Last and Best follow the move you pick.
      </p>
      <ul>
        {row(from, () => onPick(null), "As planned", current === null)}
        {options.map((m) => row(m, () => onPick(m), AREA[m] === AREA[from] ? `${AREA_LABEL[AREA[m]]} · same muscle` : AREA_LABEL[AREA[m]], current === m))}
      </ul>
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/exercise" className="-ml-2 inline-flex min-h-[40px] items-center gap-1 px-2 text-sm font-semibold text-ink-soft">
      <ChevronLeft size={18} /> Exercise
    </Link>
  );
}

function PartCard({
  part,
  planned,
  entry,
  logs,
  excludeId,
  onChange,
  onHowTo,
  onSwap,
}: {
  /** The part as it is today (with any swap). */
  part: Part;
  planned: Part;
  entry: ExercisePartEntry | undefined;
  logs: ExerciseLog[];
  excludeId?: string;
  onChange: (patch: Partial<ExercisePartEntry>) => void;
  onHowTo: (m: MoveId) => void;
  onSwap?: () => void;
}) {
  const cmp = compare(part, logs, excludeId);
  const lastEntry = pastEntries(logs, part.key, excludeId)[0]?.entry;
  const setCount = Math.max(1, entry?.n ?? part.sets ?? 1);
  const swapped = part.move !== planned.move;
  const canPass = part.kind !== "note" && part.kind !== "video";

  const blankSets = (): ExerciseSet[] => Array.from({ length: setCount }, (_, j) => ({ ...(entry?.sets?.[j] ?? {}) }));
  const blankSecs = () => Array.from({ length: setCount }, (_, j) => entry?.secs?.[j] ?? null);

  function setSet(i: number, patch: Partial<ExerciseSet>) {
    const sets = blankSets();
    sets[i] = { ...sets[i], ...patch };
    // A new weight carries down to the sets below that are still empty.
    if (patch.w !== undefined && patch.w != null) for (let j = i + 1; j < setCount; j++) if (sets[j].w == null) sets[j].w = patch.w;
    onChange({ sets });
  }

  function setSecs(i: number, n: number | null) {
    const secs = blankSecs();
    secs[i] = n;
    onChange({ secs });
  }

  /** Adds a set at the end, with the same weight as the one before it. */
  function addSet() {
    const sets = blankSets();
    const prevW = sets[setCount - 1]?.w;
    sets.push(prevW != null ? { w: prevW } : {});
    onChange({ n: setCount + 1, sets, ...(part.kind === "hold" ? { secs: [...blankSecs(), null] } : {}) });
  }

  function removeSet(i: number) {
    if (setCount <= 1) return;
    const sets = blankSets();
    const secs = blankSecs();
    sets.splice(i, 1);
    secs.splice(i, 1);
    onChange({ n: setCount - 1, sets, secs });
  }

  const removeBtn = (i: number) =>
    setCount > 1 ? (
      <button type="button" onClick={() => removeSet(i)} className="icon-btn h-9 w-9 shrink-0 text-ink-faint" aria-label={`Delete set ${i + 1}`}>
        <X size={16} />
      </button>
    ) : null;

  const addBtn = (
    <button type="button" onClick={addSet} className="btn mt-1 min-h-[36px] bg-cream px-3 text-xs text-ink-soft">
      <Plus size={14} /> Add set
    </button>
  );

  if (entry?.skip) {
    return (
      <section className="card flex items-center justify-between gap-2 px-4 py-3 opacity-70">
        <div className="min-w-0">
          <h3 className="font-bold leading-tight text-ink-soft line-through">{part.title}</h3>
          <p className="text-xs text-ink-soft">Passed today</p>
        </div>
        <button type="button" onClick={() => onChange({ skip: false })} className="btn min-h-[36px] bg-cream px-3 text-xs text-ink">
          Do it after all
        </button>
      </section>
    );
  }

  const timeMin = entry?.time != null ? Math.floor(entry.time / 60) : null;
  const timeSec = entry?.time != null ? Math.round(entry.time % 60) : null;
  const setTime = (m: number | null, s: number | null) => onChange({ time: m == null && s == null ? null : (m ?? 0) * 60 + (s ?? 0) });

  const repsTarget = part.reps?.match(/\d+/)?.[0];
  const unit = part.kind === "maxpro" ? "dial" : "lb";

  return (
    <section className="card p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-bold leading-tight">{part.title}</h3>
          <p className="text-sm text-ink-soft">
            {part.detail}
            {setCount !== (part.sets ?? 1) && part.sets ? ` · doing ${setCount} sets` : ""}
          </p>
          {swapped && planned.move && <p className="text-xs font-semibold text-exercise-text">Swapped for {MOVES[planned.move].name}</p>}
        </div>
        {part.move && (
          <button type="button" onClick={() => onHowTo(part.move!)} className="icon-btn -mr-2 -mt-2 text-ink-soft" aria-label={`How to do ${MOVES[part.move].name}`}>
            <CircleHelp size={22} />
          </button>
        )}
      </div>

      {(onSwap || canPass) && (
        <div className="mt-1.5 flex gap-1.5">
          {onSwap && (
            <button type="button" onClick={onSwap} className="btn min-h-[34px] border border-line bg-white px-3 text-xs text-ink">
              <ArrowLeftRight size={14} /> Swap
            </button>
          )}
          {canPass && (
            <button type="button" onClick={() => onChange({ skip: true })} className="btn min-h-[34px] border border-line bg-white px-3 text-xs text-ink">
              <SkipForward size={14} /> Pass
            </button>
          )}
        </div>
      )}

      {(cmp.last || cmp.best) && (
        <p className="mt-1 text-xs font-semibold text-exercise-text">
          {cmp.last && cmp.last.text && (
            <>
              Last (#{cmp.last.no}, {formatDay(cmp.last.date)}
              {cmp.last.detail !== part.detail && part.kind !== "weights" && part.kind !== "maxpro" && part.kind !== "body" ? `, ${cmp.last.detail}` : ""}): {cmp.last.text}
            </>
          )}
          {cmp.best && <span className="text-ink-soft"> · Best {cmp.best}</span>}
        </p>
      )}

      <div className="mt-2.5 text-sm">
        {part.kind === "cardio" && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1">
              <NumInput value={entry ? entry.minutes : part.minutes} onChange={(n) => onChange({ minutes: n })} label="Minutes" className="w-14" />
              min
            </label>
            <label className="flex items-center gap-1">
              <NumInput value={entry?.miles} onChange={(n) => onChange({ miles: n })} placeholder={lastEntry?.miles ? String(lastEntry.miles) : "0.00"} label="Miles" />
              mi
            </label>
            <label className="flex items-center gap-1">
              <NumInput value={entry?.cal} onChange={(n) => onChange({ cal: n })} placeholder={lastEntry?.cal ? String(lastEntry.cal) : "0"} label="Calories" />
              cal
            </label>
          </div>
        )}

        {(part.kind === "weights" || part.kind === "maxpro") && (
          <div className="space-y-1.5">
            {Array.from({ length: setCount }, (_, i) => {
              const s = entry?.sets?.[i];
              const lastW = lastEntry?.sets?.[i]?.w ?? lastEntry?.sets?.[0]?.w;
              return (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-12 text-xs font-semibold text-ink-faint">Set {i + 1}</span>
                  <NumInput value={s?.w} onChange={(n) => setSet(i, { w: n })} placeholder={lastW ? String(lastW) : unit} label={`Set ${i + 1} ${unit === "dial" ? "dial" : "weight"}`} />
                  <span className="text-ink-soft">{unit === "dial" ? "dial" : "lb"} ×</span>
                  <NumInput value={s?.r} onChange={(n) => setSet(i, { r: n })} placeholder={repsTarget} label={`Set ${i + 1} reps`} className="w-14" />
                  <span className="flex-1 text-ink-soft">reps</span>
                  {removeBtn(i)}
                </div>
              );
            })}
            {addBtn}
          </div>
        )}

        {part.kind === "body" && (
          <div className="space-y-1.5">
            {Array.from({ length: setCount }, (_, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-12 text-xs font-semibold text-ink-faint">Set {i + 1}</span>
                <NumInput value={entry?.sets?.[i]?.r} onChange={(n) => setSet(i, { r: n })} placeholder={repsTarget} label={`Set ${i + 1} reps`} className="w-14" />
                <span className="text-ink-soft">reps{part.reps?.includes("side") ? "/side" : ""} +</span>
                <NumInput value={entry?.sets?.[i]?.w} onChange={(n) => setSet(i, { w: n })} placeholder="0" label={`Set ${i + 1} added weight`} className="w-14" />
                <span className="flex-1 text-ink-soft">lb</span>
                {removeBtn(i)}
              </div>
            ))}
            {addBtn}
          </div>
        )}

        {part.kind === "hold" && (
          <div className="space-y-1.5">
            {Array.from({ length: setCount }, (_, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-12 text-xs font-semibold text-ink-faint">Set {i + 1}</span>
                <NumInput value={entry?.secs?.[i]} onChange={(n) => setSecs(i, n)} placeholder={part.secs ? String(part.secs) : "s"} label={`Set ${i + 1} seconds`} className="w-14" />
                <span className="flex-1 text-ink-soft">seconds</span>
                {removeBtn(i)}
              </div>
            ))}
            {addBtn}
          </div>
        )}

        {part.kind === "circuit" && (
          <>
            <ul className="mb-3 divide-y divide-line rounded-2xl bg-cream">
              {part.circuit!.map((c) => (
                <li key={c.text} className="flex min-h-[44px] items-center justify-between gap-2 pl-3">
                  <span>{c.text}</span>
                  {c.move && (
                    <button type="button" onClick={() => onHowTo(c.move!)} className="icon-btn text-ink-soft" aria-label={`How to do ${MOVES[c.move].name}`}>
                      <CircleHelp size={20} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-1.5">
              <span className="mr-1 font-semibold">Total time</span>
              <NumInput value={timeMin} onChange={(n) => setTime(n, timeSec)} placeholder="min" label="Total minutes" className="w-14" />
              <span>:</span>
              <NumInput value={timeSec} onChange={(n) => setTime(timeMin, n)} placeholder="sec" label="Total seconds" className="w-14" />
            </div>
          </>
        )}

        {part.kind === "video" && part.video && (
          <div className="space-y-2">
            <p className="text-ink-soft">Pick any YouTube video that fits: {part.video.focus.toLowerCase()}, {part.video.level.toLowerCase()} level, {part.video.length}.</p>
            <a href={youtubeSearch(part.video.query)} target="_blank" rel="noopener noreferrer" className="btn w-full bg-exercise text-white">
              <PlayCircle size={18} /> Find a video
            </a>
            {lastEntry?.link && /^https?:\/\//.test(lastEntry.link) && (
              <a href={lastEntry.link} target="_blank" rel="noopener noreferrer" className="block text-xs font-semibold text-exercise-text underline">
                Open the one you did last time
              </a>
            )}
            <input
              type="text"
              aria-label="Video link or title"
              placeholder="Paste the video's link or title (optional)"
              value={entry?.link ?? ""}
              onChange={(e) => onChange({ link: e.target.value })}
              className="field min-h-[40px] rounded-xl"
            />
          </div>
        )}
      </div>
    </section>
  );
}
