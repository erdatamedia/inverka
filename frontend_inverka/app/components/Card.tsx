export function Card({
  title,
  value,
  subtitle,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
}) {
  return (
    <div className="rounded-lg border border-gray-200 p-4">
      <div className="text-xs text-gray-500">{title}</div>
      <div className="text-xl font-bold">{value}</div>
      {subtitle ? (
        <div className="text-xs text-gray-500 mt-1">{subtitle}</div>
      ) : null}
    </div>
  );
}
