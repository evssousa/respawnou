# Plano: juntar menus do painel /admin (módulo copiável `app/admin-menus/`)

Status: ✅ AM1–AM9 feitos em 2026-12-02 (typecheck, test:menus e build ok); AM10 feito (AdSense em Anúncios → AdSense); faltam AM11 (teclado/Lighthouse) e AM12 (capturas). Planejado em 2026-12-02 (planejador). Piloto: respawnou. Depois: vibecoin e criasite (seção "Como levar para outro
site"). O painel do animeprofile é diferente e fica fora.

## Objetivo

Trocar os 12 itens do menu lateral do `/admin` por 5 menus (Painel, Matérias, Redes Sociais, Anúncios, Configuração), cada
menu fundido com abas no topo da página e um atalho "Precisa de você" para o que exige ação, **sem mudar nenhum endereço que
já existe** e reaproveitando as rotas atuais como conteúdo das abas.

## Contexto

- Hoje o menu (`NAV` em `app/components/admin-ui.tsx`) tem 12 itens soltos: Painel, Visitas, Instagram, Vídeos, TikTok,
  Matérias, Patrocinado, Receita, Fila, Fontes, Robô, Config. Vários são o mesmo assunto, e no celular a barra do topo rola
  de lado com 12 botões.
- As páginas já usam `?aba=` para as abas **internas**: `/admin/videos` (`fila`, `publicados`, `pronuncia`, `config` + link
  "YouTube" para `/admin/videos/youtube`), `/admin/tiktok` (`fila`, `enviados`), `/admin/patrocinado` (`analise`, `cliente`,
  `pagamento`, `no-ar`, `encerrados`). Por isso a aba do menu fundido **não pode** usar `?aba=` (colidiria).
- Há 70+ arquivos com endereços `/admin/...` gravados: e-mails e avisos do patrocinado (`app/patrocinado/avisos.server.ts`,
  `enderecos.ts`, `modelos.ts`), filas de vídeo e redes (`app/video/*.server.ts`, `app/social/server/*.ts`), OAuth do TikTok
  (`/admin/tiktok/callback` cadastrado no developers.tiktok.com), `redirect()` das actions, docs. Mudar endereço quebraria isso.
- O dono pediu (2026-12-02) as fusões: Painel + Visitas → **Painel**; Instagram + TikTok + Vídeos → **Redes Sociais**;
  Patrocinado + Receita → **Anúncios**; Fila + Fontes + Robô + Config → **Configuração**. Matérias fica como está.

### Decisão de roteamento (a mais importante do plano)

**Os endereços não mudam.** As rotas atuais passam a ficar dentro de **rotas de layout sem caminho** (`layout()` do
`@react-router/dev/routes`, existe na v8 instalada). O layout só desenha o cabeçalho do grupo (rótulo + abas + atalhos) e
um `<Outlet />`; não tem loader. Consequências:

- Zero redirects obrigatórios: `/admin/visitas`, `/admin/instagram`, `/admin/tiktok`, `/admin/tiktok/callback`,
  `/admin/videos*`, `/admin/patrocinado*`, `/admin/receita`, `/admin/fila`, `/admin/fontes`, `/admin/robo`, `/admin/config`
  continuam respondendo igual (links de e-mail, link do cliente, OAuth, webhook `/api/patrocinado/mp`, favoritos do dono).
- A aba ativa do grupo vem do **caminho** (`/admin/tiktok` = aba TikTok); o `?aba=` interno de cada página continua livre.
- Os loaders das páginas não mudam (cada um já chama `requireAdmin`). O layout novo não tem loader, então não mexe no `.data`.
- Endereços novos: só `/admin/redes` (visão geral das redes, página nova) e dois atalhos de conveniência
  `/admin/anuncios` → 302 `/admin/patrocinado` e `/admin/configuracao` → 302 `/admin/robo`. Se depois quisermos
  `/admin/anuncios/adsense`, ele já nasce dentro do grupo (ver AM10).

## Mapa atual x novo

| Menu novo (lateral) | Abas no topo (ordem) | Endereço da aba (não muda) | Aba ativa quando o caminho… |
|---|---|---|---|
| **Painel** → `/admin` | Resumo · Visitas | `/admin` · `/admin/visitas` | é exatamente `/admin` · começa com `/admin/visitas` |
| **Matérias** → `/admin/materias` | (sem abas) | `/admin/materias`, `/nova`, `/:id` | começa com `/admin/materias` |
| **Redes Sociais** → `/admin/redes` | Visão geral · Instagram · TikTok · Vídeos | `/admin/redes` · `/admin/instagram` · `/admin/tiktok` · `/admin/videos` | `/admin/redes` · `/admin/instagram*` · `/admin/tiktok*` · `/admin/videos*` (inclui `/videos/youtube*` e `/videos/longos*`) |
| **Anúncios** → `/admin/patrocinado` | Pedidos · Agenda · Receita · Preços e textos · Ajustes · AdSense (seis abas desde 2026-12-24) | `/admin/patrocinado` · `/admin/anuncios/agenda` · `/admin/receita` · `/admin/anuncios/precos` · `/admin/anuncios/ajustes` · `/admin/anuncios/adsense` | igual ao endereço; `/admin/patrocinado*` inclui o pedido |
| **Configuração** → `/admin/robo` | Robô · Fila de pautas · Fontes · Geral | `/admin/robo` · `/admin/fila` · `/admin/fontes` · `/admin/config` | igual ao endereço |

Rotas de recurso (sem tela) ficam **fora** dos layouts, como hoje: `upload`, `busca-materias`, `instagram/previa/:id`,
`tiktok/conectar`, `tiktok/callback`, `videos/capa/...`, `videos/cartao/:id`, `patrocinado/arquivo/:id/:file`.

A aba "YouTube" continua **dentro** da página Vídeos (link no menu interno de `/admin/videos`), como está hoje (pergunta 3).

## Design

### Direção visual

Mesmo tema "Central de Comando" do painel (preto tático, verde-limão, mono em caixa alta), mais organizado: o menu lateral
fica curto e calmo, e cada página ganha uma "pasta com abas" no topo, no estilo de abas de arquivo com uma barra limão em
cima da aba ativa. Âmbar (`warn`) só para o que exige ação. Evitar: cartões coloridos demais, ícones decorativos, cantos
arredondados (o tema é reto), animações além de troca de cor.

Hierarquia na tela de um grupo: (1) rótulo do grupo + abas (onde estou); (2) faixa "Precisa de você" em âmbar, só se
houver algo; (3) o título `h1` da página e o conteúdo dela, sem mudança.

### Tokens (respawnou, só modo escuro; já existem em `app/app.css`)

| Uso | Classe | Hex |
|---|---|---|
| Fundo da página | `bg-ink` | `#060807` |
| Fundo de barra/cartão/aba ativa | `bg-ink-2` | `#0c110c` |
| Fundo de hover | `bg-ink-3` | `#111611` |
| Borda | `border-line` / `border-line-soft` | `#1c241a` / `#243022` |
| Texto forte / normal / fraco | `text-paper` / `text-body` / `text-muted` | `#eef3ea` / `#b4bfb0` / `#8a9787` |
| Destaque (ativo, foco) | `acc` | `#c8ff2e` |
| Ação pendente | `warn` | `#ffb020` |

Fontes: rótulos e abas em `font-mono` (JetBrains Mono) `text-xs font-bold uppercase`; números em `font-display` (Anton).
Sem raio (cantos retos). Sem sombra (só a barra limão `inset` da aba ativa). Transições: `transition-colors duration-150`.

Todas as classes do módulo ficam em `app/admin-menus/tema.ts` (um objeto com strings), para que vibecoin/criasite troquem só
esse arquivo (eles usam `bg-violet`, `text-moon`, `rounded-lg`).

### 1. Menu lateral (`AdminShell`, `app/components/admin-ui.tsx`)

- 5 itens, nesta ordem: **Painel, Matérias, Redes Sociais, Anúncios, Configuração** (lidos de `MENUS` em
  `app/admin-menus/menus.ts`). Mantém `w-56`, marca, e-mail e SAIR como estão.
- Item: o mesmo `itemNav` de hoje, mais `flex items-center gap-2 min-h-10` e o selo à direita.
- **Ativo** quando `grupoDaUrl(pathname)` devolve aquele grupo (não usar o `isActive` do `NavLink`, que só olha o `to`):
  `bg-acc text-ink`. Usar `<NavLink>` com `className` calculado a partir de `useLocation()` e `aria-current="page"` só no ativo.
- **Selo** (`<Selo n={...}/>`): soma das pendências de tom `warn` do grupo. Some quando 0. Estilo:
  `ml-auto inline-flex h-5 min-w-5 items-center justify-center px-1.5 font-mono text-[10px] font-bold bg-warn text-ink`;
  no item ativo `bg-ink text-warn`. Acima de 9 mostra `9+`. Acessível: `<span aria-hidden>3</span><span class="sr-only">, 3 pendências</span>`.
- **Celular/tablet (< lg)**: a barra do topo continua, agora com 5 itens usando o rótulo curto (`rotuloCurto`): Painel,
  Matérias, Redes, Anúncios, Config. Cabe em 375 px quase sem rolar; o selo aparece igual.
- Foco: `focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc`.

### 2. Cabeçalho do grupo (`<AdminSection>` + `<AdminTabs>`)

Desenhado pelo layout do grupo acima do conteúdo da página (fica como 1º filho do `<main>`, que já tem `gap-6`).

```
// REDES SOCIAIS                                   ← rótulo (não é heading)
┌──────────────┐
│▔▔▔▔▔▔▔▔▔▔▔▔▔▔│  INSTAGRAM   TIKTOK [2]   VÍDEOS [1]
│ VISÃO GERAL  │
───────────────┴───────────────────────────────────  ← borda inferior das abas
[ ! 2 VÍDEOS NO APP DO TIKTOK ESPERANDO "JÁ POSTEI" → ]  [ ! 1 VÍDEO ESPERANDO APROVAÇÃO → ]
```

- **Rótulo**: `<p>` `font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-muted` com o texto `// REDES SOCIAIS`.
  Grupos sem abas (Matérias) não usam `AdminSection`.
- **Abas** (`<nav aria-label="Seções de Redes Sociais">` com `<ul>` de `<NavLink>`): fileira
  `flex gap-1 overflow-x-auto border-b border-line` (sem barra de rolagem visível: `[scrollbar-width:none]`).
  - Aba: `-mb-px inline-flex min-h-11 items-center gap-2 whitespace-nowrap border border-transparent px-4 font-mono text-xs font-bold uppercase transition-colors duration-150`.
  - Normal: `text-muted hover:bg-ink-3 hover:text-paper`.
  - Ativa: `border-line border-b-ink-2 bg-ink-2 text-paper shadow-[inset_0_2px_0_var(--color-acc)]` + `aria-current="page"`
    (a aba "cola" na borda de baixo e ganha a barra limão de 2 px em cima).
  - Foco: o mesmo `focus-visible` do menu.
  - Selo da aba: o mesmo `<Selo>`, com a soma das pendências `warn` daquela aba.
  - Celular: a fileira rola de lado; no carregamento, a aba ativa faz `scrollIntoView({ block: "nearest", inline: "nearest" })`
    (num `useEffect` com `ref`). Um degradê `pointer-events-none absolute right-0 top-0 h-full w-8 bg-gradient-to-l from-ink`
    indica que há mais abas (só `< sm`).
  - **Não** é `role="tablist"`: cada aba é um link que muda o endereço; o padrão certo é navegação com `aria-current`.
- **Faixa "Precisa de você"**: `<ul aria-label="Precisa de você" className="flex flex-wrap gap-2">`, só com as pendências
  do grupo, no máximo 4 (as de `warn` primeiro). Some quando vazia (sem "nada pendente" aqui).
  - Chip `warn`: `inline-flex min-h-9 items-center gap-2 border border-warn/40 bg-warn/10 px-3 font-mono text-xs font-bold uppercase text-warn hover:bg-warn hover:text-ink transition-colors`,
    começa com `!` em um quadrado `h-4 w-4 bg-warn text-ink text-[10px]` e termina com `→`.
  - Chip `acc` (informativo, ex.: rascunhos): mesmas medidas com `border-acc/40 bg-acc/10 text-acc hover:bg-acc hover:text-ink`.
  - Cada chip é um `<Link>` para o lugar exato (ex.: `/admin/patrocinado?aba=analise`).
- O `h1` continua sendo o `PageTitle` de cada página (um `h1` por tela). Não mexer nas páginas, exceto onde o passo diz.
- Na página Vídeos o menu interno (sublinhado) fica abaixo do `h1`, como hoje: dois níveis com aparências diferentes
  (pasta em cima, sublinhado embaixo), o que deixa claro qual é qual.

### 3. Página nova `/admin/redes` (Visão geral das redes)

- `h1` (`PageTitle`): **Visão geral**. Abaixo, `grid gap-4 md:grid-cols-2` com 4 cartões nesta ordem: Instagram, TikTok,
  Vídeos curtos, YouTube. Em `xl` continua 2 colunas (os cartões precisam de largura para 3 números).
- **Cartão de rede** (componente local `CartaoRede` no arquivo da rota):
  - Caixa: `flex flex-col gap-4 border border-line bg-ink-2 p-5`; com ação pendente: `border-l-4 border-l-warn`.
  - Linha 1: nome `font-display text-3xl uppercase leading-none text-paper` + chip de estado à direita
    (`border border-line-soft px-3 py-1 font-mono text-xs font-bold`): `LIGADO` (`text-acc`), `MODO TESTE` (`text-paper`),
    `DESLIGADO` (`text-muted`), `RECONECTAR` (`text-warn`).
  - Linha 2: `grid grid-cols-3 gap-3`, cada número com rótulo `font-mono text-[10px] uppercase text-muted` e valor
    `font-display text-3xl leading-none` (`text-warn` quando é pendência e > 0).
  - Linha 3: `text-xs text-muted`: "Última publicação: {when(...)}" (ou "Nada publicado ainda").
  - Rodapé: botão principal + link secundário. Com pendência: `Button tone="primary"` "Resolver ({n}) →" levando ao lugar
    exato; sem pendência: `Button` normal "Abrir {rede} →". Link secundário `font-mono text-xs text-muted hover:text-acc`.
    São `<Link>` com as classes do `Button` (não usar `<button>` para navegar).

| Cartão | Estado | Números (3) | Ação principal |
|---|---|---|---|
| Instagram | `getConta()`: sem token ou `token_status='invalid'` → RECONECTAR; `!enabled` → DESLIGADO; `test_mode` → MODO TESTE; senão LIGADO | Feed hoje (`resumo().hoje`), Na fila (`resumo().naFila`), Com erro (COUNT `network='instagram' AND status='failed'`, pendência) | `/admin/instagram` |
| TikTok | `getContaTikTok()`: igual (sem token/`token_status<>'ok'` → RECONECTAR) | Hoje (`resumoTikTok().hoje`), Na fila (`naFila`), No app esperando "Já postei" (COUNT `network='tiktok' AND status='inbox'`, pendência) | `/admin/tiktok` |
| Vídeos curtos | cfg do vídeo: `!enabled` → DESLIGADO; `aguardando>0` → AGUARDANDO VOCÊ (`text-warn`); senão LIGADO | Prontos no mês, Aguardando você (pendência), Créditos `% do mês` (`resumoMes()` + `creditsMonth`, como em `videos.tsx`) | `/admin/videos` |
| YouTube | sem chip de ligado; mostra `PRÓXIMO: SÁB 3H` (texto fixo do calendário) | Rascunhos (`status='aguardando'`, pendência), Prontos sem publicar (`status='pronto' AND youtube_status IS NULL`), Publicados 30 d (`youtube_status='publicado' AND updated_at > now-30d`; se não houver `updated_at`, usar `created_at`) | `/admin/videos/youtube` |

- **Erro**: o loader usa `Promise.allSettled` por cartão; cartão que falhou mostra só o nome, o texto "Não deu para ler agora."
  (`text-sm text-muted`) e o link "Abrir {rede} →". **Sem banco**: `Notice tone="warn"` "Precisa do banco de dados."
- **Carregando**: nada especial (SSR); não pôr esqueletos.

### 4. Painel → Resumo (`/admin`, `home.tsx`)

Troca os 2 `Notice` do topo e o cartão "Atenção" por um cartão **"Precisa de você"** com **todas** as pendências do painel
(de todos os grupos), na mesma lista do layout: cada linha `flex items-center gap-3 py-2` com o rótulo do grupo
(`font-mono text-[10px] uppercase text-muted w-24`), o texto como link (`underline` `text-warn` ou `text-paper`) e o número.
Vazio: "Nada pendente." (`text-muted`). Os 4 `Stat` e "Últimas execuções do robô" ficam iguais. Os erros de fonte continuam
listados por nome (pendência com o texto `Fonte {nome}: {erro}`, uma por fonte, no máximo 3 + "e mais N").

### 5. Pendências (fonte única: `app/admin-menus/pendencias.server.ts`, específico do site)

`pendencias(): Promise<Pendencia[]>` com `type Pendencia = { grupo: GrupoId; aba?: string; n: number; texto: string; to: string; tom: "warn" | "acc" }`.
Cada consulta com `.catch(() => null)` (falha some da lista); o conjunto todo com teto de **1,5 s** (`Promise.race` com
um timer que devolve `[]`), para nunca atrasar o painel. Itens (só entram com `n > 0`):

| Grupo / aba | Texto | Destino | Tom | Origem |
|---|---|---|---|---|
| anuncios / patrocinado | `{n} pedido(s) em análise` | `/admin/patrocinado?aba=analise` | warn | `contagens().em_analise` |
| anuncios / patrocinado | `{n} pedido(s) novo(s) pelo site` | `/admin/patrocinado?aba=cliente` | acc | `contarSiteAbertos()` |
| redes / videos | `{n} vídeo(s) esperando aprovação` | `/admin/videos` | warn | `resumoMes().aguardando` |
| redes / videos | `{n} vídeo(s) do YouTube em rascunho` | `/admin/videos/youtube` | warn | COUNT `video_longos` `status='aguardando'` |
| redes / tiktok | `{n} vídeo(s) no app do TikTok esperando "Já postei"` | `/admin/tiktok` | warn | COUNT `social_posts` `network='tiktok' AND status='inbox'` |
| redes / tiktok | `Reconectar o TikTok` (n=1) | `/admin/tiktok` | warn | `getContaTikTok()`: tem token e `token_status <> 'ok'` |
| redes / instagram | `{n} post(s) com erro no Instagram` | `/admin/instagram` | warn | COUNT `network='instagram' AND status='failed'` |
| redes / instagram | `Reconectar o Instagram` (n=1) | `/admin/instagram` | warn | `getConta()`: tem token e `token_status='invalid'` |
| materias | `{n} rascunho(s) esperando revisão` | `/admin/materias?status=draft` | acc | `posts.drafts` (consulta de `dashboard()`; criar `contarRascunhos()` em `data.server.ts` em vez de chamar o `dashboard()` inteiro) |
| config / robo | `O robô está desligado` (n=1) | `/admin/config` | warn | `getSettings().robot_enabled === false` |
| config / fila | `{n} pauta(s) reprovada(s) em 24 h` | `/admin/fila?status=failed` | acc | `failed24` (mesma consulta do `dashboard()`, extraída) |
| config / fontes | `Fonte {nome}: {erro}` (uma por fonte, máx. 3) | `/admin/fontes` | warn | `SELECT name, last_error FROM feeds WHERE active = 1 AND last_error IS NOT NULL` |

Quem chama: o loader de `app/routes/admin/layout.tsx` (uma vez por troca de página, ver AM5) e devolve `pendencias` junto de
`email`. O `AdminShell`, o `AdminSection` e o `home.tsx` leem daí (`useRouteLoaderData("routes/admin/layout")`), sem
consultas repetidas.

### Critério de pronto (visual)

Em **1440 px**: menu com 5 itens; `/admin/tiktok` mostra `// REDES SOCIAIS`, abas com TikTok ativa (barra limão em cima,
fundo `ink-2`, colada na borda), depois os chips âmbar (se houver), depois o `h1` "TikTok" com o chip de estado e as abas
internas Na fila/Enviados funcionando. Em **375 px**: barra do topo com Painel/Matérias/Redes/Anúncios/Config; as abas do
grupo rolam de lado e a ativa aparece inteira; nenhuma rolagem lateral da página. Em `/admin/videos?aba=config` a aba do
grupo é "Vídeos" e a interna é "Configuração". Navegando só com Tab: foco limão visível em menu, abas e chips.

## Arquivos afetados

Novos (módulo copiável):
- `app/admin-menus/menus.ts` — **do site**: grupos, abas, prefixos, rótulos (curto e longo), destino do item lateral.
- `app/admin-menus/tema.ts` — **do site**: strings de classes (menu, aba, selo, chip).
- `app/admin-menus/ativo.ts` — núcleo: `grupoDaUrl(pathname)`, `abaAtiva(grupo, pathname)`, `somaSelo(pendencias, grupo, aba?)`.
- `app/admin-menus/AdminTabs.tsx`, `AdminSection.tsx`, `Selo.tsx` — núcleo (só importam `tema.ts`, `menus.ts`, `ativo.ts`).
- `app/admin-menus/tipos.ts` — núcleo: `GrupoId`, `Aba`, `Grupo`, `Pendencia`.
- `app/admin-menus/pendencias.server.ts` — **do site**.
- `app/admin-menus/menus.teste.ts` — teste do núcleo (node assert, rodado com `npx tsx`, como `app/editor/editor.teste.ts`).
- `app/admin-menus/README.md` — como copiar (núcleo × do site).
- `app/routes/admin/grupo.tsx` — layout dos grupos (sem loader).
- `app/routes/admin/redes.tsx` — visão geral das redes.
- `app/routes/admin/atalho.ts` — atalhos 302 (`/admin/anuncios`, `/admin/configuracao`).
- `app/routes/admin/anuncios-adsense.tsx` — só no AM10.

Alterados:
- `app/routes.ts` (aninhar as rotas nos layouts; nada muda de endereço).
- `app/routes/admin/layout.tsx` (loader com `pendencias`, `shouldRevalidate`).
- `app/components/admin-ui.tsx` (`NAV` vira `MENUS`, ativo por grupo, selo, rótulo curto no celular).
- `app/routes/admin/home.tsx` (cartão "Precisa de você").
- `app/lib/admin/data.server.ts` (extrair `contarRascunhos()`, `contarPautasReprovadas24h()`, `fontesComErro()`; o `dashboard()` passa a usá-las).
- `app/routes/admin/settings.tsx` (só no AM10: sai o cartão de anúncios).
- `package.json` (script `test:menus`).
- Docs: `docs/admin.md`, `docs/README.md`, `docs/decisoes.md`, `docs/anuncios.md` (se AM10).

## Passos

Cada passo termina com `npm run typecheck` verde. Commit a cada 2–3 passos; push só depois do AM13.

- **AM0 — Linha de base.** `npm run typecheck` e `npm run build` verdes no `main`. Capturas (Edge headless ou manual) de
  `/admin`, `/admin/tiktok`, `/admin/videos?aba=config`, `/admin/patrocinado`, `/admin/robo` em 375 e 1440 px, guardadas em
  `docs/screenshots/admin-menus-antes-*.png`. Anotar quanto tempo `/admin` leva no navegador (aba Rede) para comparar no AM12.
- **AM1 — Tipos e configuração.** Criar `tipos.ts` e `menus.ts` com `MENUS` exatamente como a tabela "Mapa atual x novo"
  (`id`, `rotulo`, `rotuloCurto`, `to`, `abas: [{ id, rotulo, to, prefixos: string[], exato?: boolean }]`). Grupo
  `materias` sem abas, `prefixos: ["/admin/materias"]`. Verificar: `tsc`.
- **AM2 — Núcleo + teste.** `ativo.ts`: `grupoDaUrl` testa grupos na ordem e devolve o 1º cujo prefixo casa por segmento
  (`/admin/videos` casa `/admin/videos/youtube/3`, não casa `/admin/videos-x`); `/admin` só casa exato; qualquer outro
  `/admin/...` sem dono → `null`. `abaAtiva` igual dentro do grupo. `menus.teste.ts` com pelo menos estes casos:
  `/admin`→painel/resumo; `/admin/visitas`→painel/visitas; `/admin/materias/12`→materias; `/admin/redes`→redes/geral;
  `/admin/videos/youtube/novo`→redes/videos; `/admin/tiktok`→redes/tiktok; `/admin/patrocinado/7`→anuncios/patrocinado;
  `/admin/receita`→anuncios/receita; `/admin/config`→config/geral; `/admin/fila`→config/fila; `/admin/login`→null;
  e `somaSelo` só soma `warn`. Script `"test:menus": "npx tsx --tsconfig tsconfig.json app/admin-menus/menus.teste.ts"`.
  Verificar: `npm run test:menus` (rodar a partir de `C:\` maiúsculo).
- **AM3 — Componentes.** `tema.ts` com as classes da seção Design; `Selo.tsx`, `AdminTabs.tsx` (recebe `grupo` e
  `pendencias`, usa `useLocation`, `scrollIntoView` na ativa), `AdminSection.tsx` (rótulo + `AdminTabs` + faixa de chips).
  Sem lógica de site dentro deles. Verificar: `tsc`.
- **AM4 — Pendências.** Em `data.server.ts`, extrair `contarRascunhos`, `contarPautasReprovadas24h`, `fontesComErro` e fazer o
  `dashboard()` usá-las (mesmo resultado). Criar `pendencias.server.ts` com a tabela da seção 5 (consultas de COUNT diretas para
  o que não tem função pronta; importar `query` de `~/lib/db.server` ou de `~/social/db`, como os módulos vizinhos já fazem),
  teto de 1,5 s, cada item com `.catch`. Verificar: rodar uma vez local com o banco de teste e conferir no console a lista.
- **AM5 — Layout do admin.** `layout.tsx`: loader devolve `{ email, hasDb, pendencias: hasDb ? await pendencias() : [] }`.
  Acrescentar:
  ```ts
  export function shouldRevalidate({ currentUrl, nextUrl, formMethod }: ShouldRevalidateFunctionArgs) {
    if (formMethod && formMethod !== "GET") return true;      // depois de qualquer ação
    return currentUrl.pathname !== nextUrl.pathname;          // troca de página; ?aba= e o "atualiza sozinho" não recalculam
  }
  ```
  (os `useRevalidator` de Vídeos a cada 4 s e Robô a cada 5 s deixam de recalcular o layout: menos consultas que hoje).
  Verificar: `tsc`; abrir `/admin/videos` com um vídeo gerando e ver na aba Rede que só o `.data` da página repete.
- **AM6 — Menu lateral.** Em `admin-ui.tsx`, `AdminShell` recebe `pendencias` e usa `MENUS` + `grupoDaUrl` para o ativo e o
  selo; celular com `rotuloCurto`. Apagar `NAV`. Verificar: em 1440 e 375 px os 5 itens aparecem e o ativo acompanha as 12
  páginas antigas (abrir cada uma).
- **AM7 — Layout dos grupos e rotas.** Criar `routes/admin/grupo.tsx` (default export: pega `grupoDaUrl(useLocation().pathname)`
  e as `pendencias` do layout do admin; se o grupo tiver abas renderiza `<AdminSection/>` e depois `<Outlet/>`; senão só
  `<Outlet/>`). Em `routes.ts`, importar `layout` e reorganizar o bloco `admin` assim (endereços idênticos):
  ```ts
  route("admin", "routes/admin/layout.tsx", [
    layout("routes/admin/grupo.tsx", { id: "admin-grupo-painel" }, [
      index("routes/admin/home.tsx"),
      route("visitas", "routes/admin/visitas.tsx"),
    ]),
    route("materias", "routes/admin/posts.tsx"),
    route("materias/nova", "routes/admin/post-new.tsx"),
    route("materias/:id", "routes/admin/post-edit.tsx"),
    layout("routes/admin/grupo.tsx", { id: "admin-grupo-redes" }, [
      route("redes", "routes/admin/redes.tsx"),
      route("instagram", "routes/admin/instagram.tsx"),
      route("tiktok", "routes/admin/tiktok.tsx"),
      route("videos", "routes/admin/videos.tsx"),
      // as 5 rotas videos/longos*, videos/youtube* com os MESMOS ids de hoje
    ]),
    layout("routes/admin/grupo.tsx", { id: "admin-grupo-anuncios" }, [
      route("patrocinado", "routes/admin/patrocinado.tsx"),
      route("patrocinado/:id", "routes/admin/patrocinado-pedido.tsx"),
      route("receita", "routes/admin/receita.tsx"),
    ]),
    layout("routes/admin/grupo.tsx", { id: "admin-grupo-config" }, [
      route("robo", "routes/admin/robot.tsx"),
      route("fila", "routes/admin/queue.tsx"),
      route("fontes", "routes/admin/feeds.tsx"),
      route("config", "routes/admin/settings.tsx"),
    ]),
    route("anuncios", "routes/admin/atalho.ts", { id: "admin-atalho-anuncios" }),
    route("configuracao", "routes/admin/atalho.ts", { id: "admin-atalho-config" }),
    // rotas de recurso fora dos layouts: upload, busca-materias, instagram/previa/:id, tiktok/conectar,
    // tiktok/callback, videos/capa/:id/:img?/:v?, videos/cartao/:id, patrocinado/arquivo/:id/:file
  ]),
  ```
  Conferir a assinatura de `layout(file, options, children)` em `node_modules/@react-router/dev/dist/routes.d.ts`.
  `atalho.ts`: loader com `requireAdmin` e `redirect(pathname.endsWith("/anuncios") ? "/admin/patrocinado" : "/admin/robo", 302)`.
  A rota `redes` aponta para um arquivo provisório que só tem `PageTitle` "Visão geral" até o AM8.
  Verificar: `npm run typecheck` e `npm run build`; abrir as 12 páginas antigas, `/admin/tiktok/callback` sem parâmetros
  (deve responder como antes, com o erro dele) e `/admin/receita?csv=1` (baixa o CSV).
- **AM8 — Visão geral das redes.** `routes/admin/redes.tsx` conforme a seção 3 (loader com `requireAdmin`, `hasDatabase`,
  `Promise.allSettled`; `meta` = `adminMeta("Redes sociais")`). Verificar: os números batem com os das páginas Instagram,
  TikTok, Vídeos e YouTube; derrubar uma consulta de propósito (nome de tabela errado, local) e ver só aquele cartão com
  "Não deu para ler agora.".
- **AM9 — Resumo do Painel.** `home.tsx` conforme a seção 4 (lê `pendencias` do layout; o loader deixa de buscar
  `contagens`/`contarSiteAbertos`). Verificar: com um pedido em análise no banco de teste, a linha aparece no Resumo, o chip
  aparece em Anúncios e o selo "1" aparece no menu.
- **AM10 — AdSense dentro de Anúncios** (recomendado, pergunta 2). Criar `routes/admin/anuncios-adsense.tsx` em
  `/admin/anuncios/adsense` (dentro do layout `admin-grupo-anuncios`, antes da rota `anuncios` de atalho) movendo de
  `settings.tsx` o cartão "Anúncios (Google AdSense)", o `AdPreviewControls` e o ramo `intent === "ads"` da action (redirect
  para `/admin/anuncios/adsense?ok=ads`). Em `settings.tsx` deixar no lugar um `Notice`: "Os anúncios do AdSense agora ficam em
  Anúncios → AdSense." com link. Acrescentar a aba "AdSense" em `menus.ts`. Atualizar `docs/anuncios.md` e o comentário que cita
  `/admin/config` em `app/lib/ads.server.ts`. Verificar: salvar os IDs e o interruptor na tela nova; "Ver espaços no site" liga.
- **AM11 — Acessibilidade e teclado.** Conferir só com teclado: Tab passa por menu → abas → chips → conteúdo; foco limão
  visível; `aria-current="page"` no item e na aba ativos (DevTools); leitor de tela lê "TikTok, 2 pendências". Lighthouse
  (Acessibilidade) em `/admin/redes` e `/admin/tiktok` ≥ 95.
- **AM12 — Revisão visual.** Capturas "depois" nas mesmas telas do AM0 (+ `/admin/redes`) em 375, 768 e 1440 px em
  `docs/screenshots/admin-menus-depois-*.png`, comparando com o Critério de pronto. Tempo de `/admin` sem piora perceptível
  (> 300 ms a mais = rever as consultas de pendências).
- **AM13 — Entrega.** `npm run typecheck`, `npm run test:menus`, `npm run build`; commit + push; olhar o deploy no Coolify e
  abrir o painel no ar (celular e computador).
- **AM14 — Docs.** `docs/admin.md` (seção "Telas" reescrita por grupo + "Menus e abas"), `docs/README.md` (status desta
  linha ✅, Próximos passos, Pendências suas: "olhar o painel novo e aprovar"), `docs/decisoes.md` (o que mudou do plano) e
  `app/admin-menus/README.md` final.

## Riscos e cuidados

- **Não mudar endereço nenhum.** Se algum passo parecer pedir isso, parar: o OAuth do TikTok (`/admin/tiktok/callback`, cadastrado
  no portal do TikTok), os e-mails do patrocinado e os `redirect()` das actions dependem deles.
- **`?aba=` é das páginas.** O componente de abas do grupo nunca lê nem escreve `?aba=`; o ativo vem só do caminho.
- **Ids das rotas.** As rotas de vídeo têm `id` explícito (`admin-videos-longos`, `admin-videos-youtube`, ...): manter iguais.
  O mesmo arquivo `grupo.tsx` em 4 layouts exige `id` diferente em cada (`admin-grupo-*`). Os ids das páginas (padrão = caminho do
  arquivo) não mudam, então `useRouteLoaderData`/`useFetcher` existentes continuam funcionando.
- **Rotas de recurso fora dos layouts** (CSV da Receita é do loader de página e funciona; mas `capa`, `cartao`, `previa`,
  `arquivo`, `upload` ficam fora para não herdar nada).
- **Loader do layout pesa em toda página do admin.** Por isso: teto de 1,5 s, `.catch` em cada consulta, só COUNTs, e o
  `shouldRevalidate` do AM5. Os loaders das páginas continuam chamando `requireAdmin` (o `.data` de uma página não roda o layout).
- **React Router:** `npm run build` antes do push (o `typecheck` sozinho não pega tudo das rotas); loaders usam o caminho da rota
  (`.data` na navegação pelo cliente).
- **Sem migration.** Nada de banco muda.
- Visitas usa o próprio CSS (`.vp`, cantos arredondados). O cabeçalho do grupo fica acima dele no estilo do painel: é esperado
  e não precisa mudar.
- Testes do `tsx`: rodar de `C:\` maiúsculo (com `c:\` falham com "reading 'config'").

## Como verificar

1. `npm run test:menus` (casos do AM2) e `npm run typecheck` e `npm run build`.
2. Abrir as 12 páginas antigas pelo endereço direto: todas respondem 200, com o menu e a aba certos.
3. `/admin/anuncios` → 302 `/admin/patrocinado`; `/admin/configuracao` → 302 `/admin/robo` (`curl -I` com o cookie, ou no navegador).
4. Abas internas intactas: `/admin/videos?aba=config`, `/admin/tiktok?aba=enviados`, `/admin/patrocinado?aba=cliente`.
5. Ações voltam para o lugar certo: salvar configuração de vídeo, "Já postei" no TikTok, aprovar pedido, salvar Config.
6. `/admin/receita?csv=1` baixa o arquivo; `/admin/videos/capa/<id>` mostra a imagem; `/admin/instagram/previa/<id>` abre.
7. Em produção: link do e-mail de um pedido (`/admin/patrocinado/<id>`) abre direto; reconectar o TikTok (se o token permitir
   sem atrapalhar) volta para `/admin/tiktok`.
8. Critério de pronto visual (seção Design) em 375, 768 e 1440 px.

## Como levar para outro site (vibecoin, criasite e sites futuros)

Fazer **depois** de o respawnou estar no ar e aprovado pelo dono. Hoje vibecoin e criasite têm 7 itens (Painel, Visitas,
Matérias, Fila, Fontes, Robô, Config.), então ficam com 3 menus: **Painel** (Resumo · Visitas), **Matérias**,
**Configuração** (Robô · Fila de pautas · Fontes · Geral). Redes Sociais e Anúncios entram quando esses módulos chegarem lá.

1. Copiar `app/admin-menus/` inteiro. **Núcleo (não editar):** `tipos.ts`, `ativo.ts`, `AdminTabs.tsx`, `AdminSection.tsx`,
   `Selo.tsx`, `menus.teste.ts` (ajustar só os casos de grupos que o site não tem). **Do site:** `menus.ts` (só os grupos que
   existem), `tema.ts` (classes do tema: vibecoin/criasite usam `rounded-lg`, `bg-violet text-white` no ativo, `text-moon`,
   `hover:text-glow`; a aba ativa vira `rounded-t-lg` com barra `inset 0 2px 0 var(--color-violet)`; selo/chip de ação com a cor de
   alerta do tema), `pendencias.server.ts` (só robô desligado, pautas reprovadas, fontes com erro e rascunhos).
2. Copiar `routes/admin/grupo.tsx` e `atalho.ts` (só `/admin/configuracao`); não copiar `redes.tsx`.
3. Repetir AM5–AM7, AM9, AM11–AM14 no site (sem AM8 e AM10). Mesmos riscos e verificações.
4. Site futuro do mesmo esquema: nasce com `app/admin-menus/` e os 5 grupos já previstos em `menus.ts`.

## Perguntas em aberto (cada uma com recomendação; valem as recomendações até o dono dizer outra coisa)

1. **Ordem do menu lateral.** Recomendo Painel, Matérias, Redes Sociais, Anúncios, Configuração (Matérias sobe porque é trabalho
   diário). Alternativa: manter a ordem antiga (Painel, Redes, Matérias, Anúncios, Configuração).
2. **Levar o cartão do AdSense de Config para Anúncios → AdSense (AM10)?** Recomendo **sim**: "Anúncios" passa a ser o lugar de
   todo dinheiro de publicidade, e Configuração fica só com o robô. Se não, pular o AM10.
3. **YouTube como aba própria do grupo Redes** (em vez de link dentro de Vídeos)? Recomendo **não por ora**: o menu interno de
   Vídeos já tem o link e a página do YouTube acabou de ser aprovada; mudar depois é só acrescentar uma aba em `menus.ts`.
4. **Primeira aba de Configuração.** Recomendo **Robô** (é a que mostra se está tudo rodando). Alternativa: Geral.
5. **Visão geral também em Anúncios e Configuração?** Recomendo **não**: Patrocinado já abre com os números do mês e o Robô já é
   um painel; a faixa "Precisa de você" cobre os atalhos. Só Redes ganha visão geral porque são 4 filas separadas.
6. **Rascunhos de matéria contam no selo do menu?** Recomendo **não** (tom informativo, sem selo), porque o robô cria a peça da
   quinta como rascunho toda semana e o selo ficaria sempre aceso. Aparecem no Resumo do Painel.
