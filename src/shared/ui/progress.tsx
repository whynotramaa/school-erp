export function Progress({ label, value }: { label: string; value?: number }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} className={value === undefined ? 'prog ind' : 'prog'}>
      <i className="tex-mint" style={value === undefined ? undefined : { width: `${value}%` }} />
    </div>
  );
}
