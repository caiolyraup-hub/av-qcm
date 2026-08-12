# MODULES.md — Mapa de módulos da AV da QCM

> A arquitetura permanece um **monólito modular** (ver `ARCHITECTURE.md`).
> Os módulos abaixo são fronteiras lógicas de responsabilidade dentro do
> mesmo deploy Next.js, não serviços separados.
>
> **Cronograma oficial do MVP (21 dias úteis, 3 sessões por dia = 63
> sessões).** Definido no Plano Mestre de Caio; não é mais uma convenção
> de fase genérica (correção registrada na Sessão 3 — ver `DECISIONS.md`).

| Dia | Tema                              | Saída principal                                                 |
| --: | --------------------------------- | --------------------------------------------------------------- |
|   1 | Contrato do produto e fundação    | Aplicação inicial executável e documentação aprovada            |
|   2 | Banco e isolamento                | Banco reproduzível, seguro e validado                           |
|   3 | Autenticação, papéis e Rosa       | Caio 001 e Rosa com acesso proprietário                         |
|   4 | Interface funcional               | Shell completo, responsivo e funcional                          |
|   5 | Projetos e carteira               | Projeto criado, atribuído e transferível                        |
|   6 | Trello                            | Quadro padrão criado sem duplicidade                            |
|   7 | Google Drive e Forms              | Pastas e formulário vinculados ao projeto                       |
|   8 | Infraestrutura de IA              | OpenAI e Anthropic disponíveis por uma camada unificada         |
|   9 | Chat e contexto                   | AV conversando com contexto correto e rastreável                |
|  10 | Documentos e reuniões             | Reunião transformada em memória e tarefas                       |
|  11 | Workflow de onboarding            | Onboarding navegável de ponta a ponta                           |
|  12 | Gatilho de conteúdo               | Produção iniciada quando onboarding e Forms estiverem completos |
|  13 | Janela e declaração de lançamento | Onboarding bloqueado até a declaração da campanha               |
|  14 | Rotina diária e reunião semanal   | Agenda, bom-dia e contato semanal funcionando                   |
|  15 | Planilha e métricas               | Planilha válida produzindo métricas verificadas                 |
|  16 | Relatórios e estratégia           | Relatórios produzidos com revisão humana                        |
|  17 | Protocolo das campanhas           | Blueprint QCM correto e auditável                               |
|  18 | Conteúdo, imagem e aprovação      | Gerar, revisar, corrigir, aprovar e armazenar                   |
|  19 | Rosa, capacidade e memória longa  | Visão executiva da operação                                     |
|  20 | Segurança e testes finais         | Release candidate sem bloqueadores conhecidos                   |
|  21 | Piloto e entrada em operação      | MVP funcional em produção assistida                             |

> Números de dia abaixo, por módulo, indicam: **dia principal** de
> implementação, **dias de dependência** (o que precisa existir antes) e
> **dia de validação final** (quando o módulo é considerado
> funcionalmente fechado dentro do cronograma). Onde o cronograma oficial
> não nomeia um módulo explicitamente, isso é dito e uma alocação
> conservadora é proposta — não é uma decisão de Caio, é uma proposta de
> engenharia sujeita a ajuste no dia correspondente.

## 1. Identidade e acesso

- **Finalidade:** autenticar usuários internos e resolver seu papel.
- **Responsabilidades:** login de funcionários; associação usuário ↔
  código de gestor; emissão/validação de sessão.
- **Não pertence ao módulo:** definição de permissões finas por
  funcionalidade (isso é responsabilidade de cada módulo consumir).
- **Entradas:** credenciais de funcionário.
- **Saídas:** sessão autenticada; identidade do usuário e seu código de
  gestor (se aplicável).
- **Dados conceituais:** Usuário, Papel, Código de gestor.
- **Dependências:** Supabase Auth (planejado).
- **Eventos produzidos:** usuário autenticado; usuário desconectado.
- **Eventos consumidos:** nenhum.
- **Falhas esperadas:** credencial inválida; sessão expirada; conta
  desativada.
- **Intervenção humana:** provisionamento e desativação de contas pelo
  Proprietário/Rosa.
- **Dia principal:** Dia 3 (Autenticação, papéis e Rosa). **Dependências:**
  Dia 2 (banco/isolamento). **Validação final:** Dia 3.

## 2. Usuários e assistentes virtuais

- **Finalidade:** gerenciar o cadastro de funcionários e a instância de
  assistente virtual de cada um.
- **Responsabilidades:** CRUD de usuários; associação usuário ↔ assistente
  virtual; permitir que o funcionário nomeie sua assistente.
- **Não pertence ao módulo:** lógica de conversa/IA em si (ver Orquestração
  de IA); administração privilegiada da Rosa (módulo próprio).
- **Entradas:** dados cadastrais do funcionário; nome escolhido para a
  assistente.
- **Saídas:** perfil de usuário; assistente virtual vinculada.
- **Dados conceituais:** Usuário, Assistente virtual.
- **Dependências:** Identidade e acesso.
- **Eventos produzidos:** usuário criado/atualizado; assistente renomeada.
- **Eventos consumidos:** usuário autenticado.
- **Falhas esperadas:** nome de assistente vazio/inválido; usuário
  duplicado.
- **Intervenção humana:** criação de conta é ação administrativa (Rosa/
  Proprietário), não autoatendimento.
- **Dia principal:** Dia 3. **Dependências:** Dia 2. **Validação final:**
  Dia 9 (quando o chat com a assistente estiver funcional).

## 3. Administração da Rosa

- **Finalidade:** conceder e auditar o acesso administrativo elevado da
  assistente do Proprietário.
- **Responsabilidades:** visão de todos os projetos, gestores e conversas
  corporativas realizadas dentro da AV; atribuição/remoção/transferência de
  projetos; administração de permissões dentro das regras da aplicação.
- **Não pertence ao módulo:** acesso a contas pessoais externas dos
  funcionários (fora de escopo — ver `RISKS.md` R-04); execução de ações
  sensíveis sem trilha de auditoria.
- **Entradas:** comandos administrativos do Proprietário via Rosa.
- **Saídas:** mudanças de atribuição/permissão; relatórios administrativos.
- **Dados conceituais:** Atribuição, Transferência, Papel, Evento de
  auditoria.
- **Dependências:** Identidade e acesso; Carteira/atribuição/transferência;
  Auditoria.
- **Eventos produzidos:** projeto atribuído/removido/transferido; permissão
  alterada.
- **Eventos consumidos:** todos os eventos de auditoria da organização
  (para visão consolidada).
- **Falhas esperadas:** tentativa de ação fora das regras de permissão;
  conflito de atribuição concorrente.
- **Intervenção humana:** toda ação administrativa sensível é, por
  definição, humana (o Proprietário operando via Rosa) — ver `RISKS.md`
  R-03 sobre poder não auditado.
- **Dia principal:** Dia 3 (acesso proprietário básico). **Dependências:**
  Dia 2. **Validação final:** Dia 19 (visão executiva completa — Rosa,
  capacidade e memória longa).

## 4. Clientes e projetos

- **Finalidade:** manter o cadastro central de clientes, decisores e
  projetos.
- **Responsabilidades:** CRUD de cliente/decisor/projeto; geração e
  validação de código de projeto; exibição do identificador visual padrão.
- **Não pertence ao módulo:** onboarding em si (módulo próprio, embora
  consuma este cadastro); campanhas e conteúdo.
- **Entradas:** dados de cliente/decisor registrados pelo vendedor.
- **Saídas:** projeto criado com código imutável; ficha do cliente.
- **Dados conceituais:** Cliente, Decisor, Projeto, Código de projeto.
- **Dependências:** Identidade e acesso (quem pode cadastrar).
- **Eventos produzidos:** cliente registrado; projeto criado.
- **Eventos consumidos:** nenhum.
- **Falhas esperadas:** dados obrigatórios ausentes; tentativa de duplicar
  código de projeto.
- **Intervenção humana:** cadastro inicial é sempre feito pelo vendedor.
- **Dia principal:** Dia 5 (Projetos e carteira). **Dependências:** Dia 2,
  Dia 3. **Validação final:** Dia 5.
- **Implementado no Dia 5, Sessão 3:** `public.create_client_project`
  (transação atômica: empresa + decisor + projeto + auditoria) e as
  telas `/app/clientes` (lista real), `/app/clientes/novo` (cadastro) e
  `/app/clientes/[projectCode]` (Cliente 360 real). Cobre só o cadastro
  "novo cliente" — reaproveitar empresa/decisor existente fica em
  Q-PRJ-01 (`docs/OPEN_QUESTIONS.md`), não implementado.

## 5. Carteira, atribuição e transferência

- **Finalidade:** controlar qual gestor é responsável por cada projeto ao
  longo do tempo.
- **Responsabilidades:** atribuir projeto a gestor; transferir projeto
  entre gestores; manter histórico de atribuições.
- **Não pertence ao módulo:** métricas de capacidade (consome este módulo,
  mas é responsabilidade do módulo Capacidade e custos).
- **Entradas:** comando de atribuição/transferência (tipicamente via
  Rosa/Administração da Rosa).
- **Saídas:** projeto com gestor responsável atualizado; histórico de
  transferências.
- **Dados conceituais:** Atribuição, Transferência, Carteira.
- **Dependências:** Clientes e projetos; Administração da Rosa (quem pode
  transferir).
- **Eventos produzidos:** projeto atribuído; projeto transferido.
- **Eventos consumidos:** projeto criado.
- **Falhas esperadas:** transferência para gestor inexistente/inativo;
  projeto sem gestor responsável.
- **Intervenção humana:** toda transferência é decisão humana (Rosa/
  Proprietário), nunca automática por IA.
- **Dia principal:** Dia 5. **Dependências:** Dia 3 (Rosa/permissões).
  **Validação final:** Dia 5.
- **Implementado no Dia 5, Sessão 3:** `public.transfer_project_manager`
  (transação atômica com lock, cobre atribuição inicial e transferência)
  e a tela `/app/carteira` (carteira real por gestor, seção "projetos sem
  gestor") + `/app/clientes/[projectCode]/atribuir` (confirmação humana
  explícita). Restrito a Proprietário/Administrador, validado contra o
  Postgres remoto real. Transferência real entre dois gestores reais
  distintos, pelo navegador, não pôde ser validada nesta sessão (só
  existe um gestor real, Caio/001) — ver relatório final da sessão.

## 6. Onboarding

- **Finalidade:** conduzir a fase inicial estruturada de um projeto até a
  publicação das primeiras campanhas.
- **Responsabilidades:** checklist de onboarding; coleta de acessos; envio
  da Guia do Parceiro; agendamento de treinamentos/alinhamentos iniciais;
  disparo do gatilho de produção inicial; controle do prazo de 10 dias
  úteis e da janela final de publicação.
- **Não pertence ao módulo:** geração do conteúdo em si (Conteúdo e
  criativos); publicação de campanha (Campanhas e protocolo QCM).
- **Entradas:** projeto criado; pesquisa de mercado; resposta do
  formulário de design.
- **Saídas:** relatório de onboarding; gatilho de produção inicial;
  declaração de lançamento associada ao encerramento do onboarding.
- **Dados conceituais:** Onboarding, Guia do Parceiro, Pesquisa de
  mercado, Pesquisa complementar, Formulário de design, Relatório de
  onboarding.
- **Dependências:** Clientes e projetos; Google Workspace (Forms);
  Reuniões e transcrições; Orquestração de IA (produção inicial); Tarefas.
- **Eventos produzidos:** onboarding iniciado/preenchido/concluído;
  formulário de design respondido; produção inicial disparada.
- **Eventos consumidos:** projeto criado.
- **Falhas esperadas:** prazo de 10 dias estourado; formulário não
  respondido; onboarding concluído sem declaração de lançamento (bloqueado
  pela invariante da seção 8 de `DOMAIN.md`).
- **Intervenção humana:** obrigatória em cada etapa (ver `DOMAIN.md` seção
  5.2 e 9).
- **Dia principal:** Dia 11 (Workflow de onboarding). **Dependências:**
  Dia 5 (projetos), Dia 7 (Forms), Dia 10 (reuniões). **Validação final:**
  Dia 13 (janela e declaração de lançamento).

## 7. Tarefas, prazos e recorrências

- **Finalidade:** gerenciar unidades de trabalho e suas recorrências
  diárias/semanais/mensais.
- **Responsabilidades:** criar, atualizar e concluir tarefas; calcular
  prazos com base em dias úteis; gerar recorrências (mensagem diária,
  agenda semanal, ciclo mensal).
- **Não pertence ao módulo:** execução do conteúdo da tarefa (cada módulo
  de domínio é responsável pelo próprio conteúdo).
- **Entradas:** eventos de outros módulos que geram trabalho (onboarding,
  operação semanal, ciclo mensal).
- **Saídas:** tarefas com prazo; espelhamento para o Trello.
- **Dados conceituais:** Tarefa, Prazo.
- **Dependências:** Trello (módulo 8) para espelhamento; cálculo de dias
  úteis (regra ainda aberta — `OPEN_QUESTIONS.md` Q-OPS-02).
- **Eventos produzidos:** tarefa criada/concluída/atrasada.
- **Eventos consumidos:** praticamente todos os eventos operacionais que
  geram trabalho.
- **Falhas esperadas:** cálculo incorreto de dia útil/feriado; tarefa
  duplicada por reprocessamento de evento.
- **Intervenção humana:** conclusão de tarefas é majoritariamente humana;
  o sistema apenas cria e sinaliza.
- **Dia principal:** Dia 6 (necessário antes do quadro do Trello).
  **Dependências:** Dia 5. **Validação final:** Dia 14 (rotina diária e
  reunião semanal, quando as recorrências completas entram em uso).
- **Implementado no Dia 6, Sessão 1:** criar/atualizar (responsável,
  prazo)/concluir/reabrir/cancelar/arquivar tarefa, todas transacionais e
  auditadas (`public.create_task` e demais, `supabase/migrations/
20260812151304_create_task_workflow_functions.sql`); fundação de
  recorrência determinística com idempotência real por constraint única
  (`public.generate_task_occurrence`) — nenhum agendador rodando ainda.
  Cálculo de dia útil/feriado continua bloqueado por Q-OPS-02
  (`docs/OPEN_QUESTIONS.md`), não implementado. Detalhe completo em
  `docs/TASKS_AND_RECURRENCES.md`.

## 8. Trello

- **Finalidade:** projetar tarefas da AV como cards no Trello, para o
  fluxo de trabalho visual da equipe.
- **Responsabilidades:** criar/atualizar cards a partir de tarefas da AV;
  criar a estrutura padrão de quadro do zero para cada projeto/contexto.
- **Não pertence ao módulo:** ser fonte de verdade — o Trello é sempre uma
  **projeção** (ver `ARCHITECTURE.md`).
- **Entradas:** tarefas criadas/atualizadas na AV.
- **Saídas:** cards/quadros no Trello.
- **Dados conceituais:** Tarefa (projetada).
- **Dependências:** Tarefas, prazos e recorrências; API do Trello.
- **Eventos produzidos:** card criado/atualizado no Trello.
- **Eventos consumidos:** tarefa criada/concluída.
- **Falhas esperadas:** rate limit da API do Trello; card duplicado por
  reenvio de webhook; quadro/estrutura ausente.
- **Intervenção humana:** o gestor pode interagir diretamente no Trello;
  conflitos entre edição manual no Trello e estado da AV precisam de
  resolução (a favor da AV, por definição arquitetural).
- **Dia principal:** Dia 6 (Trello). **Dependências:** Dia 6/Tarefas.
  **Validação final:** Dia 6.
- **Preparado no Dia 6, Sessão 1, não implementado:** contrato de dados
  (`trello_board_links`, `task_trello_links`, `task_trello_outbox` —
  mapeamento, idempotência, outbox durável) e pesquisa da API oficial do
  Trello, documentados em `docs/TRELLO_INTEGRATION.md`. **Nenhum quadro,
  lista ou card real foi criado nesta sessão** — isso é o Dia 6, Sessão 2.

## 9. Google Workspace

- **Finalidade:** integrar Google Forms (onboarding/design), Google Drive
  (armazenamento de arquivos do cliente) e Google Meet (reuniões).
- **Responsabilidades:** receber respostas de formulários; armazenar e
  organizar arquivos de projeto no Drive; registrar metadados de reuniões
  do Meet.
- **Não pertence ao módulo:** transcrição em si (Reuniões e transcrições
  consome os metadados/gravação, mas o processamento de texto é de outro
  módulo, possivelmente via Orquestração de IA).
- **Entradas:** respostas de formulário; eventos de reunião do Meet;
  uploads de arquivo.
- **Saídas:** dados estruturados de formulário; arquivos organizados no
  Drive; metadados de reunião.
- **Dados conceituais:** Formulário de design, Reunião, Google Forms,
  Google Drive.
- **Dependências:** credenciais OAuth do Google (planejadas).
- **Eventos produzidos:** formulário respondido; arquivo armazenado;
  reunião registrada.
- **Eventos consumidos:** onboarding iniciado (para saber que formulário
  aguardar).
- **Falhas esperadas:** token OAuth expirado; formato de resposta do
  formulário alterado; limite de API do Google.
- **Intervenção humana:** conexão inicial da conta Google é feita por um
  humano autorizado; nenhuma automação decide sozinha o que arquivar onde
  fora das regras definidas.
- **Dia principal:** Dia 7 (Google Drive e Forms). **Dependências:** Dia 5.
  **Validação final:** Dia 7.

## 10. Cremona e entrada de leads

> **Correção da Sessão 3:** este módulo está **incluído no MVP** como
> fluxo orientado a eventos (correção de uma inconsistência da Sessão 2,
> que havia colocado toda a entrada de leads via Cremona fora do MVP —
> ver `DECISIONS.md` e `docs/SCOPE.md`).

- **Finalidade:** receber e registrar eventos de landing page vinculados a
  contas selecionadas, encaminhando-os ao Cremona, com validação e
  rastreabilidade na AV.
- **Responsabilidades:** fluxo `Landing Page → webhook da AV → validação
e armazenamento → encaminhamento ao Cremona`; registrar recebimento,
  validação, tentativas, repetições, encaminhamento, resultado, falha e
  correlação com projeto/origem quando disponível.
- **Não pertence ao módulo:** substituir o Cremona (ele permanece
  separado, ver `PRODUCT.md`/`ARCHITECTURE.md`); leitura histórica ampla
  sem API oficial; sincronização bidirecional completa; automação
  profunda do playbook comercial dentro do Cremona (todos fora do MVP —
  ver `SCOPE.md`).
- **Entradas:** eventos de landing page (webhook).
- **Saídas:** registro do evento na AV; encaminhamento ao Cremona.
- **Dados conceituais:** Cliente (pré-cadastro), Decisor, evento de
  webhook (recebimento/validação/tentativa/resultado).
- **Dependências:** banco/isolamento (Dia 2); endpoint de webhook público.
- **Eventos produzidos:** lead recebido; lead validado; lead encaminhado
  ao Cremona; falha de encaminhamento.
- **Eventos consumidos:** nenhum (é uma entrada externa).
- **Falhas esperadas:** webhook duplicado ou fora de ordem (ver `RISKS.md`
  R-13); falha de encaminhamento ao Cremona; conta não autorizada.
- **Intervenção humana:** definição de quais contas do Cremona podem ser
  conectadas é uma decisão administrativa em aberto (`OPEN_QUESTIONS.md`
  Q-INT-01); conversão de lead em projeto passa pelo vendedor.
- **Dia principal:** Dia 5 (proposta conservadora — o cronograma oficial
  não nomeia este módulo explicitamente; Dia 5 foi escolhido por
  proximidade com "Projetos e carteira", sujeito a ajuste no dia
  correspondente). **Dependências:** Dia 2. **Validação final:** Dia 20
  (segurança e testes finais, incluindo idempotência do webhook).

## 11. Reuniões e transcrições

- **Finalidade:** registrar reuniões e transformar gravações em
  transcrições utilizáveis pela memória e pelos relatórios.
- **Responsabilidades:** rastrear ciclo de vida da reunião (oferecida →
  agendada → realizada/cancelada); armazenar transcrição; classificar
  reunião como alinhamento ou treinamento para fins de contato semanal
  oficial.
- **Não pertence ao módulo:** decidir sozinho se uma reunião conta como
  contato oficial sem seguir a regra formal da seção 5.6 de `DOMAIN.md`.
- **Entradas:** eventos do Google Meet; classificação manual do tipo de
  reunião.
- **Saídas:** estado da reunião; transcrição; sinal de contato semanal
  oficial cumprido.
- **Dados conceituais:** Reunião, Treinamento, Alinhamento, Transcrição.
- **Dependências:** Google Workspace; Orquestração de IA (processamento de
  transcrição).
- **Eventos produzidos:** reunião oferecida/agendada/realizada/cancelada;
  transcrição registrada.
- **Eventos consumidos:** nenhum diretamente (é ponto de entrada).
- **Falhas esperadas:** falha na transcrição (ver `RISKS.md` R-17);
  reunião tensa com discussão/conflito exigindo tratamento sensível
  (`RISKS.md` R-18); confirmação técnica de realização no Meet não
  definida (Q-MTG-01).
- **Intervenção humana:** classificação do tipo de reunião e confirmação
  de realização, quando não houver confirmação técnica automática.
- **Dia principal:** Dia 10 (Documentos e reuniões). **Dependências:**
  Dia 7 (Google Workspace). **Validação final:** Dia 14 (contato semanal
  funcionando).

## 12. Memória e conhecimento do projeto

- **Finalidade:** manter a memória operacional de cada projeto e da
  organização, incluindo consolidações trimestrais e anuais.
- **Responsabilidades:** armazenar dados de onboarding como memória de
  longa duração; preservar dados operacionais detalhados durante o
  trimestre; gerar consolidação trimestral e anual; aplicar política de
  retenção antes de qualquer remoção.
- **Não pertence ao módulo:** gerar o conteúdo de relatórios semanais/
  mensais em si (Relatórios e estratégia consome a memória, não o
  contrário).
- **Entradas:** dados de onboarding; dados operacionais detalhados;
  aprovações e eventos de auditoria (que nunca são removidos por
  condensação).
- **Saídas:** memória de projeto consultável; consolidação trimestral;
  consolidação anual.
- **Dados conceituais:** Memória operacional, Consolidação trimestral,
  Consolidação anual.
- **Dependências:** Auditoria (para preservar rastreabilidade);
  Orquestração de IA (para gerar as consolidações).
- **Eventos produzidos:** memória atualizada; consolidação trimestral/
  anual gerada.
- **Eventos consumidos:** onboarding concluído; eventos operacionais do
  trimestre.
- **Falhas esperadas:** condensação perdendo fatos importantes (`RISKS.md`
  R-27); exclusão prematura de memória (`RISKS.md` R-26); janela de 14
  dias entre alterações de onboarding ainda não validada (Q-MEM-01).
- **Intervenção humana:** qualquer exclusão material exige aprovação
  administrativa (ver `DOMAIN.md` seção 5.9).
- **Dia principal:** Dia 19 (Rosa, capacidade e memória longa).
  **Dependências:** Dia 10, Dia 11. **Validação final:** Dia 19 — as
  consolidações trimestrais/anuais reais dependem de volume de dados
  acumulado ao longo da operação, portanto continuam sendo majoritariamente
  validadas na prática pós-piloto (Dia 21 em diante).

## 13. Orquestração de IA

- **Finalidade:** camada única de acesso a provedores de IA (OpenAI,
  Anthropic) consumida pelos demais módulos.
- **Responsabilidades:** abstrair chamadas de modelo; registrar custo por
  chamada; aplicar limites de uso; garantir que nenhuma ação sensível
  (publicar, enviar, excluir) seja executada sem aprovação humana
  subsequente.
- **Não pertence ao módulo:** regra de negócio específica de cada domínio
  (ex.: o que é um roteiro válido é do módulo Conteúdo e criativos; a
  orquestração apenas executa a chamada).
- **Entradas:** solicitações de geração/interpretação dos demais módulos.
- **Saídas:** conteúdo gerado (texto/estruturado); registro de custo.
- **Dados conceituais:** Custo de IA.
- **Dependências:** credenciais de OpenAI/Anthropic (planejadas); Vercel
  AI SDK.
- **Eventos produzidos:** geração concluída; custo registrado; limite de
  custo atingido (50/80/100%).
- **Eventos consumidos:** qualquer evento que dispare geração (produção
  inicial, avaliação parcial, relatórios).
- **Falhas esperadas:** alucinação em relatórios (`RISKS.md` R-08); IA
  inventando métricas (`RISKS.md` R-09); prompt injection vindo de fontes
  externas (`RISKS.md` R-07); custo acima do orçamento (`RISKS.md` R-25).
- **Intervenção humana:** toda saída relevante passa por aprovação humana
  antes de qualquer efeito externo (ver `DOMAIN.md` seção 5.10).
- **Dia principal:** Dia 8 (Infraestrutura de IA). **Dependências:** Dia 2.
  **Validação final:** Dia 20 (segurança e testes finais) — expansão
  contínua ao longo do MVP a partir do Dia 8.

## 14. Conteúdo e criativos

- **Finalidade:** gerenciar o ciclo de vida de roteiros, imagens e vídeos.
- **Responsabilidades:** disparar geração via Orquestração de IA; controlar
  estados de conteúdo (seção 7.3 de `DOMAIN.md`); armazenar aprovação/
  correção; encaminhar para armazenamento no Drive.
- **Não pertence ao módulo:** publicação de campanha (Campanhas e
  protocolo QCM); edição de vídeo automatizada (fora do MVP — ver
  `SCOPE.md`).
- **Entradas:** gatilho de produção inicial ou de ciclo mensal; briefing/
  plano de ação aprovado.
- **Saídas:** roteiros, imagens e vídeos em cada estado do ciclo de vida.
- **Dados conceituais:** Roteiro, Criativo em imagem, Vídeo, Aprovação,
  Correção.
- **Dependências:** Orquestração de IA; Google Workspace (Drive);
  Onboarding / Memória (plano de ação).
- **Eventos produzidos:** conteúdo gerado/em revisão/aprovado/reprovado/
  armazenado.
- **Eventos consumidos:** produção inicial disparada; plano de ação
  definido.
- **Falhas esperadas:** geração antes dos requisitos completos (`RISKS.md`
  R-22); falta de revisão humana (`RISKS.md` R-30).
- **Intervenção humana:** revisão do gestor e aprovação do cliente em
  todas as peças (ver `DOMAIN.md` seção 5.10).
- **Dia principal:** Dia 18 (Conteúdo, imagem e aprovação).
  **Dependências:** Dia 8 (IA), Dia 12 (gatilho de conteúdo). **Validação
  final:** Dia 18.

## 15. Campanhas e protocolo QCM

- **Finalidade:** representar campanhas de mídia paga e aplicar o
  protocolo comercial conceitual da QCM (ver `DOMAIN.md` seção 5.11).
- **Responsabilidades:** registrar campanhas conceituais por
  estratégia/tipo; controlar estados agendada/preparada/publicada; registrar
  declaração de lançamento.
- **Não pertence ao módulo:** automação direta do Meta Ads (fora do MVP —
  ver `SCOPE.md`); cálculo de métricas de desempenho (Importação de
  métricas do Meta Ads).
- **Entradas:** plano de ação aprovado; conteúdo aprovado; confirmação
  manual do gestor.
- **Saídas:** campanha registrada com estado; declaração de lançamento.
- **Dados conceituais:** Campanha, Declaração de lançamento.
- **Dependências:** Conteúdo e criativos; Onboarding (janela de
  publicação).
- **Eventos produzidos:** campanha agendada/preparada/publicada;
  declaração de lançamento registrada.
- **Eventos consumidos:** conteúdo aprovado; plano de ação definido.
- **Falhas esperadas:** publicação não confirmada (`RISKS.md` R-23);
  correspondência de nomenclatura com o Meta Ads real não validada
  (Q-CMP-01).
- **Intervenção humana:** toda publicação é confirmada manualmente pelo
  gestor (declaração de lançamento); nenhuma automação publica sozinha.
- **Dia principal:** Dia 17 (Protocolo das campanhas). **Dependências:**
  Dia 11 (onboarding). **Validação final:** Dia 17.

## 16. Importação de métricas do Meta Ads

- **Finalidade:** trazer para a AV os dados de desempenho exportados
  manualmente do Meta Ads.
- **Responsabilidades:** receber upload da planilha semanal; validar
  formato mínimo; normalizar métricas de desempenho e cliques.
- **Não pertence ao módulo:** interpretação estratégica dos números
  (Relatórios e estratégia); automação de criação/edição de campanhas no
  Meta Ads (fora do MVP).
- **Entradas:** planilha semanal enviada pelo gestor.
- **Saídas:** métricas normalizadas por projeto/semana.
- **Dados conceituais:** Planilha de métricas.
- **Dependências:** Tarefas (cobrança de pendência quando ausente).
- **Eventos produzidos:** planilha recebida; planilha ausente (pendência).
- **Eventos consumidos:** nenhum diretamente (entrada manual semanal).
- **Falhas esperadas:** mudança no formato da planilha exportada
  (`RISKS.md` R-15); ausência da planilha (`RISKS.md` R-16).
- **Intervenção humana:** upload é sempre manual, feito pelo gestor.
- **Dia principal:** Dia 15 (Planilha e métricas). **Dependências:** Dia 5.
  **Validação final:** Dia 15.

## 17. Relatórios e estratégia

- **Finalidade:** produzir relatórios semanais, avaliações parciais,
  relatórios mensais e playbooks de escala.
- **Responsabilidades:** consolidar métricas normalizadas e memória em
  relatório; gerar sugestões estratégicas via IA a partir de números já
  calculados deterministicamente por código (nunca recalculados pela IA
  de forma não rastreável).
- **Não pertence ao módulo:** cálculo bruto das métricas (Importação de
  métricas do Meta Ads); geração de conteúdo criativo (Conteúdo e
  criativos).
- **Entradas:** métricas normalizadas; memória do projeto; plano de ação.
- **Saídas:** relatório semanal, avaliação parcial, relatório mensal,
  playbook comercial — todos em estado "aguardando revisão" até aprovação
  do gestor.
- **Dados conceituais:** Relatório semanal, Avaliação parcial, Relatório
  mensal, Playbook comercial, Plano de ação.
- **Dependências:** Importação de métricas; Memória e conhecimento;
  Orquestração de IA.
- **Eventos produzidos:** relatório gerado/aprovado/enviado; avaliação
  parcial gerada; playbook gerado.
- **Eventos consumidos:** planilha recebida; memória atualizada.
- **Falhas esperadas:** alucinação em relatórios (`RISKS.md` R-08);
  números sem origem rastreável (`RISKS.md` R-10).
- **Intervenção humana:** revisão obrigatória do gestor antes de qualquer
  envio (ver `DOMAIN.md` seção 5.10).
- **Dia principal:** Dia 16 (Relatórios e estratégia). **Dependências:**
  Dia 15. **Validação final:** Dia 16.

## 18. Notificações

- **Finalidade:** entregar aos usuários internos a mensagem diária,
  agenda semanal, pendências e alertas.
- **Responsabilidades:** gerar mensagem de bom-dia por cliente (só
  geração, envio ao cliente é manual pelo gestor); notificar internamente
  prazos, pendências e riscos.
- **Não pertence ao módulo:** envio automático de mensagens a clientes
  (explicitamente fora do MVP — ver `SCOPE.md`).
- **Entradas:** eventos de outros módulos (tarefa criada, planilha
  ausente, risco identificado).
- **Saídas:** notificação interna na AV; texto de mensagem de bom-dia
  pronto para envio manual.
- **Dados conceituais:** Alerta.
- **Dependências:** Tarefas; Auditoria; Capacidade e custos; Riscos.
- **Eventos produzidos:** alerta emitido/resolvido.
- **Eventos consumidos:** praticamente todos os eventos operacionais
  relevantes para o dia a dia do gestor.
- **Falhas esperadas:** notificação duplicada por reprocessamento; alerta
  não resolvido acumulando ruído.
- **Intervenção humana:** o envio de qualquer mensagem gerada ao cliente é
  sempre manual.
- **Dia principal:** Dia 14 (Rotina diária e reunião semanal).
  **Dependências:** Dia 6 (tarefas/Trello), Dia 9 (chat). **Validação
  final:** Dia 14.

## 19. Capacidade e custos

- **Finalidade:** acompanhar a capacidade operacional de cada gestor e o
  custo de IA por projeto/organização.
- **Responsabilidades:** calcular carteira atual vs. capacidade estimada
  (15–18 clientes sem editor, 20–25 com editor); acompanhar custo de IA
  por projeto; sinalizar limites de 50/80/100%.
- **Não pertence ao módulo:** decidir sozinho reatribuições de carteira
  (isso é Administração da Rosa, com base nos números deste módulo).
- **Entradas:** carteira atual (via Carteira/atribuição); consumo de IA
  (via Orquestração de IA).
- **Saídas:** indicador de capacidade por gestor; indicador de custo por
  projeto/organização; alerta de limite atingido.
- **Dados conceituais:** Capacidade do gestor, Custo de IA.
- **Dependências:** Carteira, atribuição e transferência; Orquestração de
  IA.
- **Eventos produzidos:** limite de custo atingido; capacidade excedida
  (sinalização, não bloqueio automático).
- **Eventos consumidos:** projeto atribuído/transferido; custo registrado.
- **Falhas esperadas:** meta de 25 contas assumida enquanto o gestor ainda
  edita vídeos manualmente (`RISKS.md` R-29); custo de IA acima do
  orçamento (`RISKS.md` R-25).
- **Intervenção humana:** decisão de reatribuir carteira é sempre humana.
- **Dia principal:** Dia 19 (Rosa, capacidade e memória longa).
  **Dependências:** Dia 5, Dia 8. **Validação final:** Dia 19.

## 20. Auditoria, segurança e privacidade

- **Finalidade:** registrar eventos de auditoria e aplicar controles de
  acesso e privacidade transversais.
- **Responsabilidades:** gravar evento de auditoria imutável para toda
  ação sensível; impedir acesso de um gestor a projetos de outro sem
  autorização; impedir exposição de conversas internas a quem não deveria
  vê-las.
- **Não pertence ao módulo:** definir as regras de negócio em si (cada
  módulo decide o que é sensível); este módulo garante que a decisão seja
  registrada e respeitada.
- **Entradas:** eventos de todos os módulos.
- **Saídas:** trilha de auditoria consultável; decisões de acesso
  permitido/negado.
- **Dados conceituais:** Evento de auditoria.
- **Dependências:** Identidade e acesso.
- **Eventos produzidos:** evento de auditoria registrado; acesso negado
  registrado.
- **Eventos consumidos:** todos os eventos relevantes de todos os outros
  módulos.
- **Falhas esperadas:** acesso indevido a projeto de outro gestor
  (`RISKS.md` R-01); exposição de conversas internas (`RISKS.md` R-02);
  poder não auditado da Rosa (`RISKS.md` R-03).
- **Intervenção humana:** definição de política de acesso e retenção é
  decisão administrativa; revisão periódica da trilha é responsabilidade
  do Proprietário.
- **Dia principal:** Dia 2 (Banco e isolamento — fundamentos de RLS e
  auditoria). **Dependências:** nenhuma. **Validação final:** Dia 20
  (segurança e testes finais), crescendo conforme cada módulo é
  implementado nos dias intermediários.

## 21. Configurações operacionais

- **Finalidade:** centralizar parâmetros operacionais configuráveis (prazo
  de onboarding, dias úteis, feriados, limites de custo).
- **Responsabilidades:** armazenar e expor configuração usada pelos demais
  módulos, evitando valores mágicos espalhados pelo código.
- **Não pertence ao módulo:** lógica de negócio que consome a
  configuração.
- **Entradas:** ajustes administrativos (Proprietário/Rosa).
- **Saídas:** valores de configuração vigentes.
- **Dados conceituais:** nenhuma entidade de domínio própria; parâmetros
  técnicos (ex.: `APP_ENV`, prazos, feriados).
- **Dependências:** nenhuma (módulo de base).
- **Eventos produzidos:** configuração alterada.
- **Eventos consumidos:** nenhum.
- **Falhas esperadas:** configuração ausente usada com valor padrão
  silencioso incorreto.
- **Intervenção humana:** alteração de configuração é sempre uma ação
  administrativa explícita.
- **Dia principal:** Dia 2. **Dependências:** nenhuma. **Validação
  final:** Dia 2, crescendo conforme necessidade nos dias seguintes.
