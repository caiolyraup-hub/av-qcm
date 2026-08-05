# DECISIONS.md — Registro de decisões técnicas

Formato: Data · Contexto · Decisão · Consequência.

---

### Arquitetura de monólito modular

- **Data:** 2026-08-05
- **Contexto:** A AV da QCM reunirá muitos módulos (clientes, tarefas,
  aprovações, IA, integrações). Um monólito puro dificultaria manutenção;
  microsserviços seriam complexidade prematura para o estágio atual.
- **Decisão:** Adotar monólito modular, com separação clara de camadas
  dentro de um único deploy Next.js.
- **Consequência:** Simplicidade operacional agora; disciplina de módulos
  necessária para evitar acoplamento excessivo conforme o projeto cresce.

### Next.js com App Router

- **Data:** 2026-08-05
- **Contexto:** Necessidade de um framework React moderno, compatível com
  Vercel, com suporte a rotas de API e renderização híbrida.
- **Decisão:** Usar Next.js com App Router (não Pages Router).
- **Consequência:** Acesso a Server Components e convenções mais recentes;
  exige atenção porque o App Router ainda evolui entre versões maiores.

### TypeScript em modo estrito

- **Data:** 2026-08-05
- **Contexto:** Projeto de longa duração (62+ sessões previstas), múltiplos
  colaboradores/agentes.
- **Decisão:** `strict: true` no `tsconfig.json` desde o início.
- **Consequência:** Mais rigor exigido em cada mudança, mas menos bugs de
  tipo acumulados ao longo do projeto.

### `npm` como gerenciador de pacotes

- **Data:** 2026-08-05
- **Contexto:** Precisão de um único gerenciador e lockfile para evitar
  inconsistência entre ambientes (Windows local e Vercel).
- **Decisão:** Usar exclusivamente `npm` e `package-lock.json`.
- **Consequência:** Nenhum `pnpm-lock.yaml` ou `yarn.lock` deve ser criado;
  qualquer PR que adicione outro lockfile deve ser rejeitado.

### Banco central como fonte da verdade

- **Data:** 2026-08-05
- **Contexto:** Múltiplas ferramentas externas (Trello, Drive) poderiam
  virar fontes conflitantes de dados.
- **Decisão:** O banco da AV (Supabase, planejado) é a fonte principal da
  verdade; integrações externas são projeções sincronizadas.
- **Consequência:** Conflitos de sincronização futuros sempre resolvidos a
  favor do banco da AV, nunca do sistema externo.

### Clientes sem acesso

- **Data:** 2026-08-05
- **Contexto:** A AV é uma ferramenta operacional interna, não um portal de
  cliente.
- **Decisão:** Clientes da QCM nunca terão login ou acesso à aplicação.
- **Consequência:** Nenhuma funcionalidade deve ser desenhada assumindo
  usuário externo; um portal de cliente, se existir, será produto separado.

### Código de gestor com três algarismos

- **Data:** 2026-08-05
- **Contexto:** Necessidade de identificador humano, curto e estável para
  gestores da organização.
- **Decisão:** Código numérico único e imutável de 3 algarismos; Caio é
  `001`.
- **Consequência:** O gerador de códigos futuro precisa garantir unicidade e
  nunca reciclar códigos de gestores removidos.

### Código de projeto com cinco algarismos

- **Data:** 2026-08-05
- **Contexto:** Necessidade de identificador humano e estável para
  projetos, distinto do de gestores.
- **Decisão:** Código numérico único e imutável de 5 algarismos, exibido
  como `Nome da empresa — Nome do decisor — 04217`.
- **Consequência:** Interfaces futuras de projeto devem sempre exibir esse
  padrão de identificação visual.

### Interface em português

- **Data:** 2026-08-05
- **Contexto:** Todos os usuários da AV são funcionários brasileiros da QCM
  Digital.
- **Decisão:** Toda a interface (textos visíveis ao usuário) é em português
  brasileiro.
- **Consequência:** Nenhum texto de produto em inglês deve aparecer na UI,
  mesmo em mensagens de erro ou estado vazio.

### Identificadores técnicos preferencialmente em inglês

- **Data:** 2026-08-05
- **Contexto:** Consistência com convenções amplamente adotadas em
  TypeScript/JavaScript e com bibliotecas do ecossistema.
- **Decisão:** Nomes de variáveis, funções, tipos e arquivos em inglês; UI
  em português.
- **Consequência:** Separação clara entre o que é "produto" (português) e o
  que é "engenharia" (inglês), facilitando revisão de código.

### Não provisionar integrações na Sessão 1

- **Data:** 2026-08-05
- **Contexto:** O prompt desta sessão define escopo estrito de fundação
  técnica e documental, sem integrações externas.
- **Decisão:** Nenhuma biblioteca de Supabase, IA, Google, Trello ou Cremona
  foi instalada nesta sessão; apenas documentadas como planejadas.
- **Consequência:** Nenhuma dependência ociosa no `package.json`; sessões
  futuras instalam apenas o que efetivamente for implementar.

---

## Sessão 2 — Domínio, fluxos, módulos, escopo e riscos

Esta sessão é documental (não altera `src/`, `package.json` nem o
lockfile). As entradas abaixo seguem a separação exigida entre decisão
aceita, hipótese, recomendação e questão aberta — recomendações do agente
não viram decisão apenas por estarem escritas aqui.

### Decisões aceitas (escolhas de documentação/organização desta sessão)

#### Convenção de fases em vez de dias exatos no MVP

- **Data:** 2026-08-05
- **Contexto:** `docs/MODULES.md` precisa indicar quando cada módulo é
  implementado, mas não existe cronograma dia-a-dia do MVP de 21 dias
  úteis ainda.
- **Decisão:** Usar convenção de fases (Fundação, Domínio, Dia 2, Fase
  1–4, Pós-MVP) em todos os documentos desta sessão, em vez de inventar
  números de dia específicos.
- **Consequência:** Tradução de fase → dia útil fica pendente como questão
  aberta (`docs/OPEN_QUESTIONS.md` Q-SCP-01), a resolver antes da Fase 1.

#### Esquema de identificadores de rastreabilidade

- **Data:** 2026-08-05
- **Contexto:** Riscos e requisitos precisam de IDs estáveis para serem
  referenciados entre documentos sem ambiguidade.
- **Decisão:** Riscos usam `R-01`…`R-35` na ordem em que aparecem no
  domínio de negócio original; requisitos usam prefixos temáticos
  (`REQ-ADM`, `REQ-USR`, `REQ-PRJ`, `REQ-ONB`, `REQ-OPS`, `REQ-MTG`,
  `REQ-MET`, `REQ-RPT`, `REQ-AI`, `REQ-CNT`, `REQ-MEM`, `REQ-SEC`,
  `REQ-CAP`, `REQ-INT`); questões abertas usam prefixos temáticos com
  numeração própria (`Q-ID`, `Q-ORG`, `Q-ONB` etc.).
- **Consequência:** Qualquer novo risco/requisito/questão em sessões
  futuras deve seguir o mesmo esquema, para manter `docs/TRACEABILITY.md`
  consistente.

### Hipóteses assumidas nesta sessão (não são decisões, precisam de confirmação do Proprietário)

- **Gestor e Operacional são o mesmo papel no MVP** (um único usuário
  acumula as duas responsabilidades). Ver `docs/DOMAIN.md` seção 3.1 e
  `docs/OPEN_QUESTIONS.md` Q-ORG-01.
- **Fuso horário de referência `America/Sao_Paulo`** para cálculo de dias
  úteis. Ver `docs/OPEN_QUESTIONS.md` Q-OPS-02.
- **Ano civil** (não fiscal) como referência da consolidação anual. Ver
  `docs/DOMAIN.md` seção 11.
- **Entrada de leads via Cremona fica fora do MVP**, com o vendedor como
  único ponto de entrada de cliente no MVP. Ver `docs/SCOPE.md` seção 2 e
  `docs/OPEN_QUESTIONS.md` Q-INT-01.

### Recomendações pendentes de decisão do Proprietário

Todas as recomendações preliminares desta sessão (mecanismo de geração de
código, teto de custo de IA, horário-limite de planilha, trava de 14 dias
etc.) estão registradas com sua opção recomendada em
[`docs/OPEN_QUESTIONS.md`](./docs/OPEN_QUESTIONS.md) — não são repetidas
aqui para evitar que uma recomendação seja lida como decisão já tomada.

### Questões abertas

Ver lista completa e priorizada em
[`docs/OPEN_QUESTIONS.md`](./docs/OPEN_QUESTIONS.md) (24 questões, IDs
`Q-*`).
