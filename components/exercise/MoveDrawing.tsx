import type { Move, Pose, Prop } from "@/lib/exercise/moves";

const INK = "#2A2320";
const FAINT = "#A39587";
const MOVING = "#5B7A3A";

function PropShape({ p }: { p: Prop }) {
  if ("rect" in p) {
    const [x, y, w, h] = p.rect;
    return <rect x={x} y={y} width={w} height={h} rx={1.5} fill="#EADFD2" stroke={FAINT} strokeWidth={1} />;
  }
  if ("line" in p) {
    const [x1, y1, x2, y2] = p.line;
    return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={FAINT} strokeWidth={2.5} strokeLinecap="round" />;
  }
  const [cx, cy, r] = p.circle;
  return <circle cx={cx} cy={cy} r={r} fill="none" stroke={FAINT} strokeWidth={2} />;
}

function Figure({ pose }: { pose: Pose }) {
  // Draw still limbs first so the moving ones sit on top.
  const limbs = [...pose.limbs].sort((a, b) => Number(!!a.hl) - Number(!!b.hl));
  return (
    <>
      {pose.cables?.map(([x1, y1, x2, y2], i) => (
        <line key={`c${i}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={FAINT} strokeWidth={1.2} strokeDasharray="3 2" />
      ))}
      {limbs.map((l, i) => (
        <polyline
          key={i}
          points={l.pts.join(" ")}
          fill="none"
          stroke={l.hl ? MOVING : INK}
          strokeWidth={3.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      <circle cx={pose.head[0]} cy={pose.head[1]} r={6} fill="#fff" stroke={INK} strokeWidth={3} />
      {pose.db?.map(([x, y], i) => (
        <g key={`d${i}`}>
          <rect x={x - 6} y={y - 2} width={12} height={4} rx={1} fill={INK} />
          <rect x={x - 6} y={y - 4} width={3} height={8} rx={1} fill={INK} />
          <rect x={x + 3} y={y - 4} width={3} height={8} rx={1} fill={INK} />
        </g>
      ))}
    </>
  );
}

/** Start and finish stick figures for a move. Green lines show what moves. */
export function MoveDrawing({ move }: { move: Move }) {
  const captions = move.captions ?? ["Start", "Finish"];
  return (
    <div className="grid grid-cols-2 gap-2">
      {([move.start, move.finish] as const).map((pose, i) => (
        <figure key={i} className="rounded-2xl bg-cream px-2 pb-1.5 pt-2 text-center">
          <svg viewBox="0 -8 150 96" className="w-full" role="img" aria-label={`${move.name}: ${captions[i]}`}>
            <line x1={4} y1={82} x2={146} y2={82} stroke="#EADFD2" strokeWidth={2} />
            {move.props?.map((p, j) => <PropShape key={j} p={p} />)}
            <Figure pose={pose} />
          </svg>
          <figcaption className="text-xs font-semibold text-ink-soft">{captions[i]}</figcaption>
        </figure>
      ))}
    </div>
  );
}
