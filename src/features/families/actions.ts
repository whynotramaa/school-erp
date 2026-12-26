'use server';

import { action, failure, fieldMessages, reportFailure, type ActionResult, type Followup } from '@/shared/access/action';
import { acceptInviteInput, decisionInput, guardianIdInput, guardianInput, linkInput, unlinkInput } from './input';
import * as families from './service';

export const decideSuggestion = action('families.manage', decisionInput, (actor, input) =>
  families.decideSuggestion(actor, input.suggestionId, input.decision),
);

export const linkStudent = action('families.manage', linkInput, (actor, input) =>
  families.linkStudent(actor, input.studentId, input.familyId, input.reason),
);

export const unlinkStudent = action('families.manage', unlinkInput, (actor, input) =>
  families.unlinkStudent(actor, input.studentId, input.reason),
);

export const addGuardian = action('families.manage', guardianInput, families.addGuardian);

export const removeGuardian = action('families.manage', guardianIdInput, (actor, input) =>
  families.removeGuardian(actor, input.guardianId),
);

export const inviteGuardian = action('families.manage', guardianIdInput, (actor, input) =>
  families.inviteGuardian(actor, input.guardianId),
);

export const cancelInvite = action('families.manage', guardianIdInput, (actor, input) => families.cancelInvite(actor, input.guardianId));

export async function acceptInvite(raw: unknown): Promise<ActionResult<Followup>> {
  const input = acceptInviteInput.safeParse(raw);
  if (!input.success) return failure('Check the highlighted fields.', fieldMessages(input.error));
  try {
    const outcome = await families.acceptInvite(input.data.token, input.data.password);
    return { ok: true, data: { goTo: outcome === 'linked' ? '/sign-in?linked=yes' : '/sign-in?ready=yes' } };
  } catch (error) {
    return reportFailure(error);
  }
}
