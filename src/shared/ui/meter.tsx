import { cn } from 'cn';

const steps = Array.from({ length: 24 }, (_, index) => index);

export function Meter({ label, value, max, hot = false }: { label: string; value: number; max: number; hot?: boolean }) {
  const filled = Math.round((value / max) * steps.length);
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="meter">
      {steps.map((step) => (
        <i key={step} className={cn(step < filled && `tex-mint ${hot ? 'hot' : 'on'}`)} />
      ))}
    </div>
  );
}
