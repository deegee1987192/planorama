"use client";

import { PlayCircle } from "lucide-react";
import { Sheet } from "@/components/ui";
import { MOVES, youtubeSearch, type MoveId } from "@/lib/exercise/moves";
import { MoveDrawing } from "./MoveDrawing";

/** How to do a move: start/finish drawings, three tips, and a YouTube search. */
export function HowToSheet({ move, onClose }: { move: MoveId | null; onClose: () => void }) {
  const m = move ? MOVES[move] : null;
  return (
    <Sheet open={!!m} onClose={onClose} title={m ? m.name : ""}>
      {m && (
        <div className="space-y-4 pb-2">
          <MoveDrawing move={m} />
          <p className="-mt-2 text-center text-xs text-ink-soft">Green shows what moves.</p>
          <ol className="list-decimal space-y-1.5 pl-5 text-[15px] leading-snug">
            {m.tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ol>
          <a href={youtubeSearch(m.search)} target="_blank" rel="noopener noreferrer" className="btn w-full bg-exercise text-white">
            <PlayCircle size={18} /> Watch how on YouTube
          </a>
        </div>
      )}
    </Sheet>
  );
}
