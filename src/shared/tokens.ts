import { createHash, randomBytes, randomInt } from 'node:crypto';

export const newToken = (): string => randomBytes(32).toString('base64url');

export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

const passwordLetters = 'abcdefghjkmnpqrstuvwxyz23456789';

export const newPassword = (): string =>
  Array.from({ length: 12 }, () => passwordLetters[randomInt(passwordLetters.length)]).join('');
