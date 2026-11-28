import { getSupabase } from "@/lib/supabase/client";
import type { AppSettings } from "@/lib/types";

const DEFAULTS: Omit<AppSettings, "id"> = { daily_cap: 3, good_week_pct: 80, week_starts: "monday" };

/** The one settings row (defaults if it isn't there yet). */
export async function getSettings(): Promise<Omit<AppSettings, "id">> {
  const { data, error } = await getSupabase().from("settings").select("*").maybeSingle();
  if (error) throw error;
  return data ? (data as AppSettings) : DEFAULTS;
}
