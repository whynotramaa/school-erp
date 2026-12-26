import { expect, it } from 'vitest';
import { parentKeyOf } from './rules';

it('ignores capitals and extra spaces', () => {
  expect(parentKeyOf('  Ram   Kumar Jha', 'SITA Jha ')).toBe(parentKeyOf('ram kumar jha', 'Sita  Jha'));
});

it('keeps both parents apart', () => {
  expect(parentKeyOf('Ram Jha', 'Sita Jha')).not.toBe(parentKeyOf('Ram Jha', 'Gita Jha'));
});
