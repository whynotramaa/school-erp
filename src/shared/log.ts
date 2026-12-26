type LogFields = { id?: string; code?: string; count?: number };

export function logEvent(event: string, fields: LogFields = {}): void {
  process.stdout.write(`${JSON.stringify({ at: new Date().toISOString(), event, ...fields })}\n`);
}

export const errorCode = (error: unknown): string => {
  if (typeof error !== 'object' || error === null) return 'unknown';
  if ('code' in error && typeof error.code === 'string') return error.code;
  if ('cause' in error && error.cause) return errorCode(error.cause);
  return error instanceof Error ? error.name : 'unknown';
};
