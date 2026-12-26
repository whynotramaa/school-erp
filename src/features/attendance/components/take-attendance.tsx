'use client';

import { cn } from 'cn';
import { useState } from 'react';
import { addDays, adDate, formatBs, formatDate, today, weekdayName, weekdayOf, type AdDate } from '@/shared/calendar';
import { daysBack } from '@/features/attendance/rules';
import { LeaveGuard } from '@/shared/forms/leave-guard';
import { saveEntry, type DeviceView } from '@/shared/offline/device';
import { DeviceEntries } from '@/shared/offline/device-entries';
import type { Identity, QueuedEntry } from '@/shared/offline/store';
import type { OfflineClasses } from '@/shared/offline/types';
import { Alert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/shared/ui/dialog';
import { Field } from '@/shared/ui/field';
import { Icon } from '@/shared/ui/icon';
import { NativeSelect } from '@/shared/ui/native-select';
import { Page, PageHeader } from '@/shared/ui/page';
import { SyncStatus } from '@/shared/ui/sync-status';
import { MarkButton } from './mark-button';

type Section = OfflineClasses['sections'][number];
type Mark = 'present' | 'absent';
type Marks = ReadonlyMap<string, Mark>;

const noMarks: Marks = new Map();

const pastDays = () => Array.from({ length: daysBack }, (_, index) => addDays(today(), -index));

const holidayOn = (classes: OfflineClasses, date: AdDate): string | null =>
  weekdayOf(date) === classes.weeklyHoliday
    ? 'the weekly holiday'
    : (classes.holidays.find((holiday) => holiday.date === date)?.name ?? null);

const queuedFor = (queue: readonly QueuedEntry[], sectionId: string, date: AdDate) =>
  queue.findLast(
    ({ entry, retry }) => entry.kind === 'attendance' && entry.payload.sectionId === sectionId && entry.payload.date === date && retry === 'auto',
  );

function Totals({ present, absent, left }: { present: number; absent: number; left: number }) {
  return (
    <p className="flex flex-wrap gap-x-4">
      <span className="flex items-baseline gap-1">
        Present <span className="font-medium tabular-nums">{present}</span>
      </span>
      <span className="flex items-baseline gap-1">
        Absent <span className="font-medium tabular-nums">{absent}</span>
      </span>
      {left > 0 && <span className="text-muted-foreground">{left} left</span>}
    </p>
  );
}

function ClassList({
  section,
  date,
  userId,
  marks,
  setMarks,
}: {
  section: Section;
  date: AdDate;
  userId: string;
  marks: Marks;
  setMarks: (marks: Marks) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const absent = section.students.filter(({ id }) => marks.get(id) === 'absent');
  const present = marks.size - absent.length;
  const left = section.students.length - marks.size;

  const markRest = () => setMarks(new Map(section.students.map(({ id }) => [id, marks.get(id) ?? 'present'])));

  const submit = async () => {
    setSaving(true);
    setFailed(false);
    try {
      await saveEntry(userId, `${section.label}, ${formatBs(date)}`, {
        kind: 'attendance',
        payload: {
          sectionId: section.id,
          date,
          marks: [...marks].map(([studentId, status]) => ({ studentId, status })),
        },
      });
      setMarks(noMarks);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  if (section.students.length === 0) return <Alert title="There are no students in this class yet." />;
  return (
    <>
      <Card>
        <div className="flex min-h-16 items-center justify-between gap-3 border-b px-inset">
          <span className="text-muted-foreground">{left === 0 ? 'All marked' : `${section.students.length} students`}</span>
          <Button variant="secondary" disabled={left === 0} onClick={markRest}>
            <Icon name="check" />
            {marks.size === 0 ? 'Mark all present' : 'Mark the rest present'}
          </Button>
        </div>
        <ul>
          {section.students.map((student) => {
            const mark = marks.get(student.id);
            return (
              <li
                key={student.id}
                className={cn('grid min-h-16 grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-x-2 border-t px-inset first:border-t-0', mark === 'absent' && 'bg-rose-wash')}
              >
                <span className="text-muted-foreground tabular-nums">{student.rollNumber}</span>
                <span className="line-clamp-2">{student.name}</span>
                <span className="flex gap-2">
                  {(['present', 'absent'] as const).map((choice) => (
                    <MarkButton
                      key={choice}
                      mark={choice}
                      on={mark === choice}
                      aria-label={`${student.rollNumber}, ${student.name}, ${choice}`}
                      onClick={() => setMarks(new Map(marks).set(student.id, choice))}
                    />
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      </Card>
      <div className="sticky bottom-0 z-10 -mx-4 mt-4 flex flex-wrap items-center justify-between gap-3 border-t bg-background px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))] md:mx-0 md:px-0">
        <Totals present={present} absent={absent.length} left={left} />
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="accent" disabled={left > 0}>
              Submit
            </Button>
          </DialogTrigger>
          <DialogContent
            title={`${present} present, ${absent.length} absent`}
            description={`${section.label}, ${formatDate(date)}. You cannot change it after you submit. Only the Admin can.`}
            footer={
              <>
                <DialogClose asChild>
                  <Button variant="ghost">Go back</Button>
                </DialogClose>
                <Button disabled={saving} onClick={() => void submit()}>
                  {saving ? 'Saving' : 'Submit attendance'}
                </Button>
              </>
            }
          >
            {failed && (
              <Alert variant="problem" title="Attendance was not saved" className="mb-4">
                The device could not store it. Your marks are still here, so try again.
              </Alert>
            )}
            {absent.length > 0 && (
              <ul className="max-h-[40dvh] overflow-y-auto">
                {absent.map((student) => (
                  <li key={student.id} className="flex justify-between gap-4 border-t py-2">
                    <span className="min-w-0 truncate">{student.name}</span>
                    <span>Absent</span>
                  </li>
                ))}
              </ul>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </>
  );
}

export function TakeAttendance({ identity, classes, queue }: DeviceView & { identity: Identity }) {
  const [linkedSection = '', linkedDay = ''] = typeof location === 'undefined' ? [] : location.hash.slice(1).split('/');
  const [chosen, setChosen] = useState(linkedSection);
  const [date, setDate] = useState<AdDate>(() => pastDays().find((day) => day === linkedDay) ?? today());
  const [unsaved, setUnsaved] = useState<ReadonlyMap<string, Marks>>(new Map());
  const section = classes?.sections.find(({ id }) => id === chosen) ?? classes?.sections[0];
  if (!classes || !section) {
    return (
      <Page>
        <PageHeader title="Take attendance" />
        {classes ? (
          <Alert variant="waiting" title="You have no classes yet">
            Ask the Admin to assign a class to you.
          </Alert>
        ) : (
          <p className="text-muted-foreground">Loading your classes. If this stays here, connect to the internet once.</p>
        )}
      </Page>
    );
  }
  const sheet = `${section.id}/${date}`;
  const holiday = holidayOn(classes, date);
  const queued = queuedFor(queue, section.id, date);
  const submitted = section.submittedDates.includes(date);
  return (
    <Page>
      <LeaveGuard active={[...unsaved.values()].some((marks) => marks.size > 0)} />
      <PageHeader title="Take attendance" note="Mark all present, then tap AB for a student who is away." />
      <div className="mb-4 grid gap-4 sm:grid-cols-2">
        <Field id="section" label="Class">
          {(control) => (
            <NativeSelect {...control} value={section.id} onChange={(event) => setChosen(event.target.value)}>
              {classes.sections.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field id="day" label="Day">
          {(control) => (
            <NativeSelect {...control} value={date} onChange={(event) => setDate(adDate(event.target.value))}>
              {pastDays().map((day) => (
                <option key={day} value={day}>
                  {day === today() ? 'Today' : weekdayName(weekdayOf(day))}, {formatBs(day)}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
      </div>
      <div className="grid gap-4">
        {holiday && <Alert title={`No attendance on this day. It is ${holiday}.`} />}
        {!holiday && queued && (
          <Card className="flex flex-wrap items-center justify-between gap-3 p-inset">
            <div>
              <h2 className="font-medium">
                {section.label}, {formatBs(date)}
              </h2>
              <p className="text-muted-foreground">
                {queued.state === 'synced' ? 'Submitted and locked.' : queued.message || 'It is sent as soon as there is internet.'}
              </p>
            </div>
            <SyncStatus state={queued.state} />
          </Card>
        )}
        {!holiday && !queued && submitted && (
          <Alert title="Attendance for this day is already submitted.">Ask the Admin if something is wrong.</Alert>
        )}
        {!holiday && !queued && !submitted && (
          <div>
            <ClassList
              key={sheet}
              section={section}
              date={date}
              userId={identity.userId}
              marks={unsaved.get(sheet) ?? noMarks}
              setMarks={(marks) => setUnsaved((all) => new Map(all).set(sheet, marks))}
            />
          </div>
        )}
        <DeviceEntries kind="attendance" />
      </div>
    </Page>
  );
}
