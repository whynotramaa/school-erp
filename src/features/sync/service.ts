import { and, eq, isNull } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import type { z } from 'zod';
import { attendanceInput } from '@/features/attendance/input';
import { correctAttendance, saveAttendance } from '@/features/attendance/service';
import { attendanceRecords, attendanceSessions } from '@/features/attendance/tables';
import { paymentInput } from '@/features/fees/input';
import { postPayment } from '@/features/fees/service';
import { syncOperations } from '@/features/school/tables';
import { students } from '@/features/students/tables';
import type { Actor } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import { audit } from '@/shared/audit';
import { db, type Tx } from '@/shared/db';
import { asDomainError } from '@/shared/db/errors';
import { DomainError, required } from '@/shared/errors';
import type { SyncResult } from '@/shared/offline/types';
import type { Entry, reviewInput } from './input';

const stable = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (typeof value !== 'object' || value === null) return JSON.stringify(value) ?? 'null';
  const parts = Object.entries(value)
    .toSorted(([first], [second]) => first.localeCompare(second))
    .map(([key, part]) => `${JSON.stringify(key)}:${stable(part)}`);
  return `{${parts.join(',')}}`;
};

const hashOf = (payload: unknown): string => createHash('sha256').update(stable(payload)).digest('hex');

export type Applied = { result: SyncResult; emailIds: string[] };

const result = (outcome: SyncResult['outcome'], message: string, reference: string | null = null): SyncResult => ({
  outcome,
  message,
  reference,
});

async function apply(tx: Tx, actor: Actor, entry: Entry): Promise<Applied> {
  if (entry.kind === 'attendance') {
    const input = attendanceInput.safeParse(entry.payload);
    if (!input.success) return { result: result('rejected', 'This entry could not be read.'), emailIds: [] };
    const saved = await saveAttendance(tx, actor, input.data, entry.recordedAt);
    if (saved.kind === 'alreadySubmitted') {
      return {
        result: result('needsReview', 'Someone already submitted this class for that day. The Admin will review yours.'),
        emailIds: [],
      };
    }
    return { result: result('applied', 'Attendance submitted.', saved.sessionId), emailIds: saved.emailIds };
  }
  const input = paymentInput.safeParse(entry.payload);
  if (!input.success) return { result: result('needsReview', 'The Admin must check this payment.'), emailIds: [] };
  const posted = await postPayment(tx, actor, input.data, {
    recordedAt: entry.recordedAt,
    syncOperationId: entry.id,
  });
  return posted.kind === 'posted'
    ? { result: result('applied', posted.receiptNumber, posted.receiptId), emailIds: [] }
    : { result: result('needsReview', posted.reason), emailIds: [] };
}

async function applyOrExplain(tx: Tx, actor: Actor, entry: Entry): Promise<Applied> {
  try {
    return await tx.transaction((inner) => apply(inner, actor, entry));
  } catch (error) {
    const known = asDomainError(error);
    if (!known) throw error;
    return { result: result(entry.kind === 'payment' ? 'needsReview' : 'rejected', known.message), emailIds: [] };
  }
}

type StoredResult = Pick<typeof syncOperations.$inferSelect, 'outcome' | 'detail'>;

const parseStored = ({ outcome, detail }: StoredResult): SyncResult => {
  const [message = '', reference = ''] = detail.split('\n');
  return result(outcome, message, reference || null);
};

export async function submitEntry(actor: Actor, entry: Entry): Promise<Applied> {
  requirePermission(actor, entry.kind === 'attendance' ? 'attendance.take' : 'fees.collect');
  if (entry.userId !== actor.userId && actor.role !== 'admin') {
    throw new DomainError('This entry belongs to another person. Ask them or an Admin to sign in on this device.');
  }
  const payloadHash = hashOf(entry.payload);
  return db.transaction(async (tx): Promise<Applied> => {
    const [created] = await tx
      .insert(syncOperations)
      .values({
        id: entry.id,
        userId: entry.userId,
        submittedBy: actor.userId,
        kind: entry.kind,
        payload: entry.payload ?? null,
        payloadHash,
        recordedAt: entry.recordedAt,
      })
      .onConflictDoNothing()
      .returning();
    if (!created) {
      const [stored] = await tx.select().from(syncOperations).where(eq(syncOperations.id, entry.id)).for('update');
      const operation = required(stored);
      if (operation.payloadHash !== payloadHash || operation.userId !== entry.userId) {
        throw new DomainError('This entry does not match the one already sent.');
      }
      if (operation.outcome !== 'rejected') return { result: parseStored(operation), emailIds: [] };
    }
    const outcome = await applyOrExplain(tx, actor, entry);
    await tx
      .update(syncOperations)
      .set({
        outcome: outcome.result.outcome,
        detail: `${outcome.result.message}\n${outcome.result.reference ?? ''}`,
      })
      .where(eq(syncOperations.id, entry.id));
    return outcome;
  });
}

export async function settleReview(
  actor: Actor,
  { operationId, decision, studentId, reason }: z.output<typeof reviewInput>,
): Promise<string[]> {
  requirePermission(actor, 'sync.review');
  const [operation] = await db
    .select()
    .from(syncOperations)
    .where(and(eq(syncOperations.id, operationId), eq(syncOperations.outcome, 'needsReview'), isNull(syncOperations.resolvedAt)));
  if (!operation) throw new DomainError('This entry has already been reviewed.');
  const finish = async (tx: Tx) => {
    const closed = await tx
      .update(syncOperations)
      .set({ resolvedAt: new Date(), resolvedBy: actor.userId, resolution: `${decision}: ${reason}` })
      .where(and(eq(syncOperations.id, operationId), isNull(syncOperations.resolvedAt)))
      .returning({ id: syncOperations.id });
    if (closed.length === 0) throw new DomainError('This entry has already been reviewed.');
    await audit(tx, actor, { action: `sync.${decision}`, entity: 'sync', entityId: operationId, reason });
  };
  if (decision === 'dismiss') {
    await db.transaction(finish);
    return [];
  }
  if (operation.kind === 'payment') {
    if (!studentId) throw new DomainError('Choose a child in the family this payment belongs to.', 'studentId');
    await db.transaction(async (tx) => {
      const input = paymentInput.parse(operation.payload);
      const posted = await postPayment(
        tx,
        actor,
        { ...input, studentIds: [studentId], splits: null },
        { recordedAt: operation.recordedAt, syncOperationId: operation.id },
      );
      if (posted.kind !== 'posted') throw new DomainError(posted.reason);
      await finish(tx);
    });
    return [];
  }
  const input = attendanceInput.parse(operation.payload);
  const current = await db
    .select({ sessionId: attendanceSessions.id, studentId: attendanceRecords.studentId, status: attendanceRecords.status })
    .from(attendanceSessions)
    .innerJoin(attendanceRecords, eq(attendanceRecords.sessionId, attendanceSessions.id))
    .where(and(eq(attendanceSessions.sectionId, input.sectionId), eq(attendanceSessions.date, input.date)));
  const emailIds: string[] = [];
  for (const mark of input.marks) {
    const record = current.find((row) => row.studentId === mark.studentId);
    if (!record || record.status === mark.status) continue;
    const correction = { sessionId: record.sessionId, studentId: mark.studentId, status: mark.status, reason, sendLate: false };
    emailIds.push(...(await correctAttendance(actor, correction)));
  }
  await db.transaction(finish);
  return emailIds;
}

export async function listReviews(actor: Actor) {
  requirePermission(actor, 'sync.review');
  const waiting = await db
    .select()
    .from(syncOperations)
    .where(and(eq(syncOperations.outcome, 'needsReview'), isNull(syncOperations.resolvedAt)))
    .orderBy(syncOperations.receivedAt);
  const everyone = waiting.length > 0 ? await db.select({ id: students.id, name: students.name, code: students.code }).from(students) : [];
  const names = new Map(everyone.map((student) => [student.id, `${student.name} (${student.code})`]));
  return waiting.map((operation) => ({ ...operation, ...parseStored(operation), names }));
}
