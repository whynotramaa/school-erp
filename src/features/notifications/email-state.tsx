import { Badge, type BadgeVariant } from '@/shared/ui/badge';
import type { NotificationState } from './rules';

const looks: Record<NotificationState, { variant: BadgeVariant; label: string }> = {
  pending: { variant: 'queued', label: 'Getting ready' },
  scheduled: { variant: 'scheduled', label: 'Scheduled' },
  sent: { variant: 'sent', label: 'Sent' },
  cancelled: { variant: 'cancelled', label: 'Cancelled' },
  held: { variant: 'paused', label: 'Waiting for you' },
  failed: { variant: 'problem', label: 'Failed' },
  unknown: { variant: 'missing', label: 'Not confirmed' },
};

export const EmailState = ({ state }: { state: NotificationState }) => <Badge variant={looks[state].variant}>{looks[state].label}</Badge>;

export const emailKinds = {
  absence: 'Absence',
  absenceCorrection: 'Correction',
  invite: 'Parent invite',
  passwordReset: 'Password reset',
};
