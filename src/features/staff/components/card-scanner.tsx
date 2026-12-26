'use client';

import { useEffect, useRef, useState } from 'react';
import { scanCard } from '@/features/staff/actions';
import { formatTime } from '@/shared/calendar';
import { callAction } from '@/shared/forms/use-action';
import { Alert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Card, CardBody } from '@/shared/ui/card';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';

type Result = { good: boolean; title: string; note: string };

const repeatAfterMs = 8000;
const lookEveryMs = 200;

function Camera({ onRead }: { onRead: (token: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const start = async () => {
      try {
        const { default: findCode } = await import('jsqr');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        const player = video.current;
        if (stopped || !player) return stream.getTracks().forEach((track) => track.stop());
        player.srcObject = stream;
        await player.play();
        const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        const look = () => {
          if (stopped || !context) return;
          if (player.videoWidth > 0) {
            const scale = Math.min(1, 640 / player.videoWidth);
            const width = Math.round(player.videoWidth * scale);
            const height = Math.round(player.videoHeight * scale);
            context.canvas.width = width;
            context.canvas.height = height;
            context.drawImage(player, 0, 0, width, height);
            const found = findCode(context.getImageData(0, 0, width, height).data, width, height);
            if (found?.data) onRead(found.data);
          }
          timer = setTimeout(look, lookEveryMs);
        };
        look();
      } catch {
        setProblem('The camera did not open. Allow it in the browser, or use a card reader below.');
      }
    };
    void start();
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [onRead]);

  if (problem) return <Alert variant="waiting" title={problem} />;
  return <video ref={video} muted playsInline aria-label="Camera view" className="aspect-square w-full rounded-lg bg-secondary object-cover" />;
}

export function CardScanner() {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [typed, setTyped] = useState('');
  const last = useRef({ token: '', at: 0 });

  const [read] = useState(() => async (token: string) => {
    const now = Date.now();
    if (token === last.current.token && now - last.current.at < repeatAfterMs) return;
    last.current = { token, at: now };
    const answer = await callAction(() => scanCard({ token }));
    if (!answer.ok) return setResult({ good: false, title: answer.fields.token ?? answer.message, note: '' });
    const { name, kind, at } = answer.data;
    setResult({ good: true, title: name, note: `${kind === 'arrival' ? 'Arrived' : 'Left'} at ${formatTime(at)}` });
  });

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardBody className="grid gap-4">
        {open ? (
          <Camera onRead={read} />
        ) : (
          <Button size="lg" onClick={() => setOpen(true)}>
            Open the camera
          </Button>
        )}
        <div className="min-h-16" aria-live="assertive">
          {result && (
            <Alert variant={result.good ? 'info' : 'problem'} title={result.title}>
              {result.note}
            </Alert>
          )}
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void read(typed.trim());
            setTyped('');
          }}
        >
          <Field id="token" label="Card reader" hint="Click here first when a reader is plugged in">
            {(control) => <Input {...control} autoComplete="off" value={typed} onChange={(event) => setTyped(event.target.value)} />}
          </Field>
        </form>
      </CardBody>
    </Card>
  );
}
