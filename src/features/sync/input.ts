import { z } from 'zod';
import { idInput, optionalIdInput, reasonInput } from '@/shared/input';

export const entryInput = z.object({
  v: z.literal(1),
  id: idInput,
  userId: z.string().min(1),
  recordedAt: z.iso.datetime().transform((text) => new Date(text)),
  kind: z.enum(['attendance', 'payment']),
  payload: z.unknown(),
});

export type Entry = z.output<typeof entryInput>;

export const reviewInput = z.object({
  operationId: idInput,
  decision: z.enum(['dismiss', 'apply']),
  studentId: optionalIdInput,
  reason: reasonInput,
});
