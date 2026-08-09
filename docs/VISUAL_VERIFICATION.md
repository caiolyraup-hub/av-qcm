# VISUAL_VERIFICATION.md — Registro de verificação visual

> Criado no Dia 4, Sessão 3. Registra exatamente o que foi renderizado em
> navegador real, com qual ferramenta, em quais viewports, e o que **não**
> foi testado em navegador nesta sessão. Não confundir com validação
> operacional: nenhum dado real, IA real ou integração externa foi
> exercitada.

## 1. Ferramenta usada

- Não havia Playwright, Cypress ou `agent-browser` disponíveis neste
  ambiente/repositório (`package.json` não lista nenhuma biblioteca de
  teste de navegador; nenhuma ferramenta `agent-browser` foi encontrada).
- O ambiente tem o Google Chrome instalado localmente
  (`C:\Program Files\Google\Chrome\Application\chrome.exe`). Em vez de
  instalar uma dependência nova (proibido sem necessidade real —
  `AGENTS.md` seção 6), a verificação usou esse Chrome real em modo
  headless, controlado via **Chrome DevTools Protocol (CDP)** por um
  script Node.js temporário (fora do repositório, em pasta de scratchpad —
  nenhum script de automação foi commitado).
- **Achado relevante desta sessão:** a flag de linha de comando
  `chrome --headless=new --window-size=W,H --screenshot=arquivo.png URL`
  produziu, neste ambiente, capturas com o conteúdo cortado
  horizontalmente em viewports estreitos (ex.: texto cortado no meio da
  palavra em 390px de largura) — apesar do PNG resultante ter exatamente
  as dimensões pedidas. Uma investigação com o protocolo CDP
  (`Emulation.setDeviceMetricsOverride` explícito antes da captura) provou
  que **não há overflow real**: `document.documentElement.clientWidth` e
  `document.body.scrollWidth` são idênticos (sem elemento mais largo que o
  viewport) e a captura via `Page.captureScreenshot` no mesmo viewport
  renderiza o texto corretamente quebrado, sem corte. Conclusão: a flag
  `--screenshot` isolada não é confiável neste ambiente para viewports
  pequenos — todas as capturas usadas para avaliação nesta sessão vieram
  do fluxo CDP com `Emulation.setDeviceMetricsOverride`, não da flag
  `--screenshot` direta.

## 2. Rotas efetivamente renderizadas em navegador

| Rota     | Descrição                                | Resultado                                                          |
| -------- | ---------------------------------------- | ------------------------------------------------------------------ |
| `/`      | Página inicial pública                   | Renderiza, tema escuro aplicado automaticamente, sem overflow.     |
| `/login` | Tela de login (Supabase não configurado) | Renderiza a mensagem honesta de configuração ausente, sem quebrar. |

Ambas as rotas são públicas (não exigem sessão) e foram abertas em:

- Desktop — `1440×900`
- Tablet — `1024×768`
- Mobile — `390×844`

Para cada combinação de rota/viewport foi verificado, via
`Runtime.evaluate`:

- `document.body.scrollWidth <= document.documentElement.clientWidth`
  (sem overflow horizontal) — **verdadeiro em todas as 6 combinações**.
- Ausência de `[data-nextjs-dialog]`/`nextjs-portal` com conteúdo de erro
  (sem overlay de erro do Next.js) — **confirmado**.
- `document.body.innerText.trim().length > 0` (conteúdo real presente) —
  **confirmado**.
- Um único `<h1>` por página (`"AV da QCM"` em `/`, `"Entrar"` em
  `/login`) — **confirmado**.
- Nenhuma mensagem de erro em `console.error`/`Log.entryAdded` durante o
  carregamento — **nenhuma mensagem capturada**.

## 3. Rotas NÃO renderizadas em navegador real

Todas as rotas internas (`/app/*`) exigem sessão autenticada. Como
nenhum projeto Supabase remoto está conectado nesta sessão e nenhum bypass
de autenticação foi criado (fora de escopo, proibido), estas rotas **não
foram abertas em navegador**:

- `/app` (Hoje)
- `/app/av`
- `/app/clientes`
- `/app/clientes/[projectCode]`
- `/app/producao`
- `/app/aprovacoes`
- `/app/relatorios`
- `/app/reunioes`
- `/app/carteira`
- `/app/configuracoes`
- `/app/rosa`
- `/app/admin`

Verificação alternativa aplicada a essas rotas, na ordem de força
recomendada pelo escopo desta sessão:

1. **Build de produção real** (`npm run build`) — todas as doze rotas
   acima aparecem na saída do build como rotas dinâmicas (`ƒ`), confirmando
   que compilam e que o roteamento está correto.
2. **Testes estáticos** que leem o código-fonte de cada componente/página
   envolvida (`tests/accessibility.test.ts`,
   `tests/responsive-shell.test.ts`, `tests/navigation-semantics.test.ts`,
   além de `tests/app-shell.test.ts` e
   `tests/information-architecture.test.ts` já existentes) — cobrem skip
   link, landmarks, `aria-current`, drawer mobile, explicações visíveis de
   ações desabilitadas e ausência de regressão de permissão.
3. **Revisão manual de código** de cada página e componente (documentada
   em [`docs/ACCESSIBILITY.md`](./ACCESSIBILITY.md)).

Nenhuma dessas três formas de verificação equivale a "testado com sessão
real no navegador" — isso continua pendente de um projeto Supabase remoto,
como já documentado em `RUNBOOK.md` desde o Dia 3.

## 4. Viewports usados

| Classe  | Resolução  | Onde foi aplicada                  |
| ------- | ---------- | ---------------------------------- |
| Desktop | 1440 × 900 | `/` e `/login` (renderização real) |
| Tablet  | 1024 × 768 | `/` e `/login` (renderização real) |
| Mobile  | 390 × 844  | `/` e `/login` (renderização real) |

As classes de viewport para as rotas `/app/*` (não renderizadas) foram
usadas apenas como referência ao revisar manualmente as classes Tailwind
responsivas do código (`hidden lg:block`, `lg:hidden`, `md:grid-cols-2`
etc.), não como captura real de tela.

## 5. Cenários de teclado testados

- Tentativa de simulação de `Tab` via CDP (`Input.dispatchKeyEvent`) em
  `/login` não moveu `document.activeElement` de forma confiável — mesmo
  ambiente headless, mesma sessão. Isso é uma limitação conhecida de
  simulação de teclado sintética em Chrome headless (sem gerenciador de
  janelas real, o foco de teclado não é garantido pelo sistema
  operacional), não um defeito da aplicação.
- Por isso, o comportamento de teclado (skip link, ordem de tab, `Escape`
  fechando o drawer mobile, foco retornando ao botão que abriu, travamento
  de foco dentro do drawer) foi verificado por **revisão de código e teste
  estático** (`tests/accessibility.test.ts`), não por tecla real
  pressionada em uma sessão de navegador interativa.
- Nenhum teste de teclado com leitor de tela real (NVDA/VoiceOver/JAWS)
  foi executado.

## 6. Scanner de acessibilidade automatizado

Nenhum scanner automatizado (Axe, Lighthouse a11y audit etc.) estava
disponível/instalado neste ambiente e nenhum foi adicionado como
dependência nesta sessão (evita inflar `package.json` sem necessidade
comprovada — `AGENTS.md` seção 6). A revisão de contraste e semântica foi
manual, documentada em
[`docs/ACCESSIBILITY.md`](./ACCESSIBILITY.md) seção 10.

## 7. Defeitos visuais encontrados e corrigidos

| Defeito                                                                                         | Correção                                                                                           |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Navegação mobile sempre visível e expandida (11 itens) antes do conteúdo, sem forma de recolher | `MobileNav.tsx` — drawer real com botão, `aria-expanded`, `Escape`, foco travado                   |
| Ausência de skip link                                                                           | `AppShell.tsx` — link "Pular para o conteúdo" + `#main-content`                                    |
| Nenhuma indicação de rota ativa na navegação                                                    | `NavLink.tsx` — `aria-current="page"` + destaque visual                                            |
| Ações futuras desabilitadas dependiam só de `title` (não confiável em leitor de tela)           | `AssistantPanel`, `OperationalRoutePage`, `/app`, `/app/rosa` — texto visível + `aria-describedby` |
| Indicador de foco inconsistente entre navegadores/temas                                         | `globals.css` — regra `:focus-visible` global                                                      |
| Nenhuma salvaguarda para `prefers-reduced-motion`                                               | `globals.css` — regra defensiva (não havia animação real a corrigir)                               |

O "corte de texto" observado inicialmente em `/` e `/login` no viewport
mobile (ver seção 1) **não era um defeito real** — foi um artefato da flag
`--screenshot` isolada do Chrome headless; confirmado sem overflow via CDP.
Nenhuma alteração de código foi necessária para esse item.

## 8. Limitações restantes

- Nenhuma rota `/app/*` foi validada com sessão real (ver seção 3).
- Nenhum teste de teclado com tecla real pressionada em sessão interativa.
- Nenhum leitor de tela real usado.
- Nenhum scanner de contraste/acessibilidade automatizado usado.
- Capturas de tela foram salvas apenas em uma pasta temporária de
  scratchpad fora do repositório — nenhuma foi commitada (o repositório não
  tem uma política de baseline visual até o momento).
