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
