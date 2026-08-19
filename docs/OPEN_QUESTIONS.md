# OPEN_QUESTIONS.md — Questões abertas e ambiguidades

> Nenhuma questão aqui foi decidida silenciosamente. Onde este documento
> propõe uma recomendação, ela é **preliminar** — vira decisão apenas
> quando movida para `DECISIONS.md` por quem tem autoridade para decidir.
>
> **Atualização da Sessão 3:** 13 questões foram resolvidas pelo Plano
> Mestre de Caio (ver `DECISIONS.md`). Cada uma preserva o registro
> histórico original (pergunta, opções, recomendação preliminar) e ganha
> um bloco **Resolução (Sessão 3)** com decisão, fonte, data, dia de
> implementação e impacto nos documentos. Nenhuma foi apagada.
>
> Questões ainda abertas recebem uma **Classificação**: `Bloqueia o Dia 2`
> · `Bloqueia um dia futuro` · `Não bloqueadora` · `Decisão configurável
pela Rosa` · `Validação de piloto`. Ao final desta sessão, **nenhuma
> questão de produto está classificada como bloqueadora do Dia 2**.

---

### Q-ID-01 — O código do gestor será escolhido pelo proprietário ou gerado automaticamente?

- **Resolução (Sessão 3):** gerado **automaticamente** pelo sistema, com
  `001` reservado permanentemente para Caio (override manual só nesse
  caso reservado).
  - **Fonte da decisão:** Plano Mestre de Caio.
  - **Data da consolidação:** 2026-08-05.
  - **Dia de implementação:** Dia 2 (schema de gestor).
  - **Impacto nos documentos:** `docs/DOMAIN.md` seção 5.1,
    `DATA_MODEL.md`, `DECISIONS.md`.
- **Por que importa:** afeta o desenho do formulário de criação de gestor
  e se é preciso um gerador com verificação de unicidade.
- **Opções possíveis (histórico):** (a) escolha manual pelo Proprietário/
  Rosa com validação de unicidade; (b) geração automática sequencial; (c)
  geração automática com possibilidade de override manual.
- **Recomendação preliminar (histórico):** (c) — a decisão final adotou a
  geração automática com `001` como exceção reservada, próxima da opção
  (c).
- **Status:** Resolvida (Sessão 3).

### Q-ID-02 — Como impedir reutilização de códigos de gestores desligados?

- **Resolução (Sessão 3):** código **nunca reutilizado**, mesmo após
  desligamento/mudança de função — permanece associado ao histórico.
  - **Fonte da decisão:** Plano Mestre de Caio.
  - **Data da consolidação:** 2026-08-05.
  - **Dia de implementação:** Dia 2.
  - **Impacto nos documentos:** `docs/DOMAIN.md` seção 5.1,
    `DATA_MODEL.md`.
- **Por que importa:** a invariante de imutabilidade exige que um código
  nunca seja reatribuído a outra pessoa.
- **Opções possíveis (histórico):** (a) sequência estritamente crescente;
  (b) tabela de códigos "queimados".
- **Recomendação preliminar (histórico):** (a) — coerente com a decisão
  final.
- **Status:** Resolvida (Sessão 3).

### Q-ID-03 — O código do projeto será aleatório ou sequencial?

- **Resolução (Sessão 3):** gerado **automaticamente** pelo sistema,
  dentro da faixa `00001`–`99999`, único, imutável, nunca reutilizado. O
  Plano Mestre não especificou sequencial vs. aleatório — essa escolha
  fica com a Engenharia no Dia 2 e **não bloqueia** o schema, pois as
  invariantes de unicidade/imutabilidade/não reutilização já estão
  decididas.
  - **Fonte da decisão:** Plano Mestre de Caio (faixa/unicidade/
    imutabilidade); mecanismo sequencial vs. aleatório fica com
    Engenharia.
  - **Data da consolidação:** 2026-08-05.
  - **Dia de implementação:** Dia 2.
  - **Impacto nos documentos:** `docs/DOMAIN.md` seção 5.1,
    `DATA_MODEL.md`.
- **Por que importa:** afeta previsibilidade, colisões e a percepção do
  cliente ao ver o próprio código.
- **Opções possíveis (histórico):** (a) sequencial; (b) aleatório dentro
  da faixa, com checagem de unicidade.
- **Recomendação preliminar (histórico):** sem recomendação prévia — a
  faixa e as invariantes foram decididas; o modo de geração dentro da
  faixa é detalhe de implementação do Dia 2.
- **Implementação (Dia 2, Sessão 1):** a Engenharia optou por (a)
  sequencial, via `sequence` do Postgres (`project_code_seq`,
  formatada com zero à esquerda) — mesmo mecanismo aplicado ao código de
  gestor. Ver `supabase/migrations/20260807000001_core_schema.sql` e
  `DATA_MODEL.md`, seção "Modelo físico".
- **Status:** Resolvida (Sessão 3) — quanto às invariantes; detalhe de
  implementação (sequencial, via sequence) escolhido e implementado no
  Dia 2, Sessão 1.

### Q-ORG-01 — Como separar gestor e operacional no início, quando podem ser a mesma pessoa?

- **Resolução (Sessão 3):** Proprietário, administrador, vendedor, gestor
  e operacional são papéis do sistema; um usuário pode acumular mais de
  um papel. O código de 3 algarismos identifica a pessoa, não cada papel.
  - **Fonte da decisão:** Plano Mestre de Caio.
  - **Data da consolidação:** 2026-08-05.
  - **Dia de implementação:** Dia 3 (papéis/Rosa).
  - **Impacto nos documentos:** `docs/DOMAIN.md` seção 3.1,
    `DECISIONS.md`.
- **Por que importa:** define se "Gestor" e "Operacional" são o mesmo
  papel no schema de permissões do MVP.
- **Opções possíveis (histórico):** (a) papel único no MVP; (b) papéis
  distintos desde o início.
- **Recomendação preliminar (histórico):** (a) — coerente com a decisão
  final (papéis acumuláveis por um único usuário).
- **Status:** Resolvida (Sessão 3).

### Q-EDT-01 — Em que momento o papel de Editor deve ser introduzido?

- **Por que importa:** afeta diretamente a capacidade segura de carteira
  por gestor (ver `RISKS.md` R-29) e o planejamento pós-MVP.
- **Opções possíveis:** (a) manter fora do MVP, avaliar após MVP
  estabilizado; (b) priorizar assim que a carteira média se aproximar de
  15–18 clientes por gestor.
- **Recomendação preliminar:** (b) — usar o indicador de capacidade
  (módulo 19 de `MODULES.md`) como gatilho objetivo de priorização, em
  vez de uma data fixa.
- **Decisão necessária até:** revisão de meio de MVP (Dia 10–11), antes
  do Dia 19 (Rosa, capacidade e memória longa).
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** risco de sobrecarga do gestor único
  (`RISKS.md` R-29) sem plano de mitigação além do MVP.
- **Classificação:** Bloqueia um dia futuro (decisão de produto pós-MVP,
  informada pelo Dia 19).
- **Status:** Aberta.

### Q-ONB-01 — Quais campos tornam o onboarding "preenchido"?

- **Resolução (Sessão 3):** contrato de 26 campos definido em
  `DATA_MODEL.md` (seção "Contratos conceituais de completude"), com
  estados explícitos (`Não informado`, `Não se aplica`, `Aguardando
cliente`, `Aguardando validação`) e proibição de usar "não informado"
  para liberar produção em campos essenciais.
  - **Fonte da decisão:** Plano Mestre de Caio.
  - **Data da consolidação:** 2026-08-05.
  - **Dia de implementação:** Dia 11 (workflow de onboarding); usado no
    gatilho do Dia 12.
  - **Impacto nos documentos:** `DATA_MODEL.md`, `docs/DOMAIN.md` seção
    5.2.
- **Por que importa:** é pré-condição do gatilho de produção inicial.
- **Opções possíveis (histórico):** (a) checklist fixo; (b) checklist
  configurável por tipo de negócio.
- **Recomendação preliminar (histórico):** (a) — coerente com o contrato
  fixo de 26 campos definido.
- **Status:** Resolvida (Sessão 3).

### Q-ONB-02 — Quais respostas tornam o formulário de design "completo"?

- **Resolução (Sessão 3):** contrato de 17 campos definido em
  `DATA_MODEL.md`, com a mesma lógica de estados explícitos de Q-ONB-01.
  - **Fonte da decisão:** Plano Mestre de Caio.
  - **Data da consolidação:** 2026-08-05.
  - **Dia de implementação:** Dia 11–12.
  - **Impacto nos documentos:** `DATA_MODEL.md`, `docs/DOMAIN.md` seção
    5.2.
- **Por que importa:** mesma razão de Q-ONB-01, para a outra metade da
  condição dupla do gatilho.
- **Opções possíveis (histórico):** (a) todas as perguntas obrigatórias;
  (b) subconjunto mínimo obrigatório.
- **Recomendação preliminar (histórico):** (a) — coerente com o contrato
  fixo de 17 campos definido.
- **Status:** Resolvida (Sessão 3).

### Q-ONB-03 — Qual será a duração exata e configurável do onboarding?

- **Resolução (Sessão 3):** referência de 10 dias úteis, **configurável
  pela Rosa** (não um parâmetro fixo de organização inacessível).
  - **Fonte da decisão:** Plano Mestre de Caio.
  - **Data da consolidação:** 2026-08-05.
  - **Dia de implementação:** Dia 2 (Configurações operacionais) e Dia 11
    (uso no onboarding).
  - **Impacto nos documentos:** `docs/DOMAIN.md` seção 11.
- **Por que importa:** a referência de 10 dias úteis precisava de um
  mecanismo de configuração definido.
- **Opções possíveis (histórico):** (a) valor fixo por organização; (b)
  configurável por projeto/tipo de cliente.
- **Recomendação preliminar (histórico):** (a) — a decisão final é mais
  próxima de um valor único, mas ajustável pela Rosa (não hardcoded).
- **Status:** Resolvida (Sessão 3).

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
- **Decisão necessária até:** Dia 10 (Documentos e reuniões), validado no
  Dia 14.
- **Quem deve decidir:** Proprietário/Engenharia.
- **Impacto se não for decidida:** contato semanal oficial fica sujeito a
  auto-declaração não verificada.
- **Classificação:** Bloqueia um dia futuro (Dia 10).
- **Status:** Aberta.

### Q-MEM-01 — A trava de 14 dias entre alterações de onboarding é obrigatória ou apenas uma proteção sugerida?

- **Por que importa:** muda se o sistema deve **bloquear** ou apenas
  **alertar** sobre alterações fora da janela.
- **Opções possíveis:** (a) bloqueio rígido; (b) alerta com possibilidade
  de override justificado; (c) descartar a regra.
- **Recomendação preliminar:** (b) — equilíbrio entre proteção e
  flexibilidade operacional real.
- **Decisão necessária até:** Dia 19 (módulo Memória e conhecimento).
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** regra permanece não implementável com
  segurança; risco de implementação incorreta (bloqueio indevido ou
  ausência total de proteção).
- **Classificação:** Bloqueia um dia futuro (Dia 19).
- **Status:** Aberta.

### Q-MEM-02 — Quais alterações no onboarding entram na trava de 14 dias?

- **Por que importa:** define o escopo exato da regra de Q-MEM-01 —
  todas as alterações ou apenas campos críticos.
- **Opções possíveis:** (a) qualquer alteração; (b) apenas campos
  estruturais (ex.: estratégia comercial, público-alvo); (c) lista
  explícita a ser definida.
- **Recomendação preliminar:** (b), evitando fricção em correções
  triviais (ex.: erro de digitação).
- **Decisão necessária até:** Dia 19.
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** mesmo impacto de Q-MEM-01.
- **Classificação:** Bloqueia um dia futuro (Dia 19).
- **Status:** Aberta.

### Q-MEM-03 — Quem pode aprovar exclusão ou condensação de memória que remova informação?

- **Por que importa:** a regra atual exige "aprovação administrativa" sem
  especificar se isso significa exclusivamente o Proprietário ou também
  outros papéis.
- **Opções possíveis:** (a) exclusivamente Proprietário; (b) Proprietário
  ou papel administrativo delegado.
- **Recomendação preliminar:** (a) para o MVP — menor superfície de
  risco, dado o caráter irreversível da ação.
- **Decisão necessária até:** Dia 19.
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** risco de exclusão prematura sem
  aprovação claramente delimitada (`RISKS.md` R-26).
- **Classificação:** Bloqueia um dia futuro (Dia 19).
- **Status:** Aberta.

### Q-INT-01 — Para qual conta/endpoint do Cremona a AV encaminha os leads recebidos por webhook?

> **Reformulada na Sessão 3.** A pergunta original ("quais contas do
> Cremona poderão ser conectadas [para leitura]") mudou de sentido: o
> fluxo decidido é `Landing Page → webhook da AV → validação e
armazenamento → encaminhamento ao Cremona` (AV → Cremona, não
> Cremona → AV) — ver `docs/SCOPE.md` e `MODULES.md` módulo 10.

- **Por que importa:** define a configuração de destino do encaminhamento
  ao Cremona.
- **Opções possíveis:** (a) endpoint único fixo por organização; (b)
  endpoint configurável por landing page/campanha de origem.
- **Recomendação preliminar:** (a) para o MVP, por simplicidade.
- **Decisão necessária até:** Dia 5 (dia proposto para o módulo Cremona).
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** módulo Cremona não pode encaminhar
  leads com destino definido.
- **Classificação:** Bloqueia um dia futuro (Dia 5).
- **Status:** Aberta.

### Q-CMP-01 — Qual será a correspondência dos objetivos conceituais com a nomenclatura real do Meta Ads?

- **Por que importa:** termos como "incrementalidade" e "reconhecimento"
  usados no protocolo (`DOMAIN.md` seção 5.11) precisam de equivalente
  exato na plataforma para qualquer automação futura.
- **Opções possíveis:** (a) mapeamento validado manualmente por quem
  opera o Meta Ads hoje; (b) manter apenas como guia conceitual sem
  mapeamento formal enquanto a operação for manual.
- **Recomendação preliminar:** (b) enquanto a operação for manual (MVP);
  (a) obrigatório antes de qualquer automação (ver `RISKS.md` R-33).
- **Decisão necessária até:** Dia 17 (Protocolo das campanhas); mapeamento
  formal obrigatório apenas antes de automação pós-MVP.
- **Quem deve decidir:** Proprietário/Gestor com conhecimento direto do
  Meta Ads.
- **Impacto se não for decidida:** nenhuma automação de campanha pode ser
  implementada com segurança.
- **Classificação:** Bloqueia um dia futuro (Dia 17 para o registro
  conceitual; pós-MVP para automação).
- **Status:** Aberta.

### Q-CMP-02 — Qual o orçamento mínimo que permite dois ou mais conjuntos?

- **Por que importa:** a regra atual ("quando o cliente possui orçamento
  suficiente") não define um limiar numérico.
- **Opções possíveis:** (a) limiar fixo em reais; (b) múltiplo do
  orçamento diário de um único conjunto (ex.: 2× o orçamento de um
  conjunto).
- **Recomendação preliminar:** (b), por escalar naturalmente com a
  estratégia escolhida.
- **Decisão necessária até:** Dia 17.
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** decisão de quantos conjuntos usar
  permanece inteiramente manual/subjetiva.
- **Classificação:** Bloqueia um dia futuro (Dia 17).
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
- **Decisão necessária até:** Dia 16 (Relatórios e estratégia).
- **Quem deve decidir:** Proprietário/Gestor.
- **Impacto se não for decidida:** sugestões de otimização ficam sem
  critério objetivo de disparo.
- **Classificação:** Bloqueia um dia futuro (Dia 16).
- **Status:** Aberta.

### Q-OPS-01 — Qual o horário limite de segunda-feira para envio das métricas?

- **Resolução (Sessão 3):** prazo inicial de referência **12h de
  segunda-feira** (`America/Maceio`), **configurável**.
  - **Fonte da decisão:** Plano Mestre de Caio.
  - **Data da consolidação:** 2026-08-05.
  - **Dia de implementação:** Dia 15 (Planilha e métricas).
  - **Impacto nos documentos:** `docs/DOMAIN.md` seção 11.
- **Por que importa:** define quando a pendência de planilha ausente deve
  ser gerada.
- **Opções possíveis (histórico):** (a) início do dia útil; (b) fim do
  dia útil; (c) fim de segunda-feira.
- **Recomendação preliminar (histórico):** sem recomendação prévia — a
  decisão final (12h) está entre as opções (a) e (b).
- **Status:** Resolvida (Sessão 3).

### Q-OPS-02 — Quais feriados serão considerados nos dias úteis?

> **Resolução parcial (Sessão 3):** o **fuso horário** de referência foi
> decidido (`America/Maceio`, ver `DECISIONS.md` e `docs/DOMAIN.md` seção 11) — removida a hipótese `America/Sao_Paulo`. A **lista de feriados**
> em si permanece em aberto.

- **Por que importa:** afeta todo cálculo de prazo (onboarding, ciclo
  mensal, planilha semanal) — ver `RISKS.md` R-24.
- **Opções possíveis:** (a) apenas feriados nacionais brasileiros; (b)
  feriados nacionais + estaduais/municipais relevantes à operação; (c)
  calendário totalmente configurável.
- **Recomendação preliminar:** (a) para o MVP.
- **Decisão necessária até:** Dia 6, antes de qualquer cálculo de prazo
  entrar em produção; uso pleno nos Dias 11, 13 e 14.
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** cálculo de dias úteis não pode ser
  implementado corretamente (`RISKS.md` R-24).
- **Classificação:** Bloqueia um dia futuro (Dia 6) — não bloqueia o
  Dia 2.
- **Status:** Aberta (quanto à lista de feriados); fuso resolvido.

### Q-OPS-03 — Como registrar que uma mensagem de bom-dia foi realmente enviada?

- **Por que importa:** hoje só a geração é automática; o envio é manual e
  sem confirmação técnica, o que limita a auditoria do fluxo 8
  (`FLOWS.md`).
- **Opções possíveis:** (a) botão de "marcar como enviada" no MVP,
  auto-declarado pelo gestor; (b) integração futura com o canal de envio
  (WhatsApp) para confirmação técnica.
- **Recomendação preliminar:** (a) para o MVP.
- **Decisão necessária até:** Dia 14 (módulo Notificações).
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** nenhum evento de auditoria confiável
  para o envio da mensagem diária.
- **Classificação:** Bloqueia um dia futuro (Dia 14).
- **Status:** Aberta.

### Q-AI-01 — Qual provedor fará cada tarefa de IA no MVP?

- **Por que importa:** a camada de Orquestração de IA precisa mapear
  tarefa → provedor (OpenAI vs. Anthropic) antes da implementação.
- **Opções possíveis:** (a) um único provedor padrão para tudo no MVP,
  com camada de abstração pronta para trocar; (b) mapeamento específico
  por tipo de tarefa desde o início.
- **Recomendação preliminar:** (a) — reduz decisões prematuras; a camada
  de abstração já torna a troca segura depois.
- **Decisão necessária até:** Dia 8 (Infraestrutura de IA).
- **Quem deve decidir:** Proprietário/Engenharia.
- **Impacto se não for decidida:** módulo de Orquestração de IA não pode
  ser configurado.
- **Classificação:** Bloqueia um dia futuro (Dia 8).
- **Status:** Aberta.

### Q-AI-02 — Qual será o teto de custo de IA por projeto?

- **Por que importa:** é a base do módulo Capacidade e custos e do
  alerta de 50/80/100% (`RISKS.md` R-25).
- **Opções possíveis:** (a) teto fixo por projeto; (b) teto proporcional
  ao valor do contrato do cliente; (c) teto global da organização, sem
  divisão por projeto.
- **Recomendação preliminar:** (a) para o MVP, por simplicidade de
  implementação e previsibilidade.
- **Decisão necessária até:** Dia 19.
- **Quem deve decidir:** Proprietário (valor configurável pela Rosa uma
  vez implementado).
- **Impacto se não for decidida:** alerta de limite de custo não pode ser
  implementado.
- **Classificação:** Decisão configurável pela Rosa (valor inicial ainda
  a definir; Bloqueia o Dia 19 até lá).
- **Status:** Aberta.

### Q-AI-03 — O que acontece quando uma geração atinge 50%, 80% ou 100% do limite de custo?

- **Por que importa:** define se o sistema apenas alerta ou também
  bloqueia geração ao atingir o teto.
- **Opções possíveis:** (a) 50/80% apenas alertam; 100% bloqueia novas
  gerações não essenciais até revisão; (b) todos os limiares apenas
  alertam, sem bloqueio automático.
- **Recomendação preliminar:** (a) — bloqueio automático apenas no teto
  máximo, preservando controle humano para decidir exceções.
- **Decisão necessária até:** Dia 19.
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** comportamento do sistema ao atingir o
  limite fica indefinido.
- **Classificação:** Bloqueia um dia futuro (Dia 19).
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
- **Decisão necessária até:** Dia 18 (Conteúdo, imagem e aprovação).
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** aprovação externa permanece
  informal, sem registro estruturado.
- **Classificação:** Bloqueia um dia futuro (Dia 18).
- **Status:** Aberta.

### Q-CML-01 — Qual fonte indicará vendas e resultado comercial do cliente?

- **Por que importa:** é a base para detectar os riscos R-19 e R-20
  (`RISKS.md`) — "cliente sem vender" e "resultado em queda".
- **Opções possíveis:** (a) declaração manual do gestor/cliente; (b)
  integração futura com sistema comercial do cliente (fora do MVP); (c)
  proxy indireto via métricas de campanha (cliques, mensagens iniciadas).
- **Recomendação preliminar:** (a) combinado com (c) como proxy no MVP,
  já que a AV não tem acesso ao sistema comercial do cliente.
- **Decisão necessária até:** Dia 19 (módulo de risco).
- **Quem deve decidir:** Proprietário.
- **Impacto se não for decidida:** riscos R-19/R-20 não podem ser
  detectados automaticamente, apenas relatados manualmente.
- **Classificação:** Bloqueia um dia futuro (Dia 19).
- **Status:** Aberta.

### Q-SEC-01 — Quais conversas internas Rosa pode visualizar e como isso será auditado?

- **Resolução (Sessão 3):** Rosa vê todas as conversas corporativas
  realizadas dentro da AV; a interface informa que essas conversas são
  registros corporativos; funcionários podem arquivar, não apagar
  definitivamente; toda ação administrativa sensível registra ator,
  assistente utilizada, data/hora, tipo, objeto afetado, projeto/usuário
  relacionado, valor anterior/novo, resultado, ID de correlação e
  justificativa quando exigir exceção; abertura/exportação de conversas
  pela Rosa é auditável; log de auditoria não pode ser apagado pela
  interface operacional comum.
  - **Fonte da decisão:** Plano Mestre de Caio.
  - **Data da consolidação:** 2026-08-05.
  - **Dia de implementação:** Dia 2 (fundamentos de auditoria) e Dia 3
    (Rosa/papéis); detalhes de RLS nos Dias 2–3.
  - **Impacto nos documentos:** `docs/DOMAIN.md` seção 5.12,
    `DATA_MODEL.md`, `DECISIONS.md`.
- **Por que importa:** é a definição operacional do limite entre "acesso
  total legítimo" e "poder não auditado" (`RISKS.md` R-03).
- **Opções possíveis (histórico):** (a) Rosa vê todas as conversas
  corporativas, com toda visualização gerando evento de auditoria; (b)
  Rosa vê apenas metadados por padrão.
- **Recomendação preliminar (histórico):** (a) — coerente com a decisão
  final.
- **Status:** Resolvida (Sessão 3).

### Q-SCP-01 — Como as fases de `MODULES.md` se traduzem em dias úteis específicos do MVP de 21 dias?

- **Resolução (Sessão 3):** cronograma oficial de 21 dias úteis (3
  sessões por dia, 63 sessões totais) definido no Plano Mestre; cada
  módulo/risco/requisito passou a apontar dia principal, dependências e
  dia de validação final.
  - **Fonte da decisão:** Plano Mestre de Caio.
  - **Data da consolidação:** 2026-08-05.
  - **Dia de implementação:** Aplicado retroativamente a toda a
    documentação nesta sessão.
  - **Impacto nos documentos:** `docs/MODULES.md`, `docs/TRACEABILITY.md`,
    `docs/RISKS.md`, `TASKS.md`, `PRODUCT.md`, `DECISIONS.md`.
- **Por que importa:** sem essa tradução, não era possível monitorar se o
  MVP estava no ritmo certo (ver `RISKS.md` R-31).
- **Opções possíveis (histórico):** (a) cronograma detalhado dia-a-dia;
  (b) acompanhamento apenas por fase.
- **Recomendação preliminar (histórico):** (a) — exatamente o que foi
  decidido.
- **Status:** Resolvida (Sessão 3).

### Q-SEC-02 — Como deve funcionar um fluxo completo de transferência de propriedade (owner)?

- **Por que importa:** o Dia 5, Sessão 2 adicionou invariantes de banco
  que impedem a organização de ficar com zero proprietários e impedem um
  administrador (não-owner) de conceder/remover o papel `owner`
  (`docs/RLS.md` seção 12.4) — mas isso é só uma trava mínima de
  segurança, não um fluxo de produto. Hoje, a única forma de um segundo
  proprietário existir é outro `owner` conceder o papel diretamente via
  `user_roles`; não há UI, confirmação, nem um passo explícito de "abrir
  mão da propriedade" com segurança (ex.: exigir que já exista outro
  owner antes de permitir a remoção do primeiro).
- **Opções possíveis:** (a) regra mínima já implementada — qualquer owner
  pode conceder/remover outro owner livremente, desde que sempre sobre
  pelo menos um; (b) exigir um segundo fator/confirmação explícita para
  ceder a propriedade principal; (c) um fluxo dedicado de "transferência",
  com um estado transitório (dois owners) obrigatório antes de o
  primeiro poder sair.
- **Recomendação preliminar:** (a) para o MVP — é o que já está
  implementado como invariante mínima; (c) se o produto precisar de mais
  cerimônia em torno dessa ação no futuro.
- **Decisão necessária até:** antes de qualquer tela de gestão de papéis
  em produção permitir remover o papel `owner` de alguém.
- **Quem deve decidir:** Proprietário (Caio).
- **Impacto se não for decidida:** a regra mínima (a) permanece o único
  comportamento — seguro contra zero-owner, mas sem nenhuma cerimônia de
  produto em torno de uma ação tão sensível.
- **Classificação:** Não bloqueadora (a invariante de segurança mínima já
  está implementada; isso é sobre a experiência de produto ao redor
  dela).
- **Status:** Aberta.

### Q-PRJ-01 — Como o cadastro deve lidar com um segundo projeto para uma empresa/decisor já existente?

- **Por que importa:** o Dia 5, Sessão 3 implementou `public.
create_client_project` cobrindo apenas o fluxo "novo cliente" (empresa +
  decisor + projeto, tudo criado junto — Fluxo 1 de `docs/FLOWS.md`).
  Não existe ainda um caminho para criar um segundo projeto associado a
  uma `companies`/`decision_makers` já cadastrada (ex.: o mesmo cliente
  contratando um segundo serviço) — a interface de `/app/clientes/novo`
  não oferece "buscar empresa existente" e o RPC não aceita
  `company_id`/`decision_maker_id` como entrada.
- **Opções possíveis:** (a) estender `create_client_project` com
  parâmetros opcionais `p_company_id`/`p_decision_maker_id`, validando
  que pertencem à organização do chamador antes de reutilizá-los; (b) um
  RPC/fluxo separado "novo projeto para cliente existente", com sua
  própria tela de busca; (c) manter apenas cadastro novo até haver
  demanda real de um segundo projeto por cliente.
- **Recomendação preliminar:** (c) para este MVP — implementar (a) ou (b)
  sem um caso real para validar a UX de busca/desambiguação arriscaria
  construir a interface errada. Reavaliar quando um cliente real precisar
  de um segundo projeto.
- **Decisão necessária até:** quando houver um cliente real precisando de
  um segundo projeto.
- **Quem deve decidir:** Proprietário (Caio), com base num caso real.
- **Impacto se não for decidida:** cada novo projeto exige recadastrar a
  empresa/decisor (dado duplicado em `companies`/`decision_makers`) até
  esta decisão ser tomada.
- **Classificação:** Não bloqueadora.
- **Status:** Aberta.

### Q-TRL-01 — Qual política usar para o prazo de uma tarefa sem horário definido ao projetar no Trello?

- **Por que importa:** o Dia 6, Sessão 2 implementou
  `computeCardDueIso`/`TRELLO_DATE_ONLY_DUE_POLICY`
  (`docs/TRELLO_INTEGRATION.md` seção 8.4) para tarefas com `due_date` mas
  sem `due_time`. O código nunca inventa um horário — enquanto esta
  decisão não for tomada, nenhuma tarefa só-com-data recebe prazo no
  Trello (comportamento seguro por padrão, não um bloqueio funcional).
- **Opções possíveis:** (a) `end_of_day` — 23:59 em `America/Maceio`; (b)
  `fixed_hour` — um horário fixo configurável (ex.: 9h); (c) `none` —
  nunca enviar prazo para tarefa sem horário, mesmo depois desta decisão.
- **Recomendação preliminar:** (a) — mais intuitivo para quem olha o card
  no Trello ("prazo é até o fim do dia"), sem exigir uma segunda variável
  de configuração como (b) exige.
- **Decisão necessária até:** antes de projetar a primeira tarefa real
  só-com-data (uma tarefa com horário definido já funciona hoje, sem
  depender desta decisão).
- **Quem deve decidir:** Proprietário (Caio).
- **Impacto se não for decidida:** tarefas só-com-data continuam sem
  prazo no card do Trello — nunca um prazo inventado ou incorreto.
- **Classificação:** Bloqueia um dia futuro (só a primeira tarefa
  só-com-data projetada; não bloqueia o restante do Dia 6, Sessão 2).
- **Status:** Aberta.

---

### Q-GFM-01 — Quando e como habilitar publicação e ingestão de resposta do formulário de onboarding do Google Forms?

- **Por que importa:** o Dia 7, Sessão 3 provisiona o formulário de
  onboarding sempre **não publicado**, sem nenhuma coleta de resposta,
  compartilhamento ou Planilha vinculada (`docs/GOOGLE_FORMS.md`). O
  formulário existe, mas é inútil para o cliente até essa decisão ser
  tomada — publicar sem um plano de ingestão/retenção/privacidade
  definido coletaria dado real de cliente sem processo pronto para
  tratá-lo (`docs/THREAT_MODEL.md` T-33, T-36).
- **Opções possíveis:** (a) publicar manualmente pelo próprio Google
  Forms quando o onboarding real de um projeto começar, sem nenhuma
  ingestão automática na AV (resposta fica só no Google, gestor lê
  manualmente); (b) implementar publicação + ingestão automática de
  resposta para `onboarding_records` numa sessão futura dedicada, com
  revisão de privacidade explícita antes (nunca resposta bruta enviada a
  um LLM sem necessidade, `docs/THREAT_MODEL.md` T-36); (c) manter o
  formulário só como validação de estrutura por enquanto, sem uso real
  no onboarding até o fluxo completo (Dia 11+) existir.
- **Recomendação preliminar:** nenhuma — decisão de produto e privacidade
  explícita, fora do escopo desta sessão (a sessão foi desenhada
  deliberadamente para não decidir isso silenciosamente).
- **Decisão necessária até:** antes do primeiro uso real do formulário
  de onboarding com um cliente.
- **Quem deve decidir:** Proprietário (Caio).
- **Impacto se não for decidida:** o formulário permanece provisionado,
  mas não publicado e não utilizável para coletar dado real de cliente —
  comportamento seguro por padrão, nunca resposta coletada sem decisão.
- **Classificação:** Bloqueia um dia futuro (uso real do onboarding via
  Forms; não bloqueia a fundação já entregue nesta sessão).
- **Status:** Aberta.

---

## Resumo de classificação (questões ainda abertas)

| ID       | Classificação                            | Dia relevante                    |
| -------- | ---------------------------------------- | -------------------------------- |
| Q-EDT-01 | Bloqueia um dia futuro                   | Revisão de meio de MVP / Dia 19  |
| Q-MTG-01 | Bloqueia um dia futuro                   | Dia 10                           |
| Q-MEM-01 | Bloqueia um dia futuro                   | Dia 19                           |
| Q-MEM-02 | Bloqueia um dia futuro                   | Dia 19                           |
| Q-MEM-03 | Bloqueia um dia futuro                   | Dia 19                           |
| Q-INT-01 | Bloqueia um dia futuro                   | Dia 5                            |
| Q-CMP-01 | Bloqueia um dia futuro                   | Dia 17 / pós-MVP                 |
| Q-CMP-02 | Bloqueia um dia futuro                   | Dia 17                           |
| Q-CMP-03 | Bloqueia um dia futuro                   | Dia 16                           |
| Q-OPS-02 | Bloqueia um dia futuro (feriados apenas) | Dia 6                            |
| Q-OPS-03 | Bloqueia um dia futuro                   | Dia 14                           |
| Q-AI-01  | Bloqueia um dia futuro                   | Dia 8                            |
| Q-AI-02  | Decisão configurável pela Rosa           | Dia 19                           |
| Q-AI-03  | Bloqueia um dia futuro                   | Dia 19                           |
| Q-CNT-01 | Bloqueia um dia futuro                   | Dia 18                           |
| Q-CML-01 | Bloqueia um dia futuro                   | Dia 19                           |
| Q-SEC-02 | Não bloqueadora                          | Antes de UI de gestão de papéis  |
| Q-PRJ-01 | Não bloqueadora                          | Quando houver caso real          |
| Q-TRL-01 | Bloqueia um dia futuro (parcial)         | Dia 6, Sessão 2/3                |
| Q-GFM-01 | Bloqueia um dia futuro                   | Uso real do onboarding via Forms |

**Nenhuma questão está classificada como "Bloqueia o Dia 2".**

## Atualização Dia 6, Sessão 3

`Q-TRL-01` permanece aberta. `.env.local` usa
`TRELLO_DATE_ONLY_DUE_POLICY=none` para a validação real segura, mas Caio
ainda não confirmou se esse valor é a decisão permanente de produto.
Não fechar essa questão sem confirmação explícita.

## Atualização Dia 7, Sessão 3

Nova questão `Q-GFM-01` aberta: publicação e ingestão de resposta do
formulário de onboarding do Google Forms continuam decisões futuras
explícitas, fora do escopo desta sessão por desenho — não fechar sem
decisão explícita de Caio. `Q-TRL-01` permanece aberta e não relacionada,
sem alteração nesta sessão.
