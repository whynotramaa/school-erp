import { cn } from 'cn';

export function HeadCount({ present, absent }: { present: number; absent: number }) {
  return (
    <span aria-hidden="true" data-tip={`${present} present, ${absent} absent`} className="mt-2 flex h-3 w-[96px] max-w-full md:w-[200px] items-end gap-px">
      {Array.from({ length: present + absent }, (_, index) => (
        <span key={index} className={cn('max-w-1 flex-1 rounded-full', index < present ? 'h-full bg-sky' : 'h-2 bg-rose')} />
      ))}
    </span>
  );
}
