/**
 * Turns pasted text (say, from an AI chat) into signposts: one per line or
 * bullet, with the date read from the line. No AI involved.
 *
 * Dates understood: 2027-01-15, 1/15, 1/15/2027, Jan 15, January 15th 2027,
 * 15 Jan, and month-only phrases ("end of March", "mid-April", "early May", "June").
 * A date without a year is the next one on or after today, so "Jan 15" in
 * December means next January.
 */

export interface ParsedSignpost {
  title: string;
  /** YYYY-MM-DD, or "" when the line had no date. */
  due_date: string;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_RE = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const monthIndex = (s: string) => MONTHS.indexOf(s.slice(0, 3).toLowerCase());

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

function valid(y: number, m: number, d: number) {
  return m >= 0 && m < 12 && d >= 1 && d <= daysInMonth(y, m);
}

/** With no year given: the first matching date on or after `floor`. */
function withYear(m: number, d: number, floor: string): string | null {
  const y0 = Number(floor.slice(0, 4));
  for (const y of [y0, y0 + 1]) {
    if (!valid(y, m, Math.min(d, daysInMonth(y, m)))) continue;
    const s = iso(y, m, Math.min(d, daysInMonth(y, m)));
    if (s >= floor) return s;
  }
  return null;
}

interface Found {
  date: string;
  start: number;
  end: number;
}

function findDate(line: string, floor: string): Found | null {
  let m: RegExpExecArray | null;

  // 2027-01-15
  if ((m = /\b(20\d\d)-(\d{1,2})-(\d{1,2})\b/.exec(line))) {
    const [y, mo, d] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
    if (valid(y, mo, d)) return { date: iso(y, mo, d), start: m.index, end: m.index + m[0].length };
  }

  // January 15th, 2027 / Jan 15
  if ((m = new RegExp(`\\b${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(20\\d\\d))?\\b`, "i").exec(line))) {
    const mo = monthIndex(m[1]);
    const d = Number(m[2]);
    const date = m[3] ? (valid(Number(m[3]), mo, d) ? iso(Number(m[3]), mo, d) : null) : withYear(mo, d, floor);
    if (date) return { date, start: m.index, end: m.index + m[0].length };
  }

  // 15 Jan 2027 / 15th of January
  if ((m = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_RE}(?:,?\\s+(20\\d\\d))?\\b`, "i").exec(line))) {
    const mo = monthIndex(m[2]);
    const d = Number(m[1]);
    const date = m[3] ? (valid(Number(m[3]), mo, d) ? iso(Number(m[3]), mo, d) : null) : withYear(mo, d, floor);
    if (date) return { date, start: m.index, end: m.index + m[0].length };
  }

  // 1/15 or 1/15/2027 (month first)
  if ((m = /\b(\d{1,2})\/(\d{1,2})(?:\/(20\d\d|\d\d))?\b/.exec(line))) {
    const mo = Number(m[1]) - 1;
    const d = Number(m[2]);
    const y = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : null;
    const date = y ? (valid(y, mo, d) ? iso(y, mo, d) : null) : valid(2000, mo, d) ? withYear(mo, d, floor) : null;
    if (date) return { date, start: m.index, end: m.index + m[0].length };
  }

  // end of March / mid-April / early May / March 2027 / June
  if ((m = new RegExp(`\\b(?:(end|late|mid|middle|early|start|beginning)(?:\\s+of|-)?\\s*)?${MONTH_RE}(?:\\s+(20\\d\\d))?\\b`, "i").exec(line))) {
    // "may" on its own is too often the verb; only count it with a qualifier or year.
    if (m[2].toLowerCase() !== "may" || m[1] || m[3]) {
      const mo = monthIndex(m[2]);
      const which = (m[1] ?? "end").toLowerCase();
      const y = m[3] ? Number(m[3]) : null;
      const pick = (yy: number) => (which === "mid" || which === "middle" ? 15 : which === "early" || which === "start" || which === "beginning" ? 7 : daysInMonth(yy, mo));
      const date = y ? iso(y, mo, pick(y)) : withYear(mo, pick(Number(floor.slice(0, 4))), floor);
      if (date) return { date, start: m.index, end: m.index + m[0].length };
    }
  }

  return null;
}

/** Bullets, numbering, checkboxes and markdown around a line. */
function clean(line: string): string {
  return line
    .replace(/\*\*|__|`/g, "")
    .replace(/^\s*(?:[-*•–—>]+\s|\d{1,2}[.)]\s|#+\s*|\[[ xX]?\]\s*)/, "")
    .replace(/^\s*(?:[-*•]\s|\[[ xX]?\]\s*)/, "")
    .trim();
}

/** Joining words and punctuation left at either end once the date is cut out. */
function tidyTitle(s: string): string {
  let t = s.replace(/\(\s*\)/g, " ").replace(/\s{2,}/g, " ").trim();
  const edge = /^(?:by|due|on|before|until|deadline|target|date|week\s+of)?\s*[:–—\-|,.)(]*\s*/i;
  const tail = /\s*[:–—\-|,(]*\s*(?:by|due|on|before|until|deadline|target)?\s*[:–—\-|,(]*\s*$/i;
  for (let i = 0; i < 3; i++) t = t.replace(edge, "").replace(tail, "").trim();
  t = t.replace(/^\(|\)$/g, "").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : t;
}

export function parseSignposts(text: string, today: string): ParsedSignpost[] {
  const out: ParsedSignpost[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = clean(raw);
    if (line.length < 3) continue;
    const found = findDate(line, today);
    if (found) {
      const title = tidyTitle(line.slice(0, found.start) + " " + line.slice(found.end));
      if (title) out.push({ title, due_date: found.date });
    } else {
      out.push({ title: tidyTitle(line), due_date: "" });
    }
  }
  return out.filter((s) => s.title.length > 1);
}

/** For the AI chat: asks for the format the parser reads best. */
export function signpostPrompt(goalName: string): string {
  return [
    `List the signposts for my goal "${goalName}", one per line, in this exact format:`,
    "Mon DD, YYYY – signpost",
    "",
    "For example:",
    "Jan 15, 2027 – Finish the first draft",
    "Mar 1, 2027 – Share it with three people",
    "",
    "Only the list: no headings, numbering or extra text.",
  ].join("\n");
}
