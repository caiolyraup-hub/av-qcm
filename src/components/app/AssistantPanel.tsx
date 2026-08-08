import { Card } from "@/components/ui/Card";
import {
  ASSISTANT_ACTIONS,
  DEMO_PROJECTS,
  DEMO_NOTICE,
} from "@/lib/demo/shell-data";
import { ProjectSwitcher } from "./ProjectSwitcher";
import { StatusBadge } from "./StatusBadge";

interface AssistantPanelProps {
  assistantName: string;
  ownerName?: string;
  compact?: boolean;
}

export function AssistantPanel({
  assistantName,
  ownerName,
  compact = false,
}: AssistantPanelProps) {
  return (
    <Card className={compact ? "p-4" : "p-5"}>
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
              AV central
            </p>
            <h2 className="mt-1 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
              Converse com {assistantName}
            </h2>
            <p className="mt-1 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
              {ownerName
                ? `Assistente operacional de ${ownerName}.`
                : "Assistente operacional do usuário atual."}{" "}
              A conversa real será implementada nas próximas fases.
            </p>
          </div>
          <StatusBadge status="blocked" label="IA em breve" />
        </div>

        <ProjectSwitcher projects={DEMO_PROJECTS} />

        <div>
          <label
            htmlFor="assistant-command"
            className="text-xs font-medium text-zinc-500 dark:text-zinc-400"
          >
            Mensagem para a AV
          </label>
          <textarea
            id="assistant-command"
            disabled
            rows={compact ? 3 : 4}
            placeholder="Chat real ainda não está ativo."
            className="mt-2 w-full resize-none rounded-md border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-600 disabled:cursor-not-allowed dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400"
          />
        </div>

        <div>
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Ações futuras
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {ASSISTANT_ACTIONS.map((action) => (
              <button
                key={action}
                type="button"
                disabled
                className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 disabled:cursor-not-allowed disabled:opacity-70 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
              >
                {action}
              </button>
            ))}
          </div>
        </div>

        <p className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs leading-5 text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
          {DEMO_NOTICE}
        </p>
      </div>
    </Card>
  );
}
