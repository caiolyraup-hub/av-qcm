# DATA_MODEL.md — Modelo conceitual (Dia 1)

> Este documento registra apenas o **modelo conceitual inicial**. Não há
> migrations, SQL ou schema físico nesta sessão. O schema físico e as
> políticas de acesso (RLS) serão definidos a partir do **Dia 2**.
>
> A lista completa de entidades de domínio, com glossário e regras de
> negócio associadas, vive em [`docs/DOMAIN.md`](./docs/DOMAIN.md) (seções
> 2 e 4). Este documento foca nas entidades já presentes na fundação
> técnica (Sessão 1) e nas relações/mutabilidade relevantes para o Dia 2.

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

## Observações de modelagem para o Dia 2

- Códigos de gestor (3 dígitos) e de projeto (5 dígitos) devem ser gerados e
  validados no banco, não apenas na aplicação, para garantir unicidade e
  imutabilidade. Mecanismo exato de geração: ver `docs/OPEN_QUESTIONS.md`
  (Q-ID-01, Q-ID-02, Q-ID-03).
- Rosa (AV de Caio) precisa de um modelo de permissões que permita acesso
  total à organização — isso deve ser modelado como um papel explícito, não
  como exceção hardcoded. Ver `docs/OPEN_QUESTIONS.md` (Q-SEC-01).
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
