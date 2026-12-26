import { and, asc, desc, eq, inArray, ne } from 'drizzle-orm';
import { currentYear, listSections } from '@/features/school/queries';
import { classes } from '@/features/school/tables';
import { myAssignments } from '@/features/staff/queries';
import { students } from '@/features/students/tables';
import type { Actor } from '@/shared/access/actor';
import { requirePermission } from '@/shared/access/permissions';
import { db } from '@/shared/db';
import { required } from '@/shared/errors';
import { examSubjects, examTerms, markSheets, reportCards, subjects } from './tables';

const notStarted = 'not started' as const;

export const listSubjects = () => db.select().from(subjects).orderBy(asc(subjects.name));

export async function listTerms(actor: Actor) {
  requirePermission(actor, 'marks.enter');
  const year = await currentYear();
  return year
    ? db.select().from(examTerms).where(eq(examTerms.yearId, year.id)).orderBy(asc(examTerms.startsOn))
    : [];
}

export async function termsWithSubjects(actor: Actor, exceptId: string) {
  requirePermission(actor, 'results.publish');
  return db
    .selectDistinct({ id: examTerms.id, name: examTerms.name, startsOn: examTerms.startsOn })
    .from(examTerms)
    .innerJoin(examSubjects, eq(examSubjects.termId, examTerms.id))
    .where(ne(examTerms.id, exceptId))
    .orderBy(desc(examTerms.startsOn))
    .limit(6);
}

const papersOf = (termId: string) =>
  db
    .select({ paper: examSubjects, subjectName: subjects.name, className: classes.name, position: classes.position })
    .from(examSubjects)
    .innerJoin(subjects, eq(subjects.id, examSubjects.subjectId))
    .innerJoin(classes, eq(classes.id, examSubjects.classId))
    .where(eq(examSubjects.termId, termId))
    .orderBy(asc(classes.position), asc(subjects.name));

export async function getTerm(actor: Actor, termId: string) {
  requirePermission(actor, 'results.publish');
  const [term] = await db.select().from(examTerms).where(eq(examTerms.id, termId));
  const found = required(term);
  const [papers, sections, sheets, cards] = await Promise.all([
    papersOf(termId),
    listSections(found.yearId),
    db
      .select({ sheet: markSheets })
      .from(markSheets)
      .innerJoin(examSubjects, eq(examSubjects.id, markSheets.examSubjectId))
      .where(eq(examSubjects.termId, termId)),
    db.selectDistinct({ classId: reportCards.classId }).from(reportCards).where(eq(reportCards.termId, termId)),
  ]);
  const classList = [...new Map(sections.map((section) => [section.classId, section.className]))];
  return {
    ...found,
    classes: classList.map(([classId, name]) => ({
      id: classId,
      name,
      published: cards.some((card) => card.classId === classId),
      papers: papers
        .filter((row) => row.paper.classId === classId)
        .map((row) => ({
          ...row.paper,
          subjectName: row.subjectName,
          sheets: sections
            .filter((section) => section.classId === classId)
            .map((section) => ({
              sectionId: section.id,
              label: section.label,
              status:
                sheets.find(({ sheet }) => sheet.sectionId === section.id && sheet.examSubjectId === row.paper.id)?.sheet
                  .status ?? notStarted,
            })),
        })),
    })),
  };
}

export async function myMarkSheets(actor: Actor) {
  requirePermission(actor, 'marks.enter');
  const assignments = await myAssignments(actor);
  const terms = await listTerms(actor);
  const sheets = [];
  for (const term of terms) {
    const papers = await papersOf(term.id);
    const ids = papers.map((row) => row.paper.id);
    const statuses = ids.length > 0 ? await db.select().from(markSheets).where(inArray(markSheets.examSubjectId, ids)) : [];
    for (const assignment of assignments) {
      const row = papers.find(
        ({ paper }) => paper.classId === assignment.classId && paper.subjectId === assignment.subjectId,
      );
      if (!row) continue;
      sheets.push({
        termName: term.name,
        examSubjectId: row.paper.id,
        sectionId: assignment.sectionId,
        label: assignment.label,
        subjectName: row.subjectName,
        status:
          statuses.find((sheet) => sheet.examSubjectId === row.paper.id && sheet.sectionId === assignment.sectionId)
            ?.status ?? notStarted,
      });
    }
  }
  return sheets;
}

export async function classReportCards(actor: Actor, termId: string, classId: string) {
  requirePermission(actor, 'results.publish');
  const rows = await db
    .selectDistinctOn([reportCards.studentId])
    .from(reportCards)
    .where(and(eq(reportCards.termId, termId), eq(reportCards.classId, classId)))
    .orderBy(reportCards.studentId, desc(reportCards.version));
  return rows.toSorted(
    (first, second) =>
      first.content.className.localeCompare(second.content.className) || first.content.rollNumber - second.content.rollNumber,
  );
}

export async function ownReportCards(actor: Actor) {
  if (actor.role !== 'parent' || actor.familyIds.length === 0) return [];
  const rows = await db
    .selectDistinctOn([reportCards.studentId, reportCards.termId], { card: reportCards })
    .from(reportCards)
    .innerJoin(students, eq(students.id, reportCards.studentId))
    .where(inArray(students.familyId, [...actor.familyIds]))
    .orderBy(reportCards.studentId, reportCards.termId, desc(reportCards.version));
  return rows
    .map((row) => row.card)
    .toSorted((first, second) => second.publishedAt.getTime() - first.publishedAt.getTime());
}
