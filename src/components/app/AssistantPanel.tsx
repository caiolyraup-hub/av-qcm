import { Card } from "@/components/ui/Card";
import { ASSISTANT_FUTURE_ACTIONS } from "@/config/information-architecture";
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
              Esta é uma área de comando corporativo. A IA real ainda não está
              conectada.
            </p>
          </div>
          <StatusBadge status="blocked" label="IA indisponível" />
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
            <p className="text-xs font-semibold text-zinc-500 uppercase dark:text-zinc-400">
              Contexto da organização
            </p>
            <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
              Rosa e administradores poderão pedir leituras globais quando as
              permissões, dados e auditoria estiverem conectados.
            </p>
          </div>
          <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
            <p className="text-xs font-semibold text-zinc-500 uppercase dark:text-zinc-400">
              Contexto do projeto
            </p>
            <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
              O projeto selecionado limitará a conversa futura. Nenhum projeto
              real está carregado agora.
            </p>
          </div>
        </div>

        <ProjectSwitcher />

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
            placeholder="A conversa real será habilitada quando a IA e o banco estiverem conectados."
            aria-describedby="assistant-disabled-notice"
            className="mt-2 w-full resize-none rounded-md border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-600 disabled:cursor-not-allowed dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400"
          />
          <p
            id="assistant-disabled-notice"
            className="mt-2 text-xs text-zinc-500 dark:text-zinc-400"
          >
            Campo desabilitado: nenhum comando é enviado, nenhuma IA é chamada e
            nenhuma ação operacional é executada nesta sessão.
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Ações futuras
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {ASSISTANT_FUTURE_ACTIONS.map((action) => (
              <button
                key={action}
                type="button"
                disabled
                aria-describedby="assistant-future-actions-note"
                className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 disabled:cursor-not-allowed disabled:opacity-70 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
              >
                {action}
              </button>
            ))}
          </div>
          <p
            id="assistant-future-actions-note"
            className="mt-2 text-xs text-zinc-500 dark:text-zinc-400"
          >
            Disponível após a conexão real da IA e do banco de dados.
          </p>
        </div>

        <p className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs leading-5 text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
          Aviso: a IA real será implementada nas próximas fases. Esta interface
          apenas prepara o comando central da AV.
        </p>
      </div>
    </Card>
  );
}
