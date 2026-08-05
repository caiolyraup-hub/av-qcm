# SCOPE.md — Escopo do MVP

> Referência normativa de escopo. Em caso de dúvida sobre se algo pertence
> ou não ao MVP, este documento decide — não `PRODUCT.md` (que dá a visão
> geral) nem a intuição de quem está implementando.

## Critérios que impedem o crescimento silencioso do escopo

1. Nenhuma funcionalidade listada em "Fora do MVP" pode ser implementada
   sem que este documento seja atualizado primeiro, em uma sessão que
   registre explicitamente a mudança de escopo em `DECISIONS.md`.
2. Nenhuma integração externa é instalada como dependência antes de sua
   sessão de implementação estar autorizada (ver `AGENTS.md`).
3. Toda funcionalidade nova deve apontar para um item desta lista antes de
   ser iniciada; se não apontar, ela não pertence à sessão atual.
4. "Parece simples de adicionar" não é critério de inclusão no MVP.
5. Automação que public a, envia ou exclui algo em nome da QCM sem
   aprovação humana nunca está no MVP, independentemente de qual módulo a
   solicite (ver `DOMAIN.md` seção 5.10).

## 1. Incluído no MVP (referência de 21 dias úteis)

- Aplicação interna, com autenticação e papéis internos.
- Rosa com visão administrativa (projetos, gestores, conversas internas,
  atribuições, custos, riscos, histórico).
- Cadastro de usuários e gestores.
- Códigos de gestor (3 dígitos) e de projeto (5 dígitos).
- Cadastro e transferência de projetos.
- Estrutura padrão do Trello criada do zero.
- Integração com Google Drive e Google Forms.
- Entrada de respostas do formulário de design no cadastro do projeto.
- Registro de reuniões e transcrições.
- Chat da AV com contexto de projeto.
- Camada unificada de OpenAI e Anthropic.
- Geração de 5 roteiros e 5 imagens por ciclo.
- Upload das imagens no Google Drive.
- Onboarding com etapas e prazos.
- Declaração de campanha publicada.
- Tarefas diárias, semanais e mensais.
- Mensagem diária gerada automaticamente e enviada manualmente.
- Upload manual das planilhas do Meta Ads.
- Relatórios semanais, avaliações parciais e relatórios mensais.
- Revisão e aprovação humana em cada ponto definido em `DOMAIN.md`.
- Protocolo conceitual das campanhas (registro, não automação de
  publicação).
- Entrada de leads do Cremona orientada a eventos: `Landing Page →
webhook da AV → validação e armazenamento → encaminhamento ao Cremona`,
  com registro de recebimento, validação, tentativas, repetições,
  encaminhamento, resultado, falha e correlação com projeto/origem quando
  disponível (correção da Sessão 3 — ver seção 2 abaixo e `DECISIONS.md`).
- Alertas de risco.
- Capacidade, custo de IA e carteira.
- Consolidação trimestral e anual.
- Auditoria das ações importantes.
- Deploy do MVP somente no final do cronograma.

## 2. Fora do MVP

- Portal ou login do cliente.
- Aplicativo móvel nativo.
- Envio automático de mensagens para clientes (o envio é sempre manual).
- Automação direta e irrestrita do Meta Ads (criação/edição/pausa de
  campanhas por API sem confirmação humana).
- Edição automática completa dos vídeos.
- Substituição integral do Cremona.
- CRM comercial completo dentro da AV.
- Acesso irrestrito a conversas pessoais externas dos funcionários (Rosa
  lê apenas conversas corporativas realizadas dentro da AV e fontes
  corporativas autorizadas — ver `DOMAIN.md` e `RISKS.md` R-04).
- Faturamento ou cobrança de clientes.
- Design ornamental avançado e animações complexas.
- Microserviços (a arquitetura permanece monólito modular).
- Marketplace de integrações.
- Autonomia da IA para publicar campanhas, enviar relatórios/mensagens ou
  aumentar verba sem aprovação humana.
- Leitura histórica ampla do Cremona quando não existir API oficial para
  isso.
- Sincronização bidirecional completa entre a AV e o Cremona.
- Substituição integral do Cremona pela AV.
- Automação profunda do playbook comercial dentro do próprio Cremona.
- Papel de Editor como fluxo completo e separado (o gestor edita vídeos
  no MVP, conforme `DOMAIN.md`).

> **Correção da Sessão 3:** a Sessão 2 havia colocado _toda_ a entrada de
> leads via Cremona fora do MVP. Isso estava incorreto — o fluxo
> orientado a eventos (webhook de landing page) está incluído no MVP (ver
> seção 1 acima). Apenas os itens de integração profunda listados nesta
> seção permanecem fora do MVP.

## 3. Evoluções posteriores (pós-MVP)

- Editor como função separada, com fila e briefing próprios.
- Integração mais profunda com Meta Ads (leitura/escrita assistida por
  API, sempre com confirmação humana).
- Envio assistido ou automatizado de mensagens (mantendo aprovação
  humana, reduzindo esforço manual).
- Aplicativo móvel.
- Novos provedores de IA além de OpenAI/Anthropic.
- Automação de edição de vídeo.
- Mais integrações com CRMs, incluindo evolução do fluxo com o Cremona
  para leitura histórica e/ou sincronização bidirecional (o fluxo básico
  de entrada via webhook já está no MVP — ver seção 1).
- Portal externo para clientes, apenas se futuramente aprovado
  explicitamente — contraria por padrão o princípio de exclusão de
  acesso definido em `PRODUCT.md`.
- Indicadores avançados de produtividade e rentabilidade.

## 4. Relação com o cronograma

O MVP segue o **cronograma oficial de 21 dias úteis** definido no Plano
Mestre (3 sessões por dia, 63 sessões no total). O mapeamento completo,
dia a dia, com tema e saída principal, vive em `docs/MODULES.md`. Cada
módulo deste documento aponta seu dia principal, dependências e dia de
validação final ali. Esta correção substitui a convenção de fases
genéricas usada na Sessão 2 (ver `DECISIONS.md`).
