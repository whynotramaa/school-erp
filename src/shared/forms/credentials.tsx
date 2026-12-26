import { Alert } from '@/shared/ui/alert';

export function Credentials({ signInName, password }: { signInName: string; password: string }) {
  return (
    <Alert variant="waiting" title="Write this down now. The password is shown once.">
      <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
        <dt>Signs in with</dt>
        <dd className="font-medium break-all select-all">{signInName}</dd>
        <dt>Password</dt>
        <dd className="font-medium tabular-nums select-all">{password}</dd>
      </dl>
      <p className="mt-2">They choose their own password at first sign-in.</p>
    </Alert>
  );
}
