export function HashValue({ value }: { value: string | null | undefined }) {
  if (!value) return <span>—</span>;
  const short = value.length > 18 ? `${value.slice(0, 8)}…${value.slice(-6)}` : value;
  return (
    <details className="hash">
      <summary className="mono" title={value}>
        {short}
      </summary>
      <div className="mono hash-full">{value}</div>
    </details>
  );
}
