import type { StatusKind } from "@/types/ui";

export const DEMO_NOTICE =
  "Dados de demonstração. Nenhuma integração real, IA real ou consulta a projeto foi executada.";

export interface DemoMetric {
  label: string;
  value: string;
  status: StatusKind;
  helper: string;
}

export interface DemoTask {
  title: string;
  context: string;
  status: StatusKind;
  due: string;
}

export interface DemoProject {
  name: string;
  code: string;
  owner: string;
  status: StatusKind;
}

export const TODAY_METRICS: DemoMetric[] = [
  {
    label: "Pendências de hoje",
    value: "7",
    status: "attention",
    helper: "Itens simulados para orientar a rotina.",
  },
  {
    label: "Projetos em risco",
    value: "2",
    status: "risk",
    helper: "Exemplo visual de alerta operacional.",
  },
  {
    label: "Aprovações paradas",
    value: "3",
    status: "blocked",
    helper: "Fila fictícia, sem dados reais.",
  },
  {
    label: "Operação",
    value: "Saudável",
    status: "healthy",
    helper: "Estado de demonstração do shell.",
  },
];

export const TODAY_TASKS: DemoTask[] = [
  {
    title: "Revisar pendências críticas da carteira",
    context: "Central Hoje",
    status: "critical",
    due: "Hoje",
  },
  {
    title: "Preparar mensagem de bom dia",
    context: "AV em breve",
    status: "attention",
    due: "Hoje",
  },
  {
    title: "Separar itens para aprovação interna",
    context: "Produção",
    status: "normal",
    due: "Esta semana",
  },
];

export const DEMO_PROJECTS: DemoProject[] = [
  {
    name: "Barbearia Modelo - André - 04217",
    code: "04217",
    owner: "Gestor 001",
    status: "attention",
  },
  {
    name: "Salão Exemplo - Camila - 04218",
    code: "04218",
    owner: "Gestor 002",
    status: "healthy",
  },
  {
    name: "Clínica Piloto - Renata - 04219",
    code: "04219",
    owner: "Gestor 001",
    status: "risk",
  },
];

export const ASSISTANT_ACTIONS = [
  "Analisar projeto",
  "Gerar mensagem de bom dia",
  "Ver pendências do cliente",
  "Preparar relatório",
  "Sugerir próximos passos",
];

export const PLACEHOLDER_AREAS = {
  clientes: {
    eyebrow: "Clientes",
    title: "Clientes e projetos",
    description:
      "Área de apoio para consultar clientes, decisores e projetos quando o cadastro real existir.",
    metrics: [
      { label: "Clientes ativos", value: "0", status: "empty" as const },
      { label: "Projetos em onboarding", value: "0", status: "empty" as const },
      { label: "Cadastros pendentes", value: "0", status: "empty" as const },
    ],
  },
  producao: {
    eyebrow: "Produção",
    title: "Produção operacional",
    description:
      "Fila futura para onboarding, conteúdo, campanhas e entregas recorrentes.",
    metrics: [
      { label: "Em produção", value: "0", status: "empty" as const },
      { label: "Bloqueados", value: "0", status: "blocked" as const },
      { label: "Críticos", value: "0", status: "critical" as const },
    ],
  },
  aprovacoes: {
    eyebrow: "Aprovações",
    title: "Aprovações humanas",
    description:
      "Espaço para revisar sugestões, materiais e ações sensíveis antes de qualquer efeito real.",
    metrics: [
      { label: "Aguardando revisão", value: "0", status: "empty" as const },
      { label: "Com atenção", value: "0", status: "attention" as const },
      { label: "Bloqueadas", value: "0", status: "blocked" as const },
    ],
  },
  relatorios: {
    eyebrow: "Relatórios",
    title: "Relatórios e leituras",
    description:
      "Base visual para relatórios parciais, mensais e análises operacionais futuras.",
    metrics: [
      { label: "Relatórios abertos", value: "0", status: "empty" as const },
      { label: "A revisar", value: "0", status: "attention" as const },
      { label: "Enviados", value: "0", status: "healthy" as const },
    ],
  },
  reunioes: {
    eyebrow: "Reuniões",
    title: "Reuniões e contatos oficiais",
    description:
      "Agenda futura para contatos semanais, reuniões de onboarding e registros corporativos.",
    metrics: [
      { label: "Hoje", value: "0", status: "empty" as const },
      { label: "Sem registro", value: "0", status: "attention" as const },
      { label: "Transcrições", value: "0", status: "empty" as const },
    ],
  },
  carteira: {
    eyebrow: "Carteira",
    title: "Carteira por gestor",
    description:
      "Visão futura de distribuição de clientes, capacidade segura e transferências.",
    metrics: [
      { label: "Gestores ativos", value: "0", status: "empty" as const },
      { label: "Acima da capacidade", value: "0", status: "risk" as const },
      { label: "Transferências", value: "0", status: "empty" as const },
    ],
  },
  configuracoes: {
    eyebrow: "Configurações",
    title: "Configurações internas",
    description:
      "Parâmetros futuros de operação, permissões, prazos e preferências da AV.",
    metrics: [
      { label: "Parâmetros ativos", value: "0", status: "empty" as const },
      { label: "Pendentes", value: "0", status: "attention" as const },
      { label: "Somente leitura", value: "Sim", status: "normal" as const },
    ],
  },
};
