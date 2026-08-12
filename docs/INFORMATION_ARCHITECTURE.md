# INFORMATION_ARCHITECTURE.md — Arquitetura da informação

> Criado no Dia 4, Sessão 2. Este documento descreve como a área interna da
> AV da QCM está organizada visualmente e conceitualmente. Ele não declara
> funcionamento operacional real: banco remoto, IA, Trello, Google, Cremona,
> Meta Ads e relatórios continuam desconectados nesta sessão.

## Princípio central

A AV da QCM é uma interface conversacional central, semelhante a um ChatGPT
interno especializado na operação da QCM. As páginas de Hoje, Clientes,
Produção, Aprovações, Relatórios, Reuniões, Carteira, Configurações, Rosa e
Administração existem para dar contexto, localizar informação e preparar
decisões; o uso principal futuro será conversar com a AV, selecionar escopo,
revisar sugestões e autorizar ações humanas.

## Grupos de navegação

| Grupo         | Rotas                                      | Propósito                                                       |
| ------------- | ------------------------------------------ | --------------------------------------------------------------- |
| Operação      | Hoje, AV, Clientes                         | Começo do dia, conversa central e acesso aos projetos.          |
| Execução      | Produção, Aprovações, Relatórios, Reuniões | Trabalho operacional, revisão humana e registros futuros.       |
| Gestão        | Carteira, Configurações                    | Distribuição de responsabilidade e parâmetros internos.         |
| Administração | Rosa, Administração                        | Visão proprietária e permissões, visíveis apenas com permissão. |

Rosa e Administração aparecem na navegação somente quando o usuário tem as
permissões correspondentes. Isso não substitui segurança: `/app/rosa` continua
protegida server-side por `canUseRosa()` e `/app/admin` por
`canAccessAdminArea()`.

**Atualização do Dia 4, Sessão 3:** abaixo do breakpoint `lg`, a navegação
completa passou a viver em um menu (drawer) aberto por um botão real, em vez
de uma lista sempre expandida acima do conteúdo — mesma configuração central
(`src/config/navigation.ts`), mesma filtragem por permissão, sem segunda fonte
de rotas. Ver [`docs/ACCESSIBILITY.md`](./ACCESSIBILITY.md).

## Rotas

| Rota                          | Usuário principal                          | O que mostra agora                                                                                           | Ações futuras                                                                        | Restrições                                                            |
| ----------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| `/app`                        | Gestor                                     | Central Hoje, AV em destaque, tarefas reais de hoje (Dia 6, Sessão 1), demais prioridades ainda estruturais. | Abrir AV, abrir Cliente 360, revisar tarefas reais em Produção.                      | Requer login interno pelo layout.                                     |
| `/app/av`                     | Todos os funcionários internos             | Comando central, aviso corporativo, seletor de projeto desabilitado e ações futuras.                         | Analisar projeto, preparar relatório, resumir reunião, revisar tarefas.              | IA real indisponível.                                                 |
| `/app/clientes`               | Vendedor, gestor e Rosa                    | Estrutura de busca, filtros, indicadores e Cliente 360.                                                      | Cadastro e consulta real de projetos.                                                | Não há portal de cliente.                                             |
| `/app/clientes/[projectCode]` | Gestor                                     | Modelo Cliente 360 sem dados inventados.                                                                     | Visão geral, onboarding, tarefas, métricas, aprovações, histórico e custos de IA.    | Await de `params`; não consulta banco ainda.                          |
| `/app/producao`               | Gestor e operacional                       | Lista real de tarefas (Dia 6, Sessão 1), criação, transição de estado e arquivamento.                        | Criar tarefa, iniciar/concluir/reabrir/cancelar, arquivar, reatribuir e mudar prazo. | Não gera roteiro, imagem ou vídeo; sem projeção real no Trello ainda. |
| `/app/aprovacoes`             | Gestor e operacional                       | Revisão interna, aprovação externa registrada internamente, correções e bloqueios.                           | Registrar aprovação externa e voltar para produção.                                  | Cliente não acessa a AV.                                              |
| `/app/relatorios`             | Gestor e Rosa                              | Tipos de relatório e necessidade de dados/revisão humana.                                                    | Rascunho com AV, correção do gestor, aprovação final.                                | Sem métricas reais ou relatórios concluídos.                          |
| `/app/reunioes`               | Gestor e operacional                       | Próximas reuniões, realizadas, transcrição e tarefas extraídas.                                              | Revisar transcrição, enviar tarefas para AV, projetar no Trello.                     | Meet e Trello desconectados.                                          |
| `/app/carteira`               | Gestor, administrador e Rosa               | Gestores, projetos atribuídos, onboarding, risco e capacidade observada.                                     | Abrir Rosa, conversar com AV, transferir projeto.                                    | Capacidade ainda não validada em operação.                            |
| `/app/configuracoes`          | Funcionários internos autorizados          | Nome da AV, fuso, notificações, integrações, modelos, custos e privacidade.                                  | Revisar políticas com Rosa.                                                          | Sem campos de segredo, senha, token ou API key.                       |
| `/app/rosa`                   | Proprietário e administradores autorizados | Visão proprietária organizada por riscos, gestores, custos, conversas e auditoria.                           | Ver como usuário, investigar riscos, navegar para carteira/projetos.                 | `canUseRosa()` obrigatório.                                           |
| `/app/admin`                  | Administradores autorizados                | Usuário atual, papéis, permissões e estados administrativos futuros.                                         | Gestão real de usuários e papéis.                                                    | `canAccessAdminArea()` obrigatório.                                   |

## Dependências ainda não implementadas

- Banco operacional remoto e consultas reais de projetos.
- IA real, OpenAI, Anthropic ou roteador de modelos.
- Trello, Google Drive, Google Forms, Google Meet, Cremona e Meta Ads.
- CRUD de projetos, Cliente 360 real, relatórios reais e workflows.
- Auditoria acionada por telas reais de ação sensível.
- Portal de cliente.

## Terminologia PT-BR

- Usar “AV”, “Hoje”, “Clientes”, “Produção”, “Aprovações”, “Relatórios”,
  “Reuniões”, “Carteira”, “Configurações”, “Rosa” e “Administração”.
- Preferir “indisponível”, “ainda não configurado”, “nenhum dado real
  disponível” e “será conectado em sessão futura” quando a funcionalidade não
  existe.
- Não usar textos de interface em inglês.
- Não escrever frases que pareçam integração funcionando, IA ativa ou dado
  operacional validado.
