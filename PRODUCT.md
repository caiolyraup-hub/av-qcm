# PRODUCT.md — AV da QCM

> Esta é a visão consolidada de produto. O detalhamento completo do
> domínio, personas, fluxos, módulos, escopo e riscos vive em
> [`docs/DOMAIN.md`](./docs/DOMAIN.md), [`docs/MODULES.md`](./docs/MODULES.md),
> [`docs/FLOWS.md`](./docs/FLOWS.md), [`docs/SCOPE.md`](./docs/SCOPE.md) e
> [`docs/RISKS.md`](./docs/RISKS.md). Este documento não repete essas
> regras — aponta para onde cada uma vive.

## Problema que o produto resolve

A operação da QCM Digital hoje está espalhada entre várias ferramentas
(Trello, Google Drive, Google Forms, Google Meet, planilhas do Meta Ads,
Cremona, conversas avulsas) sem um centro único de verdade. Isso gera perda
de contexto, retrabalho, dificuldade de acompanhar prazos, riscos e custos, e
nenhuma memória operacional persistente da empresa.

A AV da QCM é o software interno que resolve isso: um centro operacional
único onde clientes, projetos, tarefas, aprovações, custos e memória
operacional convivem, com as ferramentas externas conectadas a ele em vez de
substituídas abruptamente por ele.

## Usuários internos

- A AV da QCM é de uso **exclusivo dos funcionários da QCM Digital**:
  proprietário, vendedores, gestores/operacionais e, futuramente, editores.
- **Clientes da QCM não têm e não terão acesso à aplicação.**
- Cada funcionário tem sua própria AV personalizável — uma instância de
  interface e permissões adequada ao seu papel na empresa.
- Personas detalhadas (responsabilidades, limites, sobreposições) vivem em
  [`docs/DOMAIN.md`](./docs/DOMAIN.md) seção 3.

## Rosa e os papéis organizacionais

- **Rosa** é a AV proprietária de **Caio Lyra**, fundador e proprietário da
  organização, com código de gestor `001`.
- Rosa tem acesso administrativo completo à organização: conversas
  corporativas **realizadas dentro da AV**, atribuições, transferências,
  custos, riscos e histórico operacional. Isso não inclui contas pessoais
  externas dos funcionários — ver `docs/DOMAIN.md` seção 3 e
  `docs/RISKS.md` R-04. Toda ação administrativa sensível de Rosa é
  auditada (ver `docs/DOMAIN.md` seção 5.12 — decisão confirmada).
- Gestores possuem código numérico único e imutável de **três algarismos**,
  gerado automaticamente e nunca reutilizado (Caio é `001`, reservado
  permanentemente). Projetos possuem código de **cinco algarismos** com a
  mesma regra, mais um UUID interno não exibido ao usuário. A capacidade
  segura de carteira por gestor é de aproximadamente 15–18 clientes sem
  editor dedicado, ou 20–25 com editor (ver `docs/RISKS.md` R-29).
- Proprietário, administrador, vendedor, gestor e operacional são papéis
  do sistema; **um usuário pode acumular mais de um papel** (decisão
  confirmada — ver `docs/DOMAIN.md` seção 3.1). O código de gestor
  identifica a pessoa, não cada papel individualmente.
- A matriz completa de permissões por papel (o que cada um pode ver,
  criar, alterar, aprovar, transferir ou arquivar) vive em
  [`docs/PERMISSIONS.md`](./docs/PERMISSIONS.md), criada no Dia 3,
  Sessão 2. Nenhum papel de cliente existe nessa matriz — clientes nunca
  são usuários do sistema.

## Princípios do produto

1. **A AV é a fonte principal da verdade.** Ferramentas externas (Trello,
   Drive) são projeções operacionais conectadas a ela, não substitutas dela.
2. **Uso exclusivamente interno.** Nenhuma funcionalidade é desenhada para
   acesso de clientes.
3. **Identificadores estáveis e imutáveis.** Códigos de gestor e de projeto
   não mudam depois de atribuídos.
4. **Interface em português, identificadores técnicos em inglês.** A
   aplicação fala a língua de quem a usa; o código fala a língua da
   engenharia.
5. **Crescimento incremental e reversível.** Cada sessão de desenvolvimento
   entrega uma fundação confiável antes de avançar para a próxima camada.
6. **A AV é uma interface conversacional central, não um CRM.** Painéis,
   cadastros e tabelas são apoio — o produto final faz o funcionário
   passar a maior parte do tempo **conversando** com a própria AV:
   escolher um projeto, pedir análises, receber tarefas, revisar
   sugestões e autorizar ações, em vez de navegar por telas
   administrativas tradicionais. Regra confirmada no Dia 3, Sessão 2 —
   ver [`docs/PERMISSIONS.md`](./docs/PERMISSIONS.md) seção 7 e
   [`docs/ADMIN_EXPERIENCE.md`](./docs/ADMIN_EXPERIENCE.md) seção 1 para
   como isso é protegido tecnicamente (escopo de conversa por papel) e
   documentado em produto. O Dia 3, Sessão 3 provou, com testes
   automatizados por persona, que esse escopo de conversa é respeitado
   na prática (não só documentado): cada papel só recebe a permissão de
   IA correspondente ao que já pode ver/fazer, nunca "porque é só uma
   conversa" — ver [`docs/ACCESS_TEST_PLAN.md`](./docs/ACCESS_TEST_PLAN.md)
   seção 4.

**Atualização do Dia 4, Sessão 1:** essa regra já aparece na interface. A
primeira tela interna (`/app`) e a rota `/app/av` colocam o painel de comando
da AV em destaque, com seletor de projeto, ações futuras e campo de mensagem
desabilitado. Isso ainda não é IA real; é o shell visual que prepara a
experiência de conversar com a AV antes de navegar por cadastros.

**Atualização do Dia 4, Sessão 2:** a interface agora organiza cada rota como
parte de uma arquitetura da informação, não como tela isolada. Hoje aponta para
AV e Cliente 360, Clientes prepara busca/filtros, Produção prepara fila,
Aprovações reforça revisão humana, Relatórios deixa claro que precisa de dados,
Reuniões mostra o fluxo futuro de transcrição até tarefas, Carteira evita
prometer capacidade validada e Rosa organiza a visão proprietária. Todas as
áreas deixam explícito quando IA, banco ou integração ainda não existem.

## Módulos planejados

Ver o mapa completo de 21 módulos, com finalidade, responsabilidades,
dependências e fase prevista, em [`docs/MODULES.md`](./docs/MODULES.md).
Resumo: identidade e acesso, usuários e assistentes virtuais,
administração da Rosa, clientes e projetos, carteira/atribuição/
transferência, onboarding, tarefas e recorrências, Trello, Google
Workspace, Cremona, reuniões e transcrições, memória e conhecimento,
orquestração de IA, conteúdo e criativos, campanhas e protocolo QCM,
importação de métricas do Meta Ads, relatórios e estratégia,
notificações, capacidade e custos, auditoria/segurança/privacidade e
configurações operacionais.

## Identificadores de gestores e projetos

- **Gestor**: código numérico único e imutável de 3 algarismos.
  Ex.: `001` = Caio Lyra.
- **Projeto**: código numérico único e imutável de 5 algarismos.
  Identificação visual do projeto: `Nome da empresa — Nome do decisor —
04217` (código de exemplo).

## Exclusão de acesso para clientes

Clientes da QCM não são usuários do sistema em nenhuma hipótese. Qualquer
funcionalidade futura de "portal do cliente" está fora do escopo deste
produto e, se vier a existir, será um produto separado.

## Escopo do MVP

O MVP segue o **cronograma oficial de 21 dias úteis** (3 sessões por dia,
63 sessões no total — ver `docs/MODULES.md`) e cobre identidade/acesso,
Rosa administrativa, clientes/projetos, onboarding, chat com IA, geração
de roteiros/imagens, campanhas (protocolo conceitual), entrada de leads
do Cremona por webhook, relatórios, memória, capacidade/custos e
auditoria — com o banco de dados da AV como fonte da verdade. Lista
completa incluído/fora do MVP/pós-MVP em
[`docs/SCOPE.md`](./docs/SCOPE.md).

Nesta sessão (Dia 1) nada do MVP foi implementado — apenas a fundação
técnica (Sessão 1), o domínio/escopo (Sessão 2) e a integração/consolidação
de decisões, CI local e convenções de desenvolvimento (Sessão 3, este
conjunto de documentos) foram produzidos.

## Fora do MVP

Ver lista normativa completa em [`docs/SCOPE.md`](./docs/SCOPE.md). Em
resumo: portal/login do cliente, app móvel, envio automático de mensagens,
automação irrestrita do Meta Ads, edição automática de vídeo, substituição
do Cremona, CRM comercial completo, acesso a contas pessoais externas dos
funcionários, faturamento, microserviços e qualquer autonomia de IA para
publicar/enviar/excluir sem aprovação humana.
