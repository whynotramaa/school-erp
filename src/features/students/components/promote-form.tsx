'use client';

import { useState } from 'react';
import { promoteStudents } from '@/features/students/actions';
import type { Option } from '@/shared/forms/fields';
import { useAction } from '@/shared/forms/use-action';
import { ActionButton } from '@/shared/ui/action-button';
import { Alert } from '@/shared/ui/alert';
import { Card, CardBody, CardHeader } from '@/shared/ui/card';
import { Checkbox } from '@/shared/ui/checkbox';
import { Field } from '@/shared/ui/field';
import { Label } from '@/shared/ui/label';
import { NativeSelect } from '@/shared/ui/native-select';

type Student = { id: string; name: string; rollNumber: number };

export function PromoteForm({ fromSectionId, students, targets }: { fromSectionId: string; students: readonly Student[]; targets: readonly Option[] }) {
  const { state, reply, send } = useAction(promoteStudents);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set(students.map((student) => student.id)));
  const [target, setTarget] = useState('');
  const moving = students.filter((student) => chosen.has(student.id));
  const toggle = (id: string) => {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
  };
  return (
    <Card>
      <CardHeader title={`${moving.length} of ${students.length} students`} note="Clear the box for anyone who stays in this class." />
      <ul className="border-t">
        {students.map((student) => (
          <li key={student.id} className="flex min-h-12 items-center gap-3 border-b px-inset">
            <Checkbox id={student.id} checked={chosen.has(student.id)} onCheckedChange={() => toggle(student.id)} />
            <Label htmlFor={student.id} className="flex flex-1 gap-3 py-3 font-normal">
              <span className="w-6 text-right text-muted-foreground tabular-nums">{student.rollNumber}</span>
              {student.name}
            </Label>
          </li>
        ))}
      </ul>
      <CardBody className="grid gap-4">
        <Field id="target" label="Move them to" {...(reply.fields.toSectionId ? { error: reply.fields.toSectionId } : {})}>
          {(control) => (
            <NativeSelect {...control} value={target} onChange={(event) => setTarget(event.target.value)}>
              <option value="">Choose a class in the next year</option>
              {targets.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
              <option value="graduate">They finished school here</option>
            </NativeSelect>
          )}
        </Field>
        {reply.message && !reply.fields.toSectionId && <Alert variant="problem" title={reply.message} />}
        {reply.followup.notice && <Alert title={reply.followup.notice} />}
        <ActionButton
          className="justify-self-start"
          disabled={!target || moving.length === 0}
          state={state}
          labels={{ idle: `Move ${moving.length} students`, busy: 'Moving', done: 'Moved' }}
          onClick={() => void send({ fromSectionId, toSectionId: target, studentIds: moving.map((student) => student.id) })}
        />
      </CardBody>
    </Card>
  );
}
