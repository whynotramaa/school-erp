import { DomainError } from '@/shared/errors';

const messages: Record<string, [message: string, field?: string]> = {
  academic_years_bs_year_unique: ['That school year already exists.', 'bsYear'],
  advance_positive: ['Enter an amount above zero.', 'amount'],
  assignment_unique: ['That teacher already has this assignment.'],
  classes_name_unique: ['A class with that name already exists.', 'name'],
  classes_position_unique: ['Another class already has that position.', 'position'],
  enrollment_roll_unique: ['Another student in this section has that roll number.', 'rollNumber'],
  enrollment_year_unique: ['That student is already enrolled this year.'],
  exam_subject_unique: ['That subject is already set for this class and term.'],
  exam_term_unique: ['That term already exists.', 'name'],
  expense_categories_name_unique: ['That category already exists.', 'name'],
  fee_heads_name_unique: ['That fee already exists.', 'name'],
  guardian_email_unique: ['That email is already listed for this family.', 'email'],
  holidays_date_unique: ['That date is already a holiday.', 'date'],
  one_off_unique: ['That charge has already been added.'],
  payroll_runs_billing_month_unique: ['Payroll for that month already exists.', 'month'],
  practical_marks_valid: ['The practical pass mark cannot be above the full marks.', 'practicalPass'],
  section_name_unique: ['That section already exists for this class.', 'name'],
  subjects_name_unique: ['That subject already exists.', 'name'],
  theory_marks_valid: ['The theory pass mark cannot be above the full marks.', 'theoryPass'],
  user_email_unique: ['That email already has an account.', 'email'],
  user_username_unique: ['That Teacher ID already has an account.'],
};

const constraintOf = (error: unknown): string | undefined => {
  if (typeof error !== 'object' || error === null) return undefined;
  if ('constraint' in error && typeof error.constraint === 'string') return error.constraint;
  return 'cause' in error ? constraintOf(error.cause) : undefined;
};

export function asDomainError(error: unknown): DomainError | null {
  if (error instanceof DomainError) return error;
  const known = messages[constraintOf(error) ?? ''];
  return known ? new DomainError(...known) : null;
}
