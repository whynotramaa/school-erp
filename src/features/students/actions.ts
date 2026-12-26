'use server';

import { z } from 'zod';
import { currentYear } from '@/features/school/queries';
import { action } from '@/shared/access/action';
import { bsText } from '@/shared/calendar';
import { DomainError } from '@/shared/errors';
import { idInput } from '@/shared/input';
import { admitInput, enrollmentInput, importInput, leaveInput, promoteInput, updateProfileInput, type ImportColumn } from './input';
import { exportStudents } from './queries';
import * as students from './service';

export const admitStudent = action('students.manage', admitInput, async (actor, input) => ({
  goTo: `/students/${await students.admitStudent(actor, input)}`,
}));

export const updateProfile = action('students.manage', updateProfileInput, students.updateProfile);
export const changeEnrollment = action('students.manage', enrollmentInput, students.changeEnrollment);
export const recordLeaving = action('students.manage', leaveInput, students.recordLeaving);

export const readmitStudent = action('students.manage', z.object({ studentId: idInput }), (actor, input) =>
  students.readmit(actor, input.studentId),
);

export const replaceCard = action('students.manage', z.object({ studentId: idInput }), (actor, input) => students.replaceCard(actor, input.studentId));

export const previewImport = action('students.manage', importInput, (actor, input) => students.previewImport(actor, input.rows));

export const importStudents = action('students.manage', importInput, async (actor, input) => {
  const { added, skipped } = await students.importStudents(actor, input.rows);
  return { notice: `${added} students added. ${skipped} duplicates skipped.` };
});

export const promoteStudents = action('students.manage', promoteInput, async (actor, input) => {
  const { moved } = await students.promoteStudents(actor, input);
  return { notice: `${moved} students moved.` };
});

type ExportRow = Record<'student_id' | ImportColumn, string>;

export const exportStudentRows = action('students.manage', z.object({}), async (actor): Promise<ExportRow[]> => {
  const year = await currentYear();
  if (!year) throw new DomainError('Add the current school year in Settings first.');
  const rows = await exportStudents(actor, year.id);
  return rows.map(({ student, className, sectionName, rollNumber, usesTransport, emails }) => {
    const father = emails.find((parent) => parent.name === student.fatherName);
    const mother = emails.find((parent) => parent !== father);
    return {
      student_id: student.code,
      name: student.name,
      father_name: student.fatherName,
      mother_name: student.motherName,
      class: className,
      section: sectionName,
      roll_number: String(rollNumber),
      birth_date_bs: student.birthDate ? bsText(student.birthDate) : '',
      admitted_on_bs: bsText(student.admittedOn),
      phone: student.phone,
      address: student.address,
      father_email: father?.email ?? '',
      mother_email: mother?.email ?? '',
      transport: usesTransport ? 'yes' : 'no',
    };
  });
});
