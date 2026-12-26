import { Badge } from '@/shared/ui/badge';

const looks = {
  'not started': { variant: 'neutral', label: 'Not started' },
  draft: { variant: 'draft', label: 'Draft' },
  submitted: { variant: 'done', label: 'Submitted' },
} as const;

export const SheetStatus = ({ status }: { status: keyof typeof looks }) =>
  status === 'submitted' ? looks.submitted.label : <Badge variant={looks[status].variant}>{looks[status].label}</Badge>;
