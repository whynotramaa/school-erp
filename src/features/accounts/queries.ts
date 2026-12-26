import { and, asc, desc, eq, ilike, ne, or, type SQL } from 'drizzle-orm';
import type { Actor } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import { db } from '@/shared/db';
import { auditLogs, user } from './tables';

const pageSize = 50;

export function listAccounts(actor: Actor) {
  requirePermission(actor, 'accounts.manage');
  return db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      username: user.username,
      role: user.role,
      disabled: user.banned,
    })
    .from(user)
    .orderBy(asc(user.role), asc(user.name));
}

export async function listAudit(actor: Actor, search: string, page: number) {
  requirePermission(actor, 'audit.view');
  const filters: (SQL | undefined)[] = [ne(auditLogs.action, '')];
  if (search) {
    filters.push(
      or(
        ilike(auditLogs.action, `%${search}%`),
        ilike(auditLogs.entity, `%${search}%`),
        eq(auditLogs.entityId, search),
        ilike(user.name, `%${search}%`),
      ),
    );
  }
  const rows = await db
    .select({
      id: auditLogs.id,
      at: auditLogs.at,
      action: auditLogs.action,
      entity: auditLogs.entity,
      entityId: auditLogs.entityId,
      before: auditLogs.before,
      after: auditLogs.after,
      reason: auditLogs.reason,
      actorName: user.name,
    })
    .from(auditLogs)
    .leftJoin(user, eq(user.id, auditLogs.actorId))
    .where(and(...filters))
    .orderBy(desc(auditLogs.at))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize);
  return { rows: rows.slice(0, pageSize), hasMore: rows.length > pageSize };
}
