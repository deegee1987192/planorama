"use client";

import { useEffect, useState } from "react";
import { Segmented } from "@/components/ui";
import BuyPage from "../buy/page";
import NotesPage from "../notes/page";
import ResearchPage from "../research/page";

type View = "buy" | "research" | "notes";
const KEY = "planorama.listsView";

/** Lists tab: To Buy, To Research and Notes. The last one picked is remembered on this device. */
export default function ListsPage() {
  const [view, setView] = useState<View>("buy");

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(KEY);
      if (stored === "buy" || stored === "research" || stored === "notes") setView(stored);
      else if (window.localStorage.getItem("planorama.listsResearch") === "true") setView("research");
    } catch {
      // Storage unavailable; keep the default.
    }
  }, []);

  function choose(v: View) {
    setView(v);
    try {
      window.localStorage.setItem(KEY, v);
    } catch {
      // Ignore.
    }
  }

  const activeClass = view === "buy" ? "bg-buy" : view === "research" ? "bg-research" : "bg-notes";

  return (
    <>
      <Segmented<View>
        label="List"
        options={[
          { value: "buy", label: "To Buy" },
          { value: "research", label: "Research" },
          { value: "notes", label: "Notes" },
        ]}
        value={view}
        onChange={choose}
        activeClass={`${activeClass} text-white shadow-card`}
        className="mt-5"
      />
      {view === "buy" ? <BuyPage /> : view === "research" ? <ResearchPage /> : <NotesPage />}
    </>
  );
}
