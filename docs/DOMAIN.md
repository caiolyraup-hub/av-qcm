# DOMAIN.md — Domínio da AV da QCM

> Este documento formaliza o domínio de negócio da AV da QCM: linguagem
> comum, entidades, regras, eventos, estados e invariantes. Ele é a
> referência para qualquer implementação futura. Onde uma regra ainda não
> está totalmente definida, isso é dito explicitamente e a questão é
> movida para [`OPEN_QUESTIONS.md`](./OPEN_QUESTIONS.md) — nenhuma lacuna é
> preenchida por invenção.
>
> Para a visão de produto resumida, veja [`PRODUCT.md`](../PRODUCT.md). Para
> os módulos que implementam este domínio, veja [`MODULES.md`](./MODULES.md).
> Para os fluxos ponta a ponta, veja [`FLOWS.md`](./FLOWS.md).

## 1. Definição do produto

A AV da QCM é o sistema operacional interno da QCM Digital: o lugar onde
clientes, projetos, tarefas, conteúdos, aprovações, métricas, riscos, custos
de IA e memória operacional da empresa convivem, com o banco de dados da AV
como fonte principal do estado operacional. Ferramentas externas (Trello,
Google Drive, Cremona, Meta Ads) permanecem conectadas como sistemas
projetados a partir da AV, não como fontes concorrentes de verdade.

O produto é de uso exclusivo dos funcionários da QCM Digital. Clientes da
QCM não são usuários do sistema em nenhuma hipótese (ver `PRODUCT.md`).

## 2. Glossário oficial

| Termo                        | Definição                                                                                                                             |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Organização QCM**          | A QCM Digital como organização única operando a AV. Não há multi-tenant nesta fase.                                                   |
| **Usuário**                  | Qualquer funcionário da QCM com conta na AV.                                                                                          |
| **Proprietário**             | Papel de Caio Lyra, código de gestor `001`, com Rosa como sua assistente virtual e visão administrativa completa da organização.      |
| **Gestor**                   | Usuário responsável por uma carteira de projetos/clientes, com código numérico único e imutável de 3 algarismos.                      |
| **Vendedor**                 | Usuário responsável pelo registro inicial do cliente e pela transição para a operação.                                                |
| **Operacional**              | Papel responsável por conduzir onboarding, campanhas, conteúdo e relatórios de um projeto. Pode coincidir com o Gestor (ver seção 4). |
| **Editor**                   | Papel futuro responsável pela edição de vídeos dos projetos. Não implementado nesta fase.                                             |
| **Assistente virtual**       | Instância de IA pessoal de cada funcionário dentro da AV, nomeável por seu dono.                                                      |
| **Rosa**                     | Assistente virtual de Caio (código `001`), hierarquicamente superior às demais, com visão administrativa da organização.              |
| **Cliente**                  | Empresa atendida pela QCM. Não possui login nem acesso à AV.                                                                          |
| **Decisor**                  | Pessoa física que decide pelo cliente (aprova conteúdo, autoriza verba, etc.).                                                        |
| **Projeto**                  | Unidade operacional que representa o atendimento a um cliente; código numérico único e imutável de 5 algarismos.                      |
| **Código de gestor**         | Identificador numérico de 3 algarismos, único e imutável, atribuído a um gestor.                                                      |
| **Código de projeto**        | Identificador numérico de 5 algarismos, único e imutável, atribuído a um projeto na criação.                                          |
| **Carteira de projetos**     | Conjunto de projetos atualmente atribuídos a um gestor.                                                                               |
| **Atribuição**               | Vínculo formal entre um gestor e um projeto.                                                                                          |
| **Transferência**            | Mudança do gestor responsável por um projeto, realizada por Rosa/proprietário; o código do projeto não muda.                          |
| **Onboarding**               | Fase inicial estruturada de um projeto, do registro do cliente até a publicação das primeiras campanhas.                              |
| **Guia do Parceiro**         | Material enviado ao cliente durante o onboarding, orientando-o sobre o processo de trabalho com a QCM.                                |
| **Pesquisa de mercado**      | Levantamento inicial sobre o mercado/concorrência do cliente, insumo do onboarding.                                                   |
| **Pesquisa complementar**    | Levantamento adicional realizado quando a pesquisa de mercado inicial é insuficiente.                                                 |
| **Formulário de design**     | Formulário (Google Forms) que coleta preferências visuais/de marca do cliente; sua resposta é pré-condição para produção inicial.     |
| **Google Forms**             | Ferramenta externa usada para captura estruturada de respostas do cliente.                                                            |
| **Reunião**                  | Encontro agendado ou realizado com o cliente, tipicamente via Google Meet.                                                            |
| **Treinamento**              | Tipo de reunião focada em capacitar o cliente sobre processos/ferramentas.                                                            |
| **Alinhamento**              | Tipo de reunião focada em revisão de estratégia e resultados.                                                                         |
| **Transcrição**              | Texto derivado de uma reunião gravada, insumo de memória e relatórios.                                                                |
| **Relatório de onboarding**  | Documento que consolida o que foi levantado e decidido durante o onboarding.                                                          |
| **Tarefa**                   | Unidade de trabalho atribuível, com prazo, espelhada operacionalmente no Trello.                                                      |
| **Prazo**                    | Data-limite associada a uma tarefa ou fase.                                                                                           |
| **Campanha**                 | Campanha de mídia paga (Meta Ads) associada a um projeto, seguindo o protocolo QCM (seção 8).                                         |
| **Declaração de lançamento** | Confirmação estruturada, feita pelo gestor, de que uma campanha foi efetivamente publicada.                                           |
| **Planilha de métricas**     | Planilha exportada do Meta Ads com desempenho e cliques da campanha, enviada semanalmente.                                            |
| **Relatório semanal**        | Consolidação semanal de métricas, sugestões e visão estratégica do projeto.                                                           |
| **Avaliação parcial**        | Consolidação feita entre os dias 25 e 31 de cada mês, usada para planejar o ciclo seguinte.                                           |
| **Relatório mensal**         | Consolidação do mês anterior, entregue até o dia 7 do mês corrente.                                                                   |
| **Roteiro**                  | Texto-guia para produção de um vídeo.                                                                                                 |
| **Criativo em imagem**       | Peça de imagem produzida para uso em campanha ou conteúdo.                                                                            |
| **Vídeo**                    | Peça audiovisual gravada pelo cliente e, enquanto não houver Editor, editada pelo gestor.                                             |
| **Aprovação**                | Decisão humana de aceite sobre um artefato (conteúdo, relatório, declaração, playbook etc.).                                          |
| **Correção**                 | Solicitação de ajuste sobre um artefato antes de sua aprovação final.                                                                 |
| **Plano de ação**            | Conjunto de decisões (ângulos, ofertas) definidas entre gestor e cliente para o ciclo seguinte.                                       |
| **Playbook comercial**       | Documento produzido na fase de escala, consolidando dados, decisões, testes e aprendizados do projeto.                                |
| **Memória operacional**      | Conjunto de informações persistentes sobre um projeto/organização, usado pela IA como contexto de longo prazo.                        |
| **Consolidação trimestral**  | Resumo produzido ao final de cada trimestre a partir dos dados operacionais detalhados do período.                                    |
| **Consolidação anual**       | Resumo produzido ao final do ano a partir das quatro consolidações trimestrais.                                                       |
| **Risco do projeto**         | Condição identificada que ameaça o sucesso ou a continuidade de um projeto.                                                           |
| **Alerta**                   | Notificação gerada pelo sistema quando uma condição relevante é detectada (pendência, risco, prazo).                                  |
| **Custo de IA**              | Valor monetário/consumo associado ao uso de provedores de IA em um projeto ou na organização.                                         |
| **Capacidade do gestor**     | Medida da quantidade de projetos que um gestor consegue atender com qualidade (ver seção 4.5).                                        |
| **Evento de auditoria**      | Registro imutável de uma ação relevante (quem, o quê, quando) para rastreabilidade e segurança.                                       |

## 3. Personas

Ver descrição completa de responsabilidades em [`MODULES.md`](./MODULES.md)
e nos fluxos. Resumo:

- **Proprietário (Caio, `001`)** — usa Rosa; visão global de usuários,
  projetos, conversas internas, riscos, capacidade e custos; atribui e
  transfere projetos; altera permissões autorizadas; aprova decisões
  administrativas e ações sensíveis.
- **Vendedor** — registra dados iniciais do cliente/decisor/empresa e
  aniversários; cria o grupo externo de comunicação; dá as boas-vindas;
  agenda o onboarding; entrega à operação o necessário para iniciar
  pesquisa e onboarding; tem sua própria AV.
- **Gestor/Operacional** — conduz onboarding; coleta acessos; envia a Guia
  do Parceiro; agenda e realiza alinhamentos/treinamentos; supervisiona
  campanhas, conteúdo, relatórios e otimizações; revisa e aprova produções
  da IA; confirma publicação de campanha; envia manualmente mensagens
  geradas pela AV; edita vídeos enquanto não houver Editor.
- **Editor** (futuro) — recebe vídeos e briefings aprovados; produz 5
  vídeos editados por projeto por ciclo mensal. Não implementado nesta
  fase; ver `docs/OPEN_QUESTIONS.md` (Q-EDT-01) sobre seu momento de
  introdução.
- **Cliente** — sem login; interage externamente (grupo, Meet, formulários,
  documentos, WhatsApp) e aprova materiais por esses canais, sob condução
  do gestor.

### 3.1 Papéis acumuláveis (decisão confirmada na Sessão 3)

> Substitui a hipótese de trabalho da Sessão 2 e a questão aberta
> Q-ORG-01 — ver `DECISIONS.md`.

Proprietário, administrador, vendedor, gestor e operacional são **papéis
do sistema**, não pessoas. Um usuário pode acumular mais de um papel. No
início da operação, o gestor também pode executar funções operacionais e
edição de vídeos (ver `DOMAIN.md` seção 5.8/`MODULES.md` módulo 14).
Futuramente, a atividade de edição pode ser transferida para um papel de
Editor ou operacional separado (ver `OPEN_QUESTIONS.md` Q-EDT-01 para o
momento dessa transição).

O **código de gestor de 3 algarismos identifica a pessoa**, não cada
papel individualmente — um usuário com múltiplos papéis mantém um único
código pessoal (ver seção 5.1).

## 4. Entidades conceituais

Modelo apenas conceitual — sem schema físico (ver `DATA_MODEL.md`).

- Organização, Usuário, Papel, Gestor, Vendedor, Operacional, Editor
- Assistente virtual (incl. Rosa)
- Cliente, Decisor
- Projeto, Código de gestor, Código de projeto, Carteira, Atribuição, Transferência
- Onboarding, Guia do Parceiro, Pesquisa de mercado, Pesquisa complementar, Formulário de design
- Reunião, Treinamento, Alinhamento, Transcrição, Relatório de onboarding
- Tarefa, Prazo
- Campanha, Declaração de lançamento, Planilha de métricas
- Relatório semanal, Avaliação parcial, Relatório mensal
- Roteiro, Criativo em imagem, Vídeo
- Aprovação, Correção, Plano de ação, Playbook comercial
- Memória operacional, Consolidação trimestral, Consolidação anual
- Risco do projeto, Alerta
- Custo de IA, Capacidade do gestor
- Evento de auditoria

## 5. Regras de negócio

### 5.1 Identificação

> **Decisão confirmada na Sessão 3** (Plano Mestre — ver `DECISIONS.md`):
> o mecanismo de geração dos códigos deixou de ser uma questão aberta.

- Código de gestor: gerado **automaticamente** pelo sistema; exatamente 3
  algarismos; faixa operacional planejada `001`–`999`; `001` reservado
  permanentemente para Caio; único; imutável; **nunca reutilizado**, mesmo
  após o gestor ser desativado ou mudar de função — o código permanece
  associado ao histórico. Um usuário que acumule mais de um papel mantém
  um único código pessoal (ver seção 3.1).
- Código de projeto: gerado **automaticamente** pelo sistema; exatamente
  5 algarismos; faixa operacional planejada `00001`–`99999`; único;
  imutável; **nunca reutilizado**; mantido durante transferência, pausa,
  encerramento ou arquivamento. O projeto também possui um UUID interno
  não exibido ao usuário (ver `DATA_MODEL.md`).
- Nome da empresa e nome do decisor são mutáveis.
- Identificação visual do projeto: `Nome da empresa — Nome do decisor —
Código do projeto` (ex.: `Barbearia Exemplo — João Silva — 04217`).
- Relação operacional exibível como `Gestor 001 · Projeto 04217`.
- Estratégia técnica preparada para o Dia 2 (não implementada nesta
  sessão): UUID como chave primária interna; código numérico como
  identificador humano; geração protegida contra concorrência no banco;
  restrição única (`UNIQUE`); formatação com zeros à esquerda na
  apresentação; histórico preservado por desativação/arquivamento, nunca
  por reutilização de código; falha controlada em eventual esgotamento do
  espaço de códigos. O Dia 2 decide o mecanismo físico exato (sequence,
  função transacional etc.), mas não pode violar essas invariantes.

### 5.2 Onboarding

- Prazo padrão configurável; referência inicial de **10 dias úteis**.
- Campanhas devem ser publicadas dentro dos **3 últimos dias úteis** da
  fase de onboarding.
- O onboarding não pode ser concluído sem uma declaração estruturada de
  publicação da campanha (ver Declaração de lançamento, seção 5.3).
- Gatilho de produção inicial: onboarding preenchido **e** formulário de
  design respondido. Quando ambos estiverem completos, a AV gera (no
  futuro) 5 roteiros e 5 imagens.
- Geração automática nunca elimina revisão humana; nenhuma campanha é
  enviada para aprovação ou publicada pela IA sem supervisão (ver seção 9).
- O contrato mínimo de campos que tornam o onboarding "preenchido" (26
  campos) e o formulário de design "completo" (17 campos) está definido
  em `DATA_MODEL.md` (decisão confirmada na Sessão 3, substitui Q-ONB-01/
  Q-ONB-02) — não implementado nesta sessão.

### 5.3 Declaração de lançamento

- O sistema deve diferenciar: campanha **agendada**, **preparada** e
  **efetivamente publicada**.
- O gestor informa à AV qual cliente teve a campanha publicada.
- A declaração deverá futuramente registrar: projeto, gestor, data,
  horário, plataforma, campanha e observação.

### 5.4 Operação diária

- Em cada dia útil, a AV gera uma mensagem de bom-dia personalizada por
  cliente. Somente a **geração** é automática; o **envio** é manual, feito
  pelo gestor.
- A AV apresenta tarefas, novos prazos, pendências e alertas do dia.
- O gestor realiza uma breve verificação das campanhas e do sistema
  comercial do cliente.

### 5.5 Operação semanal

- Toda segunda-feira, a AV apresenta a agenda operacional da semana.
- Envio da planilha de métricas é **obrigatório**; deve conter métricas de
  desempenho e cliques.
- Ausência da planilha gera pendência e cobrança operacional.
- Cálculos numéricos são determinísticos, feitos por código; a IA
  **interpreta** os números, não os inventa nem os recalcula de forma não
  rastreável.
- A AV produz relatório, sugestões e visão estratégica do projeto; o
  gestor revisa, comenta e realiza as otimizações.
- O gestor deve oferecer ou agendar alinhamento/treinamento semanal.

### 5.6 Contato semanal oficial

Somente conta como contato semanal oficial: **alinhamento** ou
**treinamento** realizado por **Google Meet**.

Não contam: mensagens, áudios, relatórios enviados, reuniões apenas
agendadas, reuniões não realizadas, conversas informais fora do Meet.

O sistema diferencia: reunião oferecida, reunião agendada, reunião
realizada, contato semanal oficial cumprido, cliente indisponível, omissão
do gestor. A forma técnica exata de confirmar que uma reunião ocorreu no
Google Meet **não está definida** — ver `OPEN_QUESTIONS.md` (Q-MTG-01).

### 5.7 Ciclo mensal

**Dias 25–31**: a AV reúne os dados do mês até o momento, produz avaliação
parcial e sugestões para o mês seguinte; o gestor é obrigado a corrigir ou
aprovar; gestor e cliente definem plano de ação, ângulos e ofertas.

**Dias 1–7**: a AV usa o plano aprovado para produzir 5 roteiros e 5
imagens; o gestor analisa e solicita correções; o cliente aprova ou
reprova externamente; o cliente grava 5 vídeos; o gestor edita os 5 vídeos
(enquanto não houver Editor); campanhas são atualizadas; até o dia 7 deve
ser entregue o relatório completo do mês anterior, montado pela AV e
revisado pelo gestor antes do envio.

**Primeiros 90 dias**: a avaliação parcial revisada é **obrigatória** para
liberar o ciclo seguinte de produção.

### 5.8 Escala

Após aproximadamente 90 dias: a AV informa que o projeto entrou em escala;
reúne dados, decisões, testes e aprendizados; produz um playbook
comercial; o gestor revisa; o cliente aprova ou solicita alterações; após
aprovação, o gestor pode sugerir aumento de verba (sempre sujeito a
aprovação humana — ver seção 9).

### 5.9 Memória

- Informações de onboarding são memória de longa duração e podem ser
  alteradas.
- Após uma alteração, uma nova alteração **pode** ser limitada por uma
  janela de 14 dias — regra ainda a ser validada (não é decisão final; ver
  `OPEN_QUESTIONS.md` Q-MEM-01/Q-MEM-02).
- Dados operacionais detalhados são preservados durante o trimestre; ao
  final, a IA produz consolidação trimestral; as 4 consolidações
  trimestrais formam a consolidação anual.
- Métricas normalizadas, onboarding, decisões, aprovações e auditoria
  **não** são apagados pela simples condensação.
- Nenhuma exclusão material de memória ocorre sem política de retenção e
  aprovação administrativa.

### 5.10 Aprovação humana (regra transversal)

Exigem revisão/confirmação humana: pesquisas importantes, relatório de
onboarding, roteiros, imagens, relatórios semanais, avaliações parciais,
relatórios mensais, playbooks, recomendações de aumento de verba,
declaração de campanha publicada, alterações de dados críticos, exclusões
e consolidações que possam remover informações.

### 5.11 Protocolo conceitual das campanhas

Ver detalhamento completo no protocolo comercial abaixo. Regras gerais:
segmentação local até 4 km de raio; salão de beleza → público feminino;
barbearia → público masculino; idade padrão 20–55 anos; 3 criativos por
conjunto; é permitido 2+ conjuntos quando há orçamento suficiente
(orçamento total = orçamento diário × número de conjuntos).

Quatro estratégias comerciais, aproximadamente 6 configurações internas de
campanha:

| Estratégia           | Campanha | Objetivo                                      | Destino                     | Estrutura de orçamento                             |
| -------------------- | -------- | --------------------------------------------- | --------------------------- | -------------------------------------------------- |
| Promocional          | única    | Vendas                                        | WhatsApp                    | CBO R$30/dia/conjunto                              |
| Agendamento de valor | 1        | Engajamento (mensagens WhatsApp)              | WhatsApp                    | CBO R$30/dia/conjunto                              |
| Agendamento de valor | 2        | Reconhecimento/lembrança ("incrementalidade") | —                           | CBO R$10/dia/conjunto                              |
| Salão express        | 1        | Engajamento                                   | Visitas ao perfil Instagram | ABO R$10/dia/conjunto                              |
| Salão express        | 2        | Reconhecimento                                | —                           | CBO R$10/dia/conjunto                              |
| Visitas ao perfil    | única    | Engajamento                                   | Visitas ao perfil Instagram | ABO R$10/dia/conjunto (idêntica a Salão express 1) |

A correspondência entre termos conceituais usados aqui ("incrementalidade",
"reconhecimento", "engajamento") e a nomenclatura real de objetivos do
Meta Ads **não foi validada** e não deve ser alterada silenciosamente — ver
`OPEN_QUESTIONS.md` (Q-CMP-01). O orçamento mínimo que habilita 2+
conjuntos também não está definido (Q-CMP-02).

### 5.12 Rosa e auditoria administrativa

> **Decisão confirmada na Sessão 3** (Plano Mestre — ver `DECISIONS.md`).
> Substitui a questão aberta Q-SEC-01 da Sessão 2.

- Rosa é a AV proprietária de Caio, com acesso administrativo à
  organização.
- Rosa pode visualizar todos os projetos, gestores, dados e **conversas
  corporativas realizadas dentro da AV**.
- A interface informa explicitamente aos funcionários que as conversas
  com a AV são registros corporativos da QCM — nunca devem ser usadas
  para assuntos particulares.
- Funcionários comuns podem **arquivar** conversas conforme permissão,
  mas não podem **apagá-las definitivamente**.
- Rosa pode: atribuir e transferir projetos; criar, alterar e desativar
  usuários; modificar papéis e permissões; visualizar capacidade, custos,
  riscos e falhas.
- Futuramente, Rosa poderá usar um modo de visualização "como outro
  usuário", inicialmente somente leitura.
- **Limite explícito:** isso não autoriza acesso irrestrito a WhatsApp
  pessoal, e-mail pessoal ou contas externas não conectadas e não
  autorizadas (ver `RISKS.md` R-04).

**Auditoria administrativa (obrigatória, decisão confirmada).** Toda ação
administrativa sensível deve futuramente registrar: ator, assistente
utilizada, data e hora, tipo da ação, objeto afetado, projeto ou usuário
relacionado, valor anterior, valor novo, resultado, identificador de
correlação da operação e justificativa (quando a ação exigir exceção).

A abertura ou exportação de conversas corporativas pela Rosa deve ser
auditável — não é necessário registrar cada rolagem ou mensagem
renderizada, mas acessos relevantes, exportações e ações administrativas
devem deixar evidência. **O log de auditoria não pode ser apagado pela
interface operacional comum.** Detalhes de RLS (quem pode consultar o
próprio log, retenção, etc.) são tratados nos Dias 2 e 3.

## 6. Eventos importantes

- Cliente registrado pelo vendedor
- Grupo externo criado
- Onboarding iniciado / preenchido / concluído
- Formulário de design respondido
- Pesquisa de mercado concluída
- Produção inicial disparada (roteiros + imagens gerados)
- Conteúdo enviado para revisão / correção solicitada / aprovado
- Campanha agendada / preparada / publicada
- Declaração de lançamento registrada
- Reunião oferecida / agendada / realizada / cancelada / não comparecida
- Transcrição registrada
- Planilha de métricas recebida / planilha ausente (pendência)
- Relatório semanal gerado / revisado / enviado
- Avaliação parcial gerada / aprovada
- Plano de ação definido
- Relatório mensal gerado / enviado
- Projeto entrou em escala
- Playbook gerado / aprovado
- Aumento de verba sugerido / aprovado
- Projeto transferido entre gestores
- Consolidação trimestral / anual gerada
- Risco identificado / mitigado
- Alerta emitido / resolvido
- Limite de custo de IA atingido (50% / 80% / 100%)
- Evento de auditoria registrado

## 7. Estados conceituais

Diferenciação importante: **estado** é uma condição persistente de uma
entidade; **tarefa** é uma unidade de trabalho com prazo; **alerta** é uma
notificação disparada por uma condição; **evento** é um fato imutável
registrado no tempo (inclusive para fins de auditoria). Um evento pode
causar uma transição de estado, gerar uma tarefa ou disparar um alerta,
mas os quatro conceitos não são intercambiáveis.

### 7.1 Projeto

`Criado → Pré-onboarding → Onboarding → Aguardando formulário → Produção
inicial → Aguardando aprovação → Janela de lançamento → Campanha publicada
→ Rampagem → Operação recorrente → Escala → (Em risco | Pausado) →
Encerrado → Arquivado`

`Em risco` e `Pausado` são estados que podem ocorrer a partir de qualquer
ponto de `Onboarding` em diante, não apenas ao final. `Em risco` não é
necessariamente sequencial — é uma sobreposição sinalizada por um risco
ativo (ver `RISKS.md`) sobre um projeto que continua em seu estado
principal.

### 7.2 Reunião

`Sugerida → Oferecida → Agendada → (Realizada | Cancelada pelo cliente |
Cancelada pela QCM | Cliente indisponível | Não comparecimento) →
Processada → Transcrição registrada`

Somente reuniões que chegam a `Realizada` e são de tipo alinhamento ou
treinamento contam como contato semanal oficial (seção 5.6).

### 7.3 Conteúdo (roteiro, imagem, vídeo)

`Aguardando requisitos → Na fila → Em geração → Gerado → Em revisão →
(Correção solicitada → Corrigido → Em revisão) → Aprovado internamente →
Enviado ao cliente → (Aprovado pelo cliente | Reprovado pelo cliente) →
Armazenado no Drive`

### 7.4 Relatório

`Aguardando dados → Dados incompletos → Em geração → Gerado → Aguardando
revisão → (Correção solicitada → Em geração) → Aprovado → Enviado →
Arquivado`

### 7.5 Integração

`Não configurada → Conectando → Ativa → (Com atenção | Expirada | Com
falha) → Desconectada`

`Com atenção` cobre casos de degradação não fatal (ex.: rate limit
próximo do limite); `Expirada` cobre credenciais/tokens vencidos; `Com
falha` cobre erro ativo de chamada.

### 7.6 Tarefa (decidido no Dia 6, Sessão 1)

> Esta seção listava as cinco entidades com máquina de estado definida
> sem incluir Tarefa — a lacuna era deliberada, não um esquecimento (ver
> nota no topo desta seção). Preenchida só quando Caio decidiu o
> vocabulário, antes de qualquer migration ser escrita.

```
pendente → em_andamento → concluida
pendente | em_andamento → cancelada
concluida → em_andamento (reabrir)
```

Nenhuma outra transição existe — nem `pendente → concluida` direto, nem
`cancelada → concluida`/`em_andamento`. Arquivamento (`archived_at`) é
independente do status, mesmo padrão já usado por `projects.archived_at`
ao lado de `projects.stage` — uma tarefa em qualquer status pode ser
arquivada sem precisar de um quinto status. Detalhe completo do schema e
das funções de transação em `docs/TASKS_AND_RECURRENCES.md`.

## 8. Invariantes

- Um projeto tem exatamente um código de 5 algarismos, atribuído uma única
  vez, nunca reutilizado mesmo após arquivamento.
- Um gestor tem exatamente um código de 3 algarismos, atribuído uma única
  vez, nunca reutilizado mesmo após desligamento.
- Um projeto tem sempre um único gestor responsável em um dado instante
  (transferência troca o gestor, não duplica a responsabilidade).
- Nenhuma campanha é considerada publicada sem declaração de lançamento
  registrada.
- Nenhum conteúdo gerado por IA é publicado sem aprovação humana.
- Nenhuma consolidação de memória remove dado de auditoria, aprovação ou
  decisão subjacente — apenas resume.
- Clientes nunca têm credenciais de acesso à AV.

## 9. Dados obrigatórios

- Todo projeto: código de projeto, nome da empresa, nome do decisor,
  gestor responsável, data de início do onboarding.
- Todo gestor: código de gestor, nome, papel.
- Toda declaração de lançamento: projeto, gestor, data, horário,
  plataforma, campanha (ver seção 5.3; campos exatos a formalizar no
  schema físico do Dia 2).
- Toda planilha de métricas semanal: projeto, semana de referência,
  métricas de desempenho e cliques.

## 10. Dados mutáveis e imutáveis

| Dado                                                | Mutabilidade                                                                                                                            |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Código de gestor                                    | Imutável após criação                                                                                                                   |
| Código de projeto                                   | Imutável após criação, inclusive em transferências                                                                                      |
| Nome da empresa                                     | Mutável                                                                                                                                 |
| Nome do decisor                                     | Mutável                                                                                                                                 |
| Gestor responsável pelo projeto                     | Mutável (via transferência formal)                                                                                                      |
| Informações de onboarding                           | Mutável, potencialmente sujeita a janela de 14 dias entre alterações (hipótese, Q-MEM-01)                                               |
| Registros de auditoria                              | Imutável                                                                                                                                |
| Aprovações registradas                              | Imutável (uma nova decisão gera novo registro, não sobrescreve o anterior)                                                              |
| Dados operacionais detalhados do trimestre corrente | Mutável até a consolidação; após consolidação trimestral, o resumo é preservado e os dados brutos seguem política de retenção a definir |

## 11. Regras temporais

> **Fuso e persistência (decisão confirmada na Sessão 3 — ver
> `DECISIONS.md`):** o fuso operacional oficial da aplicação é
> `America/Maceio`. Datas persistidas usam **UTC**; cálculos e exibição
> operacional (dias úteis, horários padrão, prazos) usam
> **`America/Maceio`**. `America/Sao_Paulo` foi removido como hipótese —
> mesmo operando hoje em UTC−3 igual a Maceió, o identificador de fuso
> correto para a localização operacional da QCM é `America/Maceio`.
> **Nenhum cálculo de data pode depender do fuso local da máquina que
> executa o código** (servidor de desenvolvimento, CI, etc.).

- Onboarding: referência de 10 dias úteis, **configurável pela Rosa**;
  publicação de campanhas nos 3 últimos dias úteis dessa janela.
- Operação diária: mensagem de bom-dia gerada em cada dia útil, horário
  inicial de referência **07h30** (`America/Maceio`, configurável); agenda
  diária gerada com horário inicial de referência **08h00** (configurável).
- Operação semanal: agenda apresentada toda segunda-feira; planilha de
  métricas obrigatória semanalmente, com prazo inicial de referência
  **12h de segunda-feira** (`America/Maceio`, configurável).
- Ciclo mensal: avaliação parcial entre os dias 25 e 31; produção entre os
  dias 1 e 7; relatório mensal entregue até o dia 7.
- Primeiros 90 dias: avaliação parcial revisada obrigatória para liberar o
  próximo ciclo de produção.
- Escala: a partir de aproximadamente 90 dias (marco aproximado, não uma
  data exata por projeto — critério de transição a refinar).
- Memória: consolidação ao final de cada trimestre; consolidação anual ao
  final do ano civil (calendário exato — civil vs. fiscal — não
  confirmado, mas assumido civil por padrão).
- Calendário de dias úteis: segunda a sexta, mais uma **fonte configurável
  de feriados**. A lista exata de feriados considerados ainda não está
  definida (`OPEN_QUESTIONS.md` Q-OPS-02, não bloqueadora do Dia 2) — a
  estratégia definitiva de feriados será implementada quando as rotinas
  temporais forem desenvolvidas (principalmente Dias 11, 13 e 14).

## 12. Regras de aprovação humana

Ver seção 5.10 para a lista consolidada. Regra geral: qualquer artefato
que influencie decisão comercial, gasto, publicação externa ou remoção de
dado exige um humano identificável como aprovador, registrado como evento
de auditoria — nunca uma aprovação implícita ou automática por IA.

## 13. Origem e destino das informações

| Informação                                        | Origem                                                  | Destino/uso                                                                                                                                   |
| ------------------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Dados iniciais do cliente/decisor                 | Vendedor (registro manual)                              | Cadastro do projeto na AV                                                                                                                     |
| Respostas do formulário de design                 | Google Forms                                            | Cadastro do projeto; gatilho de produção inicial                                                                                              |
| Transcrições                                      | Google Meet (gravação) → processamento                  | Memória do projeto; relatórios                                                                                                                |
| Planilha de métricas                              | Meta Ads (exportação manual) → upload na AV             | Relatórios semanais/mensais; consolidações                                                                                                    |
| Tarefas                                           | AV (fonte da verdade)                                   | Espelhadas no Trello                                                                                                                          |
| Arquivos de cliente (imagens, vídeos, documentos) | AV / cliente                                            | Armazenados no Google Drive                                                                                                                   |
| Leads de landing page                             | Landing Page → webhook da AV                            | Validação e armazenamento na AV; encaminhamento ao Cremona (correção da Sessão 3 — a direção é Landing Page → AV → Cremona, não Cremona → AV) |
| Declaração de lançamento                          | Gestor (confirmação manual na AV)                       | Estado do projeto; relatórios; auditoria                                                                                                      |
| Aprovações                                        | Decisor (cliente, externamente) e gestor (internamente) | Registro de auditoria; transição de estado do conteúdo                                                                                        |

O banco da AV é sempre o destino final de consolidação; nenhuma dessas
origens externas é tratada como fonte de verdade paralela (ver
`ARCHITECTURE.md`, seção "AV como fonte central da verdade").
