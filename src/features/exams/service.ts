import { and, asc, desc, eq, gte, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import type { z } from 'zod';
import { attendanceRecords, attendanceSessions } from '@/features/attendance/tables';
import { getSettings, listSections, sectionLabel } from '@/features/school/queries';
import { academicYears, classes, sections } from '@/features/school/tables';
import { teacherAssignments } from '@/features/staff/tables';
import { rosterOn } from '@/features/students/queries';
import { enrollments, students } from '@/features/students/tables';
import type { Actor } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import { audit } from '@/shared/audit';
import { today, type AdDate } from '@/shared/calendar';
import { db, type Executor, type Tx } from '@/shared/db';
import { DomainError, notFound, required } from '@/shared/errors';
import type { copySubjectsInput, correctMarkInput, examSubjectInput, marksInput, termInput } from './input';
import type { ReportCardContent } from './report-card';
import { gradeSubject, overallResult, parseMark, rankByTotal, type Mark } from './rules';
import { examSubjects, examTerms, marks, markSheets, reportCards, subjects } from './tables';

export async function addTerm(actor: Actor, input: z.output<typeof termInput>) {
  requirePermission(actor, 'results.publish');
  await db.transaction(async (tx) => {
    const [row] = await tx.insert(examTerms).values(input).returning();
    await audit(tx, actor, { action: 'term.added', entity: 'exam_term', entityId: required(row).id, after: input });
  });
}

export async function addSubject(actor: Actor, name: string) {
  requirePermission(actor, 'results.publish');
  await db.transaction(async (tx) => {
    const [row] = await tx.insert(subjects).values({ name }).returning();
    await audit(tx, actor, { action: 'subject.added', entity: 'subject', entityId: required(row).id, after: { name } });
  });
}

const hasMarks = async (tx: Tx, examSubjectId: string) =>
  (await tx.select({ id: marks.id }).from(marks).where(eq(marks.examSubjectId, examSubjectId)).limit(1)).length > 0;

export async function setExamSubject(actor: Actor, input: z.output<typeof examSubjectInput>) {
  requirePermission(actor, 'results.publish');
  await db.transaction(async (tx) => {
    const [before] = await tx
      .select()
      .from(examSubjects)
      .where(
        and(
          eq(examSubjects.termId, input.termId),
          eq(examSubjects.classId, input.classId),
          eq(examSubjects.subjectId, input.subjectId),
        ),
      )
      .for('update');
    if (before && (await hasMarks(tx, before.id))) {
      throw new DomainError('Marks have been entered for this subject, so its full marks cannot change.');
    }
    const [row] = await tx
      .insert(examSubjects)
      .values(input)
      .onConflictDoUpdate({ target: [examSubjects.termId, examSubjects.classId, examSubjects.subjectId], set: input })
      .returning();
    await audit(tx, actor, { action: 'exam_subject.set', entity: 'exam_subject', entityId: required(row).id, before, after: input });
  });
}

export async function copySubjects(actor: Actor, input: z.output<typeof copySubjectsInput>) {
  requirePermission(actor, 'results.publish');
  const [kind, sourceId = ''] = input.source.split(':');
  return db.transaction(async (tx) => {
    const [term] = await tx.select().from(examTerms).where(eq(examTerms.id, input.termId));
    const sections = await listSections(required(term).yearId);
    const existing = await tx.select().from(examSubjects).where(eq(examSubjects.termId, input.termId));
    const filled = new Set(existing.map((paper) => paper.classId));
    const targets = [...new Set(sections.map((section) => section.classId))].filter(
      (classId) => !filled.has(classId) && (!input.classId || classId === input.classId),
    );
    const sources =
      kind === 'term'
        ? await tx.select().from(examSubjects).where(eq(examSubjects.termId, sourceId))
        : existing.filter((paper) => paper.classId === sourceId);
    const values = targets.flatMap((classId) =>
      sources
        .filter((paper) => kind === 'class' || paper.classId === classId)
        .map(({ subjectId, theoryFull, theoryPass, practicalFull, practicalPass }) => ({
          termId: input.termId,
          classId,
          subjectId,
          theoryFull,
          theoryPass,
          practicalFull,
          practicalPass,
        })),
    );
    if (values.length === 0) throw new DomainError('There are no subjects to copy for these classes.');
    const added = await tx.insert(examSubjects).values(values).onConflictDoNothing().returning();
    const classes = new Set(added.map((paper) => paper.classId)).size;
    await audit(tx, actor, { action: 'exam_subject.copied', entity: 'exam_term', entityId: input.termId, after: { subjects: added.length, classes } });
    return { classes, papers: added.length };
  });
}

export async function removeExamSubject(actor: Actor, examSubjectId: string) {
  requirePermission(actor, 'results.publish');
  await db.transaction(async (tx) => {
    if (await hasMarks(tx, examSubjectId)) throw new DomainError('Marks have been entered for this subject.');
    const [sheet] = await tx.select().from(markSheets).where(eq(markSheets.examSubjectId, examSubjectId));
    if (sheet) throw new DomainError('A mark sheet exists for this subject.');
    const [row] = await tx.delete(examSubjects).where(eq(examSubjects.id, examSubjectId)).returning();
    await audit(tx, actor, { action: 'exam_subject.removed', entity: 'exam_subject', entityId: examSubjectId, before: required(row) });
  });
}

async function findSheet(executor: Executor, actor: Actor, examSubjectId: string, sectionId: string) {
  requirePermission(actor, 'marks.enter');
  const [row] = await executor
    .select({
      examSubject: examSubjects,
      term: examTerms,
      subjectName: subjects.name,
      className: classes.name,
      sectionName: sections.name,
      yearId: sections.yearId,
    })
    .from(examSubjects)
    .innerJoin(examTerms, eq(examTerms.id, examSubjects.termId))
    .innerJoin(subjects, eq(subjects.id, examSubjects.subjectId))
    .innerJoin(classes, eq(classes.id, examSubjects.classId))
    .innerJoin(sections, and(eq(sections.classId, examSubjects.classId), eq(sections.yearId, examTerms.yearId)))
    .where(and(eq(examSubjects.id, examSubjectId), eq(sections.id, sectionId)));
  const sheet = required(row);
  if (actor.role === 'teacher') {
    const assigned = await executor
      .select({ id: teacherAssignments.id })
      .from(teacherAssignments)
      .where(
        and(
          eq(teacherAssignments.staffId, actor.staffId),
          eq(teacherAssignments.sectionId, sectionId),
          eq(teacherAssignments.subjectId, sheet.examSubject.subjectId),
        ),
      );
    if (assigned.length === 0) throw notFound();
  }
  return { ...sheet, label: sectionLabel(sheet.className, sheet.sectionName) };
}

const examDay = (endsOn: AdDate): AdDate => (endsOn < today() ? endsOn : today());

export async function getMarkSheet(actor: Actor, examSubjectId: string, sectionId: string) {
  const sheet = await findSheet(db, actor, examSubjectId, sectionId);
  const [roster, entered, [status], [published]] = await Promise.all([
    rosterOn(sectionId, examDay(sheet.term.endsOn)),
    db.select().from(marks).where(eq(marks.examSubjectId, examSubjectId)),
    db
      .select()
      .from(markSheets)
      .where(and(eq(markSheets.examSubjectId, examSubjectId), eq(markSheets.sectionId, sectionId))),
    db
      .select({ id: reportCards.id })
      .from(reportCards)
      .where(and(eq(reportCards.termId, sheet.term.id), eq(reportCards.classId, sheet.examSubject.classId)))
      .limit(1),
  ]);
  const markOf = (studentId: string, component: 'theory' | 'practical') =>
    asMark(entered.find((mark) => mark.studentId === studentId && mark.component === component));
  return {
    ...sheet,
    status: status?.status ?? ('draft' as const),
    published: published !== undefined,
    students: roster.map((student) => ({
      id: student.id,
      name: student.name,
      rollNumber: student.rollNumber,
      theory: markOf(student.id, 'theory'),
      practical: markOf(student.id, 'practical'),
    })),
  };
}

function asMark(row: typeof marks.$inferSelect | undefined): Mark | null {
  if (!row) return null;
  return row.kind === 'scored' && row.hundredths !== null
    ? { kind: 'scored', hundredths: row.hundredths }
    : { kind: 'absent' };
}

export async function saveMarks(actor: Actor, input: z.output<typeof marksInput>) {
  await db.transaction(async (tx) => {
    const sheet = await findSheet(tx, actor, input.examSubjectId, input.sectionId);
    const key = and(eq(markSheets.examSubjectId, input.examSubjectId), eq(markSheets.sectionId, input.sectionId));
    await tx
      .insert(markSheets)
      .values({ examSubjectId: input.examSubjectId, sectionId: input.sectionId })
      .onConflictDoNothing();
    const [status] = await tx.select().from(markSheets).where(key).for('update');
    if (required(status).status === 'submitted') throw new DomainError('These marks are submitted. Ask the Admin to change them.');
    const roster = await rosterOn(input.sectionId, examDay(sheet.term.endsOn), tx);
    const names = new Map(roster.map((student) => [student.id, student.name]));
    const { theoryFull, practicalFull } = sheet.examSubject;
    const parts = [
      { component: 'theory' as const, full: theoryFull },
      ...(practicalFull > 0 ? [{ component: 'practical' as const, full: practicalFull }] : []),
    ];
    const entries = input.entries.filter((entry) => names.has(entry.studentId));
    if (input.submit && entries.length < roster.length) throw new DomainError('The class list has changed. Reload the page.');
    for (const entry of entries) {
      for (const { component, full } of parts) {
        const mark = parseMark(entry[component], full);
        const cell = and(
          eq(marks.examSubjectId, input.examSubjectId),
          eq(marks.studentId, entry.studentId),
          eq(marks.component, component),
        );
        if (mark === 'invalid') {
          throw new DomainError(
            `${names.get(entry.studentId)}: enter 0 to ${full}, or AB for absent.`,
            `${entry.studentId}.${component}`,
          );
        }
        if (mark === 'empty') {
          if (input.submit) {
            throw new DomainError(`${names.get(entry.studentId)} has no ${component} mark.`, `${entry.studentId}.${component}`);
          }
          await tx.delete(marks).where(cell);
          continue;
        }
        await writeMark(tx, input.examSubjectId, entry.studentId, component, mark);
      }
    }
    if (input.submit) {
      await tx.update(markSheets).set({ status: 'submitted', submittedBy: actor.userId, submittedAt: new Date() }).where(key);
      await audit(tx, actor, {
        action: 'marks.submitted',
        entity: 'exam_subject',
        entityId: input.examSubjectId,
        after: { sectionId: input.sectionId, students: entries.length },
      });
    }
  });
}

async function writeMark(tx: Tx, examSubjectId: string, studentId: string, component: 'theory' | 'practical', mark: Mark) {
  const values = { kind: mark.kind, hundredths: mark.kind === 'scored' ? mark.hundredths : null };
  await tx
    .insert(marks)
    .values({ examSubjectId, studentId, component, ...values })
    .onConflictDoUpdate({ target: [marks.examSubjectId, marks.studentId, marks.component], set: values });
}

const isPublished = async (executor: Executor, termId: string, classId: string) =>
  (
    await executor
      .select({ id: reportCards.id })
      .from(reportCards)
      .where(and(eq(reportCards.termId, termId), eq(reportCards.classId, classId)))
      .limit(1)
  ).length > 0;

export async function returnSheet(actor: Actor, examSubjectId: string, sectionId: string) {
  requirePermission(actor, 'results.publish');
  await db.transaction(async (tx) => {
    const sheet = await findSheet(tx, actor, examSubjectId, sectionId);
    if (await isPublished(tx, sheet.term.id, sheet.examSubject.classId)) {
      throw new DomainError('These results are published. Correct a mark instead.');
    }
    const [row] = await tx
      .update(markSheets)
      .set({ status: 'draft', submittedAt: null, submittedBy: null })
      .where(and(eq(markSheets.examSubjectId, examSubjectId), eq(markSheets.sectionId, sectionId)))
      .returning();
    required(row);
    await audit(tx, actor, { action: 'marks.returned', entity: 'exam_subject', entityId: examSubjectId, after: { sectionId } });
  });
}

export async function correctMark(actor: Actor, input: z.output<typeof correctMarkInput>) {
  requirePermission(actor, 'results.publish');
  return db.transaction(async (tx) => {
    const [subject] = await tx.select().from(examSubjects).where(eq(examSubjects.id, input.examSubjectId));
    const { termId, classId, theoryFull, practicalFull } = required(subject);
    await lockResults(tx, termId, classId);
    const full = input.component === 'theory' ? theoryFull : practicalFull;
    const mark = parseMark(input.value, full);
    if (mark === 'invalid' || mark === 'empty') throw new DomainError(`Enter 0 to ${full}, or AB for absent.`, 'value');
    const [before] = await tx
      .select()
      .from(marks)
      .where(
        and(
          eq(marks.examSubjectId, input.examSubjectId),
          eq(marks.studentId, input.studentId),
          eq(marks.component, input.component),
        ),
      );
    if (!before) throw new DomainError('This student has no mark to correct yet.');
    await writeMark(tx, input.examSubjectId, input.studentId, input.component, mark);
    await audit(tx, actor, {
      action: 'marks.corrected',
      entity: 'student',
      entityId: input.studentId,
      before: { ...asMark(before) },
      after: { examSubjectId: input.examSubjectId, component: input.component, ...mark },
      reason: input.reason,
    });
    return (await isPublished(tx, termId, classId)) ? writeReportCards(tx, actor, termId, classId) : 0;
  });
}

const lockResults = (tx: Tx, termId: string, classId: string) =>
  tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`${termId}/${classId}`}))`);

async function attendanceCounts(tx: Tx, studentIds: string[], from: AdDate, to: AdDate) {
  const rows = await tx
    .select({
      studentId: attendanceRecords.studentId,
      total: sql<number>`count(*)::int`,
      present: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'present')::int`,
    })
    .from(attendanceRecords)
    .innerJoin(attendanceSessions, eq(attendanceSessions.id, attendanceRecords.sessionId))
    .where(
      and(inArray(attendanceRecords.studentId, studentIds), gte(attendanceSessions.date, from), lte(attendanceSessions.date, to)),
    )
    .groupBy(attendanceRecords.studentId);
  return new Map(rows.map((row) => [row.studentId, { present: row.present, total: row.total }]));
}

const comparable = (content: ReportCardContent) =>
  JSON.stringify(content, (_key, value: unknown) =>
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).toSorted(([first], [second]) => first.localeCompare(second)))
      : value,
  );

async function writeReportCards(tx: Tx, actor: Actor, termId: string, classId: string): Promise<number> {
  const [termRow] = await tx
    .select({ term: examTerms, year: academicYears })
    .from(examTerms)
    .innerJoin(academicYears, eq(academicYears.id, examTerms.yearId))
    .where(eq(examTerms.id, termId));
  const { term, year } = required(termRow);
  const { gradeBands } = await getSettings(tx);
  const papers = await tx
    .select({ examSubject: examSubjects, name: subjects.name })
    .from(examSubjects)
    .innerJoin(subjects, eq(subjects.id, examSubjects.subjectId))
    .where(and(eq(examSubjects.termId, termId), eq(examSubjects.classId, classId)))
    .orderBy(asc(subjects.name));
  if (papers.length === 0) throw new DomainError('Add the subjects for this class first.');
  const day = examDay(term.endsOn);
  const people = await tx
    .select({ student: students, rollNumber: enrollments.rollNumber, sectionId: sections.id, className: classes.name, sectionName: sections.name })
    .from(enrollments)
    .innerJoin(students, eq(students.id, enrollments.studentId))
    .innerJoin(sections, eq(sections.id, enrollments.sectionId))
    .innerJoin(classes, eq(classes.id, sections.classId))
    .where(
      and(
        eq(sections.classId, classId),
        eq(sections.yearId, term.yearId),
        lte(enrollments.startedOn, day),
        or(isNull(enrollments.endedOn), gte(enrollments.endedOn, day)),
      ),
    )
    .orderBy(asc(sections.name), asc(enrollments.rollNumber));
  if (people.length === 0) throw new DomainError('There are no students in this class.');
  const paperIds = papers.map((paper) => paper.examSubject.id);
  const sheets = await tx.select().from(markSheets).where(inArray(markSheets.examSubjectId, paperIds));
  for (const sectionId of new Set(people.map((person) => person.sectionId))) {
    for (const paper of papers) {
      const sheet = sheets.find((row) => row.sectionId === sectionId && row.examSubjectId === paper.examSubject.id);
      if (sheet?.status !== 'submitted') {
        const section = people.find((person) => person.sectionId === sectionId);
        throw new DomainError(`${paper.name} marks for section ${section?.sectionName} are not submitted.`);
      }
    }
  }
  const entered = await tx.select().from(marks).where(inArray(marks.examSubjectId, paperIds));
  const byCell = new Map(entered.map((mark) => [`${mark.examSubjectId}/${mark.studentId}/${mark.component}`, mark]));
  const ids = people.map((person) => person.student.id);
  const attendance = await attendanceCounts(tx, ids, year.startsOn, term.endsOn);

  const results = people.map((person) => {
    const markFor = (paperId: string, name: string, component: 'theory' | 'practical') => {
      const mark = asMark(byCell.get(`${paperId}/${person.student.id}/${component}`));
      if (!mark) throw new DomainError(`${person.student.name} has no ${component} mark for ${name}.`);
      return mark;
    };
    const cardSubjects = papers.map(({ examSubject, name }) => {
      const theory = { obtained: markFor(examSubject.id, name, 'theory'), full: examSubject.theoryFull, pass: examSubject.theoryPass };
      const practical =
        examSubject.practicalFull > 0
          ? { obtained: markFor(examSubject.id, name, 'practical'), full: examSubject.practicalFull, pass: examSubject.practicalPass }
          : null;
      return { name, theory, practical, ...gradeSubject(theory, practical, gradeBands) };
    });
    return { person, cardSubjects, overall: overallResult(cardSubjects, gradeBands) };
  });
  const ranks = rankByTotal(
    results.map(({ person, overall }) => ({ studentId: person.student.id, obtained: overall.obtained, ranked: overall.ranked })),
  );
  const previous = await tx
    .selectDistinctOn([reportCards.studentId])
    .from(reportCards)
    .where(and(eq(reportCards.termId, termId), inArray(reportCards.studentId, ids)))
    .orderBy(reportCards.studentId, desc(reportCards.version));

  let written = 0;
  for (const { person, cardSubjects, overall } of results) {
    const content: ReportCardContent = {
      studentCode: person.student.code,
      studentName: person.student.name,
      className: sectionLabel(person.className, person.sectionName),
      rollNumber: person.rollNumber,
      termName: term.name,
      bsYear: year.bsYear,
      subjects: cardSubjects.map(({ name, theory, practical, obtained, full, grade, point }) => ({
        name,
        theory,
        practical,
        obtained,
        full,
        grade,
        point,
      })),
      obtained: overall.obtained,
      full: overall.full,
      percentHundredths: overall.percentHundredths,
      grade: overall.grade,
      gpaHundredths: overall.gpaHundredths,
      rank: ranks.get(person.student.id) ?? null,
      rankedStudents: ranks.size,
      attendance: attendance.get(person.student.id) ?? { present: 0, total: 0 },
    };
    const latest = previous.find((card) => card.studentId === person.student.id);
    if (latest && comparable(latest.content) === comparable(content)) continue;
    await tx.insert(reportCards).values({
      studentId: person.student.id,
      termId,
      classId,
      version: (latest?.version ?? 0) + 1,
      content,
      publishedBy: actor.userId,
    });
    written += 1;
  }
  return written;
}

export async function publishResults(actor: Actor, termId: string, classId: string) {
  requirePermission(actor, 'results.publish');
  return db.transaction(async (tx) => {
    await lockResults(tx, termId, classId);
    const written = await writeReportCards(tx, actor, termId, classId);
    await audit(tx, actor, { action: 'results.published', entity: 'exam_term', entityId: termId, after: { classId, cards: written } });
    return { cards: written };
  });
}
