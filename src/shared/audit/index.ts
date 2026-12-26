import { auditLogs } from '@/features/accounts/tables';
import type { Actor } from '@/shared/access/actor';
import type { Tx } from '@/shared/db';

type Change = {
  action: string;
  entity: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  reason?: string;
};

const asText = (value: unknown) => (value === undefined ? null : JSON.stringify(value));

export async function audit(tx: Tx, actor: Pick<Actor, 'userId'> | null, change: Change): Promise<void> {
  await tx.insert(auditLogs).values({
    actorId: actor?.userId ?? null,
    action: change.action,
    entity: change.entity,
    entityId: change.entityId,
    before: asText(change.before),
    after: asText(change.after),
    reason: change.reason ?? null,
  });
}
