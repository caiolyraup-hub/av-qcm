# DATA_MODEL.md — Modelo conceitual (Dia 1)

> Este documento registra apenas o **modelo conceitual inicial**. Não há
> migrations, SQL ou schema físico nesta sessão. O schema físico e as
> políticas de acesso (RLS) serão definidos a partir do **Dia 2**.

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

## Observações de modelagem para o Dia 2

- Códigos de gestor (3 dígitos) e de projeto (5 dígitos) devem ser gerados e
  validados no banco, não apenas na aplicação, para garantir unicidade e
  imutabilidade.
- Rosa (AV de Caio) precisa de um modelo de permissões que permita acesso
  total à organização — isso deve ser modelado como um papel explícito, não
  como exceção hardcoded.
- Toda entidade que reflete dados de sistema externo (ex.: tarefas do
  Trello) precisa de um campo de origem/sincronização para preservar a AV
  como fonte da verdade em caso de conflito.
