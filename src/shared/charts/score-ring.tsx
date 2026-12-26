const radius = 13;
const around = 2 * Math.PI * radius;

export function ScoreRing({ value, max }: { value: number; max: number }) {
  const share = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className="size-8 shrink-0 -rotate-90 fill-none" strokeWidth="5">
      <circle cx="16" cy="16" r={radius} className="stroke-lilac-wash" />
      <circle cx="16" cy="16" r={radius} className="stroke-lilac" strokeDasharray={`${share * around} ${around}`} />
    </svg>
  );
}
