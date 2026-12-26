'use server';

import { action } from '@/shared/access/action';
import { classInput, gradeBandsInput, holidayInput, removeHolidayInput, sectionInput, settingsInput, yearInput } from './input';
import * as school from './service';

export const addYear = action('settings.manage', yearInput, async (actor, input) => {
  await school.addYear(actor, input.bsYear);
});

export const addClass = action('settings.manage', classInput, async (actor, input) => {
  await school.addClass(actor, input);
});

export const addSection = action('settings.manage', sectionInput, async (actor, input) => {
  await school.addSection(actor, input);
});

export const addHoliday = action('settings.manage', holidayInput, school.addHoliday);
export const removeHoliday = action('settings.manage', removeHolidayInput, (actor, input) => school.removeHoliday(actor, input.id));
export const saveSettings = action('settings.manage', settingsInput, school.updateSettings);
export const saveGradeBands = action('settings.manage', gradeBandsInput, school.updateGradeBands);
