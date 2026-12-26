import { render } from '@react-email/components';
import type { ReactNode } from 'react';
import { adDate, formatAd, formatBs } from '@/shared/calendar';
import { Action, Details, EmailLayout, Line, Status, type School } from './email-layout';
import type { Email } from './provider';
import type { NotificationContext, notificationKinds } from './tables';

type Kind = (typeof notificationKinds)[number];
type Message = { subject: string; title: string; preview: string; body: ReactNode };

function attendanceDetails({ studentName, className, date }: NotificationContext, status: ReactNode) {
  const day = date ? adDate(date) : null;
  return (
    <Details
      items={[
        { label: 'Child', value: studentName },
        { label: 'Class', value: className },
        { label: 'Date', value: day ? `${formatBs(day)} (${formatAd(day)})` : '' },
        { label: 'Attendance', value: status },
      ]}
    />
  );
}

function messageFor(kind: Kind, context: NotificationContext, link: string, schoolName: string): Message {
  const { studentName, recipientName } = context;
  const day = context.date ? formatBs(adDate(context.date)) : '';
  switch (kind) {
    case 'absence':
      return {
        subject: `${studentName} was absent on ${day}`,
        title: `${studentName} was absent`,
        preview: `Marked absent in ${context.className} on ${day}.`,
        body: (
          <>
            <Line>Dear {recipientName}, your child was marked absent from school.</Line>
            {attendanceDetails(context, <Status tone="bad">Absent</Status>)}
            <Line>If you did not expect this, please contact the school.</Line>
          </>
        ),
      };
    case 'absenceCorrection':
      return {
        subject: `Correction: ${studentName} was present on ${day}`,
        title: `${studentName} was present`,
        preview: 'Our earlier message was a mistake.',
        body: (
          <>
            <Line>Dear {recipientName}, we told you that your child was absent. That was our mistake.</Line>
            {attendanceDetails(context, <Status tone="ok">Present</Status>)}
            <Line>You do not need to do anything.</Line>
          </>
        ),
      };
    case 'invite':
      return {
        subject: `Your parent account at ${schoolName}`,
        title: 'Set up your parent account',
        preview: 'See your children’s attendance, fees and report cards.',
        body: (
          <>
            <Line>Dear {recipientName}, choose a password to see your children’s attendance, fees and report cards.</Line>
            <Action href={link}>Choose a password</Action>
            <Line>The link works once and expires in 7 days.</Line>
          </>
        ),
      };
    case 'passwordReset':
      return {
        subject: 'Choose a new password',
        title: 'Choose a new password',
        preview: 'The link works for one hour.',
        body: (
          <>
            <Line>Dear {recipientName}, use this link to choose a new password. It works for one hour.</Line>
            <Action href={link}>Choose a new password</Action>
            <Line>If you did not ask for this, ignore this email. Your password stays the same.</Line>
          </>
        ),
      };
  }
}

const textSelectors = [
  { selector: 'h1', options: { uppercase: false } },
  { selector: '.tile', format: 'skip' },
  { selector: 'a[href^="tel:"]', format: 'anchor', options: { ignoreHref: true } },
  { selector: 'a[href^="mailto:"]', format: 'anchor', options: { ignoreHref: true } },
];

export async function composeEmail(
  notification: { kind: Kind; recipient: string; context: NotificationContext },
  school: School,
  link = '',
): Promise<Email> {
  const { subject, body, ...heading } = messageFor(notification.kind, notification.context, link, school.schoolName);
  const page = (
    <EmailLayout {...heading} school={school}>
      {body}
    </EmailLayout>
  );
  return {
    to: notification.recipient,
    subject,
    html: await render(page),
    text: await render(page, { plainText: true, htmlToTextOptions: { selectors: textSelectors } }),
  };
}
