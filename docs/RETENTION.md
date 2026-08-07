# RETENTION.md — Política de retenção e memória

> Criado no Dia 2, Sessão 2. Formaliza como cada categoria de dado da AV
> é preservada, versionada, condensada ou eventualmente removida. Onde a
> tabela física já existe (`supabase/migrations/`), a política aponta
> para ela. Onde a tabela ainda não existe, a política registra a
> **regra pretendida** para quando o dia correspondente do MVP a
> implementar (ver `docs/MODULES.md`) — isso não é uma tabela criada
> nesta sessão, é a intenção documentada para não ser esquecida.
>
> Esta política não substitui `docs/DOMAIN.md` seção 5.9 (regras de
> memória) nem `docs/RISKS.md` R-05 (consentimento/finalidade/retenção
> ainda não formalizados juridicamente) — ela é a tradução operacional
> dessas regras para o schema físico.

## 1. Dados de onboarding

- **Natureza:** memória permanente do projeto — nunca removida por
  rotina, só por exclusão material aprovada administrativamente (ver
  seção 7).
- **Onde vive hoje:** `onboarding_records` (casca versionada:
  `version`, `status`, `data jsonb`, `completed_at`, `confirmed_by`).
- **Regra de versionamento:** cada alteração relevante deve gerar uma
  **nova versão** (nova linha, `version` incrementado), nunca sobrescrever
  `data` de uma versão já marcada `completed`. Isso já é a forma da
  tabela — o contrato de 26 campos que preenche `data` chega no Dia 11.
- **Trava de 14 dias entre alterações:** **ainda não implementada e não
  decidida** — `docs/OPEN_QUESTIONS.md` Q-MEM-01/Q-MEM-02 seguem abertas
  (bloqueiam o Dia 19, não este). Quando decidida, a trava se aplica
  entre a criação de duas versões consecutivas de um mesmo projeto, não
  a esta sessão.
- **O que NÃO fazer:** nunca fazer `UPDATE` do `data` de uma versão já
  `completed` — o padrão correto é sempre inserir uma nova versão.

## 2. Briefing de design (formulário de design)

- **Natureza:** histórico de respostas versionado — cada resposta do
  cliente ao Google Forms (ou revisão) é uma versão nova, preservando as
  anteriores.
- **Onde vive hoje:** `design_brief_versions`, mesma forma de
  `onboarding_records` (`version`, `status`, `data jsonb`,
  `completed_at`).
- **Regra:** idêntica à do onboarding — nova versão em vez de
  sobrescrita. O contrato de 17 campos chega no Dia 11/12.

## 3. Planilhas brutas do Meta Ads

- **Natureza:** dado de origem externa, retido pelo menos durante o
  trimestre operacional corrente, para permitir reprocessamento caso a
  normalização precise ser corrigida.
- **Onde vive hoje:** nenhuma tabela ainda — chega no Dia 15 (Importação
  de métricas do Meta Ads).
- **Regra pretendida:** a planilha bruta (ou uma referência/hash dela,
  a decidir no Dia 15 conforme volume de dados) é preservada no mínimo
  até o fechamento do trimestre operacional em que foi recebida;
  descarte antes disso não é permitido. Retenção além do trimestre é
  opcional/configurável, não obrigatória.
- **Risco relacionado:** `docs/RISKS.md` R-15 (mudança de formato),
  R-05 (finalidade/retenção de dado pessoal, se a planilha trouxer dado
  além de métrica agregada — ver `THREAT_MODEL.md` T-10).

## 4. Métricas normalizadas

- **Natureza:** dado derivado, estruturado, usado para análise semanal,
  mensal, trimestral e anual — este é o dado que efetivamente alimenta
  relatórios, não a planilha bruta.
- **Onde vive hoje:** nenhuma tabela ainda — chega no Dia 15/16.
- **Regra pretendida:** retenção longa (não há prazo de expiração
  automática previsto); é o principal insumo das consolidações
  trimestrais/anuais (seção 5) e não pode ser removida antes de uma
  consolidação que a resuma.

## 5. Consolidação trimestral e anual

- **Natureza:** condensação de números, dados, decisões e acontecimentos
  do período, preservando o essencial mesmo que dados operacionais
  detalhados venham a ser arquivados depois.
- **Onde vive hoje:** nenhuma tabela ainda — chega no Dia 19 (Rosa,
  capacidade e memória longa), embora a base conceitual já esteja em
  `docs/DOMAIN.md` seção 5.9 e `docs/FLOWS.md` fluxos 18/19.
- **Regra (já decidida, ver `docs/DOMAIN.md` 5.9):**
  - Ao fim de cada trimestre civil: gerar consolidação trimestral a
    partir dos dados operacionais detalhados do período.
  - Ao fim do ano: consolidar as quatro consolidações trimestrais em
    uma consolidação anual.
  - Métricas normalizadas, onboarding, decisões, aprovações e auditoria
    **nunca** são removidos pela simples condensação — a consolidação
    resume, não substitui os dados de origem, que seguem sua própria
    política de retenção (seções 1, 2 e 4 desta página) até uma decisão
    de retenção específica (ver seção 7).

## 6. Conversas corporativas

- **Natureza:** registros corporativos da QCM, não espaço pessoal do
  funcionário — decisão já confirmada em `docs/DOMAIN.md` seção 5.12.
- **Onde vive hoje:** nenhuma tabela ainda — chega no Dia 9 (Chat e
  contexto).
- **Regra pretendida:** um funcionário comum pode **arquivar** uma
  conversa (retirá-la da visão operacional do dia a dia), mas nunca
  **apagar definitivamente**. Rosa/Proprietário mantêm visibilidade
  mesmo sobre conversas arquivadas. Nenhum mecanismo de exclusão
  definitiva por usuário comum deve ser exposto na interface quando
  essa tabela for criada.

## 7. Logs de auditoria

- **Natureza:** trilha imutável de ações sensíveis — a categoria de dado
  com a retenção mais rígida deste documento.
- **Onde vive hoje:** `audit_logs`, já append-only por trigger desde a
  Sessão 1 (`trg_audit_logs_no_update`, `trg_audit_logs_no_delete`) —
  nenhuma interface operacional comum consegue alterar ou apagar uma
  linha, independente de papel.
- **Regra de retenção:** longa por padrão, sem exclusão por rotina. Uma
  eventual política de expurgo (ex.: por exigência legal específica) só
  pode existir como uma operação administrativa própria, fora do
  caminho comum da aplicação, e ela mesma deveria ser auditável em outro
  lugar (não em `audit_logs`, que não permite `DELETE` algum hoje) — não
  implementada nem decidida nesta sessão.

## 8. Arquivos externos no Google Drive

- **Natureza:** arquivos de cliente (imagens, vídeos, documentos), cujo
  armazenamento físico vive no Drive, não no banco da AV.
- **Onde vive hoje:** nenhuma tabela ainda — chega no Dia 7 (Google
  Drive e Forms).
- **Regra pretendida:** a AV guarda **referência, status e metadados**
  do arquivo (ex.: link/ID do Drive, tipo, projeto associado, data de
  upload) — nunca o conteúdo binário, e nunca depende do Drive como
  única fonte da verdade sobre o _estado_ do arquivo (ex.: "aprovado",
  "em revisão" é estado da AV, não do Drive). Consistente com o
  princípio "AV como fonte central da verdade" (`ARCHITECTURE.md`).
- **Risco relacionado:** `docs/RISKS.md` R-35 (divergência entre AV e
  sistema externo).

## 9. Dados sensíveis e credenciais

- **Natureza:** segredos de integração (tokens OAuth, chaves de API),
  senhas — nenhum dado desta categoria deve existir em texto plano no
  banco da AV nem em qualquer prompt enviado a um provedor de IA.
- **Onde vive hoje:** nenhuma tabela de credencial existe nesta sessão.
  `.env.example` documenta apenas categorias de variáveis, sem valores
  reais (ver `AGENTS.md` seção 2). `supabase/seed.sql` foi revisado
  nesta sessão e não contém nenhum segredo (ver `docs/THREAT_MODEL.md`
  T-07).
- **Regra pretendida:** quando integrações reais forem implementadas
  (Dia 7 em diante), credenciais vivem em variáveis de ambiente/gerenciador
  de segredos, nunca em coluna de tabela de aplicação; se uma futura
  tabela precisar referenciar que uma integração está conectada, ela
  guarda metadado (status, data de conexão, escopo concedido), nunca o
  token em si. Nenhum builder de prompt de IA deve serializar uma coluna
  de segredo — ver `docs/THREAT_MODEL.md` T-08.

## Resumo por categoria

| Categoria                     | Tabela hoje             | Regra de remoção                                          |
| ----------------------------- | ----------------------- | --------------------------------------------------------- |
| Onboarding                    | `onboarding_records`    | Nunca sobrescrita; nova versão a cada alteração relevante |
| Briefing de design            | `design_brief_versions` | Idêntica ao onboarding                                    |
| Planilha bruta Meta Ads       | Não existe (Dia 15)     | Mínimo: até o fim do trimestre operacional                |
| Métricas normalizadas         | Não existe (Dia 15/16)  | Retenção longa, base das consolidações                    |
| Consolidação trimestral/anual | Não existe (Dia 19)     | Nunca remove dado de origem por si só                     |
| Conversas corporativas        | Não existe (Dia 9)      | Arquivável por usuário comum; nunca apagável por ele      |
| Logs de auditoria             | `audit_logs`            | Append-only por trigger; sem exclusão por rotina          |
| Arquivos no Drive             | Não existe (Dia 7)      | AV guarda referência/metadado, não o binário              |
| Credenciais/segredos          | Não existe nesta sessão | Nunca em coluna de aplicação; sempre fora do banco        |
