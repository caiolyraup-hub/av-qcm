# FLOWS.md — Fluxos operacionais da AV da QCM

> Cada fluxo referencia entidades e regras definidas em
> [`DOMAIN.md`](./DOMAIN.md) e módulos definidos em [`MODULES.md`](./MODULES.md).
> Os diagramas Mermaid ilustram apenas os pontos mais estruturais; a
> descrição textual de cada fluxo é a referência completa.

## Diagrama 1 — Ciclo de vida do projeto

```mermaid
stateDiagram-v2
    [*] --> Criado
    Criado --> PreOnboarding
    PreOnboarding --> Onboarding
    Onboarding --> AguardandoFormulario
    AguardandoFormulario --> ProducaoInicial
    ProducaoInicial --> AguardandoAprovacao
    AguardandoAprovacao --> JanelaDeLancamento
    JanelaDeLancamento --> CampanhaPublicada
    CampanhaPublicada --> Rampagem
    Rampagem --> OperacaoRecorrente
    OperacaoRecorrente --> Escala
    OperacaoRecorrente --> EmRisco
    Escala --> EmRisco
    EmRisco --> OperacaoRecorrente
    OperacaoRecorrente --> Pausado
    Pausado --> OperacaoRecorrente
    Escala --> Encerrado
    OperacaoRecorrente --> Encerrado
    Encerrado --> Arquivado
    Arquivado --> [*]
```

## Diagrama 2 — Onboarding

```mermaid
flowchart TD
    A[Contrato assinado] --> B[Vendedor registra cliente/decisor]
    B --> C[Onboarding iniciado]
    C --> D[Pesquisa de mercado]
    C --> E[Formulário de design enviado]
    D --> F{Onboarding preenchido<br/>e formulário respondido?}
    E --> F
    F -- Não --> F
    F -- Sim --> G[Produção inicial disparada:<br/>5 roteiros + 5 imagens]
    G --> H[Revisão e aprovação humana]
    H --> I[Janela final: publicação<br/>nos últimos 3 dias úteis]
    I --> J[Declaração de lançamento]
    J --> K[Onboarding concluído]
```

## Diagrama 3 — Operação semanal e mensal

```mermaid
flowchart TD
    subgraph Semanal
        SA[Segunda-feira:<br/>AV apresenta agenda] --> SB[Planilha de métricas<br/>enviada pelo gestor]
        SB --> SC[Relatório semanal gerado]
        SC --> SD[Gestor revisa e otimiza]
        SD --> SE[Alinhamento ou treinamento<br/>oferecido/realizado]
    end
    subgraph Mensal
        MA["Dias 25-31: avaliação parcial"] --> MB[Gestor aprova/corrige]
        MB --> MC[Plano de ação definido<br/>com o cliente]
        MC --> MD["Dias 1-7: produção do ciclo"]
        MD --> ME[Relatório mensal<br/>entregue até dia 7]
    end
    SE -.alimenta.-> MA
    ME -.reinicia.-> SA
```

## Diagrama 4 — Memória trimestral e anual

```mermaid
flowchart LR
    A[Dados operacionais<br/>detalhados do trimestre] --> B[Fim do trimestre]
    B --> C[Consolidação trimestral]
    C --> D{4ª consolidação<br/>do ano?}
    D -- Não --> E[Memória de longo prazo]
    D -- Sim --> F[Consolidação anual]
    F --> E
    E --> G[Onboarding, decisões,<br/>aprovações e auditoria<br/>preservados sem remoção]
```

---

## 1. Contrato assinado até preparação do onboarding

- **Ator responsável:** Vendedor.
- **Gatilho:** contrato assinado pelo cliente.
- **Pré-condições:** cliente e decisor identificados.
- **Etapas:** registrar cliente/decisor/empresa/aniversários → criar grupo
  de comunicação externo → dar as boas-vindas → agendar onboarding →
  entregar informações à operação.
- **Decisões:** nenhuma decisão de negócio relevante além da confirmação
  dos dados coletados.
- **Dados gerados:** registro de cliente e decisor; projeto criado com
  código de 5 algarismos; agendamento inicial.
- **Sistemas envolvidos:** AV (cadastro); ferramenta de comunicação externa
  (grupo, fora do escopo técnico desta sessão).
- **Aprovações:** nenhuma aprovação formal nesta etapa.
- **Resultado esperado:** projeto criado, com onboarding agendado e dados
  suficientes para a operação assumir.
- **Estados de falha:** dados obrigatórios ausentes; decisor não
  identificado.
- **Forma de retomada:** vendedor completa os dados pendentes antes do
  onboarding começar oficialmente.
- **Evidência de conclusão:** projeto no estado `Criado`/`Pré-onboarding`
  com dados obrigatórios preenchidos.
- **Evento de auditoria necessário:** cliente registrado; projeto criado.

## 2. Onboarding até preenchimento do formulário de design

- **Ator responsável:** Gestor/Operacional.
- **Gatilho:** onboarding agendado.
- **Pré-condições:** projeto no estado `Pré-onboarding` ou `Onboarding`.
- **Etapas:** coleta de acessos → envio da Guia do Parceiro → pesquisa de
  mercado (e complementar, se necessária) → envio do formulário de design
  → acompanhamento até resposta.
- **Decisões:** necessidade ou não de pesquisa complementar.
- **Dados gerados:** pesquisa de mercado; respostas do formulário de
  design.
- **Sistemas envolvidos:** Google Forms; Google Drive (acessos/materiais).
  A conexão OAuth segura com o Google Workspace (Dia 7, Sessão 1,
  `docs/GOOGLE_WORKSPACE.md`) e o provisionamento real de pastas (Dia 7,
  Sessão 2, `docs/GOOGLE_DRIVE.md`) existem. **Atualizado no Dia 7,
  Sessão 3:** a fundação de provisionamento de um Google Form real de
  **onboarding** (não publicado, movido para `01 — Onboarding`) também
  existe — `docs/GOOGLE_FORMS.md`. O formulário citado neste fluxo
  ("formulário de design") é um contrato diferente (17 campos,
  `DATA_MODEL.md`), ainda sem template Forms próprio; o fluxo completo
  (criação automática por gatilho, leitura de resposta, upload de
  material, publicação) continua sem implementação — Dia 11 em diante,
  dependente também da decisão pendente `Q-GFM-01`
  (`docs/OPEN_QUESTIONS.md`).
- **Aprovações:** nenhuma aprovação externa formal; validação interna de
  que a pesquisa está suficiente.
- **Resultado esperado:** formulário de design respondido e pesquisa
  concluída, projeto pronto para o gatilho de produção inicial.
- **Estados de falha:** formulário não respondido dentro do prazo;
  pesquisa insuficiente.
- **Forma de retomada:** gestor reforça cobrança ao cliente; AV sinaliza
  pendência (ver Notificações).
- **Evidência de conclusão:** evento "formulário de design respondido"
  registrado.
- **Evento de auditoria necessário:** formulário de design respondido.

## 3. Gatilho de geração de roteiros e imagens

- **Ator responsável:** AV (automático), supervisionado pelo Gestor.
- **Gatilho:** onboarding preenchido **e** formulário de design
  respondido (condição dupla, ver `DOMAIN.md` seção 5.2).
- **Pré-condições:** ambos os requisitos completos e registrados.
- **Etapas:** verificação da condição dupla → disparo da geração via
  Orquestração de IA → produção de 5 roteiros e 5 imagens.
- **Decisões:** nenhuma decisão humana nesta etapa — é um gatilho
  determinístico; a decisão humana ocorre na aprovação seguinte (fluxo 4).
- **Dados gerados:** 5 roteiros e 5 imagens no estado `Gerado`.
- **Sistemas envolvidos:** Orquestração de IA (OpenAI/Anthropic,
  planejado).
- **Aprovações:** nenhuma nesta etapa — a geração em si não é uma
  aprovação.
- **Resultado esperado:** conteúdo pronto para entrar em revisão.
- **Estados de falha:** geração disparada antes dos requisitos completos
  (defeito a prevenir — ver `RISKS.md` R-22); falha do provedor de IA.
- **Forma de retomada:** reprocessar a geração após corrigir a falha,
  preservando idempotência (não duplicar conteúdo já gerado).
- **Evidência de conclusão:** 5 roteiros + 5 imagens no estado `Gerado`.
- **Evento de auditoria necessário:** produção inicial disparada.

## 4. Aprovação do conteúdo

- **Ator responsável:** Gestor (revisão interna) e Cliente/Decisor
  (aprovação externa).
- **Gatilho:** conteúdo no estado `Gerado`.
- **Pré-condições:** conteúdo gerado pelo fluxo 3 ou pelo ciclo mensal
  (fluxo 14).
- **Etapas:** gestor revisa → aprova internamente ou solicita correção →
  se aprovado, envia ao cliente → cliente aprova ou reprova.
- **Decisões:** aprovar, corrigir ou reprovar, em cada uma das duas
  instâncias (interna e externa).
- **Dados gerados:** registro de aprovação/correção/reprovação.
- **Sistemas envolvidos:** AV; canal externo de comunicação com o cliente
  (fora do escopo técnico da AV nesta fase).
- **Aprovações:** aprovação interna do gestor; aprovação externa do
  cliente/decisor.
- **Resultado esperado:** conteúdo no estado `Aprovado pelo cliente`,
  pronto para uso na campanha ou gravação de vídeo.
- **Estados de falha:** ciclo de correção sem convergência; cliente não
  responde.
- **Forma de retomada:** nova rodada de correção; escalonamento pelo
  gestor se o cliente não responder.
- **Evidência de conclusão:** evento de aprovação pelo cliente registrado.
- **Evento de auditoria necessário:** conteúdo aprovado/reprovado (interno
  e externo, separadamente).

## 5. Janela final do onboarding e publicação das campanhas

- **Ator responsável:** Gestor.
- **Gatilho:** entrada nos últimos 3 dias úteis da janela de onboarding
  (10 dias úteis de referência).
- **Pré-condições:** conteúdo aprovado (fluxo 4); protocolo de campanha
  definido (ver `DOMAIN.md` seção 5.11).
- **Etapas:** configurar campanha conforme protocolo → agendar → preparar
  → publicar.
- **Decisões:** qual estratégia comercial aplicar (promocional,
  agendamento de valor, salão express, visitas ao perfil).
- **Dados gerados:** campanha nos estados `agendada` → `preparada` →
  `publicada`.
- **Sistemas envolvidos:** Meta Ads (operação manual no MVP).
- **Aprovações:** confirmação do gestor em cada transição de estado da
  campanha.
- **Resultado esperado:** campanha publicada dentro da janela de 3 dias
  úteis finais.
- **Estados de falha:** janela estourada sem publicação; nenhuma
  publicação confirmada (ver fluxo 6).
- **Forma de retomada:** publicação tardia registrada com observação;
  risco sinalizado se recorrente.
- **Evidência de conclusão:** campanha no estado `publicada`.
- **Evento de auditoria necessário:** campanha publicada.

## 6. Declaração de campanha publicada

- **Ator responsável:** Gestor.
- **Gatilho:** campanha efetivamente publicada no Meta Ads.
- **Pré-condições:** campanha no estado `preparada`.
- **Etapas:** gestor informa à AV qual cliente teve a campanha publicada →
  preenche projeto, gestor, data, horário, plataforma, campanha e
  observação (campos exatos a formalizar no Dia 2) → AV registra a
  declaração.
- **Decisões:** nenhuma — é um registro factual, não uma decisão de
  negócio.
- **Dados gerados:** declaração de lançamento.
- **Sistemas envolvidos:** AV.
- **Aprovações:** o próprio ato de declarar é, por definição, uma
  confirmação humana; não requer aprovação adicional.
- **Resultado esperado:** onboarding pode ser concluído (invariante:
  nenhum onboarding conclui sem essa declaração).
- **Estados de falha:** declaração ausente mesmo com campanha no ar
  (`RISKS.md` R-23).
- **Forma de retomada:** cobrança automática de pendência até a
  declaração ser registrada.
- **Evidência de conclusão:** declaração de lançamento registrada.
- **Evento de auditoria necessário:** declaração de lançamento registrada.

## 7. Transição do onboarding para rampagem

- **Ator responsável:** AV (transição de estado), supervisionada pelo
  Gestor.
- **Gatilho:** declaração de lançamento registrada.
- **Pré-condições:** onboarding com todos os requisitos cumpridos.
- **Etapas:** onboarding concluído → projeto passa para `Rampagem`.
- **Decisões:** nenhuma decisão adicional — transição automática após a
  invariante ser satisfeita.
- **Dados gerados:** mudança de estado do projeto; relatório de
  onboarding consolidado.
- **Sistemas envolvidos:** AV.
- **Aprovações:** implícita na cadeia de aprovações já cumpridas nos
  fluxos 4 e 6.
- **Resultado esperado:** projeto em `Rampagem`, iniciando a cadência
  operacional recorrente.
- **Estados de falha:** transição disparada sem a declaração de
  lançamento (bloqueado pela invariante).
- **Forma de retomada:** não aplicável — a transição só ocorre quando a
  pré-condição é satisfeita.
- **Evidência de conclusão:** projeto no estado `Rampagem`.
- **Evento de auditoria necessário:** onboarding concluído.

## 8. Rotina diária do gestor

- **Ator responsável:** Gestor.
- **Gatilho:** início de cada dia útil.
- **Pré-condições:** projeto em `Rampagem` ou `Operação recorrente` (ou
  qualquer estado ativo).
- **Etapas:** AV gera mensagem de bom-dia por cliente → AV apresenta
  tarefas, prazos, pendências e alertas → gestor revisa e envia a
  mensagem manualmente → gestor faz breve verificação de campanhas e
  sistema comercial do cliente.
- **Decisões:** ajustar ou não o texto da mensagem antes de enviar.
- **Dados gerados:** mensagem gerada; registro de envio manual.
- **Sistemas envolvidos:** AV; canal externo de mensagem (WhatsApp, fora
  do escopo técnico desta sessão).
- **Aprovações:** o envio manual é, em si, a aprovação da mensagem.
- **Resultado esperado:** cliente recebe contato diário; gestor está
  ciente de pendências do dia.
- **Estados de falha:** mensagem gerada mas não enviada; pendência não
  tratada.
- **Forma de retomada:** pendência permanece visível até resolução.
- **Evidência de conclusão:** mensagem enviada; pendências revisadas.
- **Evento de auditoria necessário:** mensagem gerada (envio manual não
  auditável automaticamente nesta fase — ver `OPEN_QUESTIONS.md` Q-OPS-03).

## 9. Rotina de segunda-feira

- **Ator responsável:** Gestor.
- **Gatilho:** segunda-feira, início do dia útil.
- **Pré-condições:** projeto ativo.
- **Etapas:** AV apresenta a agenda operacional da semana → gestor
  organiza a semana com base nela.
- **Decisões:** priorização das tarefas da semana.
- **Dados gerados:** agenda semanal apresentada.
- **Sistemas envolvidos:** AV; Trello (espelhamento de tarefas).
- **Aprovações:** nenhuma formal.
- **Resultado esperado:** gestor com visão clara da semana.
- **Estados de falha:** agenda desatualizada por falha de sincronização
  com tarefas/Trello.
- **Forma de retomada:** regeneração da agenda a partir do estado atual
  das tarefas.
- **Evidência de conclusão:** agenda semanal exibida e revisada.
- **Evento de auditoria necessário:** não crítico — evento operacional de
  rotina, sem exigência de auditoria formal.

## 10. Envio e validação da planilha de métricas

- **Ator responsável:** Gestor.
- **Gatilho:** obrigação semanal (segunda-feira, referência).
- **Pré-condições:** campanha publicada e ativa.
- **Etapas:** gestor exporta a planilha do Meta Ads → faz upload na AV →
  AV valida formato mínimo e normaliza métricas.
- **Decisões:** nenhuma decisão de negócio — validação técnica de
  formato.
- **Dados gerados:** métricas normalizadas do projeto/semana.
- **Sistemas envolvidos:** Meta Ads (exportação manual); AV (upload).
- **Aprovações:** nenhuma aprovação formal — é um dado de entrada.
- **Resultado esperado:** métricas disponíveis para o relatório semanal.
- **Estados de falha:** planilha ausente (gera pendência e cobrança
  operacional); formato alterado pelo Meta Ads (`RISKS.md` R-15).
- **Forma de retomada:** gestor reenvia a planilha corrigida; pendência é
  encerrada ao receber a planilha válida.
- **Evidência de conclusão:** planilha recebida e normalizada com
  sucesso.
- **Evento de auditoria necessário:** planilha recebida / planilha
  ausente.

## 11. Relatório semanal e otimizações

- **Ator responsável:** AV (geração) e Gestor (revisão/execução).
- **Gatilho:** métricas normalizadas disponíveis (fluxo 10).
- **Pré-condições:** planilha da semana processada.
- **Etapas:** AV produz relatório, sugestões e visão estratégica → gestor
  revisa, comenta e realiza as otimizações → gestor oferece/agenda
  alinhamento ou treinamento semanal.
- **Decisões:** quais otimizações aplicar; aceitar ou não as sugestões da
  IA.
- **Dados gerados:** relatório semanal; registro de otimizações
  executadas.
- **Sistemas envolvidos:** AV; Meta Ads (aplicação manual das
  otimizações, fora do MVP como automação).
- **Aprovações:** revisão obrigatória do gestor antes de considerar o
  relatório concluído.
- **Resultado esperado:** relatório revisado e otimizações aplicadas;
  contato semanal oferecido.
- **Estados de falha:** relatório com números sem origem rastreável
  (`RISKS.md` R-10); alucinação (`RISKS.md` R-08).
- **Forma de retomada:** regeneração do relatório a partir dos dados
  validados; correção manual se necessário.
- **Evidência de conclusão:** relatório no estado `Aprovado`/`Enviado`.
- **Evento de auditoria necessário:** relatório semanal gerado/aprovado.

## 12. Reunião oferecida, agendada, realizada ou recusada

- **Ator responsável:** Gestor (oferece/agenda), Cliente (aceita/recusa).
- **Gatilho:** obrigação de contato semanal oficial (fluxo 11) ou
  necessidade pontual de alinhamento/treinamento.
- **Pré-condições:** projeto ativo.
- **Etapas:** gestor oferece reunião → cliente aceita e agenda, ou não
  responde/recusa → se agendada, reunião ocorre ou é cancelada/não
  comparecida → se realizada, é processada e gera transcrição.
- **Decisões:** classificar a reunião como alinhamento ou treinamento;
  registrar se foi realizada pelo Google Meet.
- **Dados gerados:** estado da reunião; transcrição (se realizada).
- **Sistemas envolvidos:** Google Meet.
- **Aprovações:** não aplicável — é um evento de relacionamento, não uma
  aprovação de artefato.
- **Resultado esperado:** contato semanal oficial cumprido (se realizada
  via Meet, como alinhamento ou treinamento).
- **Estados de falha:** cliente indisponível; omissão do gestor (reunião
  nunca oferecida); reunião tensa/com conflito (`RISKS.md` R-18).
- **Forma de retomada:** nova oferta de reunião na semana seguinte; risco
  sinalizado se o padrão se repetir.
- **Evidência de conclusão:** reunião no estado `Processada` com
  transcrição registrada (quando aplicável).
- **Evento de auditoria necessário:** cada transição de estado da reunião.

## 13. Avaliação parcial entre os dias 25 e 31

- **Ator responsável:** AV (geração) e Gestor (aprovação/correção).
- **Gatilho:** calendário — dias 25 a 31 do mês.
- **Pré-condições:** dados do mês disponíveis até o momento da geração.
- **Etapas:** AV reúne os dados do mês → produz avaliação parcial e
  sugestões para o mês seguinte → gestor corrige ou aprova (obrigatório)
  → gestor e cliente definem plano de ação, ângulos e ofertas.
- **Decisões:** aprovar ou corrigir a avaliação; definir o plano de ação
  com o cliente.
- **Dados gerados:** avaliação parcial; plano de ação.
- **Sistemas envolvidos:** AV.
- **Aprovações:** aprovação obrigatória do gestor; nos primeiros 90 dias,
  essa aprovação é pré-condição para liberar o ciclo seguinte de
  produção.
- **Resultado esperado:** plano de ação definido, pronto para alimentar o
  fluxo 14.
- **Estados de falha:** avaliação não revisada a tempo, bloqueando o
  ciclo seguinte (nos primeiros 90 dias).
- **Forma de retomada:** gestor completa a revisão pendente antes do
  início do próximo ciclo.
- **Evidência de conclusão:** avaliação parcial aprovada.
- **Evento de auditoria necessário:** avaliação parcial gerada/aprovada;
  plano de ação definido.

## 14. Produção mensal entre os dias 1 e 7

- **Ator responsável:** AV (geração), Gestor (revisão/edição), Cliente
  (aprovação/gravação).
- **Gatilho:** calendário — dias 1 a 7 do mês; plano de ação aprovado
  (fluxo 13).
- **Pré-condições:** plano de ação definido.
- **Etapas:** AV produz 5 roteiros e 5 imagens → gestor analisa e solicita
  correções → cliente aprova ou reprova externamente → cliente grava 5
  vídeos → gestor edita os 5 vídeos (enquanto não houver Editor) →
  campanhas são atualizadas.
- **Decisões:** aprovar/corrigir conteúdo (mesma lógica do fluxo 4).
- **Dados gerados:** roteiros, imagens e vídeos do ciclo mensal; campanhas
  atualizadas.
- **Sistemas envolvidos:** AV; Meta Ads (atualização manual).
- **Aprovações:** aprovação interna (gestor) e externa (cliente),
  idêntica ao fluxo 4.
- **Resultado esperado:** conteúdo do mês produzido e campanhas
  atualizadas antes do fluxo 15.
- **Estados de falha:** atraso na gravação dos vídeos pelo cliente;
  sobrecarga do gestor como editor único (`RISKS.md` R-29).
- **Forma de retomada:** replanejamento do prazo interno; escalonamento
  se recorrente.
- **Evidência de conclusão:** vídeos aprovados e campanhas atualizadas.
- **Evento de auditoria necessário:** conteúdo aprovado/reprovado;
  campanha atualizada.

## 15. Relatório mensal

- **Ator responsável:** AV (montagem), Gestor (revisão/envio).
- **Gatilho:** virada do mês, com prazo até o dia 7.
- **Pré-condições:** dados do mês anterior consolidados.
- **Etapas:** AV monta o relatório completo do mês anterior → gestor
  revisa antes do envio → relatório é enviado.
- **Decisões:** aprovar o relatório para envio ou solicitar ajuste.
- **Dados gerados:** relatório mensal.
- **Sistemas envolvidos:** AV.
- **Aprovações:** revisão obrigatória do gestor antes do envio.
- **Resultado esperado:** relatório mensal entregue até o dia 7.
- **Estados de falha:** atraso além do dia 7; relatório com dados
  incompletos.
- **Forma de retomada:** priorização da finalização do relatório
  pendente.
- **Evidência de conclusão:** relatório no estado `Enviado`.
- **Evento de auditoria necessário:** relatório mensal gerado/enviado.

## 16. Escala após 90 dias

- **Ator responsável:** AV (identificação do marco), Gestor (condução),
  Cliente (aprovação).
- **Gatilho:** aproximadamente 90 dias de operação recorrente.
- **Pré-condições:** histórico suficiente de dados, decisões, testes e
  aprendizados acumulados.
- **Etapas:** AV informa que o projeto entrou em escala → reúne dados,
  decisões, testes e aprendizados → produz playbook comercial → gestor
  revisa → cliente aprova ou solicita alterações → após aprovação, gestor
  pode sugerir aumento de verba.
- **Decisões:** aprovar o playbook; sugerir ou não aumento de verba.
- **Dados gerados:** playbook comercial; sugestão de aumento de verba (se
  aplicável).
- **Sistemas envolvidos:** AV.
- **Aprovações:** revisão do gestor; aprovação do cliente; qualquer
  aumento de verba permanece sujeito a aprovação humana explícita (ver
  `DOMAIN.md` seção 5.10).
- **Resultado esperado:** projeto em `Escala`, com playbook aprovado.
- **Estados de falha:** marco de 90 dias tratado como data exata em vez
  de aproximada, gerando expectativa incorreta (critério de transição a
  refinar).
- **Forma de retomada:** revisão adicional do playbook se reprovado pelo
  cliente.
- **Evidência de conclusão:** playbook aprovado; projeto no estado
  `Escala`.
- **Evento de auditoria necessário:** playbook gerado/aprovado; aumento de
  verba sugerido/aprovado.

## 17. Transferência de projeto entre gestores pela Rosa

- **Ator responsável:** Proprietário, via Rosa.
- **Gatilho:** decisão administrativa de redistribuir carteira.
- **Pré-condições:** projeto existente com gestor responsável atual.
- **Etapas:** Rosa (Proprietário) seleciona o projeto e o novo gestor →
  confirma a transferência → AV atualiza o gestor responsável, preservando
  o código do projeto.
- **Decisões:** para qual gestor transferir; quando transferir.
- **Dados gerados:** registro de transferência; histórico de atribuições.
- **Sistemas envolvidos:** AV.
- **Aprovações:** a própria ação do Proprietário/Rosa é a aprovação —
  ação administrativa sensível, sempre auditada.
- **Resultado esperado:** projeto com novo gestor responsável, código
  inalterado.
- **Estados de falha:** transferência para gestor sem capacidade
  disponível (ver módulo Capacidade e custos); transferência concorrente.
- **Forma de retomada:** nova tentativa após resolução do conflito de
  concorrência.
- **Evidência de conclusão:** evento de transferência registrado com
  gestor anterior e novo gestor.
- **Evento de auditoria necessário:** projeto transferido.

## 18. Consolidação trimestral

- **Ator responsável:** AV (geração), supervisionada pelo Proprietário/
  Gestor.
- **Gatilho:** fim de um trimestre civil.
- **Pré-condições:** dados operacionais detalhados do trimestre
  disponíveis.
- **Etapas:** AV reúne os dados operacionais do trimestre → gera
  consolidação trimestral → preserva métricas normalizadas, onboarding,
  decisões, aprovações e auditoria sem remoção.
- **Decisões:** nenhuma decisão de negócio automática — é uma condensação
  de memória, sujeita à regra de não remover dados críticos.
- **Dados gerados:** consolidação trimestral.
- **Sistemas envolvidos:** AV.
- **Aprovações:** consolidações que possam remover informação exigem
  aprovação administrativa (ver `DOMAIN.md` seção 5.10); a consolidação
  em si, quando meramente aditiva/resumo, não remove dado subjacente.
- **Resultado esperado:** memória de longo prazo do projeto atualizada com
  o resumo do trimestre.
- **Estados de falha:** condensação perdendo fatos importantes
  (`RISKS.md` R-27).
- **Forma de retomada:** reprocessamento da consolidação a partir dos
  dados brutos preservados.
- **Evidência de conclusão:** consolidação trimestral gerada e associada
  ao projeto/organização.
- **Evento de auditoria necessário:** consolidação trimestral gerada.

## 19. Consolidação anual

- **Ator responsável:** AV (geração), supervisionada pelo Proprietário.
- **Gatilho:** fim do ano civil (calendário exato — civil vs. fiscal — não
  confirmado; ver `DOMAIN.md` seção 11).
- **Pré-condições:** quatro consolidações trimestrais do ano disponíveis.
- **Etapas:** AV reúne as quatro consolidações trimestrais → gera a
  consolidação anual.
- **Decisões:** nenhuma decisão de negócio automática.
- **Dados gerados:** consolidação anual.
- **Sistemas envolvidos:** AV.
- **Aprovações:** mesma regra da consolidação trimestral — remoção de
  informação exige aprovação administrativa.
- **Resultado esperado:** memória de longo prazo da organização/projeto
  atualizada com o resumo do ano.
- **Estados de falha:** trimestre faltante impedindo a consolidação anual
  completa.
- **Forma de retomada:** gerar consolidação anual parcial, sinalizando o
  trimestre ausente, até que a lacuna seja resolvida.
- **Evidência de conclusão:** consolidação anual gerada.
- **Evento de auditoria necessário:** consolidação anual gerada.

## 20. Tratamento de projeto em risco

- **Ator responsável:** AV (identificação do risco), Gestor (mitigação),
  Proprietário/Rosa (escalonamento, se necessário).
- **Gatilho:** condição de risco detectada (ex.: planilha ausente
  recorrente, resultado comercial em queda por 60 dias, cliente sem
  vender há mais de um mês, reunião tensa recorrente).
- **Pré-condições:** projeto em qualquer estado ativo (`Onboarding` em
  diante).
- **Etapas:** AV identifica e registra o risco (ver `RISKS.md`) → emite
  alerta → gestor avalia e aplica mitigação → se não resolvido, risco é
  escalado ao Proprietário/Rosa.
- **Decisões:** classificar severidade; decidir mitigação; decidir
  escalonamento.
- **Dados gerados:** registro de risco; alerta; plano de mitigação.
- **Sistemas envolvidos:** AV.
- **Aprovações:** escalonamento e qualquer ação corretiva sensível
  (ex.: pausar o projeto) exigem decisão humana explícita.
- **Resultado esperado:** risco mitigado ou projeto movido para estado
  `Pausado`/`Encerrado` conforme decisão humana.
- **Estados de falha:** risco não tratado a tempo, evoluindo para perda
  do cliente.
- **Forma de retomada:** reavaliação periódica do risco até resolução ou
  encerramento formal do projeto.
- **Evidência de conclusão:** risco com status `Mitigado` ou projeto com
  estado atualizado refletindo a decisão tomada.
- **Evento de auditoria necessário:** risco identificado/mitigado; decisão
  de escalonamento registrada.

## 21. Navegação da interface interna (Dia 4, Sessão 2)

Este fluxo não substitui os fluxos operacionais acima. Ele descreve apenas como
o usuário deve se orientar no shell enquanto os módulos reais ainda não existem:

1. O usuário entra em `/app` e vê Hoje como central diária.
2. Hoje destaca a AV como caminho principal para análise e decisão futura.
3. Quando uma pendência apontar para um projeto, o caminho será abrir Cliente
   360 e voltar para a AV com contexto do projeto.
4. Reuniões, Produção, Aprovações e Relatórios mostram os caminhos futuros entre
   registros, revisão humana e tarefas.
5. Carteira e Rosa mostram o caminho futuro de risco até projeto ou gestor
   responsável.

Detalhe dos caminhos de interface em `docs/USER_FLOWS.md`.

## 22. Reconciliação manual Trello (Dia 6, Sessão 3)

- **Ator responsável:** Proprietário/Rosa ou Administrador.
- **Gatilho:** suspeita de divergência entre tarefa da AV e card Trello,
  falha na outbox, ou rotina manual de saúde da integração.
- **Pré-condições:** credenciais Trello configuradas, quadro vinculado,
  tarefa já vinculada a card ou link com marcador conhecido.
- **Etapas:** abrir `/app/configuracoes/trello` → revisar saúde e cards
  vinculados → abrir a tarefa → rodar prévia somente leitura → conferir
  diferenças em português → confirmar correção, reparo de mapeamento ou
  recriação separadamente.
- **Decisões:** aplicar ou não a correção; reparar ou não um ID externo
  antigo; recriar ou não um card ausente.
- **Dados gerados:** metadados seguros de reconciliação/retry, eventos de
  auditoria administrativa para reparo/recriação.
- **Sistemas envolvidos:** AV e Trello.
- **Aprovações:** toda mutação exige confirmação explícita; ambiguous
  exige resolução humana fora da automação.
- **Resultado esperado:** o mesmo card volta a refletir a AV sem apagar
  comentários, anexos, checklists, labels, membros, votos ou histórico do
  Trello.
- **Estados de falha:** credenciais ausentes, 401/403, quadro/lista
  ausente ou fechado, card ausente, marcador ambíguo, resposta remota
  inválida, 429/5xx/rede/timeout retryable.
- **Forma de retomada:** retry manual para falhas retryable dentro do
  limite; reparo/recriação confirmados; procedimento manual para
  board/list ausente.
- **Evidência de conclusão:** nova prévia reporta `in_sync`, mesmo
  `external_card_id`, nenhuma duplicata criada.
- **Evento de auditoria necessário:** reparo de mapeamento e recriação de
  card.
