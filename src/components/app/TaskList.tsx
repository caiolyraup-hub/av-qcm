import { StatusBadge, type StatusKind } from "./StatusBadge";

export interface TaskListItem {
  title: string;
  context: string;
  status: StatusKind;
  due: string;
}

interface TaskListProps {
  items: TaskListItem[];
}

export function TaskList({ items }: TaskListProps) {
  return (
    <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
      {items.map((item) => (
        <li key={`${item.title}-${item.due}`} className="flex gap-4 py-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-zinc-950 dark:text-zinc-50">
              {item.title}
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {item.context} · {item.due}
            </p>
          </div>
          <StatusBadge status={item.status} />
        </li>
      ))}
    </ul>
  );
}
