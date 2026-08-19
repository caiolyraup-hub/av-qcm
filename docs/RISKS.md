# RISKS.md — Registro de riscos do MVP

> IDs estáveis `R-01`…`R-40`. Nenhum risco aqui foi mitigado em código —
> esta é uma sessão de documentação (ver `PROMPT_LOG.md`). "Dia em que
> será tratado" usa a convenção de fase definida em `MODULES.md`, pois não
> existe cronograma dia-a-dia detalhado ainda.

---

### R-01 — Acesso indevido a projetos de outro gestor

- **Categoria:** Segurança
- **Descrição:** um gestor consegue visualizar ou alterar um projeto que
  não é da sua carteira.
- **Causa:** ausência de controle de acesso por carteira no módulo
  Identidade e acesso / Auditoria.
- **Gatilho observável:** requisição a um projeto cujo `gestor_responsavel`
  difere do usuário autenticado.
- **Probabilidade:** Média · **Impacto:** Alto · **Severidade:** Alta
- **Mitigação:** políticas de acesso (RLS) no schema físico do Dia 2,
  escopadas por gestor responsável.
- **Contingência:** revogação imediata de sessão e auditoria do acesso
  indevido já ocorrido.
- **Responsável:** Engenharia (Dia 2), Proprietário (política).
- **Dia em que será tratado:** Dia 2 (fundamentos) e Dia 3 (aplicação, com
  autenticação e papéis).
- **Evidência de resolução:** teste automatizado de acesso negado
  entre carteiras distintas.
- **Status:** Identificado — fundamentos de isolamento
  (`organization_id`, histórico de atribuição com um único gestor atual
  por projeto garantido por índice único) e revisão de segurança
  concluídos na Sessão 2 do Dia 2; RLS em si segue pendente da Sessão 3.
  Ver `docs/THREAT_MODEL.md` T-01/T-02. **Atualizado no Dia 5, Sessão 2:**
  isolamento gestor A × gestor B e entre organizações testado contra o
  Postgres remoto real com claims de JWT simuladas (não login real) —
  ver `docs/RLS.md` seção 12.6.

### R-02 — Exposição das conversas internas para usuários não autorizados

- **Categoria:** Segurança
- **Descrição:** conversas corporativas registradas na AV ficam visíveis a
  quem não deveria vê-las (ex.: outro gestor, um vendedor).
- **Causa:** ausência de escopo de visibilidade para conversas; visão
  total só deveria pertencer a Rosa/Proprietário.
- **Gatilho observável:** consulta a conversa de outro usuário sem ser
  Rosa/Proprietário.
- **Probabilidade:** Média · **Impacto:** Alto · **Severidade:** Alta
- **Mitigação:** modelo de permissão explícito para conversas, com Rosa
  como exceção documentada (não hardcoded — ver `DATA_MODEL.md`).
- **Contingência:** auditoria do acesso indevido; comunicação ao usuário
  afetado conforme política de privacidade.
- **Responsável:** Engenharia (Dia 2), Proprietário (política).
- **Dia em que será tratado:** Dia 2 e Dia 3.
- **Evidência de resolução:** teste de acesso negado a conversas de
  terceiros.
- **Status:** Identificado.

### R-03 — Poder excessivo ou não auditado da conta Rosa

- **Categoria:** Segurança/Governança
- **Descrição:** a conta Rosa, por ter acesso total, pode executar ações
  sensíveis sem trilha de auditoria suficiente.
- **Causa:** acesso administrativo amplo sem exigência formal de registro
  de auditoria para cada ação.
- **Gatilho observável:** ação administrativa (atribuição, transferência,
  alteração de permissão) sem evento de auditoria correspondente.
- **Probabilidade:** Média · **Impacto:** Alto · **Severidade:** Alta
- **Mitigação:** toda ação do módulo Administração da Rosa gera evento de
  auditoria obrigatório (ver `MODULES.md` módulo 3 e 20).
- **Contingência:** revisão periódica da trilha de auditoria pelo
  Proprietário.
- **Responsável:** Proprietário; Engenharia (implementação da auditoria).
- **Dia em que será tratado:** Dia 2 (fundamentos) e Dia 3.
- **Evidência de resolução:** 100% das ações administrativas sensíveis
  com evento de auditoria correspondente.
- **Status:** Identificado — `audit_logs` já é append-only por trigger
  desde o Dia 2 Sessão 1 (nenhuma interface comum apaga/reescreve um
  evento). O que falta é a aplicação **obrigar** a gravação do evento
  antes do efeito de cada ação de Rosa — não é algo que o banco garanta
  sozinho para uma ação arbitrária. Ver `docs/THREAT_MODEL.md` T-04.
  **Atualizado no Dia 5, Sessão 2:** a alternativa de ator nulo, que
  qualquer usuário comum conseguia usar para simular um evento "de
  sistema", foi removida da política de insert — ver `docs/RLS.md`
  seção 12.3.

### R-04 — Confusão entre dados pessoais externos e conversas corporativas da AV

- **Categoria:** Privacidade
- **Descrição:** risco de se presumir que Rosa/Proprietário tem acesso a
  contas pessoais externas dos funcionários, quando o acesso é limitado a
  conversas corporativas dentro da AV e fontes autorizadas.
- **Causa:** ambiguidade de linguagem no domínio de negócio original.
- **Gatilho observável:** solicitação ou implementação que tente ler
  conta pessoal externa de um funcionário.
- **Probabilidade:** Baixa (se a regra for respeitada) · **Impacto:** Alto
  · **Severidade:** Média
- **Mitigação:** regra explícita em `DOMAIN.md` e `SCOPE.md`: leitura
  restrita a conversas corporativas na AV e fontes autorizadas.
- **Contingência:** reversão imediata de qualquer integração que viole o
  limite, mediante identificação.
- **Responsável:** Proprietário (política); Engenharia (implementação).
- **Dia em que será tratado:** Dia 3 (definição de escopo de dados) em
  diante.
- **Evidência de resolução:** nenhuma integração implementada acessa
  contas pessoais externas.
- **Status:** Identificado.

### R-05 — Falta de definição de consentimento, finalidade e retenção de dados

- **Categoria:** Privacidade
- **Descrição:** ausência de política formal sobre por que os dados são
  coletados, por quanto tempo são retidos e com que consentimento.
- **Causa:** o domínio ainda não define retenção fora da regra geral de
  memória (seção 5.9 de `DOMAIN.md`).
- **Gatilho observável:** dado pessoal armazenado sem finalidade ou prazo
  de retenção documentado.
- **Probabilidade:** Alta (hoje) · **Impacto:** Médio-Alto · **Severidade:**
  Alta
- **Mitigação:** política de retenção e consentimento a ser formalizada
  antes do schema físico do Dia 2.
- **Contingência:** revisão jurídica antes de qualquer exposição externa
  de dados de cliente/decisor.
- **Responsável:** Proprietário; validação jurídica externa (fora do
  escopo de engenharia).
- **Dia em que será tratado:** Dia 2, como pré-requisito do schema.
- **Evidência de resolução:** política documentada e referenciada no
  `DATA_MODEL.md`.
- **Status:** Identificado — **não tratar como resolvido automaticamente**.

### R-06 — Vazamento de credenciais OAuth, APIs e webhooks

- **Categoria:** Segurança
- **Descrição:** exposição de tokens/segredos de integrações (Google,
  Trello, Cremona, Meta) em código, log ou repositório.
- **Causa:** manuseio inadequado de segredos ao implementar integrações.
- **Gatilho observável:** segredo encontrado em commit, log ou resposta de
  API pública.
- **Probabilidade:** Baixa (com disciplina) · **Impacto:** Crítico ·
  **Severidade:** Alta
- **Mitigação:** regras já vigentes em `AGENTS.md` (nunca commitar
  segredo); uso de variáveis de ambiente e rotação de credenciais.
- **Contingência:** revogação imediata da credencial vazada e rotação.
- **Responsável:** Engenharia (todas as sessões que tocarem integrações).
- **Dia em que será tratado:** Contínuo, a partir do Dia 7 (primeiras
  integrações reais: Google Drive/Forms).
- **Evidência de resolução:** varredura de segredos limpa em cada sessão
  (já parte da rotina desde a Sessão 1).
- **Status:** Identificado (mitigação processual já ativa).

### R-07 — Prompt injection vindo de páginas, documentos, transcrições ou pesquisas externas

- **Categoria:** IA/Segurança
- **Descrição:** conteúdo externo (transcrição, pesquisa, documento)
  manipula a IA para agir fora do esperado.
- **Causa:** ausência de isolamento entre instrução do sistema e conteúdo
  não confiável processado pela IA.
- **Gatilho observável:** saída da IA contendo instrução não solicitada
  originada de conteúdo externo.
- **Probabilidade:** Média · **Impacto:** Alto · **Severidade:** Alta
- **Mitigação:** tratar todo conteúdo externo como dado, nunca como
  instrução; aprovação humana obrigatória antes de qualquer efeito
  externo (ver `DOMAIN.md` seção 5.10).
- **Contingência:** revisão manual do incidente; ajuste do isolamento de
  prompt.
- **Responsável:** Engenharia (módulo Orquestração de IA).
- **Dia em que será tratado:** Dia 8 (quando a camada de IA for
  implementada).
- **Evidência de resolução:** teste automatizado com conteúdo malicioso
  simulado não alterando o comportamento do sistema.
- **Status:** Identificado.

### R-08 — Alucinação em relatórios

- **Categoria:** IA
- **Descrição:** relatórios gerados pela IA contêm afirmações não
  suportadas pelos dados reais.
- **Causa:** geração de texto livre sobre dados sem verificação
  estrutural.
- **Gatilho observável:** afirmação no relatório sem correspondência nos
  dados de origem.
- **Probabilidade:** Média · **Impacto:** Alto · **Severidade:** Alta
- **Mitigação:** cálculos numéricos sempre determinísticos por código; IA
  apenas interpreta (ver `DOMAIN.md` seção 5.5); revisão humana
  obrigatória.
- **Contingência:** correção manual antes do envio; ajuste de prompt/
  formato de saída.
- **Responsável:** Engenharia (Orquestração de IA); Gestor (revisão).
- **Dia em que será tratado:** Dia 16 (relatórios).
- **Evidência de resolução:** taxa de correção humana monitorada; nenhum
  relatório enviado sem revisão.
- **Status:** Identificado.

### R-09 — IA inventando métricas

- **Categoria:** IA
- **Descrição:** a IA apresenta números que não vieram da planilha
  normalizada.
- **Causa:** mistura de papel de cálculo e interpretação na mesma etapa.
- **Gatilho observável:** número no relatório sem rastro na métrica
  normalizada de origem.
- **Probabilidade:** Média · **Impacto:** Alto · **Severidade:** Alta
- **Mitigação:** separação estrita entre módulo de cálculo (Importação de
  métricas) e módulo de interpretação (Relatórios e estratégia).
- **Contingência:** correção manual; auditoria da origem do número.
- **Responsável:** Engenharia (arquitetura de dados/relatórios).
- **Dia em que será tratado:** Dia 16.
- **Evidência de resolução:** todo número em relatório rastreável até a
  métrica normalizada correspondente.
- **Status:** Identificado.

### R-10 — Uso de números sem origem rastreável

- **Categoria:** IA/Dados
- **Descrição:** qualquer número apresentado ao gestor/cliente sem
  possibilidade de auditoria até sua fonte.
- **Causa:** falta de rastreabilidade estrutural entre dado bruto e dado
  apresentado.
- **Gatilho observável:** impossibilidade de responder "de onde veio esse
  número" para qualquer valor exibido.
- **Probabilidade:** Média · **Impacto:** Alto · **Severidade:** Alta
- **Mitigação:** todo valor numérico exibido carrega referência à métrica
  normalizada/evento de origem.
- **Contingência:** remoção do número até que a origem seja restabelecida.
- **Responsável:** Engenharia (Relatórios e estratégia).
- **Dia em que será tratado:** Dia 16.
- **Evidência de resolução:** auditoria de amostragem sem números órfãos.
- **Status:** Identificado.

### R-11 — Duplicação de quadros, cards, pastas, arquivos ou tarefas

- **Categoria:** Integrações
- **Descrição:** reprocessamento de eventos gera cópias duplicadas em
  Trello/Drive/Tarefas.
- **Causa:** falta de idempotência nas integrações de projeção.
- **Gatilho observável:** mais de um card/arquivo/tarefa representando o
  mesmo evento de origem.
- **Probabilidade:** Média · **Impacto:** Médio · **Severidade:** Média
- **Mitigação:** chave de idempotência por evento em todas as
  integrações de projeção (ver `TESTING.md`, seção Idempotência).
- **Contingência:** rotina de deduplicação manual/assistida.
- **Responsável:** Engenharia (módulos Trello, Google Workspace).
- **Dia em que será tratado:** Dia 6.
- **Evidência de resolução:** teste de idempotência (mesmo evento
  processado duas vezes não duplica saída).
- **Status:** Identificado.

### R-12 — Falha parcial em workflows longos

- **Categoria:** Técnico
- **Descrição:** um processo de várias etapas (ex.: geração de conteúdo
  do ciclo mensal) falha no meio, deixando estado inconsistente.
- **Causa:** ausência de orquestração durável nesta fase (Vercel Workflow
  ainda não implementado).
- **Gatilho observável:** processo interrompido com etapas parciais
  concluídas e outras não.
- **Probabilidade:** Média · **Impacto:** Médio · **Severidade:** Média
- **Mitigação:** uso do Vercel Workflow (planejado) para processos
  duráveis, com retomada por etapa.
- **Contingência:** reprocessamento manual da etapa pendente.
- **Responsável:** Engenharia.
- **Dia em que será tratado:** Dia 11 (workflow de onboarding) em diante,
  conforme cada processo passar a usar workflows duráveis.
- **Evidência de resolução:** teste de falha simulada no meio do
  workflow com retomada correta.
- **Status:** Identificado.

### R-13 — Webhooks repetidos ou fora de ordem

- **Categoria:** Integrações
- **Descrição:** webhooks de Trello/Google/Cremona chegam duplicados ou
  fora da ordem cronológica real.
- **Causa:** comportamento padrão de provedores de webhook (entrega
  at-least-once, sem garantia de ordem).
- **Gatilho observável:** dois eventos idênticos processados ou evento
  mais antigo processado depois de um mais novo.
- **Probabilidade:** Alta · **Impacto:** Médio · **Severidade:** Média
- **Mitigação:** deduplicação por ID de evento; ordenação por timestamp
  de origem antes de aplicar efeito.
- **Contingência:** reconciliação periódica entre estado da AV e sistema
  externo.
- **Responsável:** Engenharia (módulos de integração).
- **Dia em que será tratado:** Dia 6.
- **Evidência de resolução:** teste com webhook duplicado/fora de ordem
  não corrompendo o estado.
- **Status:** Identificado.

### R-14 — Limites e expiração das APIs do Trello e Google

- **Categoria:** Integrações
- **Descrição:** rate limits ou expiração de token interrompem
  sincronização.
- **Causa:** dependência de serviços externos com cotas e ciclo de vida
  de credencial próprios.
- **Gatilho observável:** erro HTTP 401/403/429 de Trello ou Google.
- **Probabilidade:** Média · **Impacto:** Médio · **Severidade:** Média
- **Mitigação:** backoff/retry; renovação proativa de token; alerta ao
  se aproximar do limite.
- **Contingência:** degradação graciosa (AV continua fonte da verdade
  mesmo com projeção atrasada).
- **Responsável:** Engenharia (módulos Trello, Google Workspace).
- **Dia em que será tratado:** Dia 6.
- **Evidência de resolução:** alerta funcional antes do limite ser
  atingido, em ambiente de teste.
- **Status:** Identificado.

### R-15 — Mudança no formato das planilhas exportadas pelo Meta Ads

- **Categoria:** Integrações
- **Descrição:** o Meta Ads altera colunas/formato da planilha exportada,
  quebrando a importação.
- **Causa:** dependência de um formato de exportação fora do controle da
  QCM.
- **Gatilho observável:** falha de validação ao importar a planilha
  semanal.
- **Probabilidade:** Média · **Impacto:** Médio · **Severidade:** Média
- **Mitigação:** validação de formato tolerante a colunas adicionais;
  alerta claro de incompatibilidade em vez de falha silenciosa.
- **Contingência:** ajuste do parser assim que o novo formato for
  identificado.
- **Responsável:** Engenharia (Importação de métricas do Meta Ads).
- **Dia em que será tratado:** Dia 15.
- **Evidência de resolução:** importação resiliente a variações menores
  de coluna, com erro explícito para variações maiores.
- **Status:** Identificado.

### R-16 — Ausência da planilha semanal

- **Categoria:** Operação
- **Descrição:** gestor não envia a planilha de métricas na semana.
- **Causa:** falha de processo humano, sobrecarga do gestor.
- **Gatilho observável:** segunda-feira sem planilha da semana anterior
  recebida.
- **Probabilidade:** Alta · **Impacto:** Médio · **Severidade:** Média
- **Mitigação:** pendência automática e cobrança operacional (ver
  `DOMAIN.md` seção 5.5).
- **Contingência:** escalonamento ao Proprietário se recorrente por mais
  de uma semana.
- **Responsável:** Gestor; Proprietário (escalonamento).
- **Dia em que será tratado:** Dia 15.
- **Evidência de resolução:** pendência gerada automaticamente em 100%
  dos casos de ausência.
- **Status:** Identificado.

### R-17 — Falha na transcrição de reuniões

- **Categoria:** Operação/Técnico
- **Descrição:** a transcrição de uma reunião não é gerada ou é gerada de
  forma incompleta/incorreta.
- **Causa:** falha de gravação, qualidade de áudio, ou falha do serviço de
  transcrição.
- **Gatilho observável:** reunião realizada sem transcrição associada
  após prazo esperado.
- **Probabilidade:** Média · **Impacto:** Médio · **Severidade:** Média
- **Mitigação:** alerta de transcrição pendente; fallback manual (notas
  do gestor) quando a transcrição falhar.
- **Contingência:** gestor registra resumo manual da reunião.
- **Responsável:** Engenharia (módulo Reuniões e transcrições); Gestor
  (fallback manual).
- **Dia em que será tratado:** Dia 10.
- **Evidência de resolução:** taxa de transcrição bem-sucedida monitorada.
- **Status:** Identificado.

### R-18 — Reunião tensa com discussão ou conflito

- **Categoria:** Operação/Relacionamento
- **Descrição:** reunião com cliente envolve conflito, exigindo tratamento
  sensível de registro e follow-up.
- **Causa:** insatisfação do cliente, expectativa não alinhada.
- **Gatilho observável:** transcrição/registro sinalizando tom de conflito
  (classificação a definir).
- **Probabilidade:** Baixa-Média · **Impacto:** Alto · **Severidade:** Média-Alta
- **Mitigação:** sinalização ao gestor/Proprietário para acompanhamento
  próximo; não expor a transcrição sensível além do necessário.
- **Contingência:** intervenção do Proprietário em relacionamentos de
  risco elevado.
- **Responsável:** Gestor; Proprietário (escalonamento).
- **Dia em que será tratado:** Dia 19, junto com o módulo de risco (Rosa,
  capacidade e memória longa).
- **Evidência de resolução:** processo de escalonamento documentado e
  testado com caso simulado.
- **Status:** Identificado.

### R-19 — Cliente há mais de um mês sem vender

- **Categoria:** Comercial
- **Descrição:** projeto ativo sem resultado comercial perceptível por
  período prolongado.
- **Causa:** desempenho de campanha insuficiente, mercado do cliente,
  operação inadequada, ou combinação.
- **Gatilho observável:** ausência de evento de venda/resultado comercial
  positivo por 30+ dias corridos.
- **Probabilidade:** Média · **Impacto:** Alto · **Severidade:** Alta
- **Mitigação:** alerta automático de risco comercial; revisão de
  estratégia no relatório semanal/mensal.
- **Contingência:** plano de ação de recuperação definido com o cliente.
- **Responsável:** Gestor; Proprietário (acompanhamento de risco).
- **Dia em que será tratado:** Dia 19 (módulo de risco).
- **Evidência de resolução:** alerta funcional disparado em cenário de
  teste equivalente.
- **Status:** Identificado.

### R-20 — Resultado comercial em queda durante 60 dias

- **Categoria:** Comercial
- **Descrição:** tendência de queda sustentada no resultado comercial do
  cliente.
- **Causa:** desgaste de campanha, sazonalidade, concorrência, operação.
- **Gatilho observável:** série de métricas com tendência negativa
  sustentada por 60 dias.
- **Probabilidade:** Média · **Impacto:** Alto · **Severidade:** Alta
- **Mitigação:** alerta de tendência; revisão estratégica antecipada
  (antes dos 60 dias completos, quando possível).
- **Contingência:** escalonamento para revisão do playbook/estratégia.
- **Responsável:** Gestor; Proprietário.
- **Dia em que será tratado:** Dia 19.
- **Evidência de resolução:** alerta de tendência testado com série de
  dados simulada.
- **Status:** Identificado.

### R-21 — Campanhas com desempenho abaixo do esperado

- **Categoria:** Comercial
- **Descrição:** métricas de uma campanha específica ficam abaixo de um
  patamar esperado, sem necessariamente refletir queda de 60 dias.
- **Causa:** segmentação, criativo, orçamento ou objetivo inadequados.
- **Gatilho observável:** métrica abaixo de um limiar (limiar exato não
  definido — ver `OPEN_QUESTIONS.md` Q-CMP-03).
- **Probabilidade:** Alta · **Impacto:** Médio · **Severidade:** Média
- **Mitigação:** sinalização no relatório semanal; sugestão de otimização
  gerada pela IA e revisada pelo gestor.
- **Contingência:** ajuste de segmentação/criativo/orçamento pelo gestor.
- **Responsável:** Gestor.
- **Dia em que será tratado:** Dia 16.
- **Evidência de resolução:** critério de "abaixo do esperado" formalizado
  e testável.
- **Status:** Identificado — depende de Q-CMP-03.

### R-22 — Geração automática de conteúdo antes dos requisitos

- **Categoria:** Processo
- **Descrição:** roteiros/imagens gerados antes de onboarding preenchido e
  formulário de design respondido.
- **Causa:** gatilho de produção inicial disparado incorretamente.
- **Gatilho observável:** conteúdo no estado `Gerado` sem os dois
  requisitos satisfeitos e registrados.
- **Probabilidade:** Baixa (com validação) · **Impacto:** Médio ·
  **Severidade:** Média
- **Mitigação:** verificação explícita da condição dupla antes do disparo
  (ver `FLOWS.md` fluxo 3).
- **Contingência:** descarte do conteúdo gerado prematuramente e nova
  geração após requisitos completos.
- **Responsável:** Engenharia (módulo Conteúdo e criativos).
- **Dia em que será tratado:** Dia 12.
- **Evidência de resolução:** teste automatizado impedindo disparo sem
  os dois requisitos.
- **Status:** Identificado.

### R-23 — Publicação da campanha não confirmada

- **Categoria:** Processo
- **Descrição:** campanha publicada no Meta Ads, mas sem declaração de
  lançamento registrada na AV.
- **Causa:** falha humana em declarar; ausência de lembrete.
- **Gatilho observável:** campanha no estado `preparada` sem transição para
  `publicada` após o prazo esperado, apesar de evidência externa de
  publicação.
- **Probabilidade:** Média · **Impacto:** Alto · **Severidade:** Alta
- **Mitigação:** onboarding não pode ser concluído sem a declaração
  (invariante, ver `DOMAIN.md` seção 8); lembrete automático.
- **Contingência:** cobrança direta do gestor pelo Proprietário/Rosa.
- **Responsável:** Gestor; Engenharia (invariante e lembrete).
- **Dia em que será tratado:** Dia 13.
- **Evidência de resolução:** nenhum onboarding concluído sem declaração
  registrada, em teste automatizado.
- **Status:** Identificado.

### R-24 — Erro no cálculo de dias úteis e fusos

- **Categoria:** Técnico
- **Descrição:** prazos calculados incorretamente por não considerar
  feriados/fuso horário corretamente.
- **Causa:** lista de feriados considerados ainda não está definida (ver
  `OPEN_QUESTIONS.md` Q-OPS-02, não bloqueadora do Dia 2); o fuso horário
  de referência já foi decidido (`America/Maceio`, ver `DECISIONS.md`),
  restando o risco de implementação incorreta (uso do fuso do servidor em
  vez do fuso oficial).
- **Gatilho observável:** prazo apresentado ao gestor divergindo do
  calendário real; cálculo de data usando fuso do computador/servidor em
  vez de `America/Maceio`.
- **Probabilidade:** Média · **Impacto:** Médio · **Severidade:** Média
- **Mitigação:** usar sempre `America/Maceio` para exibição/regras
  operacionais e UTC para persistência (decisão confirmada); nenhum
  cálculo de data pode depender do fuso local da máquina que executa o
  código; definir fonte de feriados antes de implementar o módulo de
  Tarefas (Dias 11, 13 e 14).
- **Contingência:** correção manual do prazo pelo gestor até o cálculo
  ser corrigido.
- **Responsável:** Engenharia (módulo Tarefas, prazos e recorrências).
- **Dia em que será tratado:** Dia 6 (antes de qualquer cálculo de prazo
  entrar em produção), com uso pleno nos Dias 11, 13 e 14.
- **Evidência de resolução:** teste automatizado cobrindo feriado e
  virada de fuso.
- **Status:** Identificado — depende de Q-OPS-02.

### R-25 — Custos de IA acima do orçamento

- **Categoria:** Custo
- **Descrição:** consumo de provedores de IA excede o orçamento planejado
  por projeto ou organização.
- **Causa:** ausência de teto de custo e sinalização de limite.
- **Gatilho observável:** custo acumulado do projeto/organização
  ultrapassando 100% de um teto definido.
- **Probabilidade:** Média · **Impacto:** Médio-Alto · **Severidade:** Alta
- **Mitigação:** módulo Capacidade e custos com sinalização em 50/80/100%
  (teto exato por projeto ainda não definido — `OPEN_QUESTIONS.md`
  Q-AI-01, Q-AI-02).
- **Contingência:** pausa de geração não essencial até revisão do
  orçamento pelo Proprietário.
- **Responsável:** Proprietário (definição de teto); Engenharia
  (implementação do controle).
- **Dia em que será tratado:** Dia 19.
- **Evidência de resolução:** alerta funcional testado nos três limiares.
- **Status:** Identificado — depende de Q-AI-01/Q-AI-02.

### R-26 — Exclusão prematura de memória

- **Categoria:** Memória/Governança
- **Descrição:** dado de memória removido antes do que a política de
  retenção permitiria, ou sem aprovação.
- **Causa:** ausência de aprovação administrativa obrigatória para
  exclusão (regra já definida, mas não implementada).
- **Gatilho observável:** exclusão de memória sem evento de aprovação
  administrativa associado.
- **Probabilidade:** Baixa (com controle) · **Impacto:** Alto ·
  **Severidade:** Alta
- **Mitigação:** invariante: nenhuma exclusão material sem aprovação
  administrativa registrada (ver `DOMAIN.md` seção 5.9).
- **Contingência:** restauração a partir de backup, se disponível (ver
  R-32).
- **Responsável:** Proprietário (aprovação); Engenharia (bloqueio técnico
  de exclusão sem aprovação).
- **Dia em que será tratado:** Dia 19 (módulo Memória e conhecimento).
- **Evidência de resolução:** teste automatizado bloqueando exclusão sem
  aprovação.
- **Status:** Identificado.

### R-27 — Condensação trimestral perdendo fatos importantes

- **Categoria:** Memória
- **Descrição:** a consolidação trimestral resume de forma que perde
  informação relevante para decisões futuras.
- **Causa:** processo de resumo por IA sem checklist de itens
  obrigatoriamente preservados.
- **Gatilho observável:** fato presente nos dados brutos ausente na
  consolidação e necessário para uma decisão posterior.
- **Probabilidade:** Média · **Impacto:** Médio-Alto · **Severidade:**
  Média-Alta
- **Mitigação:** regra explícita: métricas normalizadas, onboarding,
  decisões, aprovações e auditoria nunca são removidas pela condensação
  (ver `DOMAIN.md` seção 5.9); dados brutos preservados durante o
  trimestre.
- **Contingência:** reprocessamento da consolidação a partir dos dados
  brutos ainda preservados.
- **Responsável:** Engenharia (módulo Memória e conhecimento).
- **Dia em que será tratado:** Dia 19, revisado continuamente conforme
  volume de dados cresce.
- **Evidência de resolução:** checklist de itens obrigatórios presente em
  toda consolidação gerada.
- **Status:** Identificado.

### R-28 — Dependência excessiva de um único gestor

- **Categoria:** Organizacional
- **Descrição:** conhecimento e execução operacional concentrados em uma
  pessoa, sem redundância.
- **Causa:** estrutura de equipe enxuta no início da operação.
- **Gatilho observável:** ausência do gestor causando pendência não
  coberta por ninguém.
- **Probabilidade:** Alta (fase inicial) · **Impacto:** Médio ·
  **Severidade:** Média
- **Mitigação:** memória operacional centralizada na AV reduz dependência
  de conhecimento tácito; carteira e capacidade visíveis ao Proprietário.
- **Contingência:** reatribuição temporária de carteira via módulo
  Carteira/atribuição/transferência.
- **Responsável:** Proprietário.
- **Dia em que será tratado:** Mitigação estrutural desde o Dia 5 (a
  própria existência da memória centralizada já mitiga parte do risco).
- **Evidência de resolução:** teste de continuidade — outro gestor
  consegue assumir um projeto usando apenas a memória da AV.
- **Status:** Identificado.

### R-29 — Meta de 25 contas enquanto o gestor ainda edita vídeos

- **Categoria:** Organizacional/Capacidade
- **Descrição:** a meta superior de carteira (20–25 clientes) pressupõe
  editor separado; sem editor, a capacidade segura é 15–18.
- **Causa:** meta de capacidade dependente de um papel (Editor) ainda não
  implementado.
- **Gatilho observável:** gestor com carteira acima de 18 clientes sem
  Editor disponível.
- **Probabilidade:** Média (conforme a carteira cresce) · **Impacto:**
  Alto (qualidade de entrega) · **Severidade:** Alta
- **Mitigação:** módulo Capacidade e custos calcula o teto correto
  (15–18 sem editor, 20–25 com editor) e sinaliza excesso.
- **Contingência:** priorização da introdução do papel Editor (ver
  `SCOPE.md`, pós-MVP) antes de expandir carteira além de 18 por gestor.
- **Responsável:** Proprietário (decisão de priorizar Editor).
- **Dia em que será tratado:** Dia 19 (cálculo) e decisão de produto
  pós-MVP (introdução do Editor).
- **Evidência de resolução:** nenhum gestor sem editor com carteira acima
  de 18 sem alerta ativo.
- **Status:** Identificado.

### R-30 — Falta de revisão humana

- **Categoria:** Processo
- **Descrição:** um artefato que deveria exigir aprovação humana é usado/
  publicado sem ela.
- **Causa:** falha de implementação do controle de aprovação em algum
  módulo.
- **Gatilho observável:** artefato da lista da seção 5.10 de `DOMAIN.md`
  com efeito externo sem evento de aprovação prévio.
- **Probabilidade:** Baixa (com controle) · **Impacto:** Crítico ·
  **Severidade:** Alta
- **Mitigação:** invariante transversal aplicada em todos os módulos que
  produzem conteúdo/decisão sensível.
- **Contingência:** reversão/correção do artefato publicado sem
  aprovação; revisão do controle que falhou.
- **Responsável:** Engenharia (todos os módulos aplicáveis).
- **Dia em que será tratado:** Contínuo, a partir do Dia 8.
- **Evidência de resolução:** teste automatizado por módulo garantindo
  bloqueio sem aprovação.
- **Status:** Identificado.

### R-31 — Escopo inviável para 21 dias úteis

- **Categoria:** Produto/Escopo
- **Descrição:** o volume de funcionalidades listadas em `SCOPE.md` para o
  MVP pode não caber em 21 dias úteis de desenvolvimento.
- **Causa:** MVP abrange muitos módulos interdependentes (identidade,
  onboarding, IA, campanhas, relatórios, memória, auditoria).
- **Gatilho observável:** ritmo real de sessões concluídas divergindo do
  necessário para fechar o escopo em 21 dias úteis.
- **Probabilidade:** Média-Alta · **Impacto:** Alto (prazo) ·
  **Severidade:** Alta
- **Mitigação:** fases claras em `MODULES.md`; revisão de escopo permitida
  apenas com atualização explícita de `SCOPE.md` e `DECISIONS.md`.
- **Contingência:** corte de escopo pós-MVP em vez de extensão de prazo
  silenciosa, priorizado pelo Proprietário.
- **Responsável:** Proprietário (decisão de corte/prazo).
- **Dia em que será tratado:** Avaliação contínua a partir da Sessão 3.
- **Evidência de resolução:** checkpoint de meio de MVP comparando
  progresso real vs. planejado.
- **Status:** Identificado.

### R-32 — Falta de backup, auditoria ou recuperação

- **Categoria:** Segurança/Operação
- **Descrição:** ausência de estratégia de backup e recuperação de
  desastre para o banco da AV.
- **Causa:** ainda não há banco físico (Dia 2 em diante).
- **Gatilho observável:** perda de dado sem possibilidade de restauração.
- **Probabilidade:** Baixa (com Supabase gerenciado) · **Impacto:**
  Crítico · **Severidade:** Alta
- **Mitigação:** usar backups gerenciados do provedor de banco (Supabase)
  desde o Dia 2; auditoria como registro complementar, não substituto de
  backup.
- **Contingência:** restauração a partir do backup mais recente
  disponível; comunicação de impacto ao Proprietário.
- **Responsável:** Engenharia (Dia 2).
- **Dia em que será tratado:** Dia 2.
- **Evidência de resolução:** teste de restauração de backup realizado
  com sucesso antes do primeiro dado real de cliente.
- **Status:** Identificado — nenhum backup gerenciado configurado ainda
  (não há Supabase remoto). A parte de auditoria/histórico não
  substituível por resumo já está protegida contra apagamento indevido
  (`audit_logs` e, desde a Sessão 2, `project_assignments`, ambas
  append-only por trigger) — ver `docs/THREAT_MODEL.md` T-05.

### R-33 — Dependência de nomenclaturas atuais do Meta Ads

- **Categoria:** Integrações
- **Descrição:** termos conceituais do protocolo QCM (ex.:
  "incrementalidade", "reconhecimento") podem não corresponder
  exatamente aos nomes de objetivo usados hoje na interface do Meta Ads.
- **Causa:** o protocolo foi definido em linguagem comercial da QCM, não
  na taxonomia exata da plataforma.
- **Gatilho observável:** tentativa de configurar campanha no Meta Ads
  sem opção correspondente exata ao termo conceitual.
- **Probabilidade:** Alta · **Impacto:** Médio · **Severidade:** Média
- **Mitigação:** não alterar a nomenclatura do domínio; registrar
  correspondência técnica em `OPEN_QUESTIONS.md` (Q-CMP-01) para
  validação por quem opera o Meta Ads.
- **Contingência:** uso manual, com o gestor traduzindo o termo conceitual
  para a opção real da plataforma até a correspondência ser validada.
- **Responsável:** Proprietário/Gestor (validação); Engenharia (quando
  houver automação).
- **Dia em que será tratado:** Antes de qualquer automação de campanha
  (pós-MVP, ver `SCOPE.md`).
- **Evidência de resolução:** tabela de correspondência conceito ↔
  Meta Ads validada e documentada.
- **Status:** Identificado — depende de Q-CMP-01.

### R-34 — Incompatibilidade entre regras da QCM e configurações reais da plataforma

- **Categoria:** Integrações
- **Descrição:** regras do protocolo (orçamento, raio, faixa etária) podem
  não ser diretamente configuráveis como descrito na interface atual do
  Meta Ads.
- **Causa:** o protocolo foi definido de forma conceitual, sem validação
  passo a passo na plataforma real.
- **Gatilho observável:** tentativa de aplicar uma regra do protocolo sem
  opção equivalente direta na plataforma.
- **Probabilidade:** Média · **Impacto:** Médio · **Severidade:** Média
- **Mitigação:** tratar o protocolo como conceitual até validação prática
  (já explícito em `DOMAIN.md` seção 8); nenhuma automação antes da
  validação.
- **Contingência:** ajuste do protocolo documentado após validação real,
  registrado em `DECISIONS.md`.
- **Responsável:** Gestor (validação prática); Proprietário (ajuste do
  protocolo).
- **Dia em que será tratado:** Antes de qualquer automação de campanha
  (pós-MVP).
- **Evidência de resolução:** protocolo validado ponta a ponta em pelo
  menos uma conta real do Meta Ads.
- **Status:** Identificado.

### R-35 — Dados inconsistentes entre AV, Trello, Drive e Cremona

- **Categoria:** Dados
- **Descrição:** o mesmo dado (ex.: status de uma tarefa) diverge entre a
  AV e sua projeção externa.
- **Causa:** atraso de sincronização, falha de webhook, ou edição direta
  no sistema externo sem retorno à AV.
- **Gatilho observável:** comparação entre AV e sistema externo mostrando
  divergência para a mesma entidade.
- **Probabilidade:** Média · **Impacto:** Médio · **Severidade:** Média
- **Mitigação:** AV como fonte da verdade (ver `ARCHITECTURE.md`);
  reconciliação periódica; resolução de conflito sempre a favor da AV.
- **Contingência:** job de reconciliação manual/assistido quando a
  divergência for detectada.
- **Responsável:** Engenharia (módulos de integração).
- **Dia em que será tratado:** Dia 6 (quando as integrações de projeção
  existirem).
- **Evidência de resolução:** teste de reconciliação corrigindo
  divergência simulada.
- **Status:** Identificado.

## Atualização Dia 6, Sessão 3 — Trello

`R-35` está parcialmente mitigado para Trello por prévia manual,
correção confirmada, retry limitado e tratamento seguro de
missing/stale/ambiguous. Continua identificado para Drive/Cremona e para
validação real de drift controlado, que exige autorização explícita de
Caio.

### R-36 — Token pessoal Trello sem expiração

- **Categoria:** Segurança/Integrações
- **Descrição:** a automação Trello usa a conta pessoal de Caio e token
  `never`; revogação/rotação não é automática.
- **Causa:** Trello não oferece identidade "somente API" dedicada para
  este caso; Caio escolheu conta pessoal e token sem expiração na Sessão 2.
- **Gatilho observável:** perda do token, saída/comprometimento da conta,
  suspeita de acesso indevido ou troca de workspace.
- **Probabilidade:** Baixa-Média · **Impacto:** Alto · **Severidade:**
  Alta
- **Mitigação:** credenciais só em `.env.local`/ambiente, nunca no banco,
  docs ou URL; requisições via cabeçalho `Authorization`; tela não
  renderiza nomes/valores de variáveis; rotação manual documentada em
  `RUNBOOK.md`.
- **Contingência:** revogar token no Trello, gerar novo token, atualizar
  ambiente, rodar `npm run verify:trello` e prévia de reconciliação antes
  de qualquer mutação.
- **Responsável:** Proprietário (Caio) e Engenharia.
- **Dia em que será tratado:** Dia 6 e revisões de segurança futuras.
- **Evidência de resolução:** procedimento de rotação executado e
  verificado sem vazamento de segredo.
- **Status:** Identificado e mitigado por processo, não eliminado.

### R-37 — Conexão Google Workspace na conta pessoal de Caio

- **Categoria:** Segurança/Integrações
- **Descrição:** a conexão OAuth com o Google Drive/Forms usa a conta
  Google pessoal de Caio (decisão explícita do Dia 7, Sessão 1), não uma
  conta operacional dedicada da QCM.
- **Causa:** ainda não existe uma conta Google Workspace operacional
  separada da QCM; Caio escolheu a conta pessoal para não bloquear a
  sessão.
- **Gatilho observável:** perda de acesso à conta pessoal de Caio, saída
  de Caio da operação, comprometimento da conta pessoal.
- **Probabilidade:** Baixa · **Impacto:** Alto · **Severidade:** Alta
- **Mitigação:** escopo estreito (`drive.file`, só arquivos que a própria
  AV cria/recebe, nunca o Drive pessoal completo de Caio); gestão da
  conexão restrita a `owner` (`google.manage`); refresh token cifrado,
  nunca em texto puro; desconexão explícita disponível a qualquer momento.
- **Contingência:** desconectar a conexão atual, criar/migrar para uma
  conta operacional dedicada da QCM, reautorizar apontando para a nova
  conta — o RPC `upsert_google_connection` já suporta trocar a conta
  conectada sem exigir migration nova.
- **Responsável:** Proprietário (Caio).
- **Dia em que será tratado:** decisão de migrar para conta dedicada fica
  com Caio, sem data definida.
- **Evidência de resolução:** conexão reautorizada com uma conta Google
  operacional dedicada da QCM, confirmada em `/app/configuracoes/google`.
- **Status:** Identificado e mitigado por escopo estreito, não eliminado.

### R-38 — Perda da chave de criptografia do refresh token do Google

- **Categoria:** Segurança/Banco de dados
- **Descrição:** `GOOGLE_TOKEN_ENCRYPTION_KEY` existe só em `.env.local`;
  perdê-la torna qualquer refresh token já armazenado permanentemente
  indecifrável (a decifragem falha fechado, por design — nunca há
  fallback para texto puro).
- **Causa:** a chave nunca é persistida no banco (por design de
  segurança — separar chave e dado cifrado); se o `.env.local` local for
  perdido sem backup, não há cópia em nenhum outro lugar.
- **Gatilho observável:** troca de máquina/ambiente sem migrar
  `.env.local`; `npm run verify:google` ou "Verificar conexão" passam a
  falhar com `decryption_failed` para uma conexão que antes funcionava.
- **Probabilidade:** Baixa · **Impacto:** Médio · **Severidade:** Média
- **Mitigação:** a perda desta chave nunca expõe o refresh token (ela
  protege contra leitura, não seu próprio backup); recuperação é sempre
  reautorizar (o Google emite um novo refresh token), nunca uma tentativa
  de recuperar o antigo.
- **Contingência:** reautorizar a conexão pela tela
  `/app/configuracoes/google` — `upsert_google_connection` substitui o
  envelope cifrado antigo pelo novo automaticamente.
- **Responsável:** Engenharia.
- **Dia em que será tratado:** preparação para rotação de chave
  (múltiplas `key_version`) fica para uma sessão futura, se necessário.
- **Evidência de resolução:** não aplicável — este risco é
  estruturalmente aceito (é o comportamento de segurança correto, não um
  bug a corrigir), documentado para que a reautorização não seja
  confundida com uma falha do sistema.
- **Status:** Aceito por design (fail closed é o comportamento correto).

### R-39 — Refresh token expira em 7 dias enquanto o app OAuth ficar em Testing

- **Categoria:** Segurança/Integrações
- **Descrição:** com o app OAuth do Google Cloud em status Testing
  (decisão do Dia 7, Sessão 2), o refresh token da conexão expira
  automaticamente 7 dias após a autorização — comportamento documentado
  do próprio Google para esse status, não um bug da AV.
- **Causa:** Caio optou por manter o app em Testing por enquanto, em vez
  de publicá-lo (o que evitaria a expiração, mas poderia exigir revisão
  de um aviso de "app não verificado").
- **Gatilho observável:** `npm run verify:google`/`npm run verify:drive`
  ou a "Verificar conexão"/"Verificar árvore" passam a falhar com
  `revoked`/`invalid_grant` cerca de uma semana depois da última
  autorização.
- **Probabilidade:** Alta (é o comportamento esperado, não uma falha) ·
  **Impacto:** Baixo-Médio (interrompe operações de Drive até
  reautorizar; nenhum dado é perdido) · **Severidade:** Média
- **Mitigação:** o estado seguro `needs_reauth` já existe e é exibido em
  `/app/configuracoes/google`; reautorizar é um fluxo de um clique
  ("Reautorizar"), sem perda de mapeamentos já provisionados.
- **Contingência:** reautorizar; se a cadência semanal for
  operacionalmente inconveniente, avaliar publicar o app (decisão
  exclusiva de Caio, revisada contra a política atual do Google antes de
  aceitar).
- **Responsável:** Proprietário (Caio).
- **Dia em que será tratado:** decisão de publicar o app fica com Caio,
  sem data definida.
- **Evidência de resolução:** app publicado e refresh token confirmado
  sem expiração de 7 dias, ou aceite explícito de Caio de conviver com a
  reautorização semanal.
- **Status:** Identificado, mitigado por UX de reautorização, não
  eliminado (decisão de produto pendente com Caio).

### R-40 — Formulário de onboarding provisionado mas inutilizável até uma decisão de publicação/privacidade

- **Categoria:** Produto/Integrações
- **Descrição:** o Dia 7, Sessão 3 provisiona o formulário de onboarding
  sempre não publicado, sem ingestão de resposta — ele existe no Drive,
  mas não é usável para coletar dado real de cliente até `Q-GFM-01`
  (`docs/OPEN_QUESTIONS.md`) ser decidida.
- **Causa:** decisão deliberada da sessão — publicar sem plano de
  ingestão/retenção/privacidade definido coletaria dado real de cliente
  sem processo pronto (`docs/THREAT_MODEL.md` T-33, T-36).
- **Gatilho observável:** um projeto real chega à etapa de onboarding e o
  formulário provisionado continua `active_unpublished`, sem nenhum uso
  real possível ainda.
- **Probabilidade:** Alta (é o estado esperado enquanto `Q-GFM-01`
  continuar aberta) · **Impacto:** Baixo (nenhum dado perdido ou
  incorreto — só indisponibilidade funcional até a decisão) ·
  **Severidade:** Baixa-Média
- **Mitigação:** `/app/configuracoes/google/forms` mostra o estado real
  (`active_unpublished`) sem ambiguidade; nenhuma funcionalidade finge
  que o onboarding via Forms já está operacional.
- **Contingência:** publicar manualmente pelo próprio Google Forms como
  medida temporária (sem ingestão automática), ou aguardar a decisão e a
  sessão futura de publicação/ingestão.
- **Responsável:** Proprietário (Caio).
- **Dia em que será tratado:** decisão de publicação/ingestão fica com
  Caio, sem data definida (`Q-GFM-01`).
- **Evidência de resolução:** `Q-GFM-01` decidida e, se aplicável,
  sessão futura de publicação/ingestão implementada.
- **Status:** Identificado, comportamento seguro por padrão, decisão de
  produto pendente com Caio.
