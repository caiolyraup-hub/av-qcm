# DEFINITION_OF_DONE.md — Definição de pronto

> Seis definições de pronto, cada uma para um nível diferente de
> trabalho. Uma sessão pode precisar satisfazer mais de uma (ex.: uma
> sessão que implementa uma integração de IA deve satisfazer 17.1, 17.2,
> 17.3 e 17.4).

## 1. Pronto de uma sessão

- Escopo da sessão concluído (nem mais, nem menos que o declarado).
- Arquivos respeitados — nada alterado fora da propriedade declarada da
  sessão (ver `docs/DEVELOPMENT_WORKFLOW.md`).
- Critérios de aceite da sessão atendidos.
- Formatação aprovada (`npm run format:check`).
- Lint aprovado (`npm run lint`).
- Typecheck aprovado (`npm run typecheck`).
- Testes aprovados (`npm run test`).
- Build aprovado (`npm run build`).
- Documentação relevante atualizada.
- Sem segredos no diff.
- Diff revisado por quem executou a sessão antes de encerrar.
- Commit criado, ou bloqueio explicado objetivamente (identidade Git
  ausente, por exemplo).
- Handoff produzido (ver `docs/DEVELOPMENT_WORKFLOW.md` seção 6).
- Sem push ou deploy não autorizado explicitamente na conversa atual.

## 2. Pronto de uma funcionalidade

- Requisito rastreável até `docs/TRACEABILITY.md` (ou registrado lá, se
  novo).
- Regra de negócio implementada conforme `docs/DOMAIN.md`.
- Caminho feliz testado.
- Falhas e formas de retomada testadas (ver `docs/FLOWS.md` para o fluxo
  correspondente, quando existir).
- Autorização e isolamento testados (quem pode/não pode acessar).
- Evento de auditoria presente quando a ação for sensível (ver
  `docs/DOMAIN.md` seção 5.12).
- Idempotência verificada quando aplicável (integrações, webhooks,
  disparos automáticos).
- Estados de carregamento, vazio e erro considerados na interface, quando
  houver.
- Aprovação humana implementada quando exigida pelo domínio (ver
  `docs/DOMAIN.md` seção 5.10).
- Observabilidade mínima (log ou evento suficiente para diagnosticar
  falha em produção).
- Documentação atualizada (`docs/DOMAIN.md`, `docs/FLOWS.md`,
  `docs/TRACEABILITY.md` conforme aplicável).
- Critério funcional validado manualmente ou por teste automatizado.

## 3. Pronto de uma integração

- Credenciais fora do código (variáveis de ambiente, nunca hardcoded).
- Escopos de permissão mínimos necessários solicitados ao provedor
  externo.
- Erros compreensíveis (mensagem clara, não apenas stack trace).
- Retry controlado (backoff, limite de tentativas).
- Idempotência garantida (reenvio do mesmo evento não duplica efeito).
- Webhooks repetidos ou fora de ordem tratados (ver `RISKS.md` R-11,
  R-13).
- Estratégia de reconciliação entre AV e sistema externo definida.
- Expiração e renovação de credenciais previstas.
- Logs sem segredos.
- Desconexão segura (revogar acesso sem deixar estado inconsistente).
- Teste com fixture ou ambiente controlado — nunca testado apenas contra
  produção do provedor externo.

## 4. Pronto de uma geração de IA

- Modelo e finalidade da geração registrados.
- Entrada rastreável (o que foi enviado ao modelo é reconstituível).
- Saída persistida com versão.
- Custo da geração registrado (ver `docs/MODULES.md` módulo 19).
- Fontes indicadas quando a geração se basear em dados existentes.
- Ausência de dados explicitada (nunca simulada — ver `DATA_MODEL.md`,
  seção de contratos de completude).
- Dados sensíveis filtrados antes de qualquer prompt.
- Prompt injection considerado — conteúdo externo tratado como dado,
  nunca como instrução (ver `RISKS.md` R-07).
- Revisão humana implementada quando obrigatória (ver `docs/DOMAIN.md`
  seção 5.10).
- Falha e regeneração controladas (sem duplicar conteúdo já gerado).

## 5. Pronto de banco e segurança

- Migration reproduzível (roda do zero em ambiente limpo).
- Constraints (`UNIQUE`, `NOT NULL`, chaves estrangeiras) aplicadas onde
  o domínio exige.
- Índices justificados (não adicionados especulativamente).
- RLS (Row-Level Security) configurada para as tabelas que exigem
  isolamento por gestor/organização.
- Testes de isolamento (um gestor não acessa dado de outro).
- Testes de negação (acesso indevido é rejeitado, não silenciosamente
  ignorado).
- Auditoria presente para toda ação sensível.
- Rollback ou estratégia de correção progressiva documentada antes de
  aplicar a migration.
- Nenhuma credencial exposta em migration, seed ou log.

## 6. Pronto para produção

- Fluxos críticos testados ponta a ponta (E2E).
- Backup configurado e testado (restauração verificada — ver `RISKS.md`
  R-32).
- Monitoramento mínimo em funcionamento.
- Runbook atualizado (`RUNBOOK.md`).
- Variáveis de ambiente de produção configuradas e conferidas.
- Piloto aprovado pelo Proprietário (ver Dia 21 em `docs/MODULES.md`).
- Riscos bloqueadores do `docs/RISKS.md` encerrados ou explicitamente
  aceitos pelo Proprietário.
- Decisão go/no-go registrada em `DECISIONS.md`.
- Estratégia de rollback disponível e testada antes do lançamento.
