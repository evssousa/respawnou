# Editor visual (WYSIWYG) do corpo das matérias

> **Fase 2 substituída** por `animeprofile/docs/plano-editor-patrocinado.md` (editor do cliente no módulo patrocinado, `app/patrocinado/editor/`), feita em 2026-12-16.
> **Fase 1 FEITA (2026-11-29, antes do v2, a pedido do dono).** TipTap 3.35.1 (versões exatas), módulo `app/editor/`
> (`Corpo.tsx` = campo com VISUAL | TEXTO, carrega `EditorVisual.tsx` com lazy; `converter.ts`, `blocos.ts`, `extensoes.ts`,
> `nos.tsx`, `colar.ts`, `upload.ts`, `icones.tsx`, `editor.css`), rota `/admin/busca-materias`, `post-edit.tsx` manda
> `bodyJson` (validado com `validarBlocos`) e recalcula o tempo de leitura. Chunk do editor 133,8 KB gzip (só ele tem o
> ProseMirror); home e matéria sem mudança. Testes: `npm run test:editor` (puros + **TipTap real em jsdom**, colar e
> mover); as 97 matérias reais passam pelo editor sem diferença. Diferenças do plano: os componentes Barra/PainelLink/
> BarraStatus ficaram dentro de `EditorVisual.tsx` e Esqueleto/Limite dentro de `Corpo.tsx`; tab normal na barra + setas
> (sem tabindex itinerante completo); avisos da barra de status não são clicáveis; 4 fixtures (a patrocinada de teste não
> existe mais no banco). Falta: conferir na tela com o dono (375 e 1440 px) e colar do Docs/Word de verdade.

Status: ⏳ planejado em 2026-11-29 (planejador Opus). Executor: Sonnet. Fase 1 (painel) = ED0–ED12. Fase 2 (link do
cliente do patrocinado) = EDC1–EDC6, **só depois do patrocinado v2 no ar**.

## Objetivo

Trocar o `textarea` em estilo Markdown do corpo da matéria em `/admin/materias/:id` por um editor visual com a cara do
site (`.article-body`), onde dá para ver, clicar, selecionar, apagar, mover e trocar imagens, links, vídeos e títulos, sem
mudar o formato salvo no banco (`Block[]` em JSON), sem migration e sem mexer no que o leitor vê.

## Contexto

- Pedido do dono (2026-11-29): "No corpo das matérias no painel admin, está escrito com markdown o que dificulta uma
  manutenção na matéria, pois não dá para ver visualmente a formatação, imagens e etc. Às vezes precisamos fazer uma
  manutenção, apagar imagens, escrevendo, clicando, selecionando e etc."
- Hoje: `app/routes/admin/post-edit.tsx` mostra o corpo como texto (`blocksToText`) num `textarea` mono de 28 linhas e,
  ao salvar, converte de volta (`textToBlocks`, em `app/lib/admin/body-text.ts`). Imagens viram
  `![alt](/media/x.webp "Imagem: crédito") =1600x900`, vídeo vira `@video(ID) título`. Para apagar uma imagem é preciso
  achar a linha certa no meio do texto.
- Formato no banco (`app/lib/types.ts`, tipo `Block`): `p` (texto com `[texto](url)`, `**negrito**`, `*itálico*`),
  `h2`, `h3` (texto puro), `ul` (itens com o mesmo texto rico), `quote` (texto rico), `img` (`src`, `alt`, `width?`,
  `height?`, `credit?`), `video` (`youtubeId`, `title`). "Leia também" é um `p` cujo texto começa com `Leia também:`.
- O site renderiza em `app/components/BodyBlock.tsx`: links primeiro (regex `LINK`), depois negrito/itálico (regex
  `ESTILO`) só no texto **fora** dos links; link interno (`/...`) vira `<Link>`, `https://` abre em outra aba
  (`rel="sponsored noopener"` em patrocinada), outro esquema mostra só o texto. `h2`/`h3` mostram o texto cru.
- Envio de imagem já existe: `POST /admin/upload` (`app/routes/admin/upload.ts` → `storeUpload`, WebP até 1600 px em
  `/media`, responde `{ src, width, height }`, até 10 MB, JPG/PNG/WebP/AVIF/GIF).
- O link do cliente do patrocinado (`app/routes/patrocinado-pedido.tsx` + `app/patrocinado/formato.ts`) tem barra de
  botões Markdown, prévia com `BodyBlock` e marcadores `[imagem:id]`. O `patrocinado-v2.md` (hoje, depois das 15h) mexe
  muito nesse arquivo (P2-7) e **não** mexe no `post-edit.tsx` (P2-17 só confirma que ele segue bloqueando Publicar).
- Pilha: React 19.2, React Router **8.5** (o pedido citava v7; as regras são as mesmas: SSR, loaders, `routePath`),
  Vite 8, Tailwind 4, sem test runner (testes puros rodam com `npx tsx`, como `app/patrocinado/patrocinado.teste.ts`).

## Decisão de tecnologia: TipTap v3 (ProseMirror), MIT, carregado só no cliente

| Critério | **TipTap v3** (escolhido) | Lexical | BlockNote | Editor.js | Editor próprio |
|---|---|---|---|---|---|
| Licença | MIT (núcleo e extensões usadas; nada do "Pro") | MIT | MPL-2.0 no núcleo, partes GPL/pagas | Apache-2.0 | — |
| Peso (gzip, estimado) | ~110–150 KB (core + pm + react + extensões básicas) | ~60–90 KB | 300 KB+ (traz UI própria) | ~70 KB + plugins | pequeno |
| Esquema rígido (o que não existe no `Block` não entra) | **Sim**: o ProseMirror descarta tudo que o esquema não aceita ao colar | Parcial (precisa tratar a importação à mão) | Esquema de blocos dele (diferente do nosso) | Blocos, mas o texto rico vem em HTML | Tudo à mão |
| Colar do Word/Google Docs | Maduro (regras de `font-weight`, o `<b>` falso do Google Docs já tratado no Bold) | Bom | Bom | Fraco | Meses de casos |
| React 19 / SSR | `@tiptap/react` v3 com `immediatelyRender: false`; aqui nem chega no SSR (lazy) | OK | OK | Não é React | — |
| Teclado, celular (Android/IME), desfazer | Muito testado (ProseMirror) | Bom; histórico de problemas no Android | Herda TipTap | Fraco em acessibilidade | Difícil |
| Conversão `Block[]` ⇄ documento | JSON simples, conversão em TS puro testável no Node | JSON próprio, também dá | Precisa de camada extra | Inline em HTML → reconverter | — |

**Por quê:** o que mais importa aqui é (1) não perder nada na ida e volta e (2) colar sem lixo. O esquema rígido do
ProseMirror resolve os dois de graça: definimos só os nós e marcas que o `Block` sabe guardar e todo o resto (cores,
fontes, tabelas, spans do Word) cai fora sozinho. Marcas com exclusão (`excludes`) deixam o editor proibir exatamente o
que o site não sabe mostrar (negrito dentro de link, negrito + itálico juntos, formatação em intertítulo). Lexical é mais
leve, mas exigiria escrever a importação de HTML e as restrições à mão; BlockNote é pesado e impõe UI e modelo próprios;
Editor.js não é React e guarda o texto rico em HTML; editor próprio é o caminho mais caro e mais arriscado. O peso do
TipTap só é baixado em `/admin/materias/:id` (chunk lazy), nunca pelo leitor.

## Arquivos afetados

Novos (módulo copiável `app/editor/`; **[NÚCLEO]** = igual em todos os sites, **[SITE]** = ajustar por site):
- `app/editor/README.md` [NÚCLEO] — como usar e como copiar.
- `app/editor/config.ts` [SITE] — domínios do próprio site (para virar link interno), rótulo "Leia também", rotas de
  upload e de busca, limites do upload.
- `app/editor/converter.ts` [NÚCLEO] — `blocosParaDoc`, `docParaBlocos`, `inlineParaNos`, `nosParaInline`,
  `normalizarBlocos`, `palavrasDosBlocos`, `idDoYoutube`. **Sem importar nada do TipTap** (TS puro, roda no Node).
- `app/editor/blocos.ts` [NÚCLEO] — `validarBlocos(x: unknown): Block[] | null` (usado na action, no servidor).
- `app/editor/editor.teste.ts` [NÚCLEO] — testes puros (`npx tsx --tsconfig tsconfig.json app/editor/editor.teste.ts`).
- `app/editor/fixtures/*.json` [SITE] — 5 corpos reais para o teste.
- `app/editor/Esqueleto.tsx` [NÚCLEO] — tela de "carregando" (sem TipTap).
- `app/editor/Limite.tsx` [NÚCLEO] — error boundary (sem TipTap).
- `app/editor/EditorVisual.tsx` [NÚCLEO] — componente (import padrão, carregado com `lazy`).
- `app/editor/Barra.tsx`, `app/editor/PainelLink.tsx`, `app/editor/BarraStatus.tsx`, `app/editor/icones.tsx` [NÚCLEO].
- `app/editor/extensoes.ts` [NÚCLEO] — lista de extensões e nós customizados (`citacao`, `leiaTambem`, `imagem`,
  `video`, `blocoDesconhecido`) + comandos `moverBloco`.
- `app/editor/nos/Imagem.tsx`, `app/editor/nos/Video.tsx`, `app/editor/nos/Desconhecido.tsx` [NÚCLEO] — NodeViews.
- `app/editor/colar.ts` [NÚCLEO] — `transformPastedHTML`, `handlePaste`, `handleDrop`.
- `app/editor/upload.ts` [NÚCLEO] — `enviarImagem(file, nome)` (mesmo fetch do `UploadButton` atual).
- `app/editor/editor.css` [NÚCLEO, usa só as variáveis `--color-*` do tema].
- `app/lib/rich-text.ts` [SITE] — regexes `LINK`, `ESTILO`, `LEIA_TAMBEM` (movidas do `BodyBlock.tsx`).
- `app/routes/admin/busca-materias.ts` [SITE] — `GET /admin/busca-materias?q=` (resource route, só admin).
- `scripts/editor-ida-e-volta.ts` [SITE] — confere a ida e volta em todas as matérias do banco (somente leitura).

Alterados:
- `package.json` / `package-lock.json` — dependências do TipTap (versões exatas).
- `app/components/BodyBlock.tsx` — só passa a importar as regexes de `~/lib/rich-text` (nenhuma mudança de resultado).
- `app/routes/admin/post-edit.tsx` — campo "Corpo" vira o editor; action lê `bodyJson`.
- `app/routes.ts` — `route("busca-materias", "routes/admin/busca-materias.ts")` dentro do bloco `admin`.
- `docs/admin.md` (seção "Editor do corpo"), `docs/README.md`, `docs/decisoes.md`.

Não mudam: banco, `types.ts`, `BodyBlock` (resultado), `post.tsx`, robô, `body-text.ts` (continua usado no modo texto,
no `robot.tsx` e no patrocinado).

## Ordem com o patrocinado v2 (evitar conflito)

1. **Hoje às 15h: patrocinado v2 primeiro** (P2-1 a P2-20, é receita). Ele não toca `post-edit.tsx`; os únicos arquivos
   em comum com a fase 1 são `app/routes.ts` (uma linha cada) e talvez o `package-lock.json`.
2. **Fase 1 do editor (ED0–ED12)** depois do v2 commitado e no ar (pode ser amanhã). Não rodar em paralelo, nem em
   worktree (ver memória: worktree no Windows já apagou `node_modules`). Se sobrar tempo **antes** das 15h, dá para fazer
   só ED1–ED4 (dependências, conversor, testes, ida e volta), que não tocam em tela nenhuma; o resto fica para depois do v2.
3. **Fase 2 (EDC1–EDC6, link do cliente)** só depois do v2 no ar **e** do teste real do v2 com o dono, porque o P2-7
   reescreve o formulário do cliente (`form-ui.tsx`, Vitrine, campo de vídeo).

---

## Design (fase 1, painel)

### Direção visual

O editor é uma **folha do próprio site** dentro do painel: fundo `ink`, texto em `.article-body`, a mesma largura de
720 px da matéria publicada; tudo que é ferramenta fica em volta (barra em cima, status embaixo), no estilo "Central de
Comando" do painel (mono, maiúsculas, verde-limão só no que está ativo ou em foco). Evitar: cara de Word (fundo branco,
fonte serifada, régua), menus flutuantes que brigam com a seleção nativa do celular, ícones coloridos, sombras e cantos
arredondados (o tema não usa). Hierarquia: 1º o texto da matéria como vai sair; 2º a barra de ferramentas (sempre
visível, grudada no topo); 3º os avisos e o contador no rodapé do editor.

### Estrutura (de cima para baixo, dentro do `<Form>` do `post-edit.tsx`, no lugar do `Field label="Corpo"`)

1. **Linha do rótulo** `flex items-center justify-between gap-3`:
   - esquerda: `CORPO` (`font-mono text-xs font-bold uppercase text-body`, igual ao `Field`);
   - direita: alternador segmentado `VISUAL | TEXTO` (`role="radiogroup"`, cada opção `h-8 px-3 font-mono text-[11px]
     font-bold uppercase`; ativa `bg-acc text-ink`; inativa `border border-line-soft text-body hover:text-acc
     hover:border-acc`). **Não** usar o componente `Field` (ele é um `<label>`: clicar em qualquer lugar do editor
     jogaria o foco no primeiro controle).
2. **Caixa do editor** `border border-line-soft bg-ink transition-colors focus-within:border-acc` (sem `overflow-hidden`,
   senão o `sticky` da barra para de funcionar). Dentro, nesta ordem:
   1. **Barra de ferramentas** (ver abaixo), `sticky top-0 z-20`.
   2. **Linha de contexto** (só aparece quando o cursor está num link ou o painel de link está aberto).
   3. **Folha**: `px-4 py-5 sm:px-8 sm:py-10`; dentro, o `EditorContent` com a classe `article-body ev-folha mx-auto
      max-w-[720px] min-h-[60vh]`.
   4. **Linha de avisos** (`aria-live="polite"`, só quando houver aviso temporário).
   5. **Barra de status**.
3. O `textarea` do modo TEXTO ocupa o lugar da folha (a barra de ferramentas some; fica só a linha do rótulo e a barra de
   status).

Larguras: no PC 1440 px o `main` tem 1280 − 48 = 1232 px; a coluna do formulário (`lg:grid-cols-[1fr_300px]`) fica com
~908 px; a folha mostra o texto com 720 px centralizado (igual à matéria). No celular 375 px a coluna tem 343 px e a folha
usa `px-4`.

### Tokens (tema "Central de Comando", só escuro; o site não tem tema claro)

| Uso | Token | Hex |
|---|---|---|
| Fundo da folha | `ink` | `#060807` |
| Barra, status, painéis | `ink-2` | `#0c110c` |
| Linha de contexto, hover de listas | `ink-3` | `#111611` |
| Bordas | `line` / `line-soft` | `#1c241a` / `#243022` |
| Texto forte / corrido / apoio | `paper` / `body` / `muted` | `#eef3ea` / `#b4bfb0` / `#8a9787` |
| Ativo, foco, cursor, contorno de seleção | `acc` | `#c8ff2e` |
| Avisos (sem alt, link que não aparece, não salvo) | `warn` | `#ffb020` |

- Fontes: texto da folha = `.article-body` (Inter 18 px/1.75, H2 Anton 32 px, H3 JetBrains Mono 16,8 px acc, citação
  Anton 28 px). Ferramentas: JetBrains Mono `text-[11px]` bold maiúsculas; campos: Inter 14 px.
- Espaços: barra `px-2 py-1.5 gap-1`; linha de contexto `px-3 py-2 gap-2`; status `px-3 py-2`.
- Raio 0, sem sombra. Chanfro `.chs` só no menu da imagem/vídeo e no quadrado de "play".
- Cursor do texto: `caret-color: var(--color-acc)`. Seleção: a global (`::selection` acc/ink).
- Transições: só `transition-colors duration-100` em botões e a entrada do painel de link (opacidade + `translateY(-4px)`
  → 0 em 120 ms). O `prefers-reduced-motion` global do `app.css` já desliga.

### Barra de ferramentas

`role="toolbar" aria-label="Formatação do corpo"`, com **tabindex itinerante** (um só ponto de Tab; setas ← → andam entre
os botões; Home/End vão às pontas; `Alt+F10` no texto leva o foco para a barra; `Esc` na barra volta para o texto).
Classes: `flex items-center gap-1 border-b border-line bg-ink-2 px-2 py-1.5`; celular `flex-nowrap overflow-x-auto`
(com `scrollbar-width: thin`), PC `lg:flex-wrap`.

Ordem (grupos separados por `<span aria-hidden class="mx-1 h-6 w-px shrink-0 bg-line-soft">`):

| Grupo | Botões (rótulo no PC · aria-label · atalho no `title`) |
|---|---|
| Histórico | ↶ (ícone) "Desfazer" Ctrl+Z · ↷ (ícone) "Refazer" Ctrl+Shift+Z |
| Tipo do bloco | `¶` "Parágrafo" Ctrl+Alt+0 · `H2` "Intertítulo" Ctrl+Alt+2 · `H3` "Subtítulo" Ctrl+Alt+3 |
| Texto | `B` (bold) "Negrito" Ctrl+B · `I` (itálico) "Itálico" Ctrl+I · ícone corrente + `LINK` "Link" Ctrl+K |
| Blocos | ícone lista + `LISTA` "Lista" Ctrl+Shift+8 · `“` (Anton) + `CITAÇÃO` "Citação" Ctrl+Shift+9 |
| Inserir | ícone moldura + `IMAGEM` · ícone play + `VÍDEO` · `>` + `LEIA TAMBÉM` |

- No celular (< 640 px): só ícones/siglas (`B`, `I`, `H2`, `H3`, `¶`, `“`), rótulos escondidos (`sr-only`), todos com
  `aria-label`.
- Botão: `inline-flex h-11 min-w-11 sm:h-9 sm:min-w-9 items-center justify-center gap-1.5 px-2 font-mono text-[11px]
  font-bold uppercase text-paper border border-transparent hover:border-acc hover:text-acc
  aria-pressed:bg-acc aria-pressed:text-ink disabled:opacity-35 disabled:pointer-events-none transition-colors`.
  **Sempre `type="button"`** (a barra fica dentro do `<Form>`: sem isso cada clique salva a matéria).
- Estados: normal (texto paper, sem borda) · hover (borda e texto acc) · foco (contorno global acc 2 px) · ativo
  (`aria-pressed="true"`: fundo acc, texto ink; vale para B, I, LINK, ¶/H2/H3, LISTA, CITAÇÃO conforme o cursor) ·
  desabilitado (35 %: desfazer sem histórico; B/I/LINK quando o cursor está em H2/H3 ou numa imagem/vídeo selecionada).
- Ícones: SVG inline 16 px, `stroke="currentColor" stroke-width="1.75"`, desenhados em `icones.tsx` (sem biblioteca de
  ícones): desfazer/refazer (seta curva), corrente, lista com marcadores **quadrados** (como o `list-style: square` do
  site), moldura com montanha, retângulo com triângulo de play, setas ↑ ↓, lixeira, troca (duas setas).
- Estados vindos do editor com `useEditorState` (TipTap v3), e o editor com `shouldRerenderOnTransaction: false`, para a
  barra não redesenhar a página a cada tecla.

### Linha de contexto e painel de link

- **Cursor dentro de um link (painel fechado):** `flex items-center gap-2 border-b border-line bg-ink-3 px-3 py-2
  font-mono text-[11px]`: `LINK` (muted) · endereço truncado (`text-paper`, `max-w-[40ch] truncate`) · selo `INTERNO`
  (acc) ou `EXTERNO` (muted) · botões `EDITAR` · `REMOVER` · `ABRIR ↗` (abre em outra aba; interno abre
  `https://<site><caminho>`). Link que o site não mostra (nem `/` nem `https://`): texto warn "ESTE LINK NÃO APARECE NO
  SITE · USE https:// OU UM ENDEREÇO DO SITE".
- **Painel de link** (Ctrl+K, botão LINK, ou EDITAR): mesma faixa, mais alta:
  - `LINK` + campo (`inputCls` do `admin-ui`, `h-9 flex-1 min-w-[200px]`, autofocus, placeholder "Cole https://... ou
    digite para buscar uma matéria do site") + `APLICAR` (`bg-acc text-ink`) + `REMOVER` (borda e texto warn, só se já é
    link) + `×` (fechar, `aria-label="Fechar"`).
  - Se o texto digitado não começa com `http` nem `/` e tem 3+ letras: busca em `/admin/busca-materias?q=` (espera
    250 ms depois da última tecla). Resultados: `ul role="listbox"` até 6 linhas, cada uma botão `w-full text-left px-3
    py-2 hover:bg-ink-2`, título `text-sm text-paper` e endereço `font-mono text-[11px] text-muted`; a ativa (↑ ↓) tem
    `bg-ink-2 border-l-2 border-acc`. Enter escolhe. Carregando: "BUSCANDO" + cursor piscando (`.blink`). Vazio: "NENHUMA
    MATÉRIA PUBLICADA COM ESSE TÍTULO". Erro: warn "NÃO DEU PARA BUSCAR · COLE O ENDEREÇO".
  - Aplicar com seleção vazia e sem texto: insere o título da matéria escolhida (ou o endereço) já com o link.
  - Normalização ao aplicar: `https://respawnou.com.br/x` e `https://www.respawnou.com.br/x` → `/x` (domínios em
    `config.ts`); `http://` → troca para `https://` e mostra o aviso "Troquei http por https"; espaços → `%20`, `)` →
    `%29`; vazio = remover. Recusar `javascript:`, `data:` e similares (aviso warn).
  - Enter no campo **sempre** com `preventDefault` (senão envia o formulário). Esc fecha e devolve o foco ao texto.
- Links na folha usam o estilo do site (`.article-body a`); links inválidos ganham sublinhado tracejado warn
  (`editor.css`).

### Nó de imagem (NodeView `nos/Imagem.tsx`)

Atom, `draggable`, selecionável. Desenho igual ao `BodyBlock` (`figure > img + figcaption`), mais:

- **Normal:** cursor `pointer`; hover = `outline: 1px dashed var(--color-line-soft); outline-offset: 4px`; no PC, alça
  `⠿` (24×24, `data-drag-handle`, mono muted, aparece no hover no canto superior esquerdo, fora da imagem, `-left-7`)
  para arrastar.
- **Selos de aviso** (sempre visíveis, canto superior esquerdo sobre a imagem, `font-mono text-[10px] font-bold px-1.5
  py-0.5 bg-warn text-ink`): `SEM TEXTO ALTERNATIVO` (alt vazio ou "Descreva a imagem") e `SEM CRÉDITO` (crédito vazio ou
  só "Imagem:").
- **Selecionada** (`props.selected`): `outline: 2px solid var(--color-acc); outline-offset: 4px`.
  - **Menu da imagem** no canto superior direito, sobre a imagem: `chs flex gap-px bg-ink/90 p-1`, botões 36 px (44 px no
    celular), ícone + rótulo mono 11 px no PC: `↑ SUBIR` · `↓ DESCER` · `TROCAR` · `APAGAR` (este em warn). No celular só
    ícones com `aria-label`. SUBIR desabilitado no 1º bloco, DESCER no último.
  - **Painel de dados** logo abaixo da legenda (`contentEditable={false}`): `mt-2 grid gap-2 sm:grid-cols-2 border
    border-line-soft bg-ink-2 p-3`; dois campos com rótulo mono 11 px maiúsculo `text-body`: "TEXTO ALTERNATIVO (O QUE A
    IMAGEM MOSTRA)" e "CRÉDITO (APARECE EMBAIXO DA IMAGEM)"; `inputCls` com `h-9 text-sm`; mudança grava na hora
    (`updateAttributes`); embaixo, `font-mono text-[10px] text-muted` "1600 × 900 · /media/arquivo.webp". Os campos
    **não têm `name`** e Enter neles faz `preventDefault` + devolve o foco ao texto.
- **Enviando:** prévia local (`URL.createObjectURL`) com `opacity-50` e, no centro, `ENVIANDO` + `.blink`; menu e painel
  escondidos. Salvar fica bloqueado enquanto houver envio (ver integração).
- **Erro no envio:** o nó é removido e a linha de avisos mostra "Não deu para enviar a imagem: <mensagem do servidor>".
- **Imagem quebrada** (`onError`): caixa `aspect-video border border-dashed border-warn bg-ink-2` com "IMAGEM NÃO
  ENCONTRADA" e o endereço em mono muted, mais os botões TROCAR e APAGAR.
- **TROCAR:** abre o seletor de arquivo; envia; troca `src/width/height` e mantém alt e crédito.
- **APAGAR:** tira o bloco do texto (Ctrl+Z desfaz). **Não** apaga o arquivo do `/media` (pode estar em uso no
  Instagram, nos vídeos ou em outra matéria).
- **Inserir:** botão IMAGEM abre seletor com `multiple`; cada arquivo vira um nó, na ordem, depois do bloco onde está o
  cursor. Colar um print (arquivo na área de transferência) ou soltar arquivo na folha faz o mesmo. Checagem no
  navegador antes de enviar: tipo e 10 MB (mesmas regras do `upload.ts`, em `config.ts`). Alt inicial vazio, crédito
  inicial "Imagem: " (os selos avisam).

### Nó de vídeo (NodeView `nos/Video.tsx`)

Atom, `draggable`. **Não** carrega o iframe no editor (pesa e rouba o clique). Caixa `relative aspect-video bg-ink-2`
com a miniatura `https://i.ytimg.com/vi/<id>/hqdefault.jpg` (`object-cover opacity-70`), no centro um quadrado `chs`
56×56 `bg-acc` com triângulo ink, e embaixo à esquerda `font-mono text-[11px] text-paper bg-ink/80 px-2 py-1`
"YOUTUBE · <título>". Hover/selecionado/alça iguais aos da imagem. Menu: `↑ SUBIR` · `↓ DESCER` · `TROCAR LINK` ·
`APAGAR`. Painel de dados: "TÍTULO DO VÍDEO (PARA LEITOR DE TELA)" e o endereço `youtu.be/<id>` (só leitura, com `ABRIR ↗`).

**Inserir:** botão VÍDEO abre na linha de contexto um campo "Cole o link do YouTube" + "Título" + `INSERIR`. Aceita
`youtube.com/watch?v=`, `youtu.be/`, `/shorts/`, `/embed/`, `youtube-nocookie.com/embed/` ou o ID de 11 caracteres
(`idDoYoutube`). Inválido: warn "ISSO NÃO PARECE UM LINK DO YOUTUBE". Título vazio vira "Vídeo". Colar um link do YouTube
sozinho num parágrafo vazio também vira vídeo (Ctrl+Z volta a ser texto).

### Bloco "Leia também"

Nó de texto próprio (`leiaTambem`, aceita link/negrito/itálico), com o estilo `.read-also` do site; o rótulo
"> LEIA TAMBÉM" é desenhado por CSS (`.ev-folha .read-also::before { content: "> LEIA TAMBÉM"; display:block; ... }`,
mesmas medidas do `.read-also span`), nunca como texto editável. Placeholder quando vazio: "Escolha uma matéria". Botão
LEIA TAMBÉM: cria o bloco depois do bloco atual e já abre o painel de link no modo busca; escolher a matéria preenche o
bloco com o título dela linkado.

### Outros estados da folha

- **Vazia:** placeholder no 1º parágrafo, `color: var(--color-muted)`: "Comece a escrever. Dá para colar do Google Docs,
  do Word ou de um site: negrito, itálico, links, títulos e listas vêm junto."
- **Carregando** (SSR e antes do chunk chegar, `Esqueleto.tsx`): a mesma caixa; barra com 48 px de altura e o texto
  "CARREGANDO EDITOR" + `.blink` (mono muted); folha mostrando o corpo atual com `BodyBlock` em `opacity-60
  pointer-events-none`. Assim a página não pula quando o editor entra.
- **Erro ao carregar** (`Limite.tsx`, ex.: chunk antigo depois de um deploy): `Notice tone="warn"` "O editor visual não
  carregou (recarregue a página). Enquanto isso, edite no modo texto." e abre o modo TEXTO automaticamente.
- **Bloco desconhecido** (tipo que o editor não conhece, ex.: em outro site): caixa `border border-dashed border-line-soft
  bg-ink-2 p-3 font-mono text-[11px] text-muted` "BLOCO <tipo> · NÃO EDITÁVEL AQUI (USE O MODO TEXTO)"; o JSON original é
  guardado num atributo e volta intacto ao salvar.

### Barra de status (rodapé do editor)

`flex flex-wrap items-center justify-between gap-2 border-t border-line bg-ink-2 px-3 py-2 font-mono text-[11px]
text-muted`.
- Esquerda: `612 PALAVRAS · ~3 MIN · 3 IMAGENS · 1 VÍDEO · 7 LINKS (2 EXTERNOS)` (minutos = `max(2, round(palavras/200))`,
  como o robô em `writer.server.ts`).
- Direita: avisos clicáveis em warn (cada um seleciona/rola até o 1º problema): `2 SEM TEXTO ALTERNATIVO` ·
  `1 SEM CRÉDITO` · `1 LINK QUE NÃO APARECE` · `TRECHO COM * OU [ ] QUE MUDA NO SITE` (ver "ida e volta ao vivo"); e o
  estado: `● NÃO SALVO` (warn) ou `SALVO` (acc).
- Um botão `ATALHOS` (muted, sublinhado) abre um `<details>`/popover com a lista de atalhos.

### Teclado (resumo)

Ctrl+B / Ctrl+I / Ctrl+K · Ctrl+Alt+0/2/3 · Ctrl+Shift+8 lista · Ctrl+Shift+9 citação · Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y ·
**Alt+↑ / Alt+↓ move o bloco atual** (qualquer bloco, não só imagem) · Ctrl+S salva · Alt+F10 vai para a barra · Esc
sai da barra/painel. Atalhos de digitação (input rules): `## ` → H2, `### ` → H3, `- ` ou `* ` → lista, `> ` → citação,
`**texto**` → negrito, `*texto*` → itálico. Tab **sai** do editor (não indenta: o site não tem lista aninhada).

### Modo TEXTO (reserva) — recomendado manter

Fica como reserva discreta (alternador VISUAL | TEXTO), porque: serve de saída se o editor visual falhar, permite colar de
uma vez um texto em Markdown (ex.: vindo do Gemini) e trocar algo em massa. É o `textarea` atual (mesmas classes, mesma
dica com a sintaxe). Ao trocar VISUAL → TEXTO: `blocksToText(blocos atuais)`; TEXTO → VISUAL: `textToBlocks` →
`blocosParaDoc` (o desfazer do editor recomeça). O padrão ao abrir é sempre VISUAL (não guardar preferência).

### Reuso (o que já existe)

- `inputCls`, `Notice`, `Button` de `app/components/admin-ui.tsx`; `BodyBlock` (esqueleto); `.article-body`, `.blink`,
  `.chs`, variáveis `--color-*` de `app/app.css`; `blocksToText`/`textToBlocks` de `app/lib/admin/body-text.ts` (modo
  texto e colar Markdown); fetch do `UploadButton` de `post-edit.tsx` (vira `app/editor/upload.ts`; o `UploadButton` da
  capa continua); `listPosts` de `app/lib/admin/data.server.ts` (busca de matérias); regex de palavras do
  `contarPalavras` de `app/patrocinado/precos.ts` (copiar a regex para o `converter.ts`, sem importar do patrocinado).
- CSS novo só em `app/editor/editor.css` (carregado junto do chunk do editor; nada novo no `app.css`, que vai para todo
  leitor).

---

## Regras de conversão (o coração; tudo em `app/editor/converter.ts`)

Documento do editor (JSON do ProseMirror), nós: `doc > (paragraph | heading{level 2|3} | citacao | leiaTambem |
bulletList > listItem > paragraph | imagem | video | blocoDesconhecido)+`; marcas: `bold`, `italic`, `link{href}`.

**Blocos → documento (`blocosParaDoc`)**
- `p`: se casa `LEIA_TAMBEM` (`/^Leia também:\s*(.+)$/`, a mesma do `BodyBlock`) → `leiaTambem` com `inlineParaNos(resto)`;
  senão `paragraph` com `inlineParaNos(text)`.
- `h2`/`h3` → `heading` com **um nó de texto cru** (sem interpretar `**` nem links: o site mostra cru).
- `quote` → `citacao` com `inlineParaNos(text)`.
- `ul` → `bulletList`, cada item `listItem > paragraph` com `inlineParaNos(item)`.
- `img` → `imagem{src, alt, credit: credit ?? null, width: width ?? null, height: height ?? null}`.
- `video` → `video{youtubeId, title}`.
- outro `type` → `blocoDesconhecido{raw: JSON.stringify(bloco)}`.
- **Nunca** criar nó de texto com string vazia (o ProseMirror recusa): pular pedaços vazios; parágrafo vazio = sem
  `content`.

**`inlineParaNos(text)`** — espelho exato do `RichText` do `BodyBlock`: percorre `LINK` (importada de
`~/lib/rich-text`); o rótulo do link vira texto com a marca `link{href}` **sem** interpretar negrito/itálico dentro (o
site mostra cru); os trechos entre links passam pelo `ESTILO`: grupo 1 → texto com `bold`, grupo 2 → texto com
`italic`, o resto texto simples. O `href` é guardado como está, mesmo que o site não o mostre (aviso na tela).

**Documento → blocos (`docParaBlocos`)**
- `paragraph` → `p` (pular se o texto final, sem espaços, estiver vazio).
- `leiaTambem` → `p` com `"Leia também: " + nosParaInline(...)` (pular se vazio).
- `heading` → `h2`/`h3` com `textContent` (pular se vazio).
- `citacao` → `quote`; `bulletList` → `ul` (pular itens vazios; lista sem itens some).
- `imagem` → `img` com as chaves nesta ordem `type, src, alt` e, só se existirem, `width, height` (as duas juntas) e
  `credit` (se não vazio e diferente de "Imagem:"). Pular imagem com `src` `blob:` (ainda enviando).
- `video` → `video`; `blocoDesconhecido` → `JSON.parse(raw)`.

**`nosParaInline(nos)`**
1. Juntar nós vizinhos com as mesmas marcas.
2. Sequência com a mesma marca `link` → `[rótulo](href)`; o rótulo é o texto puro (marcas de dentro ignoradas); `]` no
   rótulo vira `)` ; `href` com espaço → `%20`, `)` → `%29`.
3. `bold` → `**t**`; `italic` → `*t*`; espaços no começo/fim do trecho marcado ficam **fora** dos asteriscos; se o itálico
   ficar colado em letra/número/`*` (o `ESTILO` não reconheceria), sai sem marca.
4. Resto: texto como está.

**Normalização para comparar (`normalizarBlocos`)**: `trim` em textos; `Leia também:\s*` → `Leia também: `; tirar `p`,
`h2`, `h3`, `quote` vazios e itens vazios; tirar chaves `undefined`/`null`; `credit` "Imagem:" sozinho = sem crédito.
A regra de aceite é `normalizarBlocos(docParaBlocos(blocosParaDoc(b)))` **igual** (deep equal) a `normalizarBlocos(b)`.

**Ida e volta ao vivo (proteção extra):** a cada atualização (com espera de 200 ms), o editor calcula
`b = docParaBlocos(doc)` e `b2 = docParaBlocos(blocosParaDoc(b))`; se `b2 ≠ b`, mostra o aviso `TRECHO COM * OU [ ] QUE
MUDA NO SITE` (ex.: alguém digitou `**` de verdade). Não bloqueia o salvar.

**Validação no servidor (`validarBlocos`)**: aceita só os 7 tipos; textos `string` até 20 000 caracteres; `ul` 1–100
itens; `img.src` começa com `/` ou `https://`; `width/height` inteiros 1–10 000 (os dois ou nenhum); `youtubeId`
`/^[A-Za-z0-9_-]{11}$/`; título do vídeo até 200; no máximo 500 blocos; qualquer outra coisa → `null` (erro "Corpo
inválido; recarregue a página."). Exceção para o bloco desconhecido: objeto com `type` em texto que não é um dos 7 e
JSON de até 20 000 caracteres passa como está (o painel é só do admin; no respawnou hoje não existe nenhum, serve para
os outros sites).

---

## Passos — fase 1 (painel)

### ED0. Preparar
- Ler este plano, `docs/admin.md` (seção "Editor do corpo") e `app/components/BodyBlock.tsx`.
- Confirmar que o patrocinado v2 já foi commitado e enviado (`git -C <respawnou> log -1`, `git status` limpo).
- `npm run build` passa antes de começar. Anotar o tamanho dos chunks da home (ver ED12) como linha de base.
- **Verificável:** build verde, árvore limpa.

### ED1. Dependências
- `npm i -E @tiptap/core @tiptap/react @tiptap/pm @tiptap/extension-document @tiptap/extension-paragraph
  @tiptap/extension-text @tiptap/extension-bold @tiptap/extension-italic @tiptap/extension-link
  @tiptap/extension-heading @tiptap/extension-list @tiptap/extensions` (todas na **mesma versão 3.x**, a mais recente;
  `-E` grava a versão exata). `@tiptap/extension-list` traz `BulletList` e `ListItem`; `@tiptap/extensions` traz
  `UndoRedo`, `Placeholder`, `Dropcursor`, `Gapcursor`, `TrailingNode`. **Não** usar `StarterKit` (traz o que não queremos).
- Conferir no `node_modules` os nomes exportados (v3 mudou alguns: `History` → `UndoRedo`). Se o `npm` reclamar de peer
  do React 19, **parar e avisar** (não usar `--force`).
- **Verificável:** `npm run build` e `npm run typecheck` verdes; nenhum arquivo importa TipTap ainda.

### ED2. Regexes compartilhadas
- Criar `app/lib/rich-text.ts` com `export const LINK`, `export const ESTILO`, `export const LEIA_TAMBEM =
  /^Leia também:\s*(.+)$/` (copiar exatamente do `BodyBlock.tsx`) e trocar o `BodyBlock` para importar daí. Atenção: as
  regexes têm a flag `g`; quem usar `.test`/`.exec` deve usar `matchAll` ou recriar (`new RegExp(LINK)`) para não herdar
  `lastIndex`.
- **Verificável:** build verde; uma matéria com link, negrito e "Leia também" aparece idêntica no `npm run dev`.

### ED3. Conversor, validação e testes puros
- Escrever `app/editor/converter.ts`, `app/editor/blocos.ts`, `app/editor/config.ts` (domínios `respawnou.com.br`,
  `www.respawnou.com.br`; upload `/admin/upload`; busca `/admin/busca-materias`; `MAX_BYTES` e tipos iguais ao
  `upload.ts`) seguindo "Regras de conversão".
- `app/editor/editor.teste.ts` (estilo do `patrocinado.teste.ts`, `node:assert/strict`) cobrindo no mínimo:
  1. parágrafo simples; 2. `**negrito**`, `*itálico*` e os dois na mesma frase; 3. link interno e externo; 4. link com
  `**` no rótulo (fica cru); 5. negrito colado em palavra (`pal**avra**`) e itálico colado (`pal*avra*`, não é itálico);
  6. `5 * 3 * 2` (asteriscos soltos ficam); 7. "Leia também: [X](/noticias/x)" e "Leia também:[X](/x)" (normaliza);
  8. `h2` com `**` (fica cru); 9. `quote` com link; 10. `ul` com links e item vazio; 11. `img` com e sem crédito, com e
  sem tamanho; 12. `video`; 13. bloco desconhecido `{type:"tabela",...}` volta igual; 14. `nosParaInline` com espaço
  dentro do negrito (`** a **` → ` **a** `); 15. link com `)` e espaço no endereço; 16. `idDoYoutube` com os 6 formatos
  e 3 inválidos; 17. `validarBlocos` recusa `src: "javascript:..."`, `youtubeId` curto, 501 blocos; 18. os 5 fixtures
  de ED4 (ida e volta igual).
- Script no `package.json`: `"test:editor": "tsx --tsconfig tsconfig.json app/editor/editor.teste.ts"` (rodar com
  `npx tsx ...` se `tsx` não estiver instalado; não adicionar test runner). Rodar de `C:\` maiúsculo.
- **Verificável:** `npx tsx --tsconfig tsconfig.json app/editor/editor.teste.ts` termina sem erro.

### ED4. Ida e volta em todas as matérias reais
- `scripts/editor-ida-e-volta.ts`: lê `SELECT id, title, body FROM posts` (usar o `query` de `app/lib/db.server.ts`),
  roda a regra de aceite em cada uma e imprime `total`, `iguais`, `diferentes` e, para cada diferente, `id`, título e o
  1º bloco que difere (antes/depois). **Somente leitura**, nada de `UPDATE`.
- Rodar na VPS dentro do app (como o teste de vídeo em `deploy-vps.md`): fazer o deploy do commit com o script (o script
  não muda nada do site) e `docker exec <container do app> sh -c "npx -y tsx scripts/editor-ida-e-volta.ts"`.
- Meta: **100 % iguais**. Cada diferença: corrigir o conversor (ou, se for um caso que o site já mostra errado, anotar
  aqui em "Casos aceitos" com o id e o porquê, e avisar o dono).
- Escolher 5 corpos reais e salvar em `app/editor/fixtures/`: notícia com vídeo e 2+ imagens, guia de requisitos (lista),
  compilação de ofertas (muitos links externos), matéria com "Leia também", e a patrocinada de teste (links `sponsored`).
  Pegar o JSON pelo SQL do `deploy-vps.md` (`SELECT body FROM posts WHERE id = ...`).
- **Verificável:** saída do script com `diferentes: 0` colada no fim deste documento (seção "Resultado do ED4").

### ED5. Extensões (esquema) — `app/editor/extensoes.ts`
- `Document`, `Paragraph`, `Text`.
- `Bold.extend({ excludes: "italic" })`, `Italic.extend({ excludes: "bold" })` (o site não mostra os dois juntos).
- `Link.configure({ openOnClick: false, autolink: true, linkOnPaste: true, defaultProtocol: "https", HTMLAttributes:
  { target: null, rel: null }, isAllowedUri: (url, ctx) => ctx.defaultValidate(url) && (url.startsWith("/") ||
  /^https?:\/\//.test(url)) }).extend({ excludes: "bold italic" })` (negrito dentro de link não aparece no site).
- `Heading.extend({ marks: "", parseHTML: h1/h2 → level 2; h3/h4/h5/h6 → level 3 })` com `levels: [2, 3]`.
- `BulletList.extend({ parseHTML: ul e ol })`; `ListItem.extend({ content: "paragraph", addKeyboardShortcuts: só Enter
  (splitListItem) })` (sem Tab/Shift+Tab: nada de lista aninhada).
- `citacao`: `Node.create` textblock (`group: "block"`, `content: "inline*"`, `defining: true`, parse `blockquote`,
  render `blockquote`), comando `alternarCitacao` (vira parágrafo se já for citação), atalho Mod-Shift-9, input rule
  `/^>\s$/`.
- `leiaTambem`: textblock (`content: "inline*"`, `marks: "bold italic link"`), parse `p.read-also` com `priority: 60`,
  render `["p", { class: "read-also" }, 0]`.
- `imagem`, `video`, `blocoDesconhecido`: atoms `group: "block"`, `draggable: true`, `selectable: true`, atributos da
  seção de conversão (+ `enviando` só no editor), parse **só** `figure[data-ev-imagem]` / `div[data-ev-video]` /
  `div[data-ev-bloco]` (copiar e colar dentro do próprio editor funciona; `<img>` de fora não entra), render com esses
  atributos; `addNodeView: ReactNodeViewRenderer(...)`.
- `UndoRedo`, `Dropcursor({ color: "#c8ff2e", width: 2 })`, `Gapcursor`, `TrailingNode` (sempre há um parágrafo depois
  de uma imagem no fim), `Placeholder` (textos da seção de design).
- Comando `moverBloco(direcao)`: pega o bloco de 1º nível da seleção (ou o nó selecionado), troca com o vizinho numa
  transação só, reposiciona a seleção (NodeSelection para atom, cursor no mesmo ponto para texto); atalhos Alt-ArrowUp
  / Alt-ArrowDown.
- **Verificável:** typecheck verde; no ED6 o JSON de `editor.getJSON()` de um fixture bate com `blocosParaDoc`.

### ED6. Componente e integração no painel (sem imagem/vídeo ainda)
- `EditorVisual.tsx` (export default) com props: `{ inicial: Block[]; aoMudar(b: Block[]): void; aoStatus(s: { sujo:
  boolean; enviando: number }): void; aoSalvar(): void; nomeUpload: string }` e `ref` com `obterBlocos(): Block[]`
  (`useImperativeHandle`). `useEditor({ extensions, content: blocosParaDoc(inicial), immediatelyRender: false,
  shouldRerenderOnTransaction: false, editorProps: { attributes: { class: "article-body ev-folha ...", "aria-label":
  "Corpo da matéria", "aria-multiline": "true", role: "textbox" } }, onUpdate })` com `aoMudar` a cada 200 ms (debounce)
  e na perda de foco. `import "./editor.css"` aqui.
- `Barra.tsx`, `BarraStatus.tsx`, `icones.tsx`, `editor.css` (folha, `.read-also::before`, links inválidos,
  placeholder, outline de seleção, caret, alça).
- `Esqueleto.tsx` e `Limite.tsx` (sem TipTap).
- `post-edit.tsx`:
  - `const EditorVisual = lazy(() => import("~/editor/EditorVisual"))`; flag `noCliente` ligada num `useEffect`; antes
    dela e no `Suspense` mostrar `<Esqueleto blocos={post.body} />`; tudo dentro do `<Limite>` que cai para o modo texto.
    O `post-edit.tsx` **não** pode importar nada que importe TipTap de forma estática (só `lazy`).
  - Estado `blocos` (inicial `post.body`) e `<input type="hidden" name="bodyJson" value={JSON.stringify(blocos)} />`
    dentro do `<Form>`; no `onSubmit` do `<Form>`, atualizar o valor com `editorRef.current?.obterBlocos()` (para não
    perder os últimos 200 ms).
  - `key={post.updated_at ?? ""}` no editor (depois de salvar, o loader traz o corpo novo e o editor remonta).
  - Botão Salvar com `ref`; `aoSalvar` = `form.requestSubmit(botaoSalvar)` (Ctrl+S). Salvar desabilitado com o texto
    "Aguarde o envio da imagem" quando `enviando > 0`.
  - Aviso de sair sem salvar: `beforeunload` quando `sujo`, e `useBlocker` (sair para outra página do painel) com
    `confirm("Há alterações não salvas no corpo. Sair mesmo assim?")`. Recarregar a mesma página com `?ok=` não bloqueia.
  - Loader: tirar `bodyText` (o modo texto calcula no navegador com `blocksToText`).
  - Action (Salvar): se veio `bodyJson`, `validarBlocos(JSON.parse(...))` (try/catch; `null` → erro "Corpo inválido;
    recarregue a página."); senão, `textToBlocks(body)` como hoje (compatibilidade). O resto da action não muda.
  - Tirar o `textarea`, o `insertInBody` e o `UploadButton` do corpo (o da capa fica).
- **Verificável:** `npm run dev`; abrir uma matéria; a folha mostra o corpo igual ao site; digitar, B, I, H2, H3, lista,
  citação, desfazer; Salvar; recarregar e conferir; "ver no site" igual; nenhum clique na barra envia o formulário.

### ED7. Imagens
- `nos/Imagem.tsx` com todos os estados da seção de design; `upload.ts` (`enviarImagem`); inserir pelo botão, colar
  arquivo, soltar arquivo; trocar; apagar; subir/descer (usa `moverBloco`); arrastar pela alça; campos de alt e crédito.
- Envio: inserir o nó com `src = blob:` + `enviando: id`, `aoStatus` conta os envios; ao terminar, achar o nó pelo `id`
  (percorrer o doc) e trocar `src/width/height`, `enviando: null`, `URL.revokeObjectURL`.
- **Verificável:** enviar 2 imagens de uma vez; apagar uma; subir a outra 2 posições com o menu e com Alt+↑; arrastar;
  trocar mantendo o crédito; selos somem ao preencher; salvar e conferir no site (tamanho e crédito certos).

### ED8. Vídeo
- `nos/Video.tsx`, inserir pelo botão (linha de contexto), colar link sozinho, trocar link, título, apagar, mover.
- **Verificável:** inserir por `youtu.be`, por `shorts/` e por ID; salvar; o site mostra o iframe com o título certo.

### ED9. Links, busca de matérias e "Leia também"
- `app/routes/admin/busca-materias.ts`: `loader` com `requireAdmin`; `q` com 3+ caracteres; `listPosts({ q, status:
  "published", page: 1 })`; devolve `Response.json({ itens: rows.slice(0, 6).map(r => ({ titulo: r.title, url:
  \`/${r.section}/${r.slug}\` })) })` com `Cache-Control: no-store`. Registrar em `routes.ts` dentro de `admin`.
- `PainelLink.tsx` com tudo da seção de design (normalização, busca, aviso de link inválido, abrir, remover).
- Botão LEIA TAMBÉM.
- **Verificável:** criar link interno pela busca, externo colando, remover; "Leia também" com matéria escolhida; no site,
  interno navega sem recarregar, externo abre em outra aba.

### ED10. Colar (limpeza) — `app/editor/colar.ts`
- `transformPastedHTML(html)`: remover `<img>` (contar; se > 0, aviso "N imagens coladas foram ignoradas: envie pelo
  botão IMAGEM"), `<style>`, comentários (`<!--StartFragment-->`, condicionais do Word), `<span>` do rótulo do
  `.read-also` do próprio site; dentro de cada `<blockquote>`, juntar os `<p>` num só (separados por espaço);
  reescrever `href` dos domínios do site para caminho relativo. Usar `DOMParser` do navegador.
- `handlePaste`: (1) arquivos de imagem → ED7; (2) só texto, um link do YouTube sozinho, cursor em parágrafo vazio →
  vídeo; (3) só texto (sem HTML) com sinais de Markdown (`**`, `](`, linha começando com `## `, `- `, `> `,
  `![`, `@video(`) → `textToBlocks` → `blocosParaDoc` → inserir; (4) o resto: deixar o ProseMirror colar (o esquema limpa).
- **Verificável (no navegador, colando de verdade):** Google Docs (negrito, itálico, título 1 e 2, lista numerada, link,
  imagem, tabela), Word (o mesmo), uma página de notícia de outro site, uma matéria do próprio Respawnou, e um texto
  Markdown. Esperado: só p/h2/h3/lista/citação/negrito/itálico/link; nada de cor, fonte, tabela ou imagem externa;
  lista numerada vira lista; o Docs não deixa tudo em negrito.

### ED11. Modo texto, erros e acabamento
- Alternador VISUAL | TEXTO; `Limite` cai para TEXTO; barra de status com contadores, avisos clicáveis e "ida e volta ao
  vivo"; `ATALHOS`; tabindex itinerante e Alt+F10/Esc.
- **Verificável:** trocar de modo 3 vezes sem perder nada; simular falha do chunk (renomear o import no dev) e ver o
  aviso + modo texto; percorrer a barra só no teclado.

### ED12. Peso, telas, docs e entrega
- `npm run build`. Conferir onde o TipTap foi parar: `Select-String -Path build\client\assets\*.js -Pattern
  "prosemirror" -List | Select-Object Path` deve listar **só** o(s) chunk(s) do editor. Medir o gzip:
  `node -e "const z=require('zlib'),f=require('fs');for(const p of process.argv.slice(1))console.log(p,(z.gzipSync(f.readFileSync(p)).length/1024).toFixed(1)+' KB')" <arquivos>`.
  Meta: chunk do editor ≤ 180 KB gzip; chunks da home e da matéria **iguais** à linha de base do ED0 (±1 KB).
- No navegador (DevTools, aba Rede): a home e uma matéria pública **não** baixam o chunk do editor; `/admin/materias/:id`
  baixa.
- Conferir em 375 px e 1440 px (ver "Critério de pronto"); console sem erro de hidratação.
- Atualizar `docs/admin.md` (seção "Editor do corpo": editor visual + modo texto), este arquivo (status e resultado do
  ED4), `docs/README.md` (status, próximos passos), `docs/decisoes.md`; `app/editor/README.md` com "como copiar".
- `npm run build` verde → commit → push → deploy no Coolify → abrir uma matéria real em produção, mudar uma vírgula,
  salvar, conferir no site e desfazer.

## Passos — fase 2 (link do cliente do patrocinado), depois do v2

> **Substituída em 2026-12-16** por `animeprofile/docs/plano-editor-patrocinado.md`: o editor do cliente vira um módulo pequeno dentro de
> `app/patrocinado/editor/` (igual nos dois sites, `tema.ts` por site), com a barra no formato do editor de Posts do animeprofile. A decisão de
> links no texto com o limite do pacote continua valendo. Os passos EDC abaixo ficam só como histórico.

Recomendação: **entra depois do patrocinado v2 no ar e testado**, nunca junto, porque o P2-7 reescreve o mesmo formulário.
O ganho para o cliente é grande (ver as imagens e links no lugar), mas o fluxo atual funciona e fatura.

- **EDC1. Ferramentas por modo:** `EditorVisual` ganha `modo: "painel" | "pedido"` e `opcoes: { video: boolean;
  leiaTambem: boolean; upload: boolean; buscaMaterias: boolean; limiteLinks?: number; imagensDoPedido?: { id: string;
  src: string }[]; limitePalavras?: { min: number; max: number } }`. Modo pedido: sem VÍDEO (o v2 tem o campo próprio de
  vídeo), sem LEIA TAMBÉM, sem busca de matérias, sem envio pelo editor.
- **EDC2. Imagens do pedido:** o botão IMAGEM abre um seletor com as miniaturas já enviadas na seção de imagens (cada
  uma só uma vez; a capa não aparece; selo "NO TEXTO" nas já usadas). O nó guarda `ref = id` e mostra `img.src` do
  pedido. Apagar do texto não apaga do pedido; remover a imagem do pedido tira o nó do texto (como o `tirarMarca`).
- **EDC3. Formato guardado não muda:** o editor devolve o **mesmo texto** que o `textarea` gera hoje (campo `texto`):
  `blocksToText` com imagem do pedido → `[imagem:<id>]` numa linha. Assim `rascunho.server.ts`, `formato.ts` e o banco
  ficam iguais. Ao abrir, `texto` → `textToBlocks(limparTexto(...))` com as marcas virando nós de imagem.
- **EDC4. Links no texto (decisão do dono, pergunta 3):** se aprovado, o botão LINK funciona com contador "1 / 2 LINKS
  DO PACOTE" e trava no limite; `limparTexto` passa a manter `[texto](https://...)`; `checagem.ts` conta os links do
  texto junto com os do campo "Links" (que some do formulário novo, mas continua lido em pedidos antigos). Se não
  aprovado: botão LINK escondido e o campo "Links" fica como está.
- **EDC5. Contador de palavras** com a mesma regra do `contarPalavras` (a barra de status mostra "412 / 600 PALAVRAS" com
  warn fora da faixa). A prévia "Ver como fica" some (o editor já é a prévia), mas manter o título em H2 acima da folha.
- **EDC6. Testes e cópia:** acrescentar casos no `patrocinado.teste.ts` (texto do editor → `textoParaBlocos` igual ao
  de hoje); pedido real de teste com o dono; depois copiar junto com o patrocinado para os outros sites.

---

## Riscos e cuidados

- **Perda de dados na conversão:** é o maior risco. Mitigação: conversor puro testado (ED3), ida e volta em **todas** as
  matérias reais antes de ligar a tela (ED4), bloco desconhecido preservado, validação no servidor, aviso de "trecho que
  muda no site", e o modo texto como saída. Não ligar o editor em produção com `diferentes > 0` sem o aceite do dono.
- **Botões dentro do `<Form>`:** todo `<button>` do editor com `type="button"`; Enter nos campos do painel de link e dos
  nós com `preventDefault`; campos dos nós sem `name` (senão vão no POST).
- **SSR/hidratação:** TipTap só via `lazy` + flag de montagem; `immediatelyRender: false` mesmo assim; o `Esqueleto` é
  igual no servidor e no 1º render do cliente. Nenhum `import` estático de `@tiptap/*` fora de `app/editor/` (e só nos
  arquivos que o `lazy` carrega). `converter.ts`, `blocos.ts`, `Esqueleto.tsx`, `Limite.tsx` sem TipTap.
- **Peso:** sem `StarterKit`, sem biblioteca de ícones, sem `BubbleMenu`/floating-ui; medir no ED12. CSS do editor fora
  do `app.css`.
- **Colar HTML:** o esquema descarta o resto, mas testar de verdade (ED10). Imagens coladas de sites **não** são baixadas
  (direitos e lixo); só arquivos (prints) sobem.
- **Regexes com `g`:** `lastIndex` compartilhado pode pular trechos; usar `matchAll`.
- **Undo depois de salvar:** o editor remonta (histórico zera). Aceitável; avisar no `admin.md`.
- **Patrocinada:** o editor não pode afrouxar o bloqueio de Publicar/Destaque (a action continua igual). Imagens privadas
  do pedido (`/media/_pedidos`) passam na validação (`src` começa com `/`).
- **React Router:** a rota nova `busca-materias` é resource route (sem default export), chamada com `fetch` comum; nada de
  `request.url` para montar caminhos (o `.data` do RR). `npm run build` antes de todo push.
- **Testes no Windows:** rodar `tsx` a partir de `C:\` maiúsculo.
- **Sem migration:** nada muda no banco. Se em algum momento parecer necessário, parar e perguntar.

## Como verificar

1. `npx tsx --tsconfig tsconfig.json app/editor/editor.teste.ts` → sem erro.
2. `npx tsx --tsconfig tsconfig.json app/patrocinado/patrocinado.teste.ts` → continua passando.
3. `docker exec <app> sh -c "npx -y tsx scripts/editor-ida-e-volta.ts"` → `diferentes: 0`.
4. `npm run typecheck` e `npm run build` verdes; checagem do chunk (ED12).
5. Roteiro manual em `npm run dev` (ED6–ED11) e em produção (ED12).

### Critério de pronto (olhar na tela)

- **1440 px:** a folha tem o texto com 720 px de largura, mesmas fontes e espaçamentos da matéria publicada (abrir lado a
  lado com "ver no site": parágrafo, H2, H3, citação, lista com quadradinho verde, imagem com crédito, "Leia também").
  A barra cabe em 1 ou 2 linhas, gruda no topo ao rolar, e B/I/H2/LISTA acendem conforme o cursor. Imagem selecionada:
  contorno verde, menu no canto superior direito, campos de alt e crédito embaixo.
- **375 px:** sem rolagem lateral da página; a barra rola na horizontal, botões de 44 px, só ícones; menu da imagem cabe
  sobre a imagem; campos de alt e crédito um embaixo do outro; o painel de link quebra em 2 linhas sem cortar.
- Teclado: dá para formatar, criar link, mover um bloco (Alt+↑/↓) e salvar (Ctrl+S) sem mouse; foco sempre visível.
- Salvar uma matéria do robô **sem mexer** em nada não muda o `body` no banco (comparar o JSON antes/depois).
- Home e matéria pública não baixam o editor.

## Módulo copiável (animeprofile, vibecoin, criasite)

- Copiar `app/editor/` inteiro; ajustar só `config.ts` (domínios, rotas) e criar `app/lib/rich-text.ts` com as regexes
  **do `BodyBlock` daquele site** (conferir se são iguais; se o site tiver outros tipos de `Block`, eles caem em
  `blocoDesconhecido` até alguém criar o nó).
- Conferir a rota de upload do site (nome, resposta `{ src, width, height }`) e a função de listar matérias para a busca.
- Conferir as variáveis de cor: o `editor.css` usa `--color-ink`, `--color-ink-2`, `--color-ink-3`, `--color-line`,
  `--color-line-soft`, `--color-paper`, `--color-body`, `--color-muted`, `--color-acc`, `--color-warn`; site com outros
  nomes (ou tema claro, como o vibecoin "Dia e Noite") ganha um bloco de mapeamento no topo do `editor.css`.
- Rodar o `editor-ida-e-volta.ts` daquele banco antes de ligar. Ordem sugerida: respawnou → animeprofile → vibecoin →
  criasite.

## Perguntas em aberto (cada uma com recomendação; sem resposta, segue a recomendação)

> **Respondidas pelo dono em 2026-11-29: seguir todas as recomendações** (modo texto de reserva: sim; recalcular tempo de
> leitura: sim; links no texto do cliente com limite do pacote: sim; crédito/alt só avisam; imagem colada de outro site é
> ignorada com aviso; apagar do texto não apaga o arquivo; rascunho no navegador depois; executar depois do v2, ED6/ED7 em Opus).

1. **Modo TEXTO como reserva?** Recomendo **manter**, discreto no alternador (saída de emergência e colar Markdown).
2. **Recalcular "min de leitura" ao salvar** (`read_minutes = max(2, round(palavras/200))`, hoje fica o do robô mesmo
   depois de editar)? Recomendo **sim**, junto do ED6 (uma coluna a mais no `updatePost`, sem migration).
3. **Fase 2: links dentro do texto do cliente** (com o limite do pacote) no lugar do campo "Links"? Recomendo **sim**:
   o cliente vê onde o link fica; o limite continua valendo.
4. **Crédito e texto alternativo obrigatórios para salvar?** Recomendo **só avisar** (selos e status), sem bloquear: o
   robô já põe crédito e travar atrapalha uma correção rápida.
5. **Imagens coladas de outros sites:** ignorar com aviso (recomendado) ou baixar para o `/media`? Baixar traz risco de
   direito autoral e imagens ruins; o caminho certo é enviar pelo botão.
6. **Apagar imagem do texto apaga o arquivo do servidor?** Recomendo **não** (pode estar no Instagram, nos vídeos ou em
   outra matéria); uma limpeza de órfãos fica para depois, se o disco pedir.
7. **Rascunho local** (guardar o corpo não salvo no navegador a cada 5 s e oferecer "Recuperar" se a aba fechar)?
   Recomendo **depois** (o aviso de sair sem salvar cobre a maior parte); entra fácil num ED13 se o dono quiser.
8. **Quando executar a fase 1?** Recomendo **depois do patrocinado v2** (hoje à tarde) — amanhã, de preferência em
   `/model opus` só para ED6–ED7 (a parte visual) e Sonnet no resto.

## Resultado do ED4

2026-11-29: `total: 97 · iguais: 97 · diferentes: 0` (conversor puro) e as mesmas 97 pelo TipTap real em jsdom (`editor-dom.teste.ts`).


(preencher na execução: total, iguais, diferentes, casos aceitos)

**2026-12-16:** imagem no texto do pedido patrocinado entra na largura toda, com esquerda, centro e direita (`[imagem:ID|esquerda]`; `align` no bloco `img`).
