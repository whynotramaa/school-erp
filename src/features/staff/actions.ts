'use server';

import { action } from '@/shared/access/action';
import { assignmentInput, decideDaysInput, removeAssignmentInput, scanInput, staffDayInput, staffIdInput, staffInput, updateStaffInput } from './input';
import * as staff from './service';

export const addStaff = action('staff.manage', staffInput, async (actor, input) => {
  const { credentials } = await staff.addStaff(actor, input);
  return { credentials };
});

export const updateStaff = action('staff.manage', updateStaffInput, staff.updateStaff);
export const assignTeacher = action('staff.manage', assignmentInput, staff.assignTeacher);
export const removeAssignment = action('staff.manage', removeAssignmentInput, (actor, input) =>
  staff.removeAssignment(actor, input.assignmentId),
);
export const issueCard = action('staff.manage', staffIdInput, (actor, input) => staff.issueCard(actor, input.staffId));
export const scanCard = action('staff.scan', scanInput, (actor, input) => staff.scanCard(actor, input.token));
export const decideDays = action('staff.manage', decideDaysInput, staff.decideDays);
export const setStaffDay = action('staff.manage', staffDayInput, staff.setStaffDay);
