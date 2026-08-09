# ACCESSIBILITY.md — Acessibilidade do shell interno

> Criado no Dia 4, Sessão 3. Documenta o comportamento de teclado, navegação
> mobile, landmarks, comunicação de status e limitações conhecidas do shell
> interno (`/app/*`). Não é um laudo de conformidade WCAG — é o registro do
> que foi implementado e verificado nesta sessão, e do que ainda depende de
> navegador real com sessão autenticada.

## 1. Skip link

- `src/components/app/AppShell.tsx` inclui o link "Pular para o conteúdo",
  visualmente oculto (`sr-only`) até receber foco por teclado, apontando
  para `#main-content`.
- `<main id="main-content" tabIndex={-1}>` é o alvo estável do link — o
  `tabIndex={-1}` permite que o link mova o foco para o `main` mesmo ele não
  sendo naturalmente focável, sem inserir o `main` na ordem normal de tab.

## 2. Landmarks

- `<nav aria-label="Navegação principal">` (desktop, `Sidebar.tsx`) e
  `<nav aria-label="Navegação principal (menu)">` (mobile, `MobileNav.tsx`)
  são as duas únicas landmarks de navegação do shell — nomes diferentes
  evitam ambiguidade para quem navega por landmarks em leitor de tela,
  já que apenas uma delas está de fato visível/alcançável por vez
  (`hidden lg:block` / `lg:hidden`).
- `<main id="main-content">` é a única landmark de conteúdo principal por
  página (verificado em `tests/navigation-semantics.test.ts`).
- `Topbar` e a área de branding da `Sidebar` não usam landmark `header`/
  `complementary` dedicada nesta sessão — são parte do fluxo de navegação
  em vez de conteúdo complementar independente; não foi identificada
  necessidade real de uma landmark adicional para o escopo atual.

## 3. Navegação mobile (drawer)

`src/components/app/MobileNav.tsx` substitui a lista de navegação sempre
visível por um botão real com painel modal, abaixo do breakpoint `lg`:

- Botão de abertura real (`<button type="button">`), nunca uma `div`
  clicável, com `aria-expanded={open}` e `aria-controls={panelId}`.
- O painel é exposto como `role="dialog"` `aria-modal="true"`, com
  `aria-labelledby` apontando para o título visível "Navegação".
- Fecha com `Escape`, devolve o foco ao botão que abriu
  (`triggerRef.current?.focus()`), e ao navegar para uma rota
  (`onNavigate`) fecha o painel automaticamente.
- Trava o foco (`Tab`/`Shift+Tab`) dentro do painel enquanto está aberto,
  calculando o primeiro/último elemento focável a cada tecla — não depende
  de biblioteca externa.
- Bloqueia a rolagem do fundo (`document.body.style.overflow = "hidden"`)
  e usa uma camada de fundo (`aria-hidden="true"`, clique fecha o painel)
  como reforço visual/de clique — a barreira real de teclado é a
  combinação de `Escape` + travamento de foco, não a camada de fundo.
- Usa a mesma configuração central de navegação
  (`src/config/navigation.ts`, via `navigationByGroup()` em `Sidebar.tsx`)
  — o drawer recebe os grupos já filtrados por permissão como prop
  (`groups`), sem reimplementar `hasPermission`/`hasAnyPermission` no
  cliente e sem uma segunda fonte de rotas.
- Alvo de toque do botão de abrir/fechar com `min-h-11 min-w-11` (44px),
  acima do mínimo recomendado para toque.

## 4. Rota ativa

- `src/components/app/NavLink.tsx` é um Client Component pequeno e
  dedicado (`usePathname()`) que marca `aria-current="page"` na rota ativa
  — tanto na navegação desktop quanto na mobile, sem duplicar a lógica.
- O restante do shell (`AppShell`, `Sidebar`, `Topbar`,
  `OperationalRoutePage`) permanece Server Component; `NavLink` e
  `MobileNav` são os dois únicos Client Components do shell, criados
  porque exigem estado do navegador (pathname atual, aberto/fechado).

## 5. Foco visível

- `src/app/globals.css` define um indicador de foco consistente
  (`outline: 2px solid #2563eb; outline-offset: 2px`) em
  `:focus-visible` para links, botões, campos e qualquer elemento com
  `tabindex`, garantindo contraste também em fundo escuro (tema
  `prefers-color-scheme: dark` já suportado pela aplicação).
- Nenhum `tabIndex` positivo foi introduzido — a ordem de tab segue a
  ordem natural do DOM.

## 6. Ações futuras desabilitadas

Nenhum botão desabilitado depende apenas de `title` (que não é acessível
de forma confiável a leitores de tela em elementos desabilitados). Cada
ação futura tem um texto visível associado via `aria-describedby`:

- `AssistantPanel`: os botões de "Ações futuras" (Analisar projeto,
  Preparar relatório etc.) compartilham a legenda visível "Disponível após
  a conexão real da IA e do banco de dados." (`id="assistant-future-actions-note"`).
- `OperationalRoutePage`: cada ação bloqueada (`FutureActionItem`) mostra
  o motivo (`action.disabledReason`) como parágrafo visível logo abaixo do
  botão, associado por `aria-describedby`.
- `/app` ("Revisar tarefas reais") e `/app/rosa` ("Entrar no modo ver como
  usuário") seguem o mesmo padrão.
- O seletor de projeto (`ProjectSwitcher`) já tinha, desde a Sessão 1,
  texto visível explicando a indisponibilidade — mantido sem alteração.
- Nenhuma ação desabilitada simula sucesso, carregamento ou execução —
  todas usam o atributo `disabled` real (removido da ordem de tab pelo
  próprio navegador, sem truque de CSS/`tabindex`).

## 7. Comunicação de status

- `StatusBadge` sempre renderiza um rótulo textual (`STATUS_LABELS`), nunca
  apenas cor — mantido sem alteração nesta sessão porque já atendia ao
  requisito.
- Ícones puramente decorativos (badge de duas letras da navegação, marcador
  "-" da lista "Indisponível agora") são `aria-hidden="true"`.

## 8. Movimento reduzido

- O produto não usa animação decorativa. `globals.css` adiciona uma regra
  defensiva em `@media (prefers-reduced-motion: reduce)` reduzindo duração
  de qualquer transição/animação futura a praticamente zero — não havia
  nenhuma transição real no código no momento desta sessão (verificado por
  busca textual em `src/`).

## 9. O que foi verificado em navegador real

Ver [`docs/VISUAL_VERIFICATION.md`](./VISUAL_VERIFICATION.md) para o
registro completo de rotas, viewports e ferramenta usada.

- `/` e `/login` (rotas públicas) foram renderizadas em navegador real
  (Chrome headless, via Chrome DevTools Protocol) nos três viewports
  pedidos, sem overflow horizontal, sem overlay de erro do Next.js e com
  conteúdo visível.
- As rotas internas (`/app`, `/app/av`, `/app/clientes`, `/app/rosa`,
  `/app/admin` etc.) **não foram abertas em navegador com sessão real**,
  porque nenhum projeto Supabase remoto está conectado nesta sessão e
  nenhum bypass de autenticação foi criado (proibido pelo escopo). Essas
  rotas foram verificadas por:
  1. Build de produção incluindo todas as rotas esperadas (`npm run build`).
  2. Testes estáticos que leem o código-fonte real
     (`tests/accessibility.test.ts`, `tests/responsive-shell.test.ts`,
     `tests/navigation-semantics.test.ts`, além dos testes já existentes
     de arquitetura da informação e shell).
- Simulação de teclado via CDP (`Input.dispatchKeyEvent`) não moveu o foco
  de forma confiável no Chrome headless usado nesta sessão — é uma
  limitação conhecida de automação de teclado em modo headless, não um
  defeito da aplicação. O comportamento de teclado do shell (skip link,
  ordem de tab, `Escape`, travamento de foco do drawer) foi verificado por
  revisão de código e por teste estático, não por tecla real simulada.

## 10. Limitações conhecidas

- Nenhuma ferramenta automatizada de acessibilidade (ex.: Axe) está
  instalada ou foi executada nesta sessão — a revisão de contraste e
  semântica foi manual, documentada em
  [`docs/VISUAL_VERIFICATION.md`](./VISUAL_VERIFICATION.md).
- As bordas de botões/cards usam `border-zinc-300`/`border-zinc-700`, que
  têm contraste não-textual relativamente baixo contra o fundo em alguns
  casos (abaixo de 3:1 em alguns pares). Isso é parte do sistema visual
  herdado da Sessão 1/2, não introduzido nesta sessão; corrigir exigiria
  revisar tokens de cor em todos os componentes, o que é uma mudança maior
  do que o escopo desta sessão de acessibilidade/responsividade. Registrado
  aqui para uma sessão futura de revisão de design tokens.
- Leitura de tela real (NVDA/VoiceOver) não foi executada — apenas
  estrutura semântica (landmarks, `aria-*`, HTML nativo) foi revisada.
