'use client';

import { useState } from 'react';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';

const longestSide = 1600;

async function compress(file: File, limitBytes: number): Promise<string> {
  const image = await createImageBitmap(file);
  for (const side of [longestSide, 1200, 900, 600]) {
    const scale = Math.min(1, side / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const context = canvas.getContext('2d');
    if (!context) break;
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.8, 0.65, 0.5]) {
      const photo = canvas.toDataURL('image/jpeg', quality);
      if ((photo.length * 3) / 4 < limitBytes) return photo;
    }
  }
  throw new Error('too large');
}

export function PhotoField({ label, limitBytes, onChange }: { label: string; limitBytes: number; onChange: (photo: string) => void }) {
  const [reply, setReply] = useState({ hint: 'Large photos are made smaller', error: '' });
  return (
    <Field id="photo" label={label} optional hint={reply.hint} {...(reply.error ? { error: reply.error } : {})}>
      {(control) => (
        <Input
          {...control}
          type="file"
          accept="image/*"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            onChange('');
            if (!file) return;
            try {
              const photo = await compress(file, limitBytes);
              onChange(photo);
              setReply({ hint: `Ready, ${Math.round((photo.length * 3) / 4000)} KB`, error: '' });
            } catch {
              setReply({ hint: '', error: 'This photo could not be read. Choose another.' });
            }
          }}
        />
      )}
    </Field>
  );
}
