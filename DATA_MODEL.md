# DATA_MODEL.md — Modelo de dados

> Este documento cobre dois momentos: o **modelo conceitual** do Dia 1
> (entidades, relações e mutabilidade, sem SQL) e o **modelo físico**
> iniciado no **Dia 2, Sessão 1** (`supabase/migrations/`), que implementa
> um subconjunto reproduzível desse conceito em SQL puro. Políticas de
> acesso (RLS) continuam fora de escopo — previstas para a Sessão 3 do
> Dia 2.
>
> A lista completa de entidades de domínio, com glossário e regras de
> negócio associadas, vive em [`docs/DOMAIN.md`](./docs/DOMAIN.md) (seções
> 2 e 4). A seção "Modelo físico" abaixo documenta o que existe de fato em
> `supabase/migrations/20260807000001_core_schema.sql`.

## Entidades futuras principais

- **Organização** — a QCM Digital como tenant único do sistema.
- **Usuários** — funcionários com acesso à AV.
- **Papéis** — conjuntos de permissões atribuíveis a usuários.
- **Gestores** — usuários com código numérico único e imutável de 3
  algarismos (ex.: Caio = `001`).
- **Projetos** — código numérico único e imutável de 5 algarismos;
  identificação visual `Nome da empresa — Nome do decisor — 04217`.
- **Atribuições** — vínculo entre gestores/colaboradores e projetos ou
  tarefas.
- **Clientes e decisores** — empresas clientes e as pessoas que decidem por
  elas (sem acesso ao sistema).
- **Onboarding** — processo estruturado de entrada de um novo cliente ou
  projeto.
- **Tarefas** — unidades de trabalho, projetadas futuramente em espelho com
  o Trello.
- **Reuniões** — encontros registrados (Google Meet).
- **Transcrições** — texto derivado de reuniões.
- **Campanhas** — campanhas de mídia paga associadas a um projeto.
- **Métricas** — dados quantitativos importados (ex.: planilhas do Meta
  Ads).
- **Conteúdos** — roteiros, imagens e demais materiais produzidos.
- **Aprovações** — decisões de aceite/rejeição sobre conteúdos ou entregas.
- **Conversas** — comunicação corporativa registrada na AV.
- **Relatórios** — consolidações periódicas de resultado ou status.
- **Memória** — memória operacional persistente da organização e de cada
  AV individual.
- **Custos de IA** — rastreamento de custo de uso de provedores de IA.
- **Auditoria** — trilha de quem fez o quê e quando, para fins de
  rastreabilidade e segurança.

## Relações conceituais principais

- Organização `1—N` Usuário; Usuário `1—1` Assistente virtual.
- Usuário (papel Gestor) `1—N` Projeto, via Carteira/Atribuição (histórico
  preservado — ver mutabilidade abaixo).
- Cliente `1—1` Decisor (principal); Cliente `1—N` Projeto (um cliente pode
  ter mais de um projeto ao longo do tempo, cada um com seu próprio
  código).
- Projeto `1—1` Onboarding; Onboarding `1—N` Reunião; Reunião `0—1`
  Transcrição.
- Projeto `1—N` Campanha; Campanha `0—1` Declaração de lançamento.
- Projeto `1—N` Conteúdo (roteiro/imagem/vídeo); Conteúdo `1—N` Aprovação/
  Correção (histórico, nunca sobrescrito).
- Projeto `1—N` Relatório (semanal/parcial/mensal); Projeto `1—N`
  Consolidação (trimestral/anual).
- Projeto `1—N` Risco; Risco `1—N` Alerta.
- Projeto `1—N` Evento de auditoria; Usuário `1—N` Evento de auditoria
  (autor).

Cardinalidades exatas e chaves estrangeiras são decisão do Dia 2; o
objetivo aqui é apenas registrar a forma do grafo de domínio.

## Dados imutáveis e histórico (a preservar no schema físico)

- **Imutáveis por invariante** (ver `docs/DOMAIN.md` seção 8): código de
  gestor, código de projeto, eventos de auditoria, aprovações já
  registradas.
- **Histórico obrigatório, não sobrescrita**: atribuições/transferências
  de projeto (cada transferência é um novo registro, não uma atualização);
  aprovações e correções de conteúdo; declarações de lançamento.
- **Mutável com trava condicional**: dados de onboarding, potencialmente
  sujeitos à janela de 14 dias entre alterações — regra ainda não
  validada, ver `docs/OPEN_QUESTIONS.md` (Q-MEM-01, Q-MEM-02).

## Identificadores: decisão confirmada (Sessão 3)

- **Código de gestor**: gerado automaticamente pelo banco; 3 algarismos;
  faixa `001`–`999`; `001` reservado para Caio; único, imutável, nunca
  reutilizado. Um usuário com múltiplos papéis mantém um único código.
- **Código de projeto**: gerado automaticamente pelo banco; 5 algarismos;
  faixa `00001`–`99999`; único, imutável, nunca reutilizado; preservado em
  transferência, pausa, encerramento ou arquivamento.
- **Chave primária interna**: todo projeto tem um UUID interno (não
  exibido ao usuário) como chave primária; o código de 5 algarismos é o
  identificador humano, exposto na interface.
- Mecanismo físico exato (sequence, função transacional com proteção de
  concorrência, etc.) é decisão do Dia 2, mas não pode violar as
  invariantes acima — ver `docs/DOMAIN.md` seção 5.1 e `DECISIONS.md`.

## Contratos conceituais de completude (Sessão 3)

> Registrados aqui para desbloquear o schema físico do Dia 2 e o workflow
> de onboarding do Dia 11/gatilho do Dia 12. **Não implementados nesta
> sessão.** Substituem as questões abertas Q-ONB-01 e Q-ONB-02 (ver
> `DECISIONS.md` e `docs/OPEN_QUESTIONS.md`).
>
> Estados explícitos permitidos para campos opcionais/desconhecidos:
> `Não informado`, `Não se aplica`, `Aguardando cliente`, `Aguardando
validação`. Uma informação opcional nunca é simulada; um campo vazio não
> equivale automaticamente a "não se aplica" — o estado precisa ser
> explícito. **Campos essenciais de campanha, identificação ou
> responsabilidade não podem ser substituídos por "não informado" para
> liberar produção.** A completude é versionada e auditável.

### Onboarding completo (26 campos)

1. Projeto e códigos vinculados.
2. Nome da empresa.
3. Nome do decisor.
4. Contato do decisor.
5. Segmento do cliente.
6. Modelo do negócio (barbearia, salão com agendamento, salão express).
7. Cidade, endereço ou área de atendimento.
8. Objetivo principal do projeto.
9. Serviços ou ofertas prioritárias.
10. Faixa de preços ou ticket relevante.
11. Público-alvo.
12. Instagram, com valor ou indicação explícita de indisponibilidade.
13. WhatsApp de destino, quando aplicável.
14. Orçamento mensal ou diário disponível para mídia.
15. Estratégia inicial de campanha ou indicação de que aguarda validação.
16. Diferenciais do negócio.
17. Histórico conhecido de campanhas e vendas, quando disponível.
18. Prazo do onboarding.
19. Data pretendida para início da campanha.
20. Responsável interno pelo projeto.
21. Reunião de onboarding realizada.
22. Transcrição ingerida ou relatório manual registrado (quando a
    transcrição não estiver disponível).
23. Principais decisões, dúvidas, compromissos e prazos da reunião
    processados.
24. Situação dos acessos necessários.
25. Aniversário do sócio e da empresa, ou indicação explícita de "não
    informado".
26. Confirmação humana do gestor responsável.

### Formulário de design completo (17 campos)

1. Identidade ou nome da marca.
2. Status da logo: arquivo enviado; link informado; logo já existente no
   Drive; ou confirmação explícita de que a empresa ainda não possui
   logo.
3. Cores da marca ou indicação explícita de ausência de preferência.
4. Fontes utilizadas ou indicação explícita de ausência de preferência.
5. Estilo visual desejado.
6. Referências visuais ou indicação de que não existem.
7. Elementos que devem ser evitados.
8. Oferta, serviço ou tema principal da produção.
9. Informações obrigatórias que precisam aparecer.
10. CTA desejado.
11. Formatos ou canais pretendidos.
12. Fotografias e materiais disponíveis.
13. Autorização ou restrição de uso das imagens fornecidas.
14. Observações do cliente.
15. Data e hora da resposta.
16. Identificador da versão da resposta.
17. Ausência de perguntas obrigatórias sem resposta.

Respostas como "sem preferência" ou "não possuo" são válidas quando
explícitas; campo vazio não é.

### Gatilho de produção (condição dupla — Dia 12)

Exige simultaneamente: onboarding completo e confirmado (contrato acima)

- formulário de design completo (contrato acima) + nenhuma execução
  anterior ativa para a mesma versão dos dois requisitos. O disparo deve
  futuramente ser **idempotente** (ver `TESTING.md`, seção Idempotência, e
  `RISKS.md` R-22).

## Observações de modelagem para o Dia 2

- Códigos de gestor e de projeto devem ser gerados e validados no banco
  (não apenas na aplicação), com restrição `UNIQUE` e geração protegida
  contra condição de corrida; falha de geração (esgotamento do espaço de
  códigos) deve ser tratada como erro controlado, não silencioso.
- Rosa (AV de Caio) precisa de um modelo de permissões que permita acesso
  total à organização — isso deve ser modelado como um papel explícito, não
  como exceção hardcoded. Escopo de auditoria já decidido — ver
  `docs/DOMAIN.md` seção 5.12 e `DECISIONS.md`.
- Toda entidade que reflete dados de sistema externo (ex.: tarefas do
  Trello) precisa de um campo de origem/sincronização para preservar a AV
  como fonte da verdade em caso de conflito.
- Atribuição/transferência de projeto deve ser modelada como tabela de
  histórico (append-only), não como um campo único sobrescrito no
  projeto — necessário para auditoria (`docs/DOMAIN.md` seção 5, REQ-ADM-02
  em `docs/TRACEABILITY.md`).
- Política de consentimento, finalidade e retenção de dados pessoais
  (cliente/decisor) precisa ser definida antes do schema físico —
  ver `docs/RISKS.md` R-05.

## Modelo físico (Dia 2, Sessão 1)

> Implementado em `supabase/migrations/20260807000001_core_schema.sql`,
> SQL puro (sem conexão com Supabase remoto). Cobre um subconjunto do
> modelo conceitual acima — apenas as entidades centrais necessárias para
> identidade interna, carteira de projetos e auditoria. As demais
> entidades de `docs/DOMAIN.md` seção 4 (reuniões, campanhas, conteúdo,
> relatórios, memória, custos etc.) chegam em migrations dos dias
> correspondentes (ver `docs/MODULES.md`).

### Tabelas criadas

| Tabela                  | Cobre                                                                                              |
| ----------------------- | -------------------------------------------------------------------------------------------------- |
| `organizations`         | Tenant único (QCM Digital); todo isolamento futuro parte daqui.                                    |
| `app_users`             | Funcionários internos — nunca clientes.                                                            |
| `roles`                 | Catálogo de papéis do sistema (`owner`, `administrator`, `salesperson`, `manager`, `operational`). |
| `user_roles`            | Papéis acumuláveis por usuário (docs/DOMAIN.md 3.1) — N papéis por usuário.                        |
| `manager_profiles`      | Código de gestor (3 dígitos) — um por pessoa, independente de quantos papéis acumule.              |
| `companies`             | Clientes da QCM — sem login, nunca usuários.                                                       |
| `decision_makers`       | Decisores de cada cliente.                                                                         |
| `projects`              | UUID interno + código de projeto (5 dígitos); estágio e saúde como colunas separadas.              |
| `project_assignments`   | Histórico apensável de atribuição/transferência (não sobrescreve; ver seção abaixo).               |
| `onboarding_records`    | Casca versionada do onboarding; contrato de 26 campos ainda não é imposto por coluna.              |
| `design_brief_versions` | Casca versionada do formulário de design; contrato de 17 campos idem.                              |
| `audit_logs`            | Onze campos exigidos por `docs/DOMAIN.md` seção 5.12; append-only por trigger.                     |

### Decisões físicas desta sessão

- **Chaves primárias:** `uuid` via `gen_random_uuid()` (extensão
  `pgcrypto`) em toda tabela — nenhuma chave inteira sequencial exposta
  como identificador.
- **Instantes:** sempre `timestamptz`, nunca `timestamp` sem fuso —
  coerente com a regra de persistir em UTC e exibir em `America/Maceio`
  (ver `ARCHITECTURE.md`).
- **Códigos de gestor e projeto:** gerados por `sequence` dedicada
  (`manager_code_seq`, `project_code_seq`) através das funções
  `next_manager_code()`/`next_project_code()`, usadas como `default` da
  coluna. Sequences do Postgres são atômicas mesmo sob concorrência —
  satisfaz a exigência de geração protegida contra condição de corrida
  sem precisar de lock explícito. Esgotar a faixa (`> 999` ou `> 99999`)
  levanta uma exceção controlada em vez de dar wrap-around silencioso.
  `001` fica reservado para Caio porque ele é o primeiro registro
  inserido em `manager_profiles` (ver `supabase/seed.sql`), não por um
  caso especial no código.
- **Formato dos códigos:** reforçado por `CHECK` (`^[0-9]{3}$` e
  `^[0-9]{5}$`), além do `UNIQUE` — mesmo uma inserção manual fora do
  fluxo normal não pode violar o formato.
- **Imutabilidade dos códigos:** trigger `BEFORE UPDATE` em
  `manager_profiles` e `projects` (`prevent_code_update()`) que rejeita
  qualquer `UPDATE` que altere `manager_code`/`project_code`. Estratégia
  escolhida em vez de depender só de convenção de aplicação, porque a
  invariante é do domínio (`docs/DOMAIN.md` seção 8), não apenas uma
  preferência de UI.
- **Estágio operacional × saúde:** colunas independentes em `projects`
  (`stage`, `health`), cada uma com seu próprio `CHECK` — nunca um único
  campo combinado, para não perder a distinção exigida pela sessão entre
  "onde o projeto está no processo" e "como o projeto está indo".
- **Histórico de atribuição/transferência:** uma única tabela
  `project_assignments`, apensável — uma transferência fecha a linha
  atual (`unassigned_at`) e insere uma nova, nunca faz `UPDATE` do
  gestor em `projects` diretamente com perda de histórico. Cobre tanto
  "atribuição" quanto "evento de transferência" do mesmo jeito, porque
  uma transferência é, estruturalmente, uma nova atribuição com uma
  antecessora — não foram criadas duas tabelas paralelas para o mesmo
  fato.
- **Auditoria append-only:** `audit_logs` tem os onze campos de
  `docs/DOMAIN.md` seção 5.12 (ator, assistente utilizada, tipo, objeto
  afetado, projeto/usuário relacionado, valor anterior/novo, resultado,
  correlação, justificativa) e dois triggers que rejeitam `UPDATE`/
  `DELETE` incondicionalmente. Isso não substitui RLS (quem pode
  `SELECT` ainda é irrestrito nesta sessão) — é a parte da invariante de
  imutabilidade que não depende de política de acesso.
- **Onboarding e formulário de design:** `onboarding_records` e
  `design_brief_versions` existem como cascas versionadas
  (`version`, `status`, `data jsonb`) para não bloquear o schema com uma
  decisão de 26/17 colunas rígidas antes do workflow real (Dia 11). O
  contrato de campos definido mais acima neste documento será aplicado
  como estrutura de `data` (ou colunas próprias) quando o Dia 11
  implementar o workflow — decisão adiada intencionalmente, não
  esquecida.

### Índices criados

Por organização (`organization_id`), por código de projeto
(`project_code`), por código de gestor (`manager_code`), por responsável
atual (`current_manager_id`), por estágio (`stage`), por saúde
(`health`), e por projeto em cada tabela de histórico/log
(`project_assignments.project_id`, `onboarding_records.project_id`,
`design_brief_versions.project_id`, `audit_logs.related_project_id`).
Nenhum índice especulativo além destes — todos correspondem a uma
consulta prevista explicitamente nesta sessão.

### Isolamento por organização (preparado, não aplicado)

Toda tabela que representa dado sensível ou operacional carrega
`organization_id` desde já (`app_users`, `manager_profiles`, `companies`,
`projects`, `audit_logs`), para que a Sessão 3 do Dia 2 adicione RLS sem
precisar alterar o schema. **RLS ainda não existe nesta sessão** — hoje
qualquer conexão com privilégio de leitura enxerga todas as
organizações/carteiras. Isso é aceitável apenas em ambiente local de
desenvolvimento, sem dado real de cliente.

### O que fica para sessões futuras

- Políticas de RLS (Dia 2, Sessão 3).
- Autenticação real e associação usuário autenticado ↔ `app_users`
  (Dia 3).
- Colunas estruturadas para os 26 campos de onboarding e 17 campos do
  formulário de design (Dia 11), hoje apenas uma casca versionada com
  `data jsonb`.
- Demais entidades de domínio não cobertas nesta migration (reuniões,
  campanhas, conteúdo, relatórios, memória, custos, notificações) —
  cada uma chega na migration do dia correspondente em `docs/MODULES.md`.
- Conexão com um projeto Supabase remoto — esta sessão só produz SQL
  local versionado.
