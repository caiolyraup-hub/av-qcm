# USER_FLOWS.md — Fluxos de usuário da interface

> Criado no Dia 4, Sessão 2. Complementa `docs/FLOWS.md` com os caminhos de
> navegação da interface. Estes fluxos são apenas arquitetura visual e
> informacional nesta sessão; nenhum motor de workflow, IA ou integração real
> foi implementado.

## Fluxos representados

| Fluxo                                                   | Como aparece na interface                                                                       | Estado atual                                               |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Hoje → projeto → Cliente 360                            | `/app` aponta para o modelo `/app/clientes/[projectCode]`; `/app/clientes` documenta o caminho. | Estrutural, sem projeto real.                              |
| Hoje → AV com contexto de projeto                       | `/app` destaca o painel da AV e linka `/app/av`.                                                | Campo de mensagem desabilitado.                            |
| AV → projeto selecionado                                | `/app/av` diferencia contexto da organização e contexto do projeto.                             | Nenhum projeto real selecionado.                           |
| Reunião → Transcrição → Revisão → Tarefas → AV → Trello | `/app/reunioes` mostra o fluxo futuro de transcrição até projeção no Trello.                    | Meet, IA e Trello desconectados.                           |
| Produção → revisão interna → aprovação do cliente       | `/app/producao` aponta para `/app/aprovacoes`.                                                  | Aprovação externa será registrada por funcionário interno. |
| Relatório → correção do gestor → versão aprovada        | `/app/relatorios` organiza o ciclo de revisão.                                                  | Sem dados reais e sem relatório concluído.                 |
| Rosa → risco → projeto ou gestor responsável            | `/app/rosa` e `/app/carteira` indicam o caminho administrativo.                                 | Sem riscos reais calculados.                               |

## Regras de honestidade

- Nenhum fluxo acima executa ação real nesta sessão.
- Nenhuma ação de IA é chamada.
- Nenhuma integração externa é consultada.
- Nenhum dado de cliente, gestor, campanha, relatório, custo ou métrica é
  inventado.
- Clientes continuam sem login e sem portal.
- Ações sensíveis futuras exigirão confirmação humana e auditoria.
