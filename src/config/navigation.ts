export interface AppNavigationItem {
  label: string;
  href: string;
  description: string;
}

export const APP_NAVIGATION: AppNavigationItem[] = [
  {
    label: "Hoje",
    href: "/app",
    description: "Prioridades do dia e comando operacional inicial.",
  },
  {
    label: "AV",
    href: "/app/av",
    description: "Conversa central com a assistente virtual.",
  },
  {
    label: "Clientes",
    href: "/app/clientes",
    description: "Clientes e projetos internos da QCM.",
  },
  {
    label: "Produção",
    href: "/app/producao",
    description: "Execução operacional, conteúdo e campanhas.",
  },
  {
    label: "Aprovações",
    href: "/app/aprovacoes",
    description: "Itens aguardando revisão humana.",
  },
  {
    label: "Relatórios",
    href: "/app/relatorios",
    description: "Leituras gerenciais e resultados.",
  },
  {
    label: "Reuniões",
    href: "/app/reunioes",
    description: "Agenda, contatos oficiais e registros futuros.",
  },
  {
    label: "Carteira",
    href: "/app/carteira",
    description: "Distribuição de projetos por gestor.",
  },
  {
    label: "Configurações",
    href: "/app/configuracoes",
    description: "Parâmetros operacionais e preferências internas.",
  },
  {
    label: "Rosa",
    href: "/app/rosa",
    description: "Visão proprietária e administrativa da operação.",
  },
];
