# Plano futuro de webhooks do Trello

Consulta oficial realizada em 2026-08-12:

- `https://developer.atlassian.com/cloud/trello/guides/rest-api/webhooks/`
- `https://developer.atlassian.com/cloud/trello/guides/rest-api/rate-limits/`
- `https://developer.atlassian.com/cloud/trello/rest/api-group-cards/`

## Decisão desta sessão

Nenhum webhook real será registrado no Dia 6, Sessão 3. O projeto não tem
deployment público nesta sessão, então não existe callback HTTPS alcançável
que o Trello possa validar. Não criar callback falso, tunnel local,
endpoint público improvisado, segredo de application ou claim de validação.

## Requisitos antes de implementar

- Deployment público HTTPS para callback estável.
- Endpoint deve responder `HEAD` com HTTP 200 na URL exata registrada.
- Verificação de `X-Trello-Webhook` com HMAC-SHA1 sobre corpo bruto +
  callback URL exata.
- Comparação de assinatura em tempo constante.
- Segredo da aplicação armazenado somente como segredo de servidor.
- Uso de `X-Trello-Client-Identifier` em requests futuros para evitar loop
  entre mutação feita pela AV e webhook devolvido pelo Trello.
- Idempotência por evento, proteção contra replay/duplicidade e auditoria
  append-only.
- Rate limiting e resposta segura para payload inválido.
- Procedimento de rollback: listar e deletar webhook registrado quando
  necessário.

## Testes futuros obrigatórios

Somente depois de deployment real: validação `HEAD`; assinatura com corpo
bruto; rejeição de assinatura inválida; replay duplicado; evento fora de
ordem; prevenção de loop com `X-Trello-Client-Identifier`; deleção do
webhook; auditoria; comportamento sob rate limit.
