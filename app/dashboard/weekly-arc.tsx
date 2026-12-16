import { coverageLabel } from "./summary";

const segments = [
  { path: "M 8 54 A 46 46 0 0 1 77 14.16", length: 120, start: 0 },
  { path: "M 82.32 17.75 A 46 46 0 0 1 100 54", length: 52, start: 120 },
];

export default function WeeklyArc({ planned, done, partlyDone }: { planned: number; done: number; partlyDone: number }) {
  const doneEnd = planned ? Math.min(1, done / planned) * 172 : 0;
  const coveredEnd = planned ? Math.min(1, (done + partlyDone) / planned) * 172 : 0;
  return <div className="relative mx-auto aspect-[2/1] w-full max-w-80" role="img"
    aria-label={planned ? coverageLabel(planned, done, partlyDone) : "No activities planned this week"}>
    <svg viewBox="0 0 108 56" className="absolute inset-0 size-full" aria-hidden="true" fill="none">
      {segments.map(({ path, length, start }) => {
        const solid = Math.max(0, Math.min(length, doneEnd - start));
        const covered = Math.max(0, Math.min(length, coveredEnd - start));
        return <g key={path}>
          <path d={path} stroke="var(--arc-silver)" strokeWidth="5" />
          {solid > 0 && <path d={path} pathLength={length} stroke="var(--arc-fill)" strokeWidth="5"
            strokeDasharray={`${solid} ${length}`} />}
          {covered > solid && <path d={path} pathLength={length} stroke="var(--arc-partly)" strokeWidth="5"
            strokeDasharray={`0 ${solid} ${covered - solid} ${length}`} />}
        </g>;
      })}
    </svg>
    <div className="absolute inset-x-0 bottom-0 text-center" aria-hidden="true">
      <p className="text-3xl font-semibold tabular-nums sm:text-4xl">{planned ? `${done + partlyDone} of ${planned}` : "No target"}</p>
      <p className="text-sm text-muted">{planned ? "Covered this week" : "This week"}</p>
    </div>
  </div>;
}
