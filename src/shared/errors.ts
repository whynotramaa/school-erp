export class DomainError extends Error {
  readonly field: string | undefined;

  constructor(message: string, field?: string) {
    super(message);
    this.name = 'DomainError';
    this.field = field;
  }
}

export const notFound = () => new DomainError('Not found.');

export function required<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw notFound();
  return value;
}
