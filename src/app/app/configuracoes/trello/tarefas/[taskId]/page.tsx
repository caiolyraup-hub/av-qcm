import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/app/PageHeader";
import { AccessDeniedState } from "@/components/app/StateBlock";
import { StatusBadge } from "@/components/app/StatusBadge";
import { SubmitButton } from "@/components/app/SubmitButton";
import { Card } from "@/components/ui/Card";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/permissions";
import {
  getDateOnlyDuePolicy,
  getDateOnlyFixedHour,
  getTrelloCredentials,
  isCardDescriptionSyncApproved,
  isTrelloConfigured,
} from "@/server/trello/config";
import { previewReconciliation } from "@/server/trello/reconciliation";
import {
  getTaskProjectionPreview,
  getTaskTrelloLink,
} from "@/server/trello/queries";
import {
  applyReconciliationAction,
  checkReconciliationNowAction,
  recreateMissingCardAction,
  repairStaleMappingAction,
} from "@/server/trello/actions";
import type { CardFieldDrift, ReconciliationPreview } from "@/types/trello";

export const dynamic = "force-dynamic";

interface TrelloTaskReconciliationPageProps {
  params: Promise<{ taskId: string }>;
  searchParams: Promise<{
    error?: string;
    success?: string;
    preview?: string;
    status?: string;
  }>;
}

const STATUS_LABELS: Record<ReconciliationPreview["status"], string> = {
  credentials_not_configured: "Credenciais não configuradas",
  board_missing_or_closed: "Quadro ausente ou fechado",
  list_missing_or_closed: "Lista obrigatória ausente ou fechada",
  pending_sync: "Sincronização pendente",
  card_missing: "Card vinculado ausente",
  card_stale_mapping: "Mapeamento antigo",
  card_ambiguous: "Marcador ambíguo",
  auth_failure: "Falha de autenticação/autorização",
  retryable_failure: "Falha temporária",
  invalid_response: "Resposta inesperada do Trello",
  drift_detected: "Drift detectado",
  in_sync: "Em sincronia",
};

function driftLabel(field: CardFieldDrift["field"]): string {
  return {
    title: "Título",
    list: "Lista",
    due: "Prazo",
    archived: "Arquivamento",
    marker_missing: "Marcador AV",
  }[field];
}

function previewStatusKind(status: ReconciliationPreview["status"]) {
  if (status === "in_sync") return "healthy";
  if (status === "drift_detected") return "attention";
  if (status === "retryable_failure" || status === "pending_sync") {
    return "loading";
  }
  return "error";
}

function PreviewBlock({
  preview,
  taskId,
}: {
  preview: ReconciliationPreview;
  taskId: string;
}) {
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Prévia de reconciliação
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Esta leitura não cria, move, arquiva nem atualiza card no Trello.
          </p>
        </div>
        <StatusBadge
          status={previewStatusKind(preview.status)}
          label={STATUS_LABELS[preview.status]}
        />
      </div>

      {preview.status === "drift_detected" ? (
        <>
          <ul className="mt-4 flex flex-col gap-3">
            {preview.drifts.map((drift) => (
              <li
                key={drift.field}
                className="rounded-md border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-800"
              >
                <p className="font-medium text-zinc-900 dark:text-zinc-50">
                  {driftLabel(drift.field)}
                </p>
                <dl className="mt-2 grid gap-2 text-xs text-zinc-600 sm:grid-cols-3 dark:text-zinc-400">
                  <div>
                    <dt className="font-medium text-zinc-500">AV espera</dt>
                    <dd>{drift.avValue ?? "nenhum"}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-zinc-500">Trello contém</dt>
                    <dd>{drift.trelloValue ?? "nenhum"}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-zinc-500">Correção</dt>
                    <dd>Automática, depois de confirmação explícita.</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
          <form action={applyReconciliationAction} className="mt-4">
            <input type="hidden" name="taskId" value={taskId} />
            <label className="flex items-start gap-2 text-sm text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                name="confirm"
                value="true"
                required
                className="mt-1"
              />
              <span>
                Confirmo aplicar esta correção no card existente. Esta ação não
                cria card substituto nem escolhe entre candidatos ambíguos.
              </span>
            </label>
            <div className="mt-3">
              <SubmitButton pendingLabel="Aplicando...">
                Aplicar correção
              </SubmitButton>
            </div>
          </form>
        </>
      ) : null}

      {preview.status === "card_stale_mapping" ? (
        <div className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
          <p>
            O ID salvo não resolve mais, mas o marcador encontrou exatamente um
            card candidato. A AV só adota esse ID com confirmação.
          </p>
          <a
            href={preview.candidateCardUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="mt-2 inline-block underline"
          >
            Abrir candidato no Trello
          </a>
          <form action={repairStaleMappingAction} className="mt-3">
            <input type="hidden" name="taskId" value={taskId} />
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                name="confirm"
                value="true"
                required
                className="mt-1"
              />
              <span>Confirmo reparar o mapeamento para este candidato.</span>
            </label>
            <div className="mt-3">
              <SubmitButton pendingLabel="Reparando...">
                Reparar mapeamento
              </SubmitButton>
            </div>
          </form>
        </div>
      ) : null}

      {preview.status === "card_missing" ? (
        <div className="mt-4 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-700 dark:bg-red-950 dark:text-red-200">
          <p>
            Nenhum card foi encontrado pelo ID salvo nem pelo marcador. A AV não
            cria substituto durante uma prévia.
          </p>
          <form action={recreateMissingCardAction} className="mt-3">
            <input type="hidden" name="taskId" value={taskId} />
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                name="confirm"
                value="true"
                required
                className="mt-1"
              />
              <span>
                Confirmo recriar um card para esta tarefa neste quadro, depois
                de nova busca imediata pelo marcador.
              </span>
            </label>
            <div className="mt-3">
              <SubmitButton pendingLabel="Recriando...">
                Recriar card
              </SubmitButton>
            </div>
          </form>
        </div>
      ) : null}

      {preview.status === "card_ambiguous" ? (
        <p className="mt-4 text-sm text-zinc-700 dark:text-zinc-300">
          Existem {preview.count} cards com o mesmo marcador. A AV não move,
          arquiva, atualiza, cria nem escolhe automaticamente entre eles.
        </p>
      ) : null}

      {"detail" in preview && preview.detail ? (
        <p className="mt-4 text-sm text-zinc-700 dark:text-zinc-300">
          {preview.detail}
        </p>
      ) : null}
    </Card>
  );
}

export default async function TrelloTaskReconciliationPage({
  params,
  searchParams,
}: TrelloTaskReconciliationPageProps) {
  const { taskId } = await params;
  const { error, success, preview: previewFlag } = await searchParams;

  const user = await getCurrentUser();
  if (!user) {
    redirect(
      `/login?next=${encodeURIComponent(
        `/app/configuracoes/trello/tarefas/${taskId}`,
      )}`,
    );
  }

  if (!hasPermission(user.roles, "trello.view")) {
    return <AccessDeniedState />;
  }

  const canManage = hasPermission(user.roles, "trello.manage");
  const [task, link] = await Promise.all([
    getTaskProjectionPreview(taskId),
    getTaskTrelloLink(taskId),
  ]);

  if (!task || !link) {
    notFound();
  }

  let preview: ReconciliationPreview | null = null;
  if (canManage && previewFlag === "1") {
    const credentials = getTrelloCredentials();
    if (!isTrelloConfigured() || !credentials) {
      preview = { status: "credentials_not_configured" };
    } else {
      const supabase = await createClient();
      preview = await previewReconciliation(supabase, credentials, taskId, {
        includeDescription: isCardDescriptionSyncApproved(),
        dateOnlyPolicy: getDateOnlyDuePolicy(),
        fixedHour: getDateOnlyFixedHour(),
      });
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Trello"
        title="Reconciliação de card"
        description="Comparação explícita entre a tarefa atual da AV e o card real do Trello."
        actions={
          <Link
            href="/app/configuracoes/trello"
            className="rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Voltar
          </Link>
        }
      />

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-700 dark:bg-red-950 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}
      {success ? (
        <p
          role="status"
          className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
        >
          Ação executada: {success}.
        </p>
      ) : null}

      <Card>
        <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
          Tarefa vinculada
        </h2>
        <dl className="mt-3 grid gap-2 text-sm text-zinc-700 sm:grid-cols-2 dark:text-zinc-300">
          <div>
            <dt className="text-zinc-500 dark:text-zinc-400">Título AV</dt>
            <dd>{task.title}</dd>
          </div>
          <div>
            <dt className="text-zinc-500 dark:text-zinc-400">Estado AV</dt>
            <dd>{task.status}</dd>
          </div>
          <div>
            <dt className="text-zinc-500 dark:text-zinc-400">Card salvo</dt>
            <dd>{link.externalCardId ? "presente" : "pendente"}</dd>
          </div>
          <div>
            <dt className="text-zinc-500 dark:text-zinc-400">
              Última reconciliação
            </dt>
            <dd>{link.lastReconciliationStatus ?? "nunca"}</dd>
          </div>
        </dl>
        {link.externalCardUrl ? (
          <a
            href={link.externalCardUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="mt-3 inline-block text-sm text-sky-700 underline dark:text-sky-400"
          >
            Abrir card salvo no Trello
          </a>
        ) : null}
      </Card>

      {canManage ? (
        <Card>
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Verificação somente leitura
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            A prévia busca o quadro, listas e card reais no Trello, mas não faz
            nenhuma mutação.
          </p>
          <form action={checkReconciliationNowAction} className="mt-4">
            <input type="hidden" name="taskId" value={taskId} />
            <input type="hidden" name="preview" value="1" />
            <SubmitButton pendingLabel="Verificando...">
              Rodar prévia agora
            </SubmitButton>
          </form>
        </Card>
      ) : null}

      {preview ? <PreviewBlock preview={preview} taskId={taskId} /> : null}
    </>
  );
}
