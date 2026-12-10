"use client";

import { useState } from "react";
import { Check, ClipboardCopy, Trash2 } from "lucide-react";
import { parseSignposts, signpostPrompt, type ParsedSignpost } from "@/lib/parse-signposts";

type Row = ParsedSignpost & { key: number; on: boolean };

/**
 * Paste text (say, from an AI chat), check the signposts it found, then add
 * them all. Lines without a date start unticked; tick one and give it a date
 * to include it.
 */
export function PasteSignposts({
  goalName,
  today,
  onSave,
}: {
  goalName: string;
  today: string;
  onSave: (items: ParsedSignpost[]) => void;
}) {
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(signpostPrompt(goalName));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Couldn't copy. Select the example text above and copy it by hand.");
    }
  }

  function read() {
    const found = parseSignposts(text, today);
    if (!found.length) return setError("No lines found. Paste one signpost per line.");
    setError("");
    setRows(found.map((s, i) => ({ ...s, key: i, on: Boolean(s.due_date) })));
  }

  if (!rows) {
    return (
      <div className="space-y-3">
        <div className="rounded-2xl bg-cream p-3 text-xs text-ink-soft">
          <p>Paste a list with one signpost per line. Dates like &ldquo;Dec 31&rdquo;, &ldquo;by March 3&rdquo;, &ldquo;end of April&rdquo; or &ldquo;2027-01-15&rdquo; are read from each line.</p>
          <button type="button" onClick={copyPrompt} className="btn mt-2 min-h-[38px] bg-white px-3 text-xs text-ink shadow-card">
            {copied ? <Check size={14} /> : <ClipboardCopy size={14} />} {copied ? "Copied. Paste it into your AI chat" : "Copy prompt for your AI chat"}
          </button>
        </div>
        <label className="label" htmlFor="paste-text">
          Pasted text
        </label>
        <textarea
          id="paste-text"
          autoFocus
          rows={8}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError("");
          }}
          placeholder={"Dec 31 – Spec done: screens and flows\nJan 15, 2027 – First draft finished\nEnd of February – Shared with three people"}
          className="field min-h-[160px] py-3 text-sm"
        />
        {error && <p className="text-sm text-danger-text">{error}</p>}
        <button type="button" onClick={read} disabled={!text.trim()} className="btn w-full bg-ink text-white">
          Find signposts
        </button>
      </div>
    );
  }

  const chosen = rows.filter((r) => r.on);
  const missingDate = chosen.some((r) => !r.due_date || !r.title.trim());
  const set = (key: number, patch: Partial<Row>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <div className="space-y-3">
      <p className="text-xs text-ink-soft">Check the titles and dates. Unticked lines won&rsquo;t be added.</p>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.key} className={`rounded-2xl border border-line p-2 ${r.on ? "bg-white" : "bg-cream/60 opacity-70"}`}>
            <div className="flex items-center gap-2">
              <button
                type="button"
                role="checkbox"
                aria-checked={r.on}
                aria-label={r.on ? `Leave out ${r.title}` : `Include ${r.title}`}
                onClick={() => set(r.key, { on: !r.on })}
                className="flex h-9 w-9 shrink-0 items-center justify-center"
              >
                <span className={`flex h-6 w-6 items-center justify-center rounded-lg border-2 ${r.on ? "border-ink bg-ink" : "border-ink-faint bg-white"}`}>
                  {r.on && <Check size={14} strokeWidth={3} className="text-white" />}
                </span>
              </button>
              <input
                value={r.title}
                onChange={(e) => set(r.key, { title: e.target.value })}
                aria-label="Signpost"
                className="min-h-[40px] min-w-0 flex-1 rounded-xl bg-cream px-3 text-sm outline-none focus:ring-2 focus:ring-ink/20"
              />
              <button type="button" onClick={() => setRows(rows.filter((x) => x.key !== r.key))} aria-label={`Remove ${r.title}`} className="icon-btn h-9 w-9 text-ink-soft hover:bg-black/5">
                <Trash2 size={16} />
              </button>
            </div>
            <div className="ml-11 mt-1.5 flex items-center gap-2">
              <input
                type="date"
                value={r.due_date}
                onChange={(e) => set(r.key, { due_date: e.target.value, on: e.target.value ? true : r.on })}
                aria-label={`Due date for ${r.title}`}
                className={`min-h-[40px] rounded-xl px-3 text-sm outline-none focus:ring-2 focus:ring-ink/20 ${r.on && !r.due_date ? "bg-danger-soft" : "bg-cream"}`}
              />
              {r.on && !r.due_date && <span className="text-xs font-bold text-danger-text">Needs a date</span>}
            </div>
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={!chosen.length || missingDate}
        onClick={() => onSave(chosen.map((r) => ({ title: r.title.trim(), due_date: r.due_date })))}
        className="btn w-full bg-ink text-white"
      >
        Add {chosen.length} signpost{chosen.length === 1 ? "" : "s"}
      </button>
      <button type="button" onClick={() => setRows(null)} className="btn w-full text-ink-soft">
        Back to the text
      </button>
    </div>
  );
}
