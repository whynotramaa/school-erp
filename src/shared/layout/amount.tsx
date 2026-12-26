import { formatAmount } from '@/shared/money';

export function Amount({ value, cancelled }: { value: Parameters<typeof formatAmount>[0]; cancelled: boolean }) {
  return <span className={cancelled ? 'text-muted-foreground line-through' : ''}>{formatAmount(value)}</span>;
}
