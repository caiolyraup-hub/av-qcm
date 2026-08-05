# OPEN_QUESTIONS.md — Questões abertas e ambiguidades

> Nenhuma questão aqui foi decidida silenciosamente. Onde este documento
> propõe uma recomendação, ela é **preliminar** — vira decisão apenas
> quando movida para `DECISIONS.md` por quem tem autoridade para decidir.

---

### Q-ID-01 — O código do gestor será escolhido pelo proprietário ou gerado automaticamente?

- **Por que importa:** afeta o desenho do formulário de criação de gestor
  e se é preciso um gerador com verificação de unicidade.
- **Opções possíveis:** (a) escolha manual pelo Proprietário/Rosa com
  validação de unicidade; (b) geração automática sequencial; (c) geração
  automática com possibilidade de override manual.
- **Recomendação preliminar:** (c) — geração automática sequencial como
  padrão, com override manual disponível apenas para o Proprietário
  (Caio já tem `001` reservado manualmente).
- **Decisão necessária até:** Dia 2 (schema de gestor).
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** bloqueia a implementação do cadastro
  de gestor no Dia 2.
- **Status:** Aberta.

### Q-ID-02 — Como impedir reutilização de códigos de gestores desligados?

- **Por que importa:** a invariante de imutabilidade (ver `DOMAIN.md`
  seção 8) exige que um código nunca seja reatribuído a outra pessoa.
- **Opções possíveis:** (a) sequência estritamente crescente, nunca
  reaproveitando números liberados; (b) tabela de códigos "queimados" que
  nunca voltam ao pool disponível.
- **Recomendação preliminar:** (a) — mais simples de garantir
  estruturalmente, sem necessidade de tabela de exclusão.
- **Decisão necessária até:** Dia 2 (schema de gestor).
- **Quem deve decidir:** Engenharia, validado pelo Proprietário.
- **Impacto se não for decidida:** risco de reatribuição acidental de
  código (violação de invariante).
- **Status:** Aberta.

### Q-ID-03 — O código do projeto será aleatório ou sequencial?

- **Por que importa:** afeta previsibilidade, colisões e a percepção do
  cliente ao ver o próprio código (ex.: `04217`).
- **Opções possíveis:** (a) sequencial; (b) aleatório dentro da faixa de 5
  algarismos, com checagem de unicidade.
- **Recomendação preliminar:** sem recomendação — depende de preferência
  de produto (código sequencial expõe volume de projetos/clientes da QCM,
  o que pode ou não ser desejável).
- **Decisão necessária até:** Dia 2 (schema de projeto).
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** bloqueia a implementação do cadastro
  de projeto no Dia 2.
- **Status:** Aberta.

### Q-ORG-01 — Como separar gestor e operacional no início, quando podem ser a mesma pessoa?

- **Por que importa:** define se "Gestor" e "Operacional" são o mesmo
  papel no schema de permissões do MVP ou papéis distintos desde o início.
- **Opções possíveis:** (a) papel único no MVP, com separação formal
  adiada; (b) papéis distintos desde o início, mesmo com a mesma pessoa
  ocupando os dois.
- **Recomendação preliminar:** (a), conforme hipótese registrada em
  `DOMAIN.md` seção 3.1 — menor complexidade para o MVP.
- **Decisão necessária até:** Dia 2 (schema de papéis).
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** modelo de permissões do Dia 2 fica sem
  base clara para papéis internos.
- **Status:** Aberta.

### Q-EDT-01 — Em que momento o papel de Editor deve ser introduzido?

- **Por que importa:** afeta diretamente a capacidade segura de carteira
  por gestor (ver `RISKS.md` R-29) e o planejamento pós-MVP.
- **Opções possíveis:** (a) manter fora do MVP, avaliar após MVP
  estabilizado; (b) priorizar assim que a carteira média se aproximar de
  15–18 clientes por gestor.
- **Recomendação preliminar:** (b) — usar o indicador de capacidade
  (módulo 19 de `MODULES.md`) como gatilho objetivo de priorização, em
  vez de uma data fixa.
- **Decisão necessária até:** revisão de meio de MVP (ver `RISKS.md`
  R-31).
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** risco de sobrecarga do gestor único
  (`RISKS.md` R-29) sem plano de mitigação além do MVP.
- **Status:** Aberta.

### Q-ONB-01 — Quais campos tornam o onboarding "preenchido"?

- **Por que importa:** é pré-condição do gatilho de produção inicial
  (`DOMAIN.md` seção 5.2); sem definição de campo, o gatilho não pode ser
  implementado com segurança.
- **Opções possíveis:** (a) checklist fixo de campos obrigatórios; (b)
  checklist configurável por tipo de negócio (barbearia, salão etc.).
- **Recomendação preliminar:** (a) para o MVP, com evolução para (b)
  se a diversidade de tipos de negócio justificar.
- **Decisão necessária até:** Fase 2 (antes de implementar o módulo
  Onboarding).
- **Quem deve decidir:** Proprietário/Gestor (quem executa o onboarding
  hoje).
- **Impacto se não for decidida:** bloqueia a implementação do gatilho de
  produção inicial.
- **Status:** Aberta.

### Q-ONB-02 — Quais respostas tornam o formulário de design "completo"?

- **Por que importa:** mesma razão de Q-ONB-01, para a outra metade da
  condição dupla do gatilho.
- **Opções possíveis:** (a) todas as perguntas do Google Forms
  obrigatórias; (b) subconjunto mínimo obrigatório, demais opcionais.
- **Recomendação preliminar:** (a), por simplicidade, revisável após uso
  real do formulário.
- **Decisão necessária até:** Fase 2.
- **Quem deve decidir:** Proprietário/Gestor.
- **Impacto se não for decidida:** mesmo impacto de Q-ONB-01.
- **Status:** Aberta.

### Q-ONB-03 — Qual será a duração exata e configurável do onboarding?

- **Por que importa:** a referência de 10 dias úteis é declarada como
  "configurável", mas o mecanismo de configuração não está definido.
- **Opções possíveis:** (a) valor fixo por organização (um único
  parâmetro global); (b) configurável por projeto/tipo de cliente.
- **Recomendação preliminar:** (a) para o MVP — parâmetro único em
  Configurações operacionais (`MODULES.md` módulo 21).
- **Decisão necessária até:** Fase 1–2.
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** valor "10 dias úteis" fica hardcoded
  em vez de configurável, contrariando a intenção original.
- **Status:** Aberta.

### Q-MTG-01 — Como confirmar tecnicamente que uma reunião ocorreu no Google Meet?

- **Por que importa:** é a base do "contato semanal oficial" (`DOMAIN.md`
  seção 5.6) — sem confirmação técnica, depende de declaração manual, mais
  sujeita a erro/omissão.
- **Opções possíveis:** (a) integração com a API do Google
  Calendar/Meet para confirmar presença e duração; (b) confirmação manual
  do gestor, sem verificação técnica.
- **Recomendação preliminar:** (b) no MVP, por simplicidade; (a) como
  evolução se a confiabilidade da confirmação manual se mostrar
  insuficiente.
- **Decisão necessária até:** Fase 2–3 (módulo Reuniões e transcrições).
- **Quem deve decidir:** Proprietário/Engenharia.
- **Impacto se não for decidida:** contato semanal oficial fica sujeito a
  auto-declaração não verificada.
- **Status:** Aberta.

### Q-MEM-01 — A trava de 14 dias entre alterações de onboarding é obrigatória ou apenas uma proteção sugerida?

- **Por que importa:** muda se o sistema deve **bloquear** ou apenas
  **alertar** sobre alterações fora da janela.
- **Opções possíveis:** (a) bloqueio rígido; (b) alerta com possibilidade
  de override justificado; (c) descartar a regra.
- **Recomendação preliminar:** (b) — equilíbrio entre proteção e
  flexibilidade operacional real.
- **Decisão necessária até:** Fase 3 (módulo Memória e conhecimento).
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** regra permanece não implementável com
  segurança; risco de implementação incorreta (bloqueio indevido ou
  ausência total de proteção).
- **Status:** Aberta.

### Q-MEM-02 — Quais alterações no onboarding entram na trava de 14 dias?

- **Por que importa:** define o escopo exato da regra de Q-MEM-01 —
  todas as alterações ou apenas campos críticos.
- **Opções possíveis:** (a) qualquer alteração; (b) apenas campos
  estruturais (ex.: estratégia comercial, público-alvo); (c) lista
  explícita a ser definida.
- **Recomendação preliminar:** (b), evitando fricção em correções
  triviais (ex.: erro de digitação).
- **Decisão necessária até:** Fase 3.
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** mesmo impacto de Q-MEM-01.
- **Status:** Aberta.

### Q-MEM-03 — Quem pode aprovar exclusão ou condensação de memória que remova informação?

- **Por que importa:** a regra atual exige "aprovação administrativa" sem
  especificar se isso significa exclusivamente o Proprietário ou também
  outros papéis.
- **Opções possíveis:** (a) exclusivamente Proprietário; (b) Proprietário
  ou papel administrativo delegado.
- **Recomendação preliminar:** (a) para o MVP — menor superfície de
  risco, dado o caráter irreversível da ação.
- **Decisão necessária até:** Fase 3.
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** risco de exclusão prematura sem
  aprovação claramente delimitada (`RISKS.md` R-26).
- **Status:** Aberta.

### Q-INT-01 — Quais contas do Cremona poderão ser conectadas?

- **Por que importa:** define o escopo inicial da integração (módulo 10
  de `MODULES.md`), hoje fora do MVP.
- **Opções possíveis:** (a) nenhuma conta no MVP (adiado integralmente);
  (b) contas selecionadas manualmente pelo Proprietário desde já.
- **Recomendação preliminar:** (a), consistente com `SCOPE.md` (entrada
  de leads via Cremona como evolução posterior).
- **Decisão necessária até:** antes de priorizar o módulo 10 pós-MVP.
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** nenhum no MVP, dado que a integração já
  está fora de escopo.
- **Status:** Aberta — baixa urgência.

### Q-CMP-01 — Qual será a correspondência dos objetivos conceituais com a nomenclatura real do Meta Ads?

- **Por que importa:** termos como "incrementalidade" e "reconhecimento"
  usados no protocolo (`DOMAIN.md` seção 5.11) precisam de equivalente
  exato na plataforma para qualquer automação futura.
- **Opções possíveis:** (a) mapeamento validado manualmente por quem
  opera o Meta Ads hoje; (b) manter apenas como guia conceitual sem
  mapeamento formal enquanto a operação for manual.
- **Recomendação preliminar:** (b) enquanto a operação for manual (MVP);
  (a) obrigatório antes de qualquer automação (ver `RISKS.md` R-33).
- **Decisão necessária até:** antes de qualquer automação de campanha
  (pós-MVP).
- **Quem deve decidir:** Proprietário/Gestor com conhecimento direto do
  Meta Ads.
- **Impacto se não for decidida:** nenhuma automação de campanha pode ser
  implementada com segurança.
- **Status:** Aberta.

### Q-CMP-02 — Qual o orçamento mínimo que permite dois ou mais conjuntos?

- **Por que importa:** a regra atual ("quando o cliente possui orçamento
  suficiente") não define um limiar numérico.
- **Opções possíveis:** (a) limiar fixo em reais; (b) múltiplo do
  orçamento diário de um único conjunto (ex.: 2× o orçamento de um
  conjunto).
- **Recomendação preliminar:** (b), por escalar naturalmente com a
  estratégia escolhida.
- **Decisão necessária até:** antes de implementar o registro de
  campanhas com múltiplos conjuntos.
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** decisão de quantos conjuntos usar
  permanece inteiramente manual/subjetiva.
- **Status:** Aberta.

### Q-CMP-03 — Como será definido "campanha com desempenho abaixo do esperado"?

- **Por que importa:** é o gatilho do risco R-21 (`RISKS.md`) e de
  sugestões de otimização no relatório semanal.
- **Opções possíveis:** (a) limiar fixo por métrica (ex.: CPL acima de X);
  (b) comparação com a média histórica do próprio projeto; (c)
  comparação com benchmark do segmento (barbearia/salão).
- **Recomendação preliminar:** (b) para o MVP — não depende de dados
  externos de benchmark, que a QCM pode não ter ainda de forma
  confiável.
- **Decisão necessária até:** Fase 3 (módulo Relatórios e estratégia).
- **Quem deve decidir:** Proprietário/Gestor.
- **Impacto se não for decidida:** sugestões de otimização ficam sem
  critério objetivo de disparo.
- **Status:** Aberta.

### Q-OPS-01 — Qual o horário limite de segunda-feira para envio das métricas?

- **Por que importa:** define quando a pendência de planilha ausente deve
  ser gerada (`DOMAIN.md` seção 5.5).
- **Opções possíveis:** (a) início do dia útil (ex.: 9h); (b) fim do dia
  útil (ex.: 18h); (c) fim de segunda-feira (23h59).
- **Recomendação preliminar:** sem recomendação — depende de preferência
  operacional do Proprietário quanto à rigidez desejada.
- **Decisão necessária até:** Fase 3.
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** pendência de planilha não pode ser
  automatizada com precisão.
- **Status:** Aberta.

### Q-OPS-02 — Quais feriados serão considerados nos dias úteis?

- **Por que importa:** afeta todo cálculo de prazo (onboarding, ciclo
  mensal, planilha semanal) — ver `RISKS.md` R-24.
- **Opções possíveis:** (a) apenas feriados nacionais brasileiros; (b)
  feriados nacionais + estaduais/municipais relevantes à operação; (c)
  calendário totalmente configurável.
- **Recomendação preliminar:** (a) para o MVP, com fuso horário de
  referência `America/Sao_Paulo` (hipótese a confirmar).
- **Decisão necessária até:** Fase 1–2, antes de implementar cálculo de
  prazos.
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** cálculo de dias úteis não pode ser
  implementado corretamente (`RISKS.md` R-24).
- **Status:** Aberta.

### Q-OPS-03 — Como registrar que uma mensagem de bom-dia foi realmente enviada?

- **Por que importa:** hoje só a geração é automática; o envio é manual e
  sem confirmação técnica, o que limita a auditoria do fluxo 8
  (`FLOWS.md`).
- **Opções possíveis:** (a) botão de "marcar como enviada" no MVP,
  auto-declarado pelo gestor; (b) integração futura com o canal de envio
  (WhatsApp) para confirmação técnica.
- **Recomendação preliminar:** (a) para o MVP.
- **Decisão necessária até:** Fase 2 (módulo Notificações).
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** nenhum evento de auditoria confiável
  para o envio da mensagem diária.
- **Status:** Aberta.

### Q-AI-01 — Qual provedor fará cada tarefa de IA no MVP?

- **Por que importa:** a camada de Orquestração de IA precisa mapear
  tarefa → provedor (OpenAI vs. Anthropic) antes da implementação.
- **Opções possíveis:** (a) um único provedor padrão para tudo no MVP,
  com camada de abstração pronta para trocar; (b) mapeamento específico
  por tipo de tarefa desde o início.
- **Recomendação preliminar:** (a) — reduz decisões prematuras; a camada
  de abstração já torna a troca segura depois.
- **Decisão necessária até:** Fase 2 (antes de implementar Orquestração
  de IA).
- **Quem deve decidir:** Proprietário/Engenharia.
- **Impacto se não for decidida:** módulo de Orquestração de IA não pode
  ser configurado.
- **Status:** Aberta.

### Q-AI-02 — Qual será o teto de custo de IA por projeto?

- **Por que importa:** é a base do módulo Capacidade e custos e do
  alerta de 50/80/100% (`RISKS.md` R-25).
- **Opções possíveis:** (a) teto fixo por projeto; (b) teto proporcional
  ao valor do contrato do cliente; (c) teto global da organização, sem
  divisão por projeto.
- **Recomendação preliminar:** (a) para o MVP, por simplicidade de
  implementação e previsibilidade.
- **Decisão necessária até:** Fase 3.
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** alerta de limite de custo não pode ser
  implementado.
- **Status:** Aberta.

### Q-AI-03 — O que acontece quando uma geração atinge 50%, 80% ou 100% do limite de custo?

- **Por que importa:** define se o sistema apenas alerta ou também
  bloqueia geração ao atingir o teto.
- **Opções possíveis:** (a) 50/80% apenas alertam; 100% bloqueia novas
  gerações não essenciais até revisão; (b) todos os limiares apenas
  alertam, sem bloqueio automático.
- **Recomendação preliminar:** (a) — bloqueio automático apenas no teto
  máximo, preservando controle humano para decidir exceções.
- **Decisão necessária até:** Fase 3.
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** comportamento do sistema ao atingir o
  limite fica indefinido.
- **Status:** Aberta.

### Q-CNT-01 — Como o cliente aprovará materiais sem acesso à AV?

- **Por que importa:** clientes não têm login (regra fixa, ver
  `PRODUCT.md`), mas o fluxo de aprovação de conteúdo (`FLOWS.md` fluxo 4)
  depende de uma resposta externa registrável.
- **Opções possíveis:** (a) aprovação por mensagem no grupo externo,
  registrada manualmente pelo gestor na AV; (b) link de aprovação
  específico, sem necessidade de login completo (acesso de uso único).
- **Recomendação preliminar:** (a) para o MVP — mais simples e
  consistente com "clientes não têm acesso à AV"; (b) como evolução se o
  volume justificar.
- **Decisão necessária até:** Fase 2 (módulo Conteúdo e criativos).
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** aprovação externa permanece
  informal, sem registro estruturado.
- **Status:** Aberta.

### Q-CML-01 — Qual fonte indicará vendas e resultado comercial do cliente?

- **Por que importa:** é a base para detectar os riscos R-19 e R-20
  (`RISKS.md`) — "cliente sem vender" e "resultado em queda".
- **Opções possíveis:** (a) declaração manual do gestor/cliente; (b)
  integração futura com sistema comercial do cliente (fora do MVP); (c)
  proxy indireto via métricas de campanha (cliques, mensagens iniciadas).
- **Recomendação preliminar:** (a) combinado com (c) como proxy no MVP,
  já que a AV não tem acesso ao sistema comercial do cliente.
- **Decisão necessária até:** Fase 3 (módulo de risco).
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** riscos R-19/R-20 não podem ser
  detectados automaticamente, apenas relatados manualmente.
- **Status:** Aberta.

### Q-SEC-01 — Quais conversas internas Rosa pode visualizar e como isso será auditado?

- **Por que importa:** é a definição operacional do limite entre "acesso
  total legítimo" e "poder não auditado" (`RISKS.md` R-03).
- **Opções possíveis:** (a) Rosa vê todas as conversas corporativas
  registradas na AV, com toda visualização gerando evento de auditoria;
  (b) Rosa vê apenas metadados por padrão, com acesso ao conteúdo
  completo exigindo justificativa registrada.
- **Recomendação preliminar:** (a) — mais simples de implementar e já
  garante rastreabilidade via auditoria; (b) pode ser avaliado se a
  equipe crescer e a exposição se tornar sensível.
- **Decisão necessária até:** Dia 2 (schema de auditoria/permissões).
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** módulo Administração da Rosa não tem
  regra clara de auditoria para implementar.
- **Status:** Aberta.

### Q-SCP-01 — Como as fases de `MODULES.md` se traduzem em dias úteis específicos do MVP de 21 dias?

- **Por que importa:** sem essa tradução, não é possível monitorar se o
  MVP está no ritmo certo (ver `RISKS.md` R-31).
- **Opções possíveis:** (a) cronograma detalhado dia-a-dia criado em
  sessão própria antes da Fase 1; (b) acompanhamento apenas por fase, sem
  granularidade diária.
- **Recomendação preliminar:** (a) — necessário para um MVP com prazo
  declarado de 21 dias úteis.
- **Decisão necessária até:** antes do início da Fase 1 (Sessão 3 ou
  próxima sessão de planejamento).
- **Quem deve decidir:** Proprietário, com apoio de planejamento da
  engenharia.
- **Impacto se não for decidida:** risco de escopo inviável (R-31) sem
  visibilidade até o fim do prazo.
- **Status:** Aberta — alta urgência (recomenda-se tratar já na Sessão 3).
