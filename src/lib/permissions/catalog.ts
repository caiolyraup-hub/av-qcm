import type {
  PermissionDefinition,
  SensitiveActionDefinition,
} from "@/types/permissions";

/**
 * Central catalog of every fine-grained permission the app knows about.
 * `PermissionKey` is derived from this array (not hand-duplicated), so
 * adding a permission here is the only place a new key needs to be typed.
 * `src/lib/permissions/matrix.ts` decides which roles hold which of
 * these; a permission that exists here but isn't granted to any role
 * simply can't be reached — that is the "negação por padrão" behavior
 * `hasPermission` relies on (see `src/server/auth/permissions.ts`).
 */
export const PERMISSIONS = [
  // ---------------------------------------------------------------------
  // Usuários
  // ---------------------------------------------------------------------
  {
    key: "users.view",
    domain: "users",
    label: "Visualizar usuários",
    description: "Ver a lista de funcionários internos da organização.",
  },
  {
    key: "users.create",
    domain: "users",
    label: "Criar usuários",
    description: "Cadastrar um novo funcionário interno.",
  },
  {
    key: "users.edit",
    domain: "users",
    label: "Editar usuários",
    description: "Alterar dados de um funcionário existente.",
  },
  {
    key: "users.deactivate",
    domain: "users",
    label: "Desativar usuários",
    description: "Marcar um funcionário como inativo (nunca excluí-lo).",
  },
  {
    key: "users.reactivate",
    domain: "users",
    label: "Reativar usuários",
    description: "Reverter a desativação de um funcionário.",
  },
  {
    key: "users.roles.manage",
    domain: "users",
    label: "Alterar papéis de usuário",
    description:
      "Atribuir ou remover papéis de um funcionário. Nunca permite remover o papel de proprietário — ver `canChangeUserRoles` em src/server/auth/authorize.ts.",
  },
  // ---------------------------------------------------------------------
  // Papéis e permissões
  // ---------------------------------------------------------------------
  {
    key: "roles.matrix.view",
    domain: "roles",
    label: "Visualizar a matriz de permissões",
    description: "Ver quais papéis têm quais permissões.",
  },
  {
    key: "roles.permissions.manage",
    domain: "roles",
    label: "Alterar permissões",
    description:
      "Alterar a matriz de permissões em si (hoje definida em código; ver DECISIONS.md).",
  },
  // ---------------------------------------------------------------------
  // Projetos/clientes
  // ---------------------------------------------------------------------
  {
    key: "projects.create",
    domain: "projects",
    label: "Criar projeto",
    description: "Cadastrar um novo cliente/decisor/projeto inicial.",
  },
  {
    key: "projects.view.all",
    domain: "projects",
    label: "Ver todos os projetos",
    description: "Ver qualquer projeto da organização, não só os próprios.",
  },
  {
    key: "projects.view.assigned",
    domain: "projects",
    label: "Ver projetos atribuídos",
    description:
      "Ver projetos onde existe atribuição atual ao usuário (project_assignments.is_current).",
  },
  {
    key: "projects.view.draft",
    domain: "projects",
    label: "Ver projetos em cadastro (rascunho)",
    description:
      "Ver projetos ainda em stage = draft, antes do repasse à operação — escopo do vendedor.",
  },
  {
    key: "projects.edit.commercial",
    domain: "projects",
    label: "Editar dados comerciais",
    description:
      "Editar dados de empresa/decisor e cadastro comercial do projeto.",
  },
  {
    key: "projects.edit.stage",
    domain: "projects",
    label: "Editar estágio operacional",
    description:
      "Alterar projects.stage de um projeto sob sua responsabilidade.",
  },
  {
    key: "projects.edit.health",
    domain: "projects",
    label: "Editar saúde do projeto",
    description:
      "Alterar projects.health de um projeto sob sua responsabilidade.",
  },
  {
    key: "projects.archive",
    domain: "projects",
    label: "Arquivar projeto",
    description: "Mover um projeto para o estágio arquivado — ação sensível.",
  },
  {
    key: "projects.reactivate",
    domain: "projects",
    label: "Reativar projeto",
    description:
      "Retirar um projeto do estágio arquivado/pausado — ação sensível.",
  },
  {
    key: "projects.transfer",
    domain: "projects",
    label: "Transferir projeto entre gestores",
    description:
      "Fechar a atribuição atual e criar uma nova em project_assignments — ação sensível.",
  },
  // ---------------------------------------------------------------------
  // Onboarding e briefing
  // ---------------------------------------------------------------------
  {
    key: "onboarding.create",
    domain: "onboarding",
    label: "Criar dados iniciais de onboarding",
    description: "Iniciar o registro de onboarding de um projeto.",
  },
  {
    key: "onboarding.edit",
    domain: "onboarding",
    label: "Editar onboarding",
    description: "Editar a versão em andamento do onboarding de um projeto.",
  },
  {
    key: "onboarding.version",
    domain: "onboarding",
    label: "Versionar onboarding",
    description:
      "Criar uma nova versão do onboarding em vez de sobrescrever a anterior (docs/RETENTION.md seção 1).",
  },
  {
    key: "design_brief.edit",
    domain: "onboarding",
    label: "Editar briefing de design",
    description: "Editar/versionar o formulário de design do projeto.",
  },
  {
    key: "onboarding.history.view",
    domain: "onboarding",
    label: "Ver histórico de onboarding/briefing",
    description: "Ver versões anteriores de onboarding e briefing de design.",
  },
  // ---------------------------------------------------------------------
  // Tarefas (Dia 6, Sessão 1)
  // ---------------------------------------------------------------------
  {
    key: "tasks.view.own",
    domain: "tasks",
    label: "Ver as próprias tarefas",
    description:
      "Ver tarefas das quais é responsável ou criador, independente de projeto.",
  },
  {
    key: "tasks.view.assigned",
    domain: "tasks",
    label: "Ver tarefas de projetos atribuídos",
    description:
      "Ver tarefas vinculadas a projetos dentro do próprio escopo (mesma regra de projects.view.assigned).",
  },
  {
    key: "tasks.view.all",
    domain: "tasks",
    label: "Ver todas as tarefas",
    description: "Ver qualquer tarefa da organização, não só as próprias.",
  },
  {
    key: "tasks.create",
    domain: "tasks",
    label: "Criar tarefa",
    description:
      "Criar uma tarefa própria ou vinculada a um projeto que já pode gerenciar.",
  },
  {
    key: "tasks.edit",
    domain: "tasks",
    label: "Editar tarefa",
    description:
      "Alterar responsável e prazo de uma tarefa dentro do próprio escopo.",
  },
  {
    key: "tasks.complete",
    domain: "tasks",
    label: "Concluir ou reabrir tarefa",
    description:
      "Mudar o estado de uma tarefa (incluindo concluir e reabrir) dentro do próprio escopo.",
  },
  {
    key: "tasks.archive",
    domain: "tasks",
    label: "Arquivar tarefa",
    description: "Arquivar uma tarefa dentro do próprio escopo.",
  },
  {
    key: "tasks.recurrence.manage",
    domain: "tasks",
    label: "Gerenciar regras de recorrência",
    description:
      "Criar e pausar regras de recorrência de tarefas dentro do próprio escopo.",
  },
  // ---------------------------------------------------------------------
  // Integração com Trello (Dia 6, Sessão 2) — restrita a
  // proprietário/administrador, espelhando
  // `private.require_trello_owner_or_admin()` no banco. RLS continua
  // sendo a barreira real; esta permissão só libera a tela.
  // ---------------------------------------------------------------------
  {
    key: "trello.view",
    domain: "trello",
    label: "Ver configuração do Trello",
    description:
      "Ver o estado de conexão, quadros vinculados e fila de sincronização em /app/configuracoes/trello.",
  },
  {
    key: "trello.manage",
    domain: "trello",
    label: "Gerenciar integração com Trello",
    description:
      "Verificar credenciais, provisionar quadro, projetar tarefa em card e disparar sincronização manual — ações sensíveis, sempre com confirmação explícita.",
  },
  // ---------------------------------------------------------------------
  // Conexão com o Google Workspace (Dia 7, Sessão 1) — só a fundação da
  // conexão OAuth (drive.file); nenhum recurso real do Drive/Forms ainda.
  // `google.manage` é a primeira exceção deliberada à regra "administrador
  // tem o mesmo conjunto de permissões que proprietário" (ver matrix.ts):
  // Caio decidiu explicitamente que só o proprietário conecta, reautoriza,
  // verifica ou desconecta — administrador só vê o status seguro
  // (`google.view`). Espelha `private.require_google_owner()` no banco,
  // que também é mais estrito que `private.require_trello_owner_or_admin()`.
  // ---------------------------------------------------------------------
  {
    key: "google.view",
    domain: "google",
    label: "Ver configuração do Google Workspace",
    description:
      "Ver o estado da conexão, conta Google conectada, escopo concedido e última verificação em /app/configuracoes/google.",
  },
  {
    key: "google.manage",
    domain: "google",
    label: "Gerenciar a conexão com o Google Workspace",
    description:
      "Conectar, verificar, reautorizar e desconectar a conta Google da organização — restrita ao proprietário, por decisão explícita de Caio.",
  },
  // ---------------------------------------------------------------------
  // Conversas corporativas da AV
  // ---------------------------------------------------------------------
  {
    key: "conversations.use",
    domain: "conversations",
    label: "Conversar com a própria AV",
    description: "Usar o chat da assistente virtual pessoal.",
  },
  {
    key: "conversations.view.own",
    domain: "conversations",
    label: "Ver as próprias conversas",
    description: "Ver o histórico das próprias conversas corporativas.",
  },
  {
    key: "conversations.archive.own",
    domain: "conversations",
    label: "Arquivar as próprias conversas",
    description:
      "Arquivar (nunca apagar definitivamente) uma conversa própria — docs/RETENTION.md seção 6.",
  },
  {
    key: "conversations.view.corporate",
    domain: "conversations",
    label: "Ler conversas corporativas de qualquer usuário",
    description:
      "Acesso de Rosa/Proprietário a qualquer conversa da organização — exige auditoria (ver requiresAuditForConversationAccess).",
  },
  // ---------------------------------------------------------------------
  // Auditoria
  // ---------------------------------------------------------------------
  {
    key: "audit.view",
    domain: "audit",
    label: "Ver logs de auditoria",
    description:
      "Acesso à interface de auditoria — o escopo exato de linhas continua decidido pela RLS (docs/RLS.md seção 4), esta permissão só libera a tela.",
  },
  {
    key: "audit.create",
    domain: "audit",
    label: "Gerar log por ação do sistema",
    description:
      "Toda ação relevante gera um evento — corresponde ao INSERT liberado a qualquer autenticado em audit_logs (docs/RLS.md seção 4). Não existe, em nenhum papel, uma permissão de update/delete de auditoria.",
  },
  // ---------------------------------------------------------------------
  // Rosa e administração
  // ---------------------------------------------------------------------
  {
    key: "rosa.overview.view",
    domain: "rosa",
    label: "Ver visão geral da operação",
    description:
      "Painel consolidado de toda a organização — só Rosa/Proprietário e Administrador.",
  },
  {
    key: "rosa.clients.view_all",
    domain: "rosa",
    label: "Ver todos os clientes",
    description: "Ver a carteira completa de clientes da organização.",
  },
  {
    key: "rosa.managers.view_all",
    domain: "rosa",
    label: "Ver todos os gestores",
    description: "Ver todos os gestores e suas carteiras.",
  },
  {
    key: "rosa.clients.transfer",
    domain: "rosa",
    label: "Transferir clientes entre gestores",
    description:
      "Iniciar uma transferência de projeto pela visão administrativa da Rosa (mesma operação de projects.transfer, exposta na experiência da Rosa).",
  },
  {
    key: "rosa.roles.manage",
    domain: "rosa",
    label: "Gerenciar papéis pela visão da Rosa",
    description:
      "Atribuir/remover papéis a partir do painel de Rosa, com auditoria.",
  },
  {
    key: "rosa.view_as.use",
    domain: "rosa",
    label: 'Usar o modo "ver como usuário"',
    description:
      "Ver a AV pela perspectiva de outro usuário, sempre somente leitura (ViewAsSession.readOnly).",
  },
  {
    key: "rosa.exceptions.approve",
    domain: "rosa",
    label: "Aprovar exceções",
    description: "Aprovar uma exceção a uma regra operacional — ação sensível.",
  },
  {
    key: "rosa.model_limits.manage",
    domain: "rosa",
    label: "Alterar limites/políticas de modelos de IA (futuro)",
    description:
      "Ainda não há camada de IA (Dia 8+) — permissão reservada para quando existir.",
  },
  {
    key: "rosa.ai_costs.view",
    domain: "rosa",
    label: "Ver custos de IA (futuro)",
    description:
      "Ainda não há rastreamento de custo de IA (Dia 19) — permissão reservada para quando existir.",
  },
  // ---------------------------------------------------------------------
  // AV como ChatGPT interno — escopo do que cada papel pode pedir à IA
  // ---------------------------------------------------------------------
  {
    key: "ai.chat.own_scope",
    domain: "ai",
    label: "Pedir análises dentro do próprio escopo",
    description:
      "Qualquer usuário autenticado pode pedir análises limitadas ao que já pode ver.",
  },
  {
    key: "ai.chat.assigned_projects",
    domain: "ai",
    label: "Pedir análise dos projetos atribuídos",
    description:
      "Gestor: análises, riscos e sugestões sobre a própria carteira.",
  },
  {
    key: "ai.chat.sales_support",
    domain: "ai",
    label: "Pedir apoio comercial e de onboarding inicial",
    description:
      "Vendedor: apoio à qualificação de cliente e cadastro inicial.",
  },
  {
    key: "ai.chat.operational_tasks",
    domain: "ai",
    label: "Pedir apoio nas tarefas atribuídas",
    description:
      "Operacional: apoio na execução de onboarding, campanhas e conteúdo do projeto.",
  },
  {
    key: "ai.chat.global_scope",
    domain: "ai",
    label: "Pedir visão global, riscos, custos e conversas corporativas",
    description:
      "Rosa/Proprietário e Administrador: escopo total da organização.",
  },
] as const satisfies readonly PermissionDefinition[];

export type PermissionKey = (typeof PERMISSIONS)[number]["key"];

/**
 * Ações sensíveis (prompt da sessão): exigem confirmação humana explícita
 * quando a interface existir (Dia 4+) e devem sempre corresponder a um
 * evento em `audit_logs` gravado antes/junto do efeito
 * (docs/THREAT_MODEL.md T-04, T-14). Nenhuma ação desta lista deve ser
 * executada pela AV de forma autônoma sem aprovação humana.
 */
export const SENSITIVE_ACTIONS = [
  {
    key: "transfer_project",
    label: "Transferir projeto",
    description:
      "Fechar a atribuição atual de um projeto e atribuir a outro gestor.",
  },
  {
    key: "change_user_roles",
    label: "Alterar papéis de um usuário",
    description: "Atribuir ou remover um papel de um funcionário.",
  },
  {
    key: "deactivate_user",
    label: "Desativar usuário",
    description: "Marcar um funcionário como inativo.",
  },
  {
    key: "reactivate_user",
    label: "Reativar usuário",
    description: "Reverter a desativação de um funcionário.",
  },
  {
    key: "archive_project",
    label: "Arquivar projeto",
    description: "Mover um projeto para o estágio arquivado.",
  },
  {
    key: "reactivate_project",
    label: "Reativar projeto",
    description: "Retirar um projeto do estágio arquivado/pausado.",
  },
  {
    key: "change_primary_manager",
    label: "Mudar responsável principal",
    description: "Trocar quem é o gestor responsável atual de um projeto.",
  },
  {
    key: "access_other_user_conversation",
    label: "Acessar conversa corporativa de outro usuário",
    description: "Rosa/Proprietário abrindo a conversa de outra pessoa.",
  },
  {
    key: "change_spending_or_model_limits",
    label: "Alterar limites de gasto/modelos de IA",
    description:
      "Ainda não implementado (Dia 19) — reservado para quando existir.",
  },
  {
    key: "approve_exception",
    label: "Aprovar exceção",
    description: "Aprovar uma exceção a uma regra operacional padrão.",
  },
  {
    key: "change_security_policies",
    label: "Alterar políticas de segurança",
    description: "Alterar uma regra de segurança/acesso da organização.",
  },
  {
    key: "provision_trello_board",
    label: "Provisionar quadro do Trello",
    description:
      "Criar (ou adotar) um quadro real no Trello para um contexto da AV.",
  },
  {
    key: "sync_task_to_trello",
    label: "Sincronizar tarefa com o Trello",
    description:
      "Criar, mover ou arquivar o card do Trello vinculado a uma tarefa real da AV.",
  },
  {
    key: "connect_google_workspace",
    label: "Conectar ou reautorizar o Google Workspace",
    description:
      "Autorizar a AV a acessar a conta Google (drive.file) pela primeira vez ou renovar uma autorização existente.",
  },
  {
    key: "disconnect_google_workspace",
    label: "Desconectar o Google Workspace",
    description:
      "Encerrar a conexão OAuth ativa e remover a credencial cifrada armazenada.",
  },
] as const satisfies readonly SensitiveActionDefinition[];

export type SensitiveActionKey = (typeof SENSITIVE_ACTIONS)[number]["key"];
