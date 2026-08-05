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
