import { redirect } from "next/navigation";
import { PageHeader } from "@/components/app/PageHeader";
import { AccessDeniedState } from "@/components/app/StateBlock";
import { StatusBadge } from "@/components/app/StatusBadge";
import { SubmitButton } from "@/components/app/SubmitButton";
import { Card } from "@/components/ui/Card";
import type { StatusKind } from "@/types/ui";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/permissions";
import {
  isGoogleOAuthConfigured,
  isGoogleTokenEncryptionConfigured,
} from "@/server/google/config";
import { getGoogleConnection } from "@/server/google/queries";
import {
  disconnectGoogleConnectionAction,
  verifyGoogleConnectionAction,
} from "@/server/google/actions";
import { resolveGoogleErrorMessage } from "@/server/google/errors";
import type { GoogleConnectionStatus } from "@/types/google";

// Sempre reavalia sessão, permissão e o estado real de conexão — nunca em cache.
export const dynamic = "force-dynamic";

interface GoogleConfigPageProps {
  searchParams: Promise<{ error?: string; success?: string }>;
}

const STATUS_LABEL: Record<GoogleConnectionStatus, string> = {
  connected: "Conectado",
  needs_reauth: "Reautorização necessária",
  disconnected: "Desconectado",
  error: "Erro",
};

const STATUS_KIND: Record<GoogleConnectionStatus, StatusKind> = {
  connected: "healthy",
  needs_reauth: "attention",
  disconnected: "empty",
  error: "error",
};

export default async function GoogleConfigPage({
  searchParams,
}: GoogleConfigPageProps) {
  const { error, success } = await searchParams;

  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/app/configuracoes/google");
  }

  if (!hasPermission(user.roles, "google.view")) {
    return <AccessDeniedState />;
  }

  const canManage = hasPermission(user.roles, "google.manage");
  const oauthConfigured = isGoogleOAuthConfigured();
  const encryptionConfigured = isGoogleTokenEncryptionConfigured();
  const configured = oauthConfigured && encryptionConfigured;

  const connection = await getGoogleConnection();
  const isActiveConnection = connection && connection.status !== "disconnected";

  return (
    <>
      <PageHeader
        eyebrow="Configurações"
        title="Google Workspace"
        description="Fundação segura da conexão OAuth com o Google Drive/Forms (escopo drive.file). Esta sessão conecta e verifica a identidade autenticada — nenhuma pasta, arquivo, formulário ou resposta é criado, lido ou alterado por esta tela."
      />

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-700 dark:bg-red-950 dark:text-red-400"
        >
          {resolveGoogleErrorMessage(error)}
        </p>
      ) : null}
      {success === "conectado" ? (
        <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          Conta Google conectada com sucesso.
        </p>
      ) : null}
      {success === "verificado" ? (
        <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          Verificação concluída com sucesso — identidade confirmada junto ao
          Google.
        </p>
      ) : null}
      {success === "desconectado" ? (
        <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          Conexão com o Google Workspace desconectada.
        </p>
      ) : null}

      <Card>
        <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
          Estado da conexão
        </h2>

        <div className="mt-3">
          {!configured ? (
            <div className="flex flex-col gap-2">
              <StatusBadge status="empty" label="Não configurado" />
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                {!oauthConfigured
                  ? "As credenciais OAuth do Google ainda não estão configuradas."
                  : "A chave de criptografia da credencial ainda não está configurada — a conexão não pode ser feita com segurança."}{" "}
                Configure diretamente no ambiente local do servidor (ver
                docs/GOOGLE_WORKSPACE.md). Nunca cole credenciais em conversa,
                log, print ou documentação.
              </p>
            </div>
          ) : !isActiveConnection ? (
            <div className="flex flex-col gap-2">
              <StatusBadge status="empty" label="Nenhuma conexão" />
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Nenhuma conta Google conectada nesta organização ainda.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <StatusBadge
                status={STATUS_KIND[connection.status]}
                label={STATUS_LABEL[connection.status]}
              />
              <dl className="grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                    Conta Google
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-zinc-950 dark:text-zinc-50">
                    {connection.googleAccountEmail}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                    Escopo concedido
                  </dt>
                  <dd className="mt-1 text-sm text-zinc-950 dark:text-zinc-50">
                    {connection.grantedScopes.join(", ")}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                    Conectado em
                  </dt>
                  <dd className="mt-1 text-sm text-zinc-950 dark:text-zinc-50">
                    {connection.connectedAt}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                    Última verificação bem-sucedida
                  </dt>
                  <dd className="mt-1 text-sm text-zinc-950 dark:text-zinc-50">
                    {connection.lastVerifiedAt ?? "nunca"}
                    {connection.lastVerificationResult === "failure" &&
                    connection.lastErrorCategory
                      ? ` — última tentativa falhou (${connection.lastErrorCategory})`
                      : ""}
                  </dd>
                </div>
              </dl>
              {connection.status === "needs_reauth" ? (
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  Esta conexão precisa ser reautorizada antes de continuar sendo
                  usada.
                </p>
              ) : null}
            </div>
          )}
        </div>

        <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
          Só o proprietário pode conectar, verificar, reautorizar ou desconectar
          esta integração — administrador só visualiza este status. Nenhum
          token, código de autorização ou credencial cifrada é exibido nesta
          tela ou em qualquer resposta desta aplicação.
        </p>

        {canManage && configured ? (
          <div className="mt-5 flex flex-wrap gap-3">
            {!isActiveConnection ? (
              <a
                href="/api/google/oauth/authorize"
                className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white dark:bg-zinc-50 dark:text-zinc-900"
              >
                Conectar
              </a>
            ) : (
              <>
                <a
                  href="/api/google/oauth/authorize"
                  className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-900 dark:border-zinc-700 dark:text-zinc-50"
                >
                  Reautorizar
                </a>
                <form action={verifyGoogleConnectionAction}>
                  <input
                    type="hidden"
                    name="connectionId"
                    value={connection.id}
                  />
                  <SubmitButton pendingLabel="Verificando...">
                    Verificar conexão
                  </SubmitButton>
                </form>
                <form
                  action={disconnectGoogleConnectionAction}
                  className="flex items-center gap-3"
                >
                  <input
                    type="hidden"
                    name="connectionId"
                    value={connection.id}
                  />
                  <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                    <input
                      type="checkbox"
                      name="confirm"
                      value="true"
                      required
                    />
                    Confirmo a desconexão — futuras operações de Drive/Forms
                    deixarão de funcionar até reconectar.
                  </label>
                  <SubmitButton
                    pendingLabel="Desconectando..."
                    className="bg-red-700 px-3 py-1 text-xs dark:bg-red-700"
                  >
                    Desconectar
                  </SubmitButton>
                </form>
              </>
            )}
          </div>
        ) : null}
      </Card>

      {connection?.status === "connected" ? (
        <Card>
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Pastas do Google Drive
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Provisionamento controlado de pastas reais para um projeto por vez
            (Dia 7, Sessão 2) — raiz, coleção de clientes e a árvore de sete
            subpastas por projeto.
          </p>
          <a
            href="/app/configuracoes/google/drive"
            className="mt-3 inline-block rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-900 dark:border-zinc-700 dark:text-zinc-50"
          >
            Abrir provisionamento de pastas
          </a>
        </Card>
      ) : null}

      {connection?.status === "connected" ? (
        <Card>
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Formulário de onboarding (Google Forms)
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Provisionamento controlado de exatamente um formulário real, não
            publicado, por projeto (Dia 7, Sessão 3) — template de onboarding
            aprovado, movido para &quot;01 — Onboarding&quot; no Drive.
          </p>
          <a
            href="/app/configuracoes/google/forms"
            className="mt-3 inline-block rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-900 dark:border-zinc-700 dark:text-zinc-50"
          >
            Abrir provisionamento de formulário
          </a>
        </Card>
      ) : null}
    </>
  );
}
