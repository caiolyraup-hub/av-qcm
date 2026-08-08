import { Card } from "@/components/ui/Card";
import { StatusBadge, type StatusKind } from "./StatusBadge";

interface MetricTileProps {
  label: string;
  value: string;
  status: StatusKind;
  helper?: string;
}

export function MetricTile({ label, value, status, helper }: MetricTileProps) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
            {label}
          </p>
          <p className="mt-2 text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
            {value}
          </p>
        </div>
        <StatusBadge status={status} />
      </div>
      {helper ? (
        <p className="mt-3 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
          {helper}
        </p>
      ) : null}
    </Card>
  );
}
