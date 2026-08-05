# PRODUCT.md — AV da QCM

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

- A AV da QCM é de uso **exclusivo dos funcionários da QCM Digital**.
- **Clientes da QCM não têm e não terão acesso à aplicação.**
- Cada funcionário tem sua própria AV personalizável — uma instância de
  interface e permissões adequada ao seu papel na empresa.

## Rosa e os papéis organizacionais

- **Rosa** é a AV proprietária de **Caio Lyra**, fundador e proprietário da
  organização, com código de gestor `001`.
- Rosa tem acesso completo à organização: conversas corporativas de
  funcionários, atribuições, transferências, custos, riscos e histórico
  operacional.
- Gestores possuem código numérico único e imutável de **três algarismos**
  (Caio é `001`). Outros papéis organizacionais (gestores adicionais,
  colaboradores) serão definidos em sessões futuras, mas seguirão o mesmo
  princípio de identificação estável.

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

## Módulos planejados (visão de produto, não escopo desta sessão)

- Clientes e projetos
- Onboarding
- Tarefas e prazos
- Integração com Trello
- Integração com Google Drive
- Integração com Google Forms
- Integração com Google Meet e transcrições
- Integração com Cremona
- Importação de planilhas exportadas do Meta Ads
- Roteiros
- Imagens
- Relatórios
- Aprovações
- Memória operacional
- Custos de IA
- Capacidade dos gestores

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

O MVP cobre a fundação técnica e, nas sessões seguintes, os módulos centrais
de clientes, projetos, tarefas e onboarding, com o banco de dados da AV como
fonte de verdade e autenticação real para os funcionários da QCM.

## Fora do MVP (nesta fase)

- Autenticação e papéis reais (fundação apenas documentada, sem
  implementação nesta sessão).
- Qualquer integração externa (Supabase, OpenAI, Anthropic, Google, Trello,
  Cremona, Meta Ads).
- Rosa funcional (chat, IA, automações).
- Geração de imagens.
- Upload e processamento de planilhas.
- Workflows recorrentes/duráveis.
- Dashboard definitivo e sistema completo de design.
- Deploy, CI/CD e qualquer portal voltado a clientes.
