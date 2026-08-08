import { Card } from "@/components/ui/Card";
import { StatusBadge, type StatusKind } from "./StatusBadge";

interface StateBlockProps {
  status: StatusKind;
  title: string;
  description: string;
}

export function StateBlock({ status, title, description }: StateBlockProps) {
  return (
    <Card className="p-4">
      <div className="flex flex-col gap-3">
        <StatusBadge status={status} />
        <div>
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            {title}
          </h2>
          <p className="mt-1 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            {description}
          </p>
        </div>
      </div>
    </Card>
  );
}

export function EmptyState() {
  return (
    <StateBlock
      status="empty"
      title="Nada para mostrar"
      description="Quando houver dados reais desta área, eles aparecerão aqui."
    />
  );
}

export function LoadingState() {
  return (
    <StateBlock
      status="loading"
      title="Carregando"
      description="Estado visual preparado para leituras futuras do servidor."
    />
  );
}

export function ErrorState() {
  return (
    <StateBlock
      status="error"
      title="Erro"
      description="Estado visual para falhas tratáveis, sem expor detalhes internos."
    />
  );
}

export function AccessDeniedState() {
  return (
    <StateBlock
      status="denied"
      title="Acesso negado"
      description="Sua conta não tem permissão para acessar esta área."
    />
  );
}
