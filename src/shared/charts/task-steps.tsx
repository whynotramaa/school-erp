import { cn } from 'cn';

export function TaskSteps({ done, total }: { done: number; total: number }) {
  return (
    <span aria-hidden="true" className="mt-2 flex flex-wrap gap-1">
      {Array.from({ length: total }, (_, index) => (
        <span key={index} className={cn('h-2 w-5 rounded-full border', index < done ? 'border-transparent bg-lilac tex-lilac' : 'border-dashed border-lilac')} />
      ))}
    </span>
  );
}
