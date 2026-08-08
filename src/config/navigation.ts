import type { PermissionKey } from "@/lib/permissions/catalog";

export type NavigationGroupId =
  "operacao" | "execucao" | "gestao" | "administracao";

export type RouteAvailability = "ready" | "in_preparation" | "blocked";

export type AppRouteKey =
  | "hoje"
  | "av"
  | "clientes"
  | "producao"
  | "aprovacoes"
  | "relatorios"
  | "reunioes"
  | "carteira"
  | "configuracoes"
  | "rosa"
  | "admin";

export interface NavigationGroup {
  id: NavigationGroupId;
  label: string;
  description: string;
}

export interface AppNavigationItem {
  key: AppRouteKey;
  label: string;
  href: string;
  title: string;
  description: string;
  visualId: string;
  group: NavigationGroupId;
  availability: RouteAvailability;
  primaryUser: string;
  requiredPermissions?: PermissionKey[];
  rosaOnly?: boolean;
  administrationOnly?: boolean;
}

export const NAVIGATION_GROUPS: NavigationGroup[] = [
  {
    id: "operacao",
    label: "Operação",
    description: "Início diário, conversa com a AV e projetos.",
  },
  {
    id: "execucao",
    label: "Execução",
    description: "Produção, aprovações, relatórios e reuniões.",
  },
  {
    id: "gestao",
    label: "Gestão",
    description: "Carteira e parâmetros internos.",
  },
  {
    id: "administracao",
    label: "Administração",
    description: "Rosa e áreas administrativas condicionadas por permissão.",
  },
];

export const APP_NAVIGATION: AppNavigationItem[] = [
  {
    key: "hoje",
    label: "Hoje",
    href: "/app",
    title: "Hoje",
    description:
      "Central diária para prioridades, pendências, bloqueios e sugestões futuras da AV.",
    visualId: "HJ",
    group: "operacao",
    availability: "ready",
    primaryUser: "Gestor",
  },
  {
    key: "av",
    label: "AV",
    href: "/app/av",
    title: "Comando central da AV",
    description:
      "Área de conversa e comando onde o usuário escolherá contexto, pedirá análises e autorizará ações.",
    visualId: "AV",
    group: "operacao",
    availability: "blocked",
    primaryUser: "Todos os funcionários internos",
    requiredPermissions: ["conversations.use"],
  },
  {
    key: "clientes",
    label: "Clientes",
    href: "/app/clientes",
    title: "Clientes e projetos",
    description:
      "Estrutura futura para localizar projetos, entender estágio, saúde, responsável e histórico.",
    visualId: "CL",
    group: "operacao",
    availability: "in_preparation",
    primaryUser: "Vendedor, gestor e Rosa",
    requiredPermissions: [
      "projects.view.all",
      "projects.view.assigned",
      "projects.view.draft",
      "projects.create",
    ],
  },
  {
    key: "producao",
    label: "Produção",
    href: "/app/producao",
    title: "Produção",
    description:
      "Fila futura de briefing, geração, revisão interna, correções, vídeo, edição e conclusão.",
    visualId: "PR",
    group: "execucao",
    availability: "in_preparation",
    primaryUser: "Gestor e operacional",
  },
  {
    key: "aprovacoes",
    label: "Aprovações",
    href: "/app/aprovacoes",
    title: "Aprovações",
    description:
      "Controle futuro de revisão interna e evidência de aprovações externas registradas por funcionários.",
    visualId: "AP",
    group: "execucao",
    availability: "in_preparation",
    primaryUser: "Gestor e operacional",
  },
  {
    key: "relatorios",
    label: "Relatórios",
    href: "/app/relatorios",
    title: "Relatórios",
    description:
      "Área futura para relatórios semanais, parciais, mensais, resumos e playbooks com revisão humana.",
    visualId: "RL",
    group: "execucao",
    availability: "in_preparation",
    primaryUser: "Gestor e Rosa",
  },
  {
    key: "reunioes",
    label: "Reuniões",
    href: "/app/reunioes",
    title: "Reuniões",
    description:
      "Mapa futuro de reuniões, transcrições, revisões, tarefas extraídas e contato semanal oficial.",
    visualId: "RN",
    group: "execucao",
    availability: "in_preparation",
    primaryUser: "Gestor e operacional",
  },
  {
    key: "carteira",
    label: "Carteira",
    href: "/app/carteira",
    title: "Carteira",
    description:
      "Visão futura de gestores, atribuições, onboarding, riscos e carga observada.",
    visualId: "CT",
    group: "gestao",
    availability: "in_preparation",
    primaryUser: "Gestor, administrador e Rosa",
  },
  {
    key: "configuracoes",
    label: "Configurações",
    href: "/app/configuracoes",
    title: "Configurações",
    description:
      "Preferências e políticas futuras da operação, sem campos de segredo ou credenciais reais.",
    visualId: "CF",
    group: "gestao",
    availability: "in_preparation",
    primaryUser: "Funcionários internos autorizados",
  },
  {
    key: "rosa",
    label: "Rosa",
    href: "/app/rosa",
    title: "Rosa",
    description:
      "Visão proprietária da organização, riscos, gestores, custos, auditoria e modo ver como usuário.",
    visualId: "RS",
    group: "administracao",
    availability: "blocked",
    primaryUser: "Proprietário e administradores autorizados",
    requiredPermissions: ["rosa.overview.view"],
    rosaOnly: true,
  },
  {
    key: "admin",
    label: "Administração",
    href: "/app/admin",
    title: "Administração",
    description:
      "Área administrativa técnica para usuários, papéis e matriz de permissões.",
    visualId: "AD",
    group: "administracao",
    availability: "in_preparation",
    primaryUser: "Administradores autorizados",
    requiredPermissions: ["users.view", "roles.matrix.view"],
    administrationOnly: true,
  },
];

export function getAppRoute(key: AppRouteKey): AppNavigationItem {
  const route = APP_NAVIGATION.find((item) => item.key === key);

  if (!route) {
    throw new Error(`Rota interna não encontrada: ${key}`);
  }

  return route;
}

export function navigationByGroup() {
  return NAVIGATION_GROUPS.map((group) => ({
    ...group,
    items: APP_NAVIGATION.filter((item) => item.group === group.id),
  }));
}
