'use server';

import { action } from '@/shared/access/action';
import {
  copySubjectsInput,
  correctMarkInput,
  examSubjectInput,
  marksInput,
  publishInput,
  removeExamSubjectInput,
  sheetInput,
  subjectInput,
  termInput,
} from './input';
import * as exams from './service';

export const addTerm = action('results.publish', termInput, exams.addTerm);
export const addSubject = action('results.publish', subjectInput, (actor, input) => exams.addSubject(actor, input.name));
export const setExamSubject = action('results.publish', examSubjectInput, exams.setExamSubject);
export const copySubjects = action('results.publish', copySubjectsInput, async (actor, input) => {
  const { classes, papers } = await exams.copySubjects(actor, input);
  return { notice: `${papers} subjects added to ${classes} ${classes === 1 ? 'class' : 'classes'}.` };
});
export const removeExamSubject = action('results.publish', removeExamSubjectInput, (actor, input) =>
  exams.removeExamSubject(actor, input.examSubjectId),
);
export const saveMarks = action('marks.enter', marksInput, exams.saveMarks);
export const returnSheet = action('results.publish', sheetInput, (actor, input) =>
  exams.returnSheet(actor, input.examSubjectId, input.sectionId),
);

export const correctMark = action('results.publish', correctMarkInput, async (actor, input) => {
  const changed = await exams.correctMark(actor, input);
  return changed > 0 ? { notice: `Mark corrected. ${changed} report cards changed.` } : undefined;
});

export const publishResults = action('results.publish', publishInput, async (actor, input) => {
  const { cards } = await exams.publishResults(actor, input.termId, input.classId);
  return { notice: cards > 0 ? `${cards} report cards published.` : 'Nothing has changed since the last time.' };
});
