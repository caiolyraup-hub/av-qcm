import type { AppRouteKey } from "./navigation";
import type { StatusKind } from "@/types/ui";

export interface OperationalSection {
  title: string;
  description: string;
  status: StatusKind;
  items: string[];
}

export interface FutureAction {
  label: string;
  href?: string;
  disabledReason?: string;
}

export interface RouteConnection {
  label: string;
  href?: string;
  description: string;
  status: StatusKind;
}

export interface RouteInformationArchitecture {
  key: AppRouteKey;
  notice: string;
  sections: OperationalSection[];
  futureActions: FutureAction[];
  connections: RouteConnection[];
  unavailable: string[];
}

export const ASSISTANT_FUTURE_ACTIONS = [
  "Analisar projeto",
  "Preparar relatório",
  "Gerar mensagem de bom dia",
  "Revisar tarefas",
  "Resumir reunião",
  "Ver riscos da carteira",
] as const;

export const TODAY_SECTIONS: OperationalSection[] = [
  {
    title: "Prioridades críticas",
    description: "Mostrará riscos e bloqueios que exigem decisão no mesmo dia.",
    status: "critical",
    items: [
      "Nenhum dado real disponível.",
      "A prioridade crítica será calculada quando projetos, tarefas e riscos existirem no banco.",
    ],
  },
  {
    title: "Tarefas de hoje",
    description:
      "Mostrará tarefas vencendo hoje, recorrências e próximos passos por projeto.",
    status: "empty",
    items: [
      "Ainda não há tarefas reais cadastradas.",
      "Esta ação estará disponível após a conexão do banco e do módulo de tarefas.",
    ],
  },
  {
    title: "Aguardando terceiros",
    description:
      "Separará pendências que dependem de cliente, decisor, plataforma ou outro funcionário.",
    status: "attention",
    items: [
      "Nenhuma pendência real carregada.",
      "Aprovações externas serão registradas por funcionários internos; clientes não acessam a AV.",
    ],
  },
  {
    title: "Rotinas recorrentes",
    description:
      "Organizará mensagem de bom dia, planilhas semanais, reuniões e relatórios.",
    status: "blocked",
    items: [
      "Rotinas ainda não estão conectadas.",
      "A IA será conectada em uma sessão futura e o envio ao cliente continuará manual.",
    ],
  },
  {
    title: "Sugestões da AV",
    description:
      "Reservado para sugestões geradas pela AV depois que IA e contexto real existirem.",
    status: "blocked",
    items: [
      "A IA real ainda não está disponível.",
      "Nenhuma sugestão operacional foi gerada nesta sessão.",
    ],
  },
  {
    title: "Alertas de integração",
    description:
      "Indicará falhas futuras de Trello, Drive, Forms, Meet, Cremona e planilhas.",
    status: "error",
    items: [
      "Integrações ainda não configuradas.",
      "Nenhum serviço externo foi chamado ou testado por esta interface.",
    ],
  },
];

export const ROUTE_INFORMATION: Record<
  Exclude<AppRouteKey, "hoje" | "av" | "rosa" | "admin">,
  RouteInformationArchitecture
> = {
  clientes: {
    key: "clientes",
    notice:
      "Esta área define a futura consulta de clientes e projetos. Ainda não há CRUD, busca real ou consulta ao banco.",
    sections: [
      {
        title: "Busca",
        description:
          "Localizará projeto por empresa, decisor, código do projeto ou gestor responsável.",
        status: "empty",
        items: [
          "Ainda não há projetos cadastrados.",
          "A busca será habilitada quando o cadastro real existir.",
        ],
      },
      {
        title: "Filtros",
        description:
          "Separará estágio operacional, saúde do projeto, gestor, decisor e status de arquivo.",
        status: "blocked",
        items: [
          "Filtros sem consulta real nesta sessão.",
          "Nenhum cliente, decisor ou projeto fictício foi criado.",
        ],
      },
      {
        title: "Indicadores de atenção",
        description:
          "Mostrará atraso, risco, bloqueio e pendências que devem levar o gestor para a AV.",
        status: "attention",
        items: [
          "Nenhum indicador real disponível.",
          "O caminho futuro será Hoje → projeto → Cliente 360 → AV com contexto.",
        ],
      },
      {
        title: "Cliente 360",
        description:
          "Modelo futuro de página única do projeto com onboarding, reuniões, tarefas, campanhas, métricas e histórico.",
        status: "normal",
        items: [
          "Rota estrutural preparada em /app/clientes/[projectCode].",
          "A página não inventa um projeto quando não há dados reais.",
        ],
      },
    ],
    futureActions: [
      {
        label: "Abrir Cliente 360",
        href: "/app/clientes/00000",
      },
      {
        label: "Conversar com a AV sobre um projeto",
        href: "/app/av",
      },
      {
        label: "Cadastrar projeto",
        disabledReason: "Cadastro real será implementado no Dia 5.",
      },
    ],
    connections: [
      {
        label: "Hoje → Cliente 360",
        href: "/app/clientes/00000",
        description:
          "Quando uma prioridade apontar para um projeto, o usuário poderá abrir a visão 360.",
        status: "normal",
      },
      {
        label: "Cliente 360 → AV",
        href: "/app/av",
        description:
          "A conversa futura usará o projeto selecionado como contexto explícito.",
        status: "blocked",
      },
    ],
    unavailable: [
      "Nenhum dado real de cliente está conectado.",
      "Nenhum formulário de cadastro ou edição foi implementado.",
      "Não existe portal de cliente.",
    ],
  },
  producao: {
    key: "producao",
    notice:
      "Produção está estruturada como fila operacional futura. Não há geração de roteiros, imagens ou vídeos nesta sessão.",
    sections: [
      {
        title: "Briefing pendente",
        description: "Requisitos que ainda impedem qualquer produção.",
        status: "blocked",
        items: ["Onboarding e briefing real ainda não existem."],
      },
      {
        title: "Pronto para gerar",
        description:
          "Fila futura após onboarding e formulário de design completos.",
        status: "empty",
        items: ["Nenhum item real pronto para geração."],
      },
      {
        title: "Em produção",
        description:
          "Separará roteiros, imagens, vídeos aguardados e edição pendente.",
        status: "empty",
        items: [
          "Nenhuma geração de IA foi executada.",
          "Nenhum roteiro, imagem ou vídeo foi criado.",
        ],
      },
      {
        title: "Revisão e correção",
        description:
          "Organizará revisão interna, correção solicitada e aguardando cliente.",
        status: "attention",
        items: [
          "Aprovação humana continuará obrigatória.",
          "Aprovação externa será registrada por funcionário interno.",
        ],
      },
      {
        title: "Concluído",
        description:
          "Registrará entregas finalizadas quando houver evidência real.",
        status: "healthy",
        items: ["Nenhum item concluído real disponível."],
      },
    ],
    futureActions: [
      {
        label: "Enviar para revisão interna",
        href: "/app/aprovacoes",
      },
      {
        label: "Pedir revisão da AV",
        href: "/app/av",
      },
      {
        label: "Gerar conteúdo",
        disabledReason: "A IA real será conectada em sessão futura.",
      },
    ],
    connections: [
      {
        label: "Produção → revisão interna → aprovação do cliente",
        href: "/app/aprovacoes",
        description:
          "O fluxo visual prepara o caminho sem executar aprovação real.",
        status: "attention",
      },
    ],
    unavailable: [
      "Não há IA real conectada.",
      "Não há Drive, Trello, Forms, Meet ou Meta Ads conectados.",
      "Nenhum script, imagem ou vídeo foi gerado.",
    ],
  },
  aprovacoes: {
    key: "aprovacoes",
    notice:
      "Aprovações organiza a futura evidência de revisão humana. Clientes não terão login na AV.",
    sections: [
      {
        title: "Revisão interna",
        description:
          "Itens que o gestor ou operacional precisa revisar antes de qualquer envio externo.",
        status: "attention",
        items: ["Nenhum item real aguardando revisão interna."],
      },
      {
        title: "Aprovação do cliente",
        description:
          "Evidência externa registrada por um funcionário, sem portal de cliente.",
        status: "empty",
        items: [
          "Nenhuma aprovação externa real registrada.",
          "Cliente não acessa a AV para aprovar.",
        ],
      },
      {
        title: "Correção solicitada",
        description:
          "Rodadas de ajuste antes de voltar para revisão ou aprovação.",
        status: "blocked",
        items: ["Nenhuma correção real em aberto."],
      },
      {
        title: "Aprovado, rejeitado ou bloqueado",
        description:
          "Estados finais e bloqueios de decisão serão registrados com histórico.",
        status: "normal",
        items: ["Histórico real de aprovação ainda não existe."],
      },
    ],
    futureActions: [
      {
        label: "Voltar para produção",
        href: "/app/producao",
      },
      {
        label: "Preparar resposta com a AV",
        href: "/app/av",
      },
      {
        label: "Registrar aprovação externa",
        disabledReason: "Registro real será criado no módulo de aprovações.",
      },
    ],
    connections: [
      {
        label: "Produção → revisão interna → cliente",
        href: "/app/producao",
        description:
          "O funcionário conduz a aprovação externa e registra a evidência na AV.",
        status: "normal",
      },
    ],
    unavailable: [
      "Não há portal de cliente.",
      "Nenhuma aprovação real foi gravada.",
      "Nenhuma ação sensível é autorizada automaticamente.",
    ],
  },
  relatorios: {
    key: "relatorios",
    notice:
      "Relatórios dependem de dados reais, cálculo determinístico e revisão humana. Nada aqui representa performance real.",
    sections: [
      {
        title: "Relatório semanal",
        description:
          "Usará planilhas e memória do projeto quando a importação existir.",
        status: "blocked",
        items: ["Nenhuma planilha real foi recebida."],
      },
      {
        title: "Avaliação parcial",
        description:
          "Preparará decisões do ciclo seguinte, com aprovação do gestor.",
        status: "attention",
        items: ["Sem dados mensais reais disponíveis."],
      },
      {
        title: "Relatório mensal",
        description:
          "Será montado até o dia 7 quando houver dados e revisão humana.",
        status: "empty",
        items: ["Nenhum relatório mensal real existe."],
      },
      {
        title: "Resumos e playbook",
        description:
          "Resumo trimestral, anual e playbook comercial exigem histórico suficiente.",
        status: "blocked",
        items: [
          "Nenhuma consolidação foi gerada.",
          "Nenhum playbook comercial foi criado.",
        ],
      },
    ],
    futureActions: [
      {
        label: "Pedir rascunho à AV",
        href: "/app/av",
      },
      {
        label: "Enviar para correção do gestor",
        disabledReason: "Fluxo de revisão real será implementado depois.",
      },
      {
        label: "Aprovar versão final",
        disabledReason: "Aprovação real exige dados e auditoria.",
      },
    ],
    connections: [
      {
        label: "Relatório → correção do gestor → versão aprovada",
        href: "/app/aprovacoes",
        description:
          "O caminho está indicado, mas nenhum relatório real é criado ou aprovado.",
        status: "attention",
      },
    ],
    unavailable: [
      "Nenhum dado de Meta Ads foi importado.",
      "Nenhum relatório real foi concluído.",
      "A IA não está disponível para redigir relatórios.",
    ],
  },
  reunioes: {
    key: "reunioes",
    notice:
      "Reuniões mostra o fluxo futuro de registro, transcrição, revisão e tarefas. Google Meet e Trello não estão conectados.",
    sections: [
      {
        title: "Próximas reuniões",
        description:
          "Agenda futura de reuniões oferecidas, agendadas e contato semanal oficial.",
        status: "empty",
        items: ["Nenhuma reunião real carregada."],
      },
      {
        title: "Reuniões realizadas",
        description:
          "Separará realizadas, oferecidas mas não realizadas e casos sem contato oficial.",
        status: "empty",
        items: ["Nenhum histórico real de reunião disponível."],
      },
      {
        title: "Transcrição",
        description:
          "Controlará aguardando transcrição, transcrição recebida e aguardando revisão.",
        status: "blocked",
        items: [
          "Transcrição ainda não configurada.",
          "Google Meet ainda não está conectado.",
        ],
      },
      {
        title: "Tarefas extraídas",
        description:
          "Depois da revisão humana, tarefas poderão alimentar a AV e a projeção no Trello.",
        status: "attention",
        items: ["Nenhuma tarefa foi extraída de reunião."],
      },
    ],
    futureActions: [
      {
        label: "Revisar transcrição",
        disabledReason: "Não há transcrição real.",
      },
      {
        label: "Enviar tarefas para a AV",
        href: "/app/av",
      },
      {
        label: "Projetar no Trello",
        disabledReason: "Trello ainda não está conectado.",
      },
    ],
    connections: [
      {
        label: "Reunião → Transcrição → Revisão → Tarefas → AV → Trello",
        href: "/app/av",
        description:
          "Fluxo futuro representado apenas como arquitetura de navegação.",
        status: "blocked",
      },
    ],
    unavailable: [
      "Google Meet não está conectado.",
      "Nenhuma transcrição foi processada.",
      "Trello não está conectado.",
    ],
  },
  carteira: {
    key: "carteira",
    notice:
      "Carteira prepara a visão de gestores e projetos atribuídos. Capacidade ainda não está validada em operação.",
    sections: [
      {
        title: "Gestores",
        description:
          "Listará gestores, códigos, papéis acumulados e situação operacional.",
        status: "empty",
        items: ["Nenhum gestor real foi consultado pelo shell."],
      },
      {
        title: "Projetos atribuídos",
        description:
          "Mostrará carteira atual, onboarding e projetos sem responsável.",
        status: "blocked",
        items: [
          "Atribuições reais serão implementadas no Dia 5.",
          "Nenhuma transferência foi executada.",
        ],
      },
      {
        title: "Projetos em risco",
        description:
          "Indicará risco, carga observada e necessidade de intervenção humana.",
        status: "risk",
        items: ["Nenhum risco real carregado."],
      },
      {
        title: "Capacidade observada",
        description:
          "A capacidade será baseada em dados observados de operação, não em promessa fixa.",
        status: "attention",
        items: [
          "Capacidade ainda não validada em operação.",
          "Não há indicador numérico tratado como capacidade comprovada.",
        ],
      },
    ],
    futureActions: [
      {
        label: "Abrir riscos na Rosa",
        href: "/app/rosa",
      },
      {
        label: "Conversar com a AV",
        href: "/app/av",
      },
      {
        label: "Transferir projeto",
        disabledReason: "Transferência real exige Dia 5 e auditoria.",
      },
    ],
    connections: [
      {
        label: "Rosa → risco → projeto ou gestor responsável",
        href: "/app/rosa",
        description:
          "Rosa deverá ajudar Caio a navegar do risco até o responsável, sem ação automática.",
        status: "normal",
      },
    ],
    unavailable: [
      "Nenhuma carteira real foi carregada.",
      "Capacidade ainda não validada em operação.",
      "Nenhuma transferência real está disponível.",
    ],
  },
  configuracoes: {
    key: "configuracoes",
    notice:
      "Configurações mostra políticas futuras sem editar segredos, senhas, tokens ou chaves de API.",
    sections: [
      {
        title: "Nome da AV",
        description:
          "Preferência futura para alterar o nome da assistente virtual pessoal.",
        status: "normal",
        items: ["Alteração real ainda não disponível."],
      },
      {
        title: "Fuso horário e notificações",
        description:
          "Usará America/Maceio e preferências internas quando a camada de rotina existir.",
        status: "normal",
        items: [
          "Fuso oficial documentado: America/Maceio.",
          "Preferências de notificação ainda não são editáveis.",
        ],
      },
      {
        title: "Integrações",
        description:
          "Trello tem uma tela real de configuração (Dia 6, Sessão 2). Google, Cremona, Meta Ads e outros serviços continuam aparecendo apenas como não configurados.",
        status: "normal",
        items: [
          "Trello: /app/configuracoes/trello — verificação de conexão, provisionamento de quadro e sincronização manual, restrito a proprietário/administrador.",
          "Demais integrações ainda não configuradas.",
          "Nenhuma credencial real aparece em nenhuma destas interfaces.",
        ],
      },
      {
        title: "Política de modelos e custos",
        description:
          "Controlará modelos de IA, limites de custo, privacidade e conversas corporativas.",
        status: "blocked",
        items: [
          "A IA será conectada em uma sessão futura.",
          "Limites de custo ainda dependem de decisão e dados reais.",
        ],
      },
    ],
    futureActions: [
      {
        label: "Configurar Trello",
        href: "/app/configuracoes/trello",
      },
      {
        label: "Revisar política com Rosa",
        href: "/app/rosa",
      },
      {
        label: "Abrir conversa com a AV",
        href: "/app/av",
      },
      {
        label: "Configurar segredo",
        disabledReason: "Segredos nunca serão editados diretamente pela UI.",
      },
    ],
    connections: [
      {
        label: "Configurações → Trello",
        href: "/app/configuracoes/trello",
        description:
          "Verificação de conexão, provisionamento de quadro e sincronização manual de tarefas — restrito a proprietário/administrador.",
        status: "normal",
      },
      {
        label: "Configurações → AV",
        href: "/app/av",
        description:
          "Preferências futuras afetarão como a AV conversa, notifica e limita custos.",
        status: "blocked",
      },
    ],
    unavailable: [
      "Não há campos de API key, senha ou OAuth token.",
      "Nenhuma integração real foi habilitada.",
      "Nenhuma política de modelo está ativa.",
    ],
  },
};

export const CLIENTE_360_SECTIONS = [
  "Visão geral",
  "Onboarding",
  "Marca e design",
  "Reuniões",
  "Tarefas",
  "Campanhas",
  "Métricas",
  "Conteúdo",
  "Relatórios",
  "Aprovações",
  "Arquivos",
  "Histórico",
  "Custos de IA",
] as const;
