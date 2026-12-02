# Página nova do gerador de vídeos do YouTube (Resumo da semana e Lista)

Status: ✅ **YP0 a YP13 feitos no código (2026-12-01); falta o teste do dono com dados reais.** O dono aprovou o plano e a migração ("pode fazer o recomendado"). A tela antiga virou só um redirecionamento: `/admin/videos/longos` e `/admin/videos/longos/:id` levam para `/admin/videos/youtube` e `/admin/videos/youtube/:id` (mesmo id e mesmas mensagens); a aba de `/admin/videos` agora é "YouTube". `previa-longos.tsx` foi apagado; a prévia atual é `scripts/video/previa-youtube.tsx` (capturas em `docs/screenshots/youtube-*.png`). **Falta ainda:** conferir no ar (banco e Steam reais), a auditoria de acessibilidade do YP11 (Lighthouse e teclado) e, uma semana depois de o dono confirmar que não usa mais o endereço antigo, apagar `videos-longos.tsx` e as 2 rotas antigas de `app/routes.ts`. Plano original (2026-12-01): Pedido do dono: "Achei o gerador de vídeos longos confuso. Dá para fazer uma nova
página mais intuitiva." Executor: seguir YP0 → YP13 na ordem, conferindo o "Pronto quando" de cada passo. YP4 a YP10 são
visuais: seguir os wireframes, os tokens e a tabela de textos **ao pé da letra** (nada de "simplificar" o layout).
Base: `docs/video-horizontal.md` (VH7–VH13: fila, editor, pronto, cortes, calendário). Rende mais em `/model opus` nos
passos YP5, YP7 e YP10; o resto pode ser Sonnet.

## Objetivo

Trocar o painel atual (`/admin/videos/longos`) por uma página guiada em 4 passos com nomes simples (Escolher → Conferir →
Montar → Publicar), em que cada tela mostra **onde o vídeo está**, **o que falta** e **um único próximo passo**
destacado. Mesma lógica de servidor e mesmo banco; só a interface muda (mais 4 acréscimos pequenos no servidor, listados
em "O que muda no servidor").

## Contexto: por que a tela atual confunde (lido no código, `app/routes/admin/videos-longos.tsx`)

1. **Tudo na mesma tela, sem ordem.** No editor de um rascunho aparecem juntos: avisos soltos, Abertura, 3 a 7 cartões
   com 8 a 12 campos cada (título curto, status, clima, gancho, cenas, visual, cartão, destaques), prévias, fechamento,
   YouTube, miniatura, e embaixo "Outro roteiro (Gemini)" e "Excluir". Não existe "você está no passo 2 de 4".
2. **Jargão de quem construiu o gerador:** "gancho", "bloco", "cena", "clima (trilha)", "prévia", "destaques",
   "cartão", "créditos", "PRAZO", "AUTOMÁTICO", "na fila", "Visual automático / Dividido". O dono não precisa saber disso
   para aprovar um vídeo.
3. **Os números são palavras, não tempo.** "92 palavras (alvo 70–115)" não diz nada; "≈ 37 s" diz.
4. **Validação no lugar errado e destrutiva.** `salvarLongo` recusa salvar com qualquer problema e a ação faz
   `redirect(...?erro=...)`: o formulário recarrega com o roteiro antigo e **o texto digitado se perde**. A mensagem é uma
   frase única com `;` ("bloco 3 (X) com 140 palavras (precisa de 70 a 115); não use "neste vídeo"…"), sem dizer onde fica.
5. **Criar mistura dois tipos sem explicar.** "+ Novo resumo" (select 3/5/7) e "+ Nova lista" (select de artigos) ficam
   lado a lado num card "Novo vídeo"; o Resumo é criado **às cegas** (não mostra quais notícias vão entrar nem quantas têm
   trailer antes de clicar).
6. **O estado não conta a história.** A lista mostra `Pill` "rascunho/na fila/montando" + "PRAZO" solto; não diz "falta
   você aprovar até domingo 9h" nem "pronto, falta subir no YouTube". Não existe estado "publicado": um vídeo pronto
   parece igual para sempre.
7. **Pronto sem roteiro de publicação.** Player, "Baixar MP4", títulos, descrição, tags, cortes e "Refazer miniaturas"
   aparecem soltos; não há sequência nem marca do que já foi feito.
8. **Montagem opaca.** "Parte 4 de 9" sem dizer qual parte; partes como "· 1 ✓ 2"; "Cancelar" sem explicar o que acontece.

## Decisão de rota (recomendada; ver "Decisões que dependem do dono", 1)

**Rota nova, em paralelo, e a antiga só sai depois da aprovação do dono.**

| Rota nova | Arquivo novo | O quê |
|---|---|---|
| `/admin/videos/youtube` | `app/routes/admin/videos-youtube.tsx` | Início: "Para você agora", criar, agenda, já feitos |
| `/admin/videos/youtube/novo?tipo=resumo\|lista[&post=ID]` | `app/routes/admin/videos-youtube-novo.tsx` | Passo 1: escolher o tipo e as notícias/o artigo |
| `/admin/videos/youtube/:id` | `app/routes/admin/videos-youtube-video.tsx` | Passos 2, 3 e 4 do vídeo (a tela muda pelo estado) |

Por quê: (1) a página atual funciona e o 1º Resumo automático chega no sábado 05/12; trocar no lugar arrisca deixar o
dono sem painel no fim de semana; (2) o dono compara as duas e aprova; (3) três arquivos menores no lugar de um de 645
linhas; (4) o nome "YouTube" é o que o dono reconhece ("longos" é termo interno). Migração (YP13): a antiga redireciona
para a nova com o mesmo id, a aba de `/admin/videos` aponta para a nova e o arquivo antigo é apagado.

## Arquivos afetados

| Arquivo | Tipo | O quê | Passo |
|---|---|---|---|
| `app/routes.ts` | E | 3 rotas novas (ids `admin-videos-youtube`, `admin-videos-youtube-novo`, `admin-videos-youtube-video`) | YP0 |
| `app/routes/admin/videos-youtube.tsx` (novo) | G | Início | YP0, YP4 |
| `app/routes/admin/videos-youtube-novo.tsx` (novo) | G | Passo 1 | YP0, YP5, YP6 |
| `app/routes/admin/videos-youtube-video.tsx` (novo) | G | Passos 2–4 | YP0, YP7–YP11 |
| `app/components/youtube-painel.tsx` (novo) | G | Componentes da página (lista em "Componentes") | YP3 |
| `app/video/longo/painel-longo.ts` (novo, puro) | G | Situação do vídeo, passo, problemas em linguagem humana, etapas da montagem, estimativas, id do YouTube | YP1 |
| `scripts/video/testes/painel-longo.teste.ts` (novo) | G | Testes do arquivo acima | YP1 |
| `app/video/longo/fila-longo.server.ts` | G | `criarLongo` aceita `postIds`; `salvarLongo` com `exigirValido`; `youtube_id`/`youtube_status` no `Longo`; `marcarPublicado`/`desmarcarPublicado` | YP2 |
| `app/video/longo/site.server.ts` | E | `previaDaLista(postId)` e cache do appid por nome | YP2 |
| `app/routes/admin/videos-longos.tsx` | G | YP0: faixa "Experimente a tela nova"; YP13: vira redirecionamento e depois é apagado | YP0, YP13 |
| `app/routes/admin/videos.tsx` | E | Aba "Longos (YouTube)" → "YouTube" apontando para a rota nova; texto da Configuração | YP13 |
| `scripts/video/previa-youtube.tsx` (novo) | G | Prévia estática das telas novas sem banco (molde de `scripts/video/previa-longos.tsx`) | YP12 |
| `docs/video-horizontal-pagina.md`, `docs/video-horizontal.md` (VH8), `docs/admin.md`, `docs/README.md`, `docs/decisoes.md`, `docs/modulo-video.md` | — | Atualizar a cada passo | todos |

## O que NÃO muda

- **Banco:** nenhuma migration. As colunas `video_longos.youtube_id` e `youtube_status` já existem (migration 024) e nunca
  foram usadas; passam a guardar "publicado".
- **Montagem e fila:** `processarLongos`, `gerarLongo`, retomada por partes, `recuperarPresosLongos`, a vez do ffmpeg,
  `cancelarLongo` (volta para rascunho na hora), `aprovarLongo`, `descartarLongo`, `gerarRoteiroDoLongo`,
  `refazerMiniaturas`, `criarCortesDoLongo`, `cortesDoLongo`, `opcoesArteDoLongo`.
- **Roteiro e regras:** `roteiro-longo.ts` (tipos, `validarRoteiroLongo`, `LIMITES_LONGO`, `limitesDoBloco`),
  `editor-longo.ts` (`aplicarFormulario`, `moverBloco`, `caracteresDoLongo`; **os nomes dos campos do formulário ficam
  iguais**: `gancho`, `b{i}_titulo`, `b{i}_status`, `b{i}_clima`, `b{i}_gancho`, `b{i}_c{k}_fala`, `b{i}_c{k}_visual`,
  `b{i}_c{k}_cartao`, `b{i}_destaques`, `previa_{k}`, `pergunta`, `fechamento`, `yt_titulo_{0,1}`, `yt_resumo`,
  `mini_a`, `mini_destaque`, `mini_b`, `mini_arte`, `lista_forte`).
- **Seleção, calendário, cortes, notícia quente:** `selecao.ts`, `calendario*.ts`, `cortes*.ts`, `quente*.ts`, regras de
  trailer (`SELECAO.minBlocos = 4`, `minTrailersLista = 3`).
- **Vídeos verticais** (`/admin/videos`) e TikTok: nada muda além do link da aba no YP13.

## O que muda no servidor (pequeno, compatível com a tela antiga)

1. `criarLongo(o)` ganha `postIds?: number[]`: quando vier, chama `noticiasDaSemana(periodo.ini, periodo.fim, 12)`,
   mantém só as escolhidas **na ordem do ranking**, exige 3 a 7 (senão `{ erro: "Escolha de 3 a 7 notícias." }`) e
   recusa id que não esteja entre as 12 (`{ erro: "Uma das notícias não vale mais para esta semana. Recarregue a página." }`).
   Sem `postIds`, igual a hoje (o calendário continua chamando sem).
2. `salvarLongo(id, r, o: { exigirValido?: boolean } = {})`: com `exigirValido: false` grava mesmo com problemas (o
   rascunho nunca perde texto). Padrão `true` (a tela antiga e o resto continuam iguais). **Aprovar continua exigindo
   roteiro sem problemas** (a rota nova valida antes de chamar `aprovarLongo`, como a antiga).
3. `Longo` ganha `youtube_id: string | null` e `youtube_status: string | null` (ler em `linha()`), mais
   `marcarPublicado(id, youtubeId: string | null)` → `UPDATE video_longos SET youtube_status = 'publicado', youtube_id = ?
   WHERE id = ? AND status = 'pronto'` e `desmarcarPublicado(id)` → `youtube_status = NULL, youtube_id = NULL`.
4. `site.server.ts`: `previaDaLista(postId)` → `{ titulo, formato: { ranking, ordem }, itens: { titulo, jogo, appid |
   null }[] } | null` (os mesmos itens que `criarLista` usaria: `itensDaLista` → `itensParaOVideo(..., 7)`; appid por
   `steamGame(jogo)`). Trocar o cache `jogoNaSteam` (só booleano) por `appidNaSteam` (`Map<string, { em, appid: number |
   null }>`, 6 h) e fazer `temJogoNaSteam` usá-lo (mesmo comportamento).

## Fluxo (os 4 passos)

| Passo | Nome na tela | Estados do banco que caem aqui | Próximo passo (botão principal) |
|---|---|---|---|
| 1 | **Escolher** | (antes de existir) | "Criar e escrever o roteiro" |
| 2 | **Conferir o roteiro** | `aguardando` (com ou sem roteiro; `progress='roteiro'` = escrevendo), `falhou` com erro começando em "Roteiro:" ou sem `script` | "Aprovar e montar o vídeo" |
| 3 | **Montar** | `aprovado` (na fila), `gerando`, `falhou` da montagem (tem `script`, erro não começa com "Roteiro:") | (esperar) / "Tentar de novo" na falha |
| 4 | **Publicar** | `pronto` (`youtube_status` nulo = falta publicar; `'publicado'` = feito) | "Marcar como publicado" |

### Situação do vídeo (uma frase que conta a história; `situacaoDoLongo` no YP1)

| Caso | Selo (texto, tom) | Frase | Botão principal na lista do Início |
|---|---|---|---|
| `progress='roteiro'` | ESCREVENDO O ROTEIRO (neutro) | "O Gemini está escrevendo o roteiro. Leva até 3 min; pode sair da página." | "Ver" |
| `aguardando`, auto, Resumo, antes do prazo | CONFERIR O ROTEIRO (acc) | "O roteiro está pronto e espera você. Aprove até {dom 06/12 9h} para sair no domingo." + contagem "faltam 1 d 6 h" | "Conferir o roteiro" |
| `aguardando`, depois do prazo (`error` = `AVISO_PRAZO`) | PASSOU DO PRAZO (warn) | "Passou de domingo 9h. Ele não sai sozinho, mas você ainda pode aprovar e publicar à mão." | "Conferir o roteiro" |
| `aguardando`, `error` começa com "Montagem cancelada" | MONTAGEM CANCELADA (neutro) | "Você cancelou a montagem. O roteiro e as partes prontas estão guardados; aprove de novo quando quiser." | "Conferir o roteiro" |
| `aguardando` (manual ou Lista) | CONFERIR O ROTEIRO (acc) | "O roteiro está pronto e espera você." (+ "Sugestão de publicação: {qui 10/12 11h}" na Lista) | "Conferir o roteiro" |
| `falhou` do roteiro | O ROTEIRO NÃO SAIU (warn) | "O Gemini não conseguiu escrever o roteiro: {motivo curto}. Peça outro; não gasta crédito." | "Pedir outro roteiro" |
| `aprovado` | NA FILA (neutro) | "Aprovado. Esperando o servidor terminar outro vídeo para começar." | "Ver andamento" |
| `gerando` | MONTANDO · 42% (acc) | "Montando: {etapa em português}. Pode fechar a página." | "Ver andamento" |
| `falhou` da montagem | A MONTAGEM PAROU (warn) | "A montagem parou: {motivo curto}. Tentar de novo continua de onde parou." | "Resolver" |
| `pronto`, não publicado | PRONTO PARA PUBLICAR (acc) | "Vídeo pronto. Falta subir no YouTube." | "Publicar" |
| `pronto`, publicado | PUBLICADO (neutro, com ✓) | "Publicado no YouTube{ em 06/12}." | "Abrir" (secundário) |

"Para você agora" no Início = todos menos PUBLICADO, nesta ordem: PASSOU DO PRAZO, CONFERIR (com prazo, o mais próximo
primeiro), O ROTEIRO NÃO SAIU / A MONTAGEM PAROU, PRONTO PARA PUBLICAR, MONTANDO, NA FILA, ESCREVENDO. "Já feitos" = os
publicados (e os prontos com mais de 14 dias, para não ficarem para sempre em "Para você agora").

---

## Direção visual

Mesma identidade do painel ("Central de Comando": preto, verde-limão, cantos retos, rótulos em mono), mas com **menos
coisas por tela e mais hierarquia**. Referência: um checklist de "assistente" (como o de envio do YouTube Studio), não
um formulário de banco de dados. Evitar: vários botões verdes na mesma tela (só **um** `primary` por tela), campos que o
dono não decide à vista, textos em caixa alta longos, avisos amarelos empilhados.

**Hierarquia em toda tela de vídeo:** (1) a faixa de passos + a frase da situação; (2) o conteúdo do passo atual; (3) a
barra de ação fixa no pé com o próximo passo; (4) por último, recolhido, o avançado e as "Outras ações".

### Tokens (só os do tema, `app/app.css`; o painel só tem modo escuro)

| Token | Valor | Uso nesta página |
|---|---|---|
| `ink` | `#060807` | Fundo da página, fundo dos campos, texto sobre verde |
| `ink-2` | `#0c110c` | Fundo dos cards (`Card`), barra fixa do pé (`bg-ink-2/95` + `backdrop-blur-sm`) |
| `ink-3` | `#111611` | Linha em hover das listas, fundo do item atual da montagem |
| `line` / `line-soft` | `#1c241a` / `#243022` | Bordas de cards e divisórias / bordas de campos e botões secundários |
| `paper` | `#eef3ea` | Texto principal, títulos |
| `body` | `#b4bfb0` | Texto de apoio (frases da situação) |
| `muted` | `#8a9787` | Rótulos mono, dicas, passos futuros (contraste 6:1 sobre `ink-2`, ok) |
| `acc` | `#c8ff2e` | Botão principal, passo atual/feito, selo TRAILER, medidor dentro do ideal |
| `warn` | `#ffb020` | Prazo vencido, falhas, selo SÓ IMAGENS, "Falta corrigir", medidor fora do aceito |
| Fontes | `font-display` (Anton) títulos e números grandes; `font-mono` (JetBrains Mono) rótulos, selos, botões; `font-sans` (Inter) textos e campos | |
| Tamanhos | Título da página `text-4xl` (PageTitle); nome do vídeo `font-display text-2xl` (celular `text-xl`); rótulo de seção `font-mono text-xs font-bold uppercase text-acc` ("> TÍTULO", como o `Card`); frase da situação `text-sm text-body`; texto falado `text-[15px] leading-relaxed` | |
| Espaços | Entre seções `gap-6`; dentro do card `gap-3`; padding do card `p-4` (celular `p-3`) | |
| Raios / sombras | **0** em tudo; sem sombra (só a barra do pé tem `border-t border-line`) | |
| Alvos de toque | Todo botão, checkbox, rádio e `summary` desta página com `min-h-11` (44 px) e área clicável de 44 × 44 no mínimo | |
| Movimento | Transições de 150 ms em cor/borda; barra de progresso `transition-[width] duration-500`; nada de `animate-pulse` quando `prefers-reduced-motion` (usar `motion-safe:animate-pulse`) | |

### Componentes (`app/components/youtube-painel.tsx`, NÚCLEO; reusa `Button`, `Card`, `Field`, `Notice`, `inputCls`, `PageTitle` de `app/components/admin-ui.tsx` e `cx` de `app/components/ui`)

1. **`Passos({ atual, feitos })`** — `<ol aria-label="Passos do vídeo">` com 4 itens (`1 Escolher`, `2 Conferir`,
   `3 Montar`, `4 Publicar`), o atual com `aria-current="step"`.
   - Tela ≥ 640 px: linha horizontal; cada passo = quadrado 28 × 28 com o número (font-mono 12 bold) + rótulo (font-mono 11
     uppercase); ligados por traço de 2 px (`bg-line`; `bg-acc` entre passos feitos). Feito: quadrado `bg-acc text-ink`
     com "✓", rótulo `text-paper`. Atual: quadrado `border-2 border-acc text-acc`, rótulo `text-paper font-bold`. Futuro:
     `border border-line-soft text-muted`, rótulo `text-muted`.
   - Celular (< 640 px): uma linha "PASSO 2 DE 4 · CONFERIR O ROTEIRO" (font-mono 11, `text-acc` no "2 DE 4") e, abaixo,
     4 segmentos de 4 px de altura com `gap-1` (feito/atual `bg-acc`, futuro `bg-line`).
   - Não é navegação (não clica); os passos feitos não voltam (voltar é "Outras ações").
2. **`FaixaSituacao({ s })`** — logo abaixo dos passos: selo (font-mono 11 bold, `px-2 py-0.5`; acc = `bg-acc text-ink`,
   warn = `bg-warn text-ink`, neutro = `bg-paper/10 text-paper`) + frase (`text-sm text-body`) + contagem do prazo em
   `font-mono text-xs` (`text-warn` com menos de 12 h). Borda esquerda de 4 px na cor do tom. `role="status"`.
3. **`Selo({ tipo: "trailer" | "imagens" })`** — TRAILER: `border border-acc text-acc` + ícone SVG de triângulo "play"
   10 px; SÓ IMAGENS: `bg-warn/15 text-warn` + ícone SVG de dois retângulos. font-mono 10 bold, `px-1.5 py-0.5`.
   `title`: "Tem trailer oficial da Steam" / "Sem jogo na Steam: o item usa as imagens da matéria".
4. **`Capinha({ appid, alt })`** — miniatura do jogo: `https://cdn.akamai.steamstatic.com/steam/apps/{appid}/header.jpg`
   (proporção 460:215), `w-[92px]` (celular `w-[72px]`), `aspect-[460/215] object-cover`, `loading="lazy"`; sem appid ou
   se a imagem falhar (`onError`), quadro `bg-ink-3 border border-line` com o ícone de imagens centrado em `text-muted`.
5. **`MedidorTrailer({ comTrailer, total })`** — `total` quadradinhos 10 × 10 com `gap-[3px]` (cheio `bg-acc` = com trailer;
   `border border-warn` vazio = só imagens) + texto font-mono 11 "6 de 7 com trailer". Se `comTrailer * 2 < total`, abaixo
   um `Notice tone="warn"` com o texto da tabela ("Mais da metade sem trailer…").
6. **`LinhaItem`** — linha de item (Passo 1 e "Ordem do vídeo"): `[checkbox/posição] [Capinha] [título + linha de apoio]
   [Selo] [ações]`. Altura mínima 56 px, `hover:bg-ink-3`, divisórias `divide-y divide-line`. Posição em `font-display
   text-2xl text-acc w-10`.
7. **`MedidorFala({ palavras, tipo })`** — "≈ 37 s" (font-mono 12 bold) + barra de 4 px com a faixa ideal marcada.
   Segundos = `palavras / 2,5` (150 palavras por minuto, o ritmo da voz). Cor: `text-acc` dentro do alvo
   (`limitesDoBloco(tipo).alvo`), `text-body` dentro do aceito mas fora do alvo ("dá, mas está no limite"), `text-warn`
   fora do aceito ("precisa ajustar"). Dica embaixo: "ideal 28–46 s" (Resumo) ou "ideal 24–36 s" (Lista). Ao vivo
   (`onChange` dos campos do item).
8. **`ListaProblemas({ problemas })`** — card com borda esquerda 4 px `border-warn`, título "> FALTA CORRIGIR (N)" em
   `text-warn`, uma linha por problema: texto humano + link "Ir até lá →" (font-mono 11, `text-acc`, `min-h-11`) que
   rola até o campo, **abre o `<details>` que o contém** (`el.closest("details")?.setAttribute("open", "")`) e dá foco
   (`el.focus({ preventScroll: true })` depois de `scrollIntoView({ block: "center" })`). `aria-live="polite"`. Sem
   problemas: o card some e a barra do pé mostra "Tudo certo para aprovar" em `text-acc`.
9. **`BarraPe({ esquerda, direita })`** — `sticky bottom-0 z-10 -mx-4 sm:-mx-6 lg:-mx-8 border-t border-line
   bg-ink-2/95 backdrop-blur-sm px-4 py-3`; em ≥ 640 px uma linha (secundário à esquerda, resumo no meio, principal à
   direita); no celular duas linhas (resumo em cima `text-xs`, botões embaixo, o principal ocupando a largura toda).
10. **`ItemChecklist({ n, titulo, dica, feito, onFeito, children })`** — `<li>` com: quadrado 28 × 28 clicável (é um
    `<button aria-pressed>` de 44 × 44 de área) que marca feito (`bg-acc text-ink` com "✓", transição 150 ms), número e
    título (`text-sm text-paper`, riscado `line-through text-muted` quando feito), dica (`text-xs text-muted`) e os
    botões do item à direita (no celular, embaixo). Clicar no botão do item (copiar/baixar) também marca feito.
11. **`Copiar({ texto, rotulo })`** — o `Copiar` atual da página antiga (mover para cá): vira "COPIADO ✓" por 2 s; se a
    área de transferência falhar, seleciona o texto do `<pre>`/campo ao lado e mostra "Selecionei: Ctrl+C".
12. **`MenuOutrasAcoes`** — `<details>` com `summary` "Outras ações" (font-mono xs, `min-h-11`), lista de botões
    secundários; "Excluir este vídeo" sempre por último, `tone="danger"`, com `confirm()`.

---

## Telas

### Tela A — Início (`/admin/videos/youtube`)

Loader: `listarLongos(30)`, crédito do mês (igual à antiga), `situacaoDoLongo` de cada um (calculada no servidor com
`horaBR(new Date())` e `MARCA.video.longo.calendario`), agenda (mesmo cálculo da antiga, linhas 46–51), e para os
`pronto` não publicados `cortesDoLongo(id)` (só a contagem). **Não** carrega artigos nem seleção (é lento; fica no passo 1).

Estrutura, na ordem:
1. `PageTitle` "Vídeos do YouTube" com `aside` "← Vídeos curtos (verticais)" (`/admin/videos`). Abaixo, `text-sm
   text-body`: "Você escolhe as notícias, confere o roteiro, o servidor monta e você publica. O Resumo da semana também
   aparece sozinho todo sábado."
2. Mensagem `?ok=`/`?erro=` (`Notice`), como hoje.
3. **"> PARA VOCÊ AGORA (N)"**: lista de cards de vídeo (1 coluna; em ≥ 1024 px continua 1 coluna, largura total). Cada
   card: chip do tipo (`RESUMO`/`LISTA`, `bg-acc text-ink` como hoje) + nome ("Resumo #3 · 23 a 29/11" / "Lista #2 · {título
   do artigo, 48 caracteres}") em `font-display text-xl`; `FaixaSituacao` compacta (selo + frase); linha de dados em
   font-mono 11 `text-muted` ("7 itens · ≈ 5:20 · ~4.980 créditos de voz" no rascunho; "5:12 · 2 de 3 vídeos curtos prontos"
   no pronto); `MedidorTrailer` no rascunho; à direita (celular: embaixo, largura total) **um** botão: o primeiro card
   da lista com `tone="primary"`, os outros `tone="default"`. O card inteiro não é link (só o botão), para não ter dois
   alvos.
   - Vazio: card `border-dashed border-line-soft p-6` com "Nada esperando por você." e "O próximo Resumo aparece sozinho
     {sáb 05/12 às 3h}." (sem calendário ligado: "Crie um vídeo abaixo.").
4. **"> CRIAR UM VÍDEO"**: 2 cards de escolha lado a lado em ≥ 768 px (`grid md:grid-cols-2 gap-4`), empilhados no
   celular. Cada um: nome em `font-display text-2xl`, explicação de 1 linha (`text-sm text-body`), dados em font-mono 11
   `text-muted`, botão (`tone="default"`, largura total no celular) que leva ao passo 1. Enquanto a navegação para o passo 1
   carrega (`useNavigation().location?.pathname` termina em `/novo`), o botão clicado vira "BUSCANDO AS NOTÍCIAS…" /
   "BUSCANDO OS ARTIGOS…" e fica desabilitado (a busca na Steam leva até 12 s).
5. **"> AGENDA AUTOMÁTICA"** (só se `calendario.ligado`): 3 linhas em tabela de 2 colunas (dia/hora em font-mono `text-paper`
   largura 120 px; o quê em `text-sm text-body`). Rodapé `text-xs text-muted`: "Para desligar o automático:
   MARCA.video.longo.calendario.ligado = false."
6. **"> JÁ FEITOS"**: lista compacta (`divide-y`), 1 linha por vídeo publicado: chip do tipo, nome, "PUBLICADO ✓" (font-mono
   11 `text-acc`), duração, "Ver no YouTube ↗" se tiver `youtube_id`, "Abrir →". Mostra 10; "Ver todos" expande. Vazio:
   "Nenhum vídeo publicado ainda."

```
DESKTOP (1440; conteúdo ~1000 px ao lado do menu)
VÍDEOS DO YOUTUBE                                        ← Vídeos curtos (verticais)
Você escolhe as notícias, confere o roteiro, o servidor monta e você publica. ...

> PARA VOCÊ AGORA (2)
┌──────────────────────────────────────────────────────────────────────────────┐
│ [RESUMO] RESUMO #3 · 23 A 29/11                                               │
│ ▌[CONFERIR O ROTEIRO] O roteiro está pronto e espera você. Aprove até         │
│ ▌ dom 06/12 9h para sair no domingo.                    faltam 1 d 6 h        │
│ 7 itens · ≈ 5:20 · ~4.980 créditos de voz   ■■■■■■□ 6 de 7 com trailer        │
│                                                  [ CONFERIR O ROTEIRO → ] (verde)
├──────────────────────────────────────────────────────────────────────────────┤
│ [LISTA] LISTA #2 · 7 JOGOS COOPERATIVOS PARA JOGAR EM DUPLA                   │
│ ▌[PRONTO PARA PUBLICAR] Vídeo pronto. Falta subir no YouTube.                 │
│ 4:05 · 3 de 3 vídeos curtos prontos                          [ PUBLICAR → ]   │
└──────────────────────────────────────────────────────────────────────────────┘

> CRIAR UM VÍDEO
┌─────────────────────────────────────┐ ┌─────────────────────────────────────┐
│ RESUMO DA SEMANA                    │ │ LISTA DE UM ARTIGO                  │
│ As notícias mais lidas dos últimos  │ │ Um artigo-lista do site vira vídeo, │
│ 7 dias, contando até a nº 1.        │ │ item por item.                      │
│ ~5 MIN · 3 A 7 NOTÍCIAS · DOMINGO   │ │ ~4 MIN · 3 A 7 ITENS · QUINTA       │
│ [ ESCOLHER AS NOTÍCIAS → ]          │ │ [ ESCOLHER O ARTIGO → ]             │
└─────────────────────────────────────┘ └─────────────────────────────────────┘

> AGENDA AUTOMÁTICA
SÁB 05/12 3H    O rascunho do Resumo aparece aqui. Aprove até domingo 9h.
QUA 09/12 3H    O rascunho da Lista aparece aqui (o artigo-lista mais lido).
SEG A QUA 12H   Os vídeos curtos do último Resumo vão para o TikTok, um por dia.

> JÁ FEITOS
[RESUMO] Resumo #2 · 16 a 22/11   PUBLICADO ✓   5:12   Ver no YouTube ↗   Abrir →

CELULAR (375)
VÍDEOS DO YOUTUBE
← Vídeos curtos
texto de apoio (3 linhas)
> PARA VOCÊ AGORA (2)
┌───────────────────────────────┐
│[RESUMO] RESUMO #3 · 23 A 29/11│
│▌[CONFERIR O ROTEIRO]          │
│▌O roteiro está pronto e ...   │
│▌faltam 1 d 6 h                │
│■■■■■■□ 6 de 7 com trailer     │
│[   CONFERIR O ROTEIRO →     ] │
└───────────────────────────────┘
> CRIAR UM VÍDEO  (2 cards empilhados, botão largura total)
> AGENDA AUTOMÁTICA (dia em cima, texto embaixo)
> JÁ FEITOS
```

### Tela B — Passo 1, Escolher (`/admin/videos/youtube/novo`)

Loader: `tipo` da URL (padrão `resumo`). Resumo: período `periodoDaSemana(horaBR(new Date()).dia)` e
`noticiasDaSemana(ini, fim, 12)` (as 7 primeiras vêm marcadas). Lista: `artigosParaLista({ orcamentoMs: 12_000 })` e
`listaMaisLida()` (como hoje); com `post` na URL (ou, sem ele, a sugestão), `previaDaLista(post)`.
Action: `criar_resumo` (`postIds` = os marcados) → `criarLongo({ origem: "manual", postIds })`; `criar_lista` (`post`)
→ `criarLista(post)`; com `substitui` (id de um rascunho, vindo de "Trocar as notícias"), depois de criar chama
`descartarLongo(substitui)`. Sucesso → `redirect("/admin/videos/youtube/{id}?ok=criado")`. Erro → devolve `{ erro }`
(sem redirect: as marcas ficam).

Estrutura:
1. Link "← Vídeos do YouTube"; `PageTitle` "Novo vídeo"; `Passos atual=1`.
2. **Tipo**: grupo de 2 rádios grandes (`role="radiogroup"`, cada opção um `<Link>` com `aria-current` para trocar o
   `?tipo=`; 2 colunas em ≥ 640 px), cada um com nome (`font-display text-xl`) e a explicação de 1 linha. Selecionado:
   `border-2 border-acc bg-ink-3`; o outro `border border-line-soft`.
3. **Resumo — "> O QUE VAI ENTRAR"** (cabeçalho com o `MedidorTrailer` à direita): texto `text-sm text-body` "As
   notícias mais lidas de {24/11 a 30/11}. Marque de 3 a 7. No vídeo a contagem vai do último ao #1: a mais lida fecha o
   vídeo." Lista de `LinhaItem` com checkbox (44 px), `#N` do ranking, `Capinha`, título da notícia (2 linhas no máximo,
   `line-clamp-2`), apoio font-mono 11 "812 visitas · Silksong" e `Selo`. As 7 primeiras marcadas; depois uma divisória
   "RESERVAS · MARQUE PARA TROCAR" (font-mono 11 `text-muted`) e as demais desmarcadas. Marcar a 8ª com 7 já marcadas:
   não marca e mostra embaixo da lista "No máximo 7. Desmarque uma antes." (`text-warn text-xs`, some em 3 s). Nota
   fixa `text-xs text-muted`: "Padrão: trailer em todos os itens. Notícias sem jogo na Steam só entram para completar 4
   itens, com as imagens da matéria."
   - Vazio (menos de 3 elegíveis): `Notice tone="warn"` "Só {N} notícias valem para esta semana ({período}). Precisa de 3
     com jogo na Steam ou com 2 imagens. Tente de novo amanhã ou faça uma Lista." e o botão principal desabilitado.
   - Erro do loader (Steam fora do ar etc.): `Notice tone="warn"` com a mensagem e "Tentar de novo" (recarrega).
4. **Lista — "> ESCOLHA O ARTIGO"**: lista de rádios (cada um um `<Link>` para `?tipo=lista&post=ID`, `min-h-14`): título
   do artigo, apoio "{1.204} visitas · {5} de {7} itens com trailer", "★ SUGESTÃO" (font-mono 10 `text-acc`) no
   `listaMaisLida`. Marcado: `border-l-4 border-acc bg-ink-3`. Depois, **"> O QUE VAI ENTRAR"** com o artigo marcado:
   formato em 1 linha ("Ranking em contagem regressiva: o #1 fecha o vídeo" / "Ranking 1, 2, 3…: o #1 abre" / "Lista sem
   ranking: o vídeo promete o item mais forte") + `MedidorTrailer` + as `LinhaItem` dos itens (sem checkbox: a Lista
   usa os itens do artigo) com número, `Capinha`, nome do jogo e `Selo`.
   - Vazio: "Nenhum artigo-lista dos últimos 120 dias tem 3 jogos com trailer na Steam. Escreva um artigo com intertítulos
     (um jogo por intertítulo) e volte aqui."
   - Enquanto troca de artigo (navegação pendente): a lista de itens fica `opacity-50` com "Conferindo os trailers na
     Steam…" (font-mono 11).
5. **`BarraPe`**: meio "7 notícias · ≈ 5:20 · ~4.700 créditos de voz (gastos só ao montar)" (`estimativaLongo`); direita
   o botão principal "CRIAR E ESCREVER O ROTEIRO" (desabilitado com menos de 3); esquerda "Cancelar" (link para o
   Início). Ao enviar: "CRIANDO…". Dica abaixo do botão (≥ 640 px) `text-xs text-muted`: "O Gemini escreve em até 3 min.
   Escrever o roteiro não gasta crédito."

```
DESKTOP
← Vídeos do YouTube
NOVO VÍDEO
[1 ESCOLHER]━━[2 CONFERIR]──[3 MONTAR]──[4 PUBLICAR]
┌──────────────────────────────────┐ ┌──────────────────────────────────┐
│(●) RESUMO DA SEMANA              │ │( ) LISTA DE UM ARTIGO            │
│ As notícias mais lidas dos ...   │ │ Um artigo-lista do site vira ... │
└──────────────────────────────────┘ └──────────────────────────────────┘
> O QUE VAI ENTRAR                                   ■■■■■■□ 6 de 7 com trailer
As notícias mais lidas de 24/11 a 30/11. Marque de 3 a 7. No vídeo a contagem ...
[✓] #1 [capinha] Silksong ganha data de DLC e ...        812 visitas · Silksong  [▶ TRAILER]
[✓] #2 [capinha] GTA 6: novo trailer bate recorde ...    640 visitas · GTA VI    [▦ SÓ IMAGENS]
 ... (#3 a #7)
RESERVAS · MARQUE PARA TROCAR
[ ] #8 [capinha] ...
 ... (#9 a #12)
Padrão: trailer em todos os itens. Notícias sem jogo na Steam só entram para completar 4 itens ...
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CANCELAR      7 notícias · ≈ 5:20 · ~4.700 créditos de voz (só ao montar)   [ CRIAR E ESCREVER O ROTEIRO ]

CELULAR
← Vídeos do YouTube
NOVO VÍDEO
PASSO 1 DE 4 · ESCOLHER
▬▬ ▭▭ ▭▭ ▭▭
[(●) RESUMO DA SEMANA ...]
[( ) LISTA DE UM ARTIGO ...]
> O QUE VAI ENTRAR
■■■■■■□ 6 de 7 com trailer
[✓] #1 [capinha] Silksong ganha...
        812 visitas  [▶ TRAILER]
...
┌ pé fixo ──────────────────────┐
│ 7 notícias · ≈ 5:20 · ~4.700  │
│ [ CRIAR E ESCREVER O ROTEIRO ]│
└───────────────────────────────┘
```

### Tela C — Passo 2, Conferir o roteiro (`/admin/videos/youtube/:id`, estados do passo 2)

Loader: `obterLongo`, `opcoesArteDoLongo` (como hoje), crédito, `situacaoDoLongo`, `problemasDoRoteiro(l.script)`.
Action (mesmos intents da antiga, com mudanças): `salvar` → `aplicarFormulario` → `salvarLongo(id, r, { exigirValido:
false })` → redirect `?ok=salvo`; `aprovar` → `aplicarFormulario` → `problemasDoRoteiro(r)`: se houver, **salva sem
exigir e devolve `{ problemas }` (sem redirect)**; senão `salvarLongo` + `aprovarLongo` → redirect `?ok=aprovado`;
`mover_{i}_{cima|baixo}` igual a hoje mas salvando sem exigir; `roteiro` (pedir outro) igual; `descartar` → redirect
para o Início `?ok=descartado`.

Estrutura (grade `lg:grid-cols-[1fr_320px] gap-6`; no celular 1 coluna):
1. Link "← Vídeos do YouTube"; título do vídeo (`font-display text-2xl`) com chip do tipo e, se automático, "CRIADO
   SOZINHO" (font-mono 10 `text-muted`); `Passos atual=2 feitos=[1]`; `FaixaSituacao`.
2. **`ListaProblemas`** (só se houver), calculada **ao vivo**: `onChange` do `<Form>` com espera de 300 ms → `new
   FormData(form)` → `aplicarFormulario(l.script, (k) => fd.has(k) ? String(fd.get(k)) : null)` → `problemasDoRoteiro`.
   A primeira lista vem do loader (ou do `useActionData` depois de um "Aprovar" recusado).
3. **"> ORDEM DO VÍDEO"** — como o vídeo vai passar, de cima para baixo: `LinhaItem` por item com `#posição` grande,
   `Capinha`, título na tela (o `titulo_curto`), apoio "≈ 37 s · Silksong" e `Selo`; à direita os botões "↑" e "↓"
   (`aria-label="Subir o #3"`/"Descer o #3"`, 44 × 44, `intent=mover_i_dir`, salvam o rascunho) e "Ler →" (âncora para o
   card do item). Nota `text-xs text-muted`: "Subir ou descer troca a posição na contagem. O último da lista é o #1."
   (Lista crescente: "O primeiro da lista é o #1.") Acima: `MedidorTrailer` dos itens; se algum item estiver sem trailer,
   em vez do aviso amarelo de hoje, a dica `text-xs text-body`: "Itens SÓ IMAGENS usam as fotos da matéria. Para ter
   trailer, ligue o jogo da Steam na matéria (Matérias → editar → Jogo) ou troque as notícias." (não bloqueia).
4. **Um card por item** (`id="item-{i}"`, `scroll-margin-top: 96px`), na ordem do vídeo:
   - Cabeçalho: `#posição` (`font-display text-4xl text-acc`), `Capinha` maior (`w-[160px]`, celular `w-[120px]`), nome do
     jogo (`text-paper`), `Selo`, "Ler a matéria ↗" (`b.url`, nova aba).
   - **Título na tela** (`b{i}_titulo`, `maxLength` 34, contador "18/34" à direita do rótulo).
   - **É fato ou rumor?** — 3 botões segmentados (rádios com aparência de botão, 44 px): "Confirmado" / "Rumor" / "Não
     mostrar" → `b{i}_status` = `confirmado`/`rumor`/`""`. Dica: "Aparece como selo no começo do item."
   - **"O que a voz fala"** + `MedidorFala` à direita: os textos do item em sequência, cada um um `<textarea>` com
     `field-sizing: content` (ou auto-altura por JS; mínimo 2 linhas), `text-[15px] leading-relaxed`, borda só embaixo
     (`border-0 border-b border-line-soft focus:border-acc`), sem rótulo visível por trecho (rótulos acessíveis
     `aria-label="Item #3, frase de abertura"` / `"Item #3, trecho 2"`). O primeiro é o `b{i}_gancho`, os demais
     `b{i}_c{k}_fala`. Dica abaixo: "A primeira frase também abre o vídeo curto deste item."
   - **`<details id="b{i}_avancado">` "Ajustes avançados deste item"** (summary font-mono xs `text-muted`, 44 px): Música
     de fundo (`b{i}_clima`: Animada / Tensa / Aventura); "O que aparece em cada trecho" (para cada trecho:
     `b{i}_c{k}_visual` com "Automático (recomendado)" / "Trailer" / "Foto" / "Trailer + dado ao lado", e `b{i}_c{k}_cartao`
     com "Sem dado na tela" + os tipos com rótulos de `ROTULO_CARTAO`); "Palavras gigantes na tela"
     (`b{i}_destaques`, dica "1 ou 2, separadas por vírgula; precisam estar na fala"). Tudo sempre no DOM (o `<details>`
     fechado também envia os campos).
5. **"> ABERTURA E FINAL"**: "Primeira frase do vídeo" (`gancho`, textarea 2 linhas, `MedidorFala` simples "≈ 8 s ·
   máx. 26 palavras"; dica "Promete sem contar qual é o #1."); "Pergunta para os comentários" (`pergunta`, 90);
   `<details>` "Ajustes avançados": "Chamadas 'Ainda vem' no meio do vídeo" (`previa_{k}`, dica "Aparecem entre os itens
   para segurar quem está assistindo; máx. 16 palavras"), "Item mais forte" (`lista_forte`, só Lista sem ranking) e "Frase
   de despedida" (`fechamento`).
6. **"> MINIATURA E TÍTULO NO YOUTUBE"**:
   - "Imagem de fundo": as 4 candidatas (`mini_arte`) em grade 2 × 2 (celular) / 4 colunas (≥ 640 px), selecionada com
     `border-2 border-acc` e selo "ESCOLHIDA"; ao lado (≥ 1024 px, na coluna lateral) a prévia aproximada da miniatura A
     (a mesma da página antiga).
   - "Palavras da miniatura" (`mini_a`, até 3) e, **no lugar do número de destaque**, as palavras viram botões: "Toque na
     palavra que fica verde" (cada palavra um botão 44 px; a escolhida `bg-acc text-ink`), gravando `mini_destaque` num
     hidden. "Palavras da 2ª miniatura" (`mini_b`, 2).
   - "Título do vídeo": 2 linhas com rádio + campo (`yt_titulo_0`, `yt_titulo_1`, contador "54/60"); dica "O painel
     guarda os dois; você escolhe qual usar na hora de publicar."
   - "Texto da descrição" (`yt_resumo`, 2 linhas; dica "Os capítulos e os links entram sozinhos embaixo dele.").
7. **Coluna lateral (≥ 1024 px, `sticky top-4`)**: card "> RESUMO" com "7 itens · ≈ 5:20", "~4.980 créditos de voz (sobram
   23.800 no mês)" (`text-warn` se passar), `MedidorTrailer`, prévia da miniatura A; card `MenuOutrasAcoes`. No celular,
   o `MenuOutrasAcoes` vai para o fim da página, antes da barra.
   - Outras ações: "Pedir outro roteiro ao Gemini" (dica "refaz tudo; não gasta crédito; o que você editou se perde",
     `confirm`); "Trocar as notícias" (Resumo) / "Trocar o artigo" (Lista) → `/admin/videos/youtube/novo?tipo={tipo}&substitui={id}`
     (passo 1 com faixa "Você está refazendo o {nome}: ao criar, o rascunho antigo é excluído."); "Excluir este vídeo".
8. **`BarraPe`**: esquerda "SALVAR RASCUNHO" (`tone="default"`); meio "≈ 5:20 · ~4.980 créditos" + (se houver problemas)
   "Falta corrigir 2" em `text-warn` (link para a `ListaProblemas`) ou "Tudo certo para aprovar" em `text-acc`; direita
   "APROVAR E MONTAR O VÍDEO →" (`primary`; **não** fica desabilitado: com problemas o servidor devolve a lista e a tela
   rola até ela). Na falha da montagem com partes prontas, o rótulo é "SALVAR E TENTAR DE NOVO (CONTINUA DE ONDE PAROU)"
   (como hoje).

Estado **escrevendo o roteiro** (`progress='roteiro'`): no lugar dos itens, a "Ordem do vídeo" em esqueleto com as
matérias de `l.itens` (Capinha + título + Selo, sem textos), `opacity-60`, e o card "O Gemini está escrevendo o roteiro.
Leva até 3 min; a tela atualiza sozinha." com a barra indeterminada (`motion-safe:animate-pulse`). Sem barra do pé.
Estado **o roteiro não saiu**: `FaixaSituacao` warn + botão principal "PEDIR OUTRO ROTEIRO" no lugar da barra; "Excluir"
em Outras ações.

```
DESKTOP
← Vídeos do YouTube
[RESUMO] RESUMO #3 · 23 A 29/11   CRIADO SOZINHO
[✓ ESCOLHER]━━[2 CONFERIR]──[3 MONTAR]──[4 PUBLICAR]
▌[CONFERIR O ROTEIRO] Leia o que a voz vai falar, ajuste se quiser e aprove. Prazo: dom 06/12 9h (faltam 1 d 6 h)
┌ > FALTA CORRIGIR (2) ───────────────────────────────────────┐ ┌ > RESUMO ───────────────┐
│ O item #4 está longo: ≈ 55 s (máx. 52 s). Corte uma frase.  │ │ 7 itens · ≈ 5:20        │
│                                              Ir até lá →    │ │ ~4.980 créditos de voz  │
│ A primeira frase do vídeo diz o nome do #1 (Silksong).      │ │ (sobram 23.800 no mês)  │
│ Prometa sem contar qual é.                   Ir até lá →    │ │ ■■■■■■□ 6 de 7 trailer  │
└─────────────────────────────────────────────────────────────┘ │ [prévia miniatura A]    │
> ORDEM DO VÍDEO                         ■■■■■■□ 6 de 7        └─────────────────────────┘
 #7 [capinha] ADIADO PARA 2027      ≈ 38 s · Lords of...  [▶ TRAILER]  ↑ ↓ Ler →   ┌ Outras ações ▾ ┐
 #6 [capinha] ...                                          [▦ SÓ IMAGENS] ↑ ↓ Ler →
 ...
 #1 [capinha] DLC GRÁTIS EM MARÇO   ≈ 41 s · Silksong      [▶ TRAILER]  ↑ ↓ Ler →
Subir ou descer troca a posição na contagem. O último da lista é o #1.
┌ #7 ───────────────────────────────────────────────────────────────┐
│ [capinha 160] Lords of the Fallen II  [▶ TRAILER]  Ler a matéria ↗ │
│ TÍTULO NA TELA                                             18/34  │
│ [ADIADO PARA 2027_____________]                                    │
│ É FATO OU RUMOR?  [CONFIRMADO] [ RUMOR ] [NÃO MOSTRAR]             │
│ O QUE A VOZ FALA                                 ≈ 38 s ✓ ideal 28–46 s │
│ A CI Games confirmou: Lords of the Fallen II ficou para 2027.      │
│ ──────────────────────────────────────────────────────────────    │
│ O motivo é polir o combate, que foi a maior crítica do primeiro... │
│ ──────────────────────────────────────────────────────────────    │
│ ▸ Ajustes avançados deste item (música, o que aparece, palavras gigantes) │
└───────────────────────────────────────────────────────────────────┘
 ... (um card por item)
> ABERTURA E FINAL
> MINIATURA E TÍTULO NO YOUTUBE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[SALVAR RASCUNHO]     ≈ 5:20 · ~4.980 créditos · Falta corrigir 2     [ APROVAR E MONTAR O VÍDEO → ]

CELULAR
← Vídeos do YouTube
[RESUMO] RESUMO #3 · 23 A 29/11
PASSO 2 DE 4 · CONFERIR O ROTEIRO
▬▬ ▬▬ ▭▭ ▭▭
▌[CONFERIR O ROTEIRO] Leia o que ... faltam 1 d 6 h
> FALTA CORRIGIR (2)  (linhas com "Ir até lá →" embaixo)
> ORDEM DO VÍDEO
 #7 [cap] ADIADO PARA 2027
         ≈ 38 s [▶ TRAILER]     ↑ ↓
 ...
[card #7] capinha 120 · campos 1 coluna · segmentado em 3 botões iguais
...
Outras ações ▾
┌ pé fixo ───────────────────────┐
│ ≈ 5:20 · ~4.980 · Falta 2      │
│ [SALVAR] [APROVAR E MONTAR →]  │  (salvar 1/3, aprovar 2/3)
└────────────────────────────────┘
```

### Tela D — Passo 3, Montar (`/admin/videos/youtube/:id`, estados `aprovado`, `gerando`, falha da montagem)

Recarrega a cada 5 s (mesmo `useRevalidator` da antiga) enquanto `aprovado`/`gerando`.

Estrutura:
1. Cabeçalho, `Passos atual=3 feitos=[1,2]`, `FaixaSituacao`.
2. Card **"> MONTANDO O VÍDEO"** (ou "> NA FILA"): número grande `font-display text-5xl text-acc` "42%" à direita do
   título; barra de 12 px (`bg-ink` com preenchimento `bg-acc`, `role="progressbar"` com `aria-valuetext="42%, montando o
   item #5"`); linha font-mono 11 `text-muted`: "Começou às 14:02 · há 12 min · costuma levar de 20 a 40 min" (início =
   `approved_at`; a estimativa fica até medirmos na VPS).
3. **Etapas** (`<ol>`; `etapasDaMontagem(l)` no YP1): "Preparar", "Gravar a narração", "Montar as cenas ({feitas} de
   {total})", "Juntar vídeo e som", "Miniaturas e vídeos curtos". Feita: "✓" `text-acc`; atual: quadrado 8 px `bg-acc`
   `motion-safe:animate-pulse` + texto `text-paper font-bold` + fundo `bg-ink-3`; futura: "·" `text-muted`. Dentro de
   "Montar as cenas", sub-lista em chips (font-mono 11, `flex-wrap gap-1`) com o **nome de cada parte**: "Abertura",
   "Vinheta", "#7 Adiado para 2027", "Chamada 'ainda vem'", …, "Final", "Tela final" (feito `bg-acc/15 text-acc` com ✓;
   atual `border border-acc text-paper`; futuro `bg-line text-muted`).
   Mapeamento do `progress` (`g:{pct}:{rótulo}`): "Começando" → Preparar; "Gerando a narração" → Gravar a narração;
   "Parte k de N" → Montar as cenas (parte atual = k, `partes.feitas` marcam as prontas); "Juntando as partes e o áudio"
   → Juntar vídeo e som; pct ≥ 99 ou sem `g:` com status `gerando` depois das partes → Miniaturas e vídeos curtos.
4. Texto `text-sm text-body`: "Pode fechar esta página: a montagem continua no servidor."
5. Botão **"CANCELAR A MONTAGEM"** (`tone="danger"`; na fila: "TIRAR DA FILA") com `confirm()`: "Cancelar a montagem? O
   vídeo volta para o rascunho na hora, com o seu roteiro. As partes já montadas ficam guardadas e a próxima montagem
   continua delas." Depois do clique: redirect `?ok=cancelado` e a tela já mostra o Passo 2 com a situação MONTAGEM
   CANCELADA.
6. **Falha da montagem**: em vez da barra, `Notice tone="warn"` com o motivo + "Tentar de novo (continua de onde parou)"
   (`primary`, `intent=aprovar` sem mudanças no roteiro) + "Voltar ao roteiro" (`tone="default"`, leva ao passo 2:
   o roteiro já é editável em `falhou`) + "Copie a mensagem e mande no chat se repetir." em `text-xs text-muted`.

```
DESKTOP E CELULAR (1 coluna, máx. 720 px)
[✓ ESCOLHER]━━[✓ CONFERIR]━━[3 MONTAR]──[4 PUBLICAR]
▌[MONTANDO · 42%] Montando: item #5. Pode fechar a página.
┌ > MONTANDO O VÍDEO ─────────────────────────────── 42% ┐
│ [██████████████░░░░░░░░░░░░░░░░░░░░]                    │
│ Começou às 14:02 · há 12 min · costuma levar 20–40 min  │
│ ✓ Preparar                                              │
│ ✓ Gravar a narração                                     │
│ ■ Montar as cenas (5 de 12)                             │
│    [✓ Abertura][✓ Vinheta][✓ #7 Adiado...][✓ #6 ...]    │
│    [■ #5 ...][· Ainda vem][· #4 ...][· #3][· ...]       │
│ · Juntar vídeo e som                                    │
│ · Miniaturas e vídeos curtos                            │
│ Pode fechar esta página: a montagem continua no servidor.│
│ [ CANCELAR A MONTAGEM ]                                 │
└─────────────────────────────────────────────────────────┘
```

### Tela E — Passo 4, Publicar (`/admin/videos/youtube/:id`, `pronto`)

Loader: como hoje (`cortesDoLongo`, `opcoesArteDoLongo`) + `youtube_status`/`youtube_id`.
Action nova: `publicado` (`youtube` = link colado, opcional → `idDoYoutube`) → `marcarPublicado`; `despublicado` →
`desmarcarPublicado`; `cortes` e `miniaturas` iguais a hoje.

Estrutura (grade `lg:grid-cols-[1fr_400px] gap-6`; no celular 1 coluna nesta ordem: player, checklist, curtos,
miniaturas):
1. Cabeçalho, `Passos atual=4 feitos=[1,2,3]` (publicado: os 4 feitos), `FaixaSituacao`.
2. **Coluna esquerda**: player 16:9 (`poster` = miniatura A), linha font-mono 11 "5:12 · 1920×1080 · gastou 4.980 créditos".
3. **Coluna direita (sticky ≥ 1024 px): "> PUBLICAR NO YOUTUBE"** com contador "3 DE 7" à direita e um `<ol>` de
   `ItemChecklist`:
   1. **Baixar o vídeo** — botão "BAIXAR MP4" (`<a download>`, estilo `primary` só neste item **enquanto nada foi
      feito**; depois o principal passa para o próximo item pendente). Dica "Arquivo de ~200 MB."
   2. **Baixar as 2 miniaturas** — "BAIXAR A" e "BAIXAR B" + as 2 imagens pequenas (`w-24 aspect-video`). Dica "Use as
      duas no 'Testar e comparar' do YouTube Studio."
   3. **Escolher e copiar o título** — 2 rádios com os títulos (`captions.titulos`) e "COPIAR".
   4. **Copiar a descrição** — `<pre>` recolhível (`max-h-40 overflow-auto`, botão "ver tudo") + "COPIAR". Dica "Já tem
      os capítulos, os links das matérias e os créditos dos trailers." Se `captions.capitulos` vier vazio: dica em
      `text-warn` "Sem capítulos: o vídeo tem menos de 3 partes de 10 s."
   5. **Copiar as tags** — "COPIAR" (dica "Cole no campo Tags, em 'Mostrar mais'.").
   6. **Subir no YouTube Studio** — link "ABRIR O YOUTUBE STUDIO ↗" (`https://studio.youtube.com`, nova aba). Dica:
      "Agende para {dom 06/12 11h}" (Resumo: `diaDePublicacao`; Lista: quinta 11h).
   7. **Marcar como publicado** — campo opcional "Link do vídeo no YouTube" (`inputCls`, `inputMode="url"`) + botão
      "MARCAR COMO PUBLICADO" (vira o `primary` quando 1–6 estão feitos). Publicado: o item mostra "Publicado ✓ · Ver no
      YouTube ↗" e o link pequeno "desfazer" (`intent=despublicado`).
   - Marcas 1–6 ficam no `localStorage` (`yt-publicar-{id}` = lista de números feitos; ver Decisão 2). A 7 fica no banco.
4. **"> VÍDEOS CURTOS (TIKTOK E REELS)"** (esquerda, abaixo do player): texto `text-sm text-body` "{3} vídeos verticais
   feitos deste, com a mesma voz (não gastam crédito). Vão sozinhos para a caixa de entrada do app do TikTok na data
   abaixo; o Reels você publica no painel dos vídeos curtos." Uma linha por corte: imagem 9:16 (`h-16 w-9`), `#posição`,
   título, estado em português ("na fila para montar" / "montando 40%" / "pronto" / "não saiu: {erro}"), **data em
   destaque** font-mono 12 `text-paper` "TikTok: seg 07/12 12h", "MP4" e "Abrir →" (`/admin/videos`). Sem cortes ou
   faltando: botão "CRIAR OS VÍDEOS CURTOS" / "CRIAR OS QUE FALTAM" (como hoje).
5. **`<details>` "Refazer as miniaturas"** (esquerda, último): o mesmo formulário de miniatura do passo 2 (imagem de fundo,
   palavras com toque para o verde) + "REFAZER MINIATURAS" e a dica "O vídeo não muda e não gasta crédito."
6. Sem `BarraPe` (o próximo passo está no checklist).

```
DESKTOP
[✓ ESCOLHER]━━[✓ CONFERIR]━━[✓ MONTAR]━━[4 PUBLICAR]
▌[PRONTO PARA PUBLICAR] Vídeo pronto. Falta subir no YouTube.
┌──────────────────────────────────────┐ ┌ > PUBLICAR NO YOUTUBE ──────── 3 DE 7 ┐
│                                      │ │ [✓] 1 Baixar o vídeo        [BAIXAR MP4]│
│         PLAYER 16:9                  │ │ [✓] 2 Baixar as 2 miniaturas [A][B]     │
│                                      │ │ [✓] 3 Escolher e copiar o título        │
└──────────────────────────────────────┘ │     (●) Silksong: DLC grátis | Resumo #3│
5:12 · 1920×1080 · gastou 4.980 créditos │     ( ) ...                    [COPIAR] │
> VÍDEOS CURTOS (TIKTOK E REELS)         │ [ ] 4 Copiar a descrição      [COPIAR]  │
[9:16] #1 DLC grátis em março  pronto    │ [ ] 5 Copiar as tags          [COPIAR]  │
       TikTok: seg 07/12 12h  MP4 Abrir→ │ [ ] 6 Subir no YouTube Studio [ABRIR ↗] │
[9:16] #2 ...                            │     Agende para dom 06/12 11h           │
▸ Refazer as miniaturas                  │ [ ] 7 Marcar como publicado             │
                                         │     [link do vídeo (opcional)]          │
                                         │     [MARCAR COMO PUBLICADO]             │
                                         └─────────────────────────────────────────┘
CELULAR: player → checklist (botões embaixo de cada item, largura total) → curtos → miniaturas
```

---

## Tabela de textos

| Onde | Texto |
|---|---|
| Menu/aba em `/admin/videos` | "YouTube" (antes "Longos (YouTube)") |
| Título do Início | "Vídeos do YouTube" |
| Passos | "Escolher" · "Conferir" · "Montar" · "Publicar"; celular "PASSO {n} DE 4 · {ESCOLHER / CONFERIR O ROTEIRO / MONTAR / PUBLICAR}" |
| Tipo Resumo | "Resumo da semana" — "As notícias mais lidas dos últimos 7 dias, contando até a nº 1." — "~5 MIN · 3 A 7 NOTÍCIAS · DOMINGO" |
| Tipo Lista | "Lista de um artigo" — "Um artigo-lista do site vira vídeo, item por item." — "~4 MIN · 3 A 7 ITENS · QUINTA (SEMANA SIM, SEMANA NÃO)" |
| Botões do Início | "Escolher as notícias →", "Escolher o artigo →", "Conferir o roteiro →", "Publicar →", "Ver andamento →", "Resolver →", "Pedir outro roteiro", "Abrir →" |
| Carregando passo 1 | "Buscando as notícias…" / "Buscando os artigos…" / "Conferindo os trailers na Steam…" |
| Vazio "Para você agora" | "Nada esperando por você." + "O próximo Resumo aparece sozinho {sáb 05/12 às 3h}." |
| Vazio "Já feitos" | "Nenhum vídeo publicado ainda." |
| Passo 1, ação | "Criar e escrever o roteiro" (enviando: "Criando…"); dica "O Gemini escreve em até 3 min. Escrever o roteiro não gasta crédito." |
| Passo 1, máximo | "No máximo 7. Desmarque uma antes." |
| Passo 1, poucas | "Só {N} notícias valem para esta semana ({período}). Precisa de 3 com jogo na Steam ou com 2 imagens. Tente de novo amanhã ou faça uma Lista." |
| Passo 1, regra do trailer | "Padrão: trailer em todos os itens. Notícias sem jogo na Steam só entram para completar 4 itens, com as imagens da matéria." |
| Medidor, mais da metade sem trailer | "Mais da metade sem trailer: o vídeo fica mais parado que o padrão. Dá para aprovar assim mesmo." |
| Selos | "TRAILER" / "SÓ IMAGENS"; "CRIADO SOZINHO"; "★ SUGESTÃO" |
| Termos (substituições) | gancho → "primeira frase"; bloco → "item"; cena → "trecho"; clima → "música de fundo"; prévia → "chamada 'Ainda vem'"; destaques → "palavras gigantes"; cartão → "dado na tela"; Dividido → "Trailer + dado ao lado"; cortes → "vídeos curtos"; créditos → "créditos de voz"; PRAZO → frase com a data; AUTOMÁTICO → "Criado sozinho"; "na fila" → "esperando a vez" |
| Passo 2, barra | "Salvar rascunho" · "Aprovar e montar o vídeo →" · "Tudo certo para aprovar" · "Falta corrigir {N}" |
| Passo 2, ok | salvo: "Rascunho salvo." · movido: "Ordem trocada e rascunho salvo." · criado: "Criado. O Gemini está escrevendo o roteiro (até 3 min); a tela atualiza sozinha." · roteiro: "Pedi outro roteiro ao Gemini (até 3 min)." |
| Passo 2, aprovar recusado | "Antes de montar, falta corrigir {N} coisa(s). O rascunho foi salvo." |
| Passo 3 | "Montando o vídeo" / "Na fila" · "Pode fechar esta página: a montagem continua no servidor." · "Cancelar a montagem" / "Tirar da fila" · confirm na seção da Tela D |
| Passo 3, ok | aprovado: "Aprovado. O servidor começou a montar (ou está esperando a vez)." · cancelado: "Montagem cancelada. O vídeo voltou para o rascunho; as partes prontas ficam guardadas." |
| Passo 4, checklist | os 7 títulos da Tela E; "COPIADO ✓"; "Publicado ✓ · Ver no YouTube ↗"; "desfazer" |
| Passo 4, ok | publicado: "Marcado como publicado. Ele sai de 'Para você agora'." · cortes: "Vídeos curtos criados: saem um por dia e entram no TikTok sozinhos." · miniaturas: "Miniaturas refeitas (o vídeo não mudou, 0 crédito)." |
| Excluir | confirm "Excluir este vídeo? O roteiro e as partes montadas somem." · ok "Vídeo excluído." |
| Erro geral (ErrorBoundary) | "{mensagem}" + "Copie esta mensagem e mande no chat para eu corrigir." (como hoje) |

### Problemas em linguagem humana (`problemasDoRoteiro`, um para cada regra de `validarRoteiroLongo`)

| Regra (validador) | Texto | Âncora (id do campo) |
|---|---|---|
| sem blocos | "O roteiro veio sem itens. Peça outro roteiro em Outras ações." | `outras-acoes` |
| gancho > 26 palavras | "A primeira frase do vídeo está longa ({n} palavras; o máximo é 26). Corte um pedaço." | `gancho` |
| bloco fora da faixa aceita | "O item #{pos} ({título}) está {curto/longo}: ≈ {s} s (aceito de {a} a {b} s). {Acrescente/Corte} uma frase." | `b{i}_gancho` |
| título curto > 34 | "O título na tela do item #{pos} passou de 34 letras." | `b{i}_titulo` |
| cenas fora de 1–5 | "O item #{pos} precisa ter de 2 a 4 trechos de fala." | `b{i}_gancho` |
| > 2 cartões | "O item #{pos} tem mais de 2 dados na tela. Tire um em Ajustes avançados." | `b{i}_c{k}_cartao` (o 3º) |
| prévia > 16 | "A chamada 'Ainda vem' nº {k+1} está longa ({n} palavras; máx. 16)." | `previa_{k}` |
| frase proibida | "Tire "{frase}" de {onde}: soa como robô." (`onde` = "a primeira frase do vídeo" / "o item #{pos}" / "uma chamada 'Ainda vem'") | o 1º campo que contém a frase |
| nome do nº 1 no gancho/prévia | "A primeira frase (ou uma chamada 'Ainda vem') conta o nome do #1 ({nome}). Prometa sem dizer qual é." | `gancho` (ou `previa_{k}` se só lá) |
| sem títulos | "Falta o título do vídeo no YouTube." | `yt_titulo_0` |
| título > 60 | "O título {k+1} do YouTube tem {n} letras (máx. 60)." | `yt_titulo_{k}` |
| sem palavras da miniatura | "Faltam as palavras da miniatura." | `mini_a` (ou `mini_b`) |

---

## Passos

### YP0 (P) Esqueleto das rotas novas
1. `app/routes.ts`: depois das rotas de `videos/longos`, acrescentar `route("videos/youtube",
   "routes/admin/videos-youtube.tsx", { id: "admin-videos-youtube" })`, `route("videos/youtube/novo",
   "routes/admin/videos-youtube-novo.tsx", { id: "admin-videos-youtube-novo" })` e `route("videos/youtube/:id",
   "routes/admin/videos-youtube-video.tsx", { id: "admin-videos-youtube-video" })`.
2. Os 3 arquivos com `meta` (`adminMeta("Vídeos do YouTube")`), `loader` com `requireAdmin` + `hasDatabase`, um
   `ErrorBoundary` igual ao da antiga e um componente que só mostra o `PageTitle`. 1ª linha `// NÚCLEO (copiar igual …)`.
3. Na página antiga, logo abaixo do `PageTitle`: `Notice` "Tela nova em teste: <Link>abrir em Vídeos do YouTube</Link>".
**Pronto quando:** `npm run typecheck` e `npm run build` passam; as 3 URLs abrem logado; a antiga continua igual.

### YP1 (M) Funções puras `app/video/longo/painel-longo.ts` + teste
Sem `node:*` e sem `*.server`. Funções:
- `passoDoLongo(l): 2 | 3 | 4` e `situacaoDoLongo(l, agora: { dia, hora }, cal): { passo, selo, tom: "acc" | "warn" |
  "neutro", frase, prazo?: { texto: string; faltaH: number }, acao: { rotulo, href }, ordem: number }` (tabela
  "Situação do vídeo"; prazo = `proximoDia(diaBR(created_at), cal.resumo.prazoDia)` às `prazoHora`, só Resumo
  `origin='auto'`; erro de prazo reconhecido por igualdade com `AVISO_PRAZO` — importar a constante para um arquivo
  puro, ex. mover `AVISO_PRAZO` para `calendario.ts` e reexportar em `calendario.server.ts`).
- `problemasDoRoteiro(r): { texto: string; campo: string }[]` (tabela acima).
- `etapasDaMontagem(l): { etapas: { nome, estado: "feita" | "atual" | "futura" }[]; partes: { nome, estado }[]; pct }`
  com a ordem das partes igual a `ordemPartes` de `scripts/video/horizontal.ts` (reescrever as 8 linhas aqui; não
  importar de `scripts/`).
- `segundosDaFala(palavras) = Math.round(palavras / 2.5)`; `faixaEmSegundos(tipo)`; `estimativaLongo(tipo, n)` → `{
  segundos, creditos }` (Resumo: 12 + 4 + n × 40 + prévias × 3 + 6 + 12 s; ~610 caracteres por item + 430 fixos;
  Lista: n × 30 s e ~490 por item).
- `idDoYoutube(texto)` → 11 caracteres de `youtu.be/ID`, `watch?v=ID`, `/shorts/ID`, `/live/ID`,
  `studio.youtube.com/video/ID/…`, ou o próprio ID; senão `null`.
Teste `scripts/video/testes/painel-longo.teste.ts` (molde dos outros: `npx tsx --tsconfig tsconfig.json …`, termina com
"ok"): (a) para `fixtures/resumo-exemplo.json`, `lista-exemplo.json` e 6 versões estragadas de propósito (bloco longo,
gancho com o nome do #1, "neste vídeo", título de 70, 3 cartões, prévia longa), `problemasDoRoteiro(r).length ===
validarRoteiroLongo(r).length` e todo `campo` é um nome que o formulário tem; (b) `etapasDaMontagem` com `progress`
"g:2:Gerando a narração", "g:40:Parte 4 de 9", "g:90:Juntando…"; (c) ordem das partes = `ordemPartes` (o teste pode
importar de `scripts/`); (d) situação de cada linha da tabela, com relógio fixo; (e) `idDoYoutube` com 6 formatos.
**Pronto quando:** o teste imprime "ok" e `npm run typecheck` passa.

### YP2 (P) Acréscimos no servidor (seção "O que muda no servidor")
Os 4 itens, na ordem. Depois rodar os testes que já existem: `editor-longo.teste.ts`, `selecao.teste.ts`,
`calendario.teste.ts`, `lista.teste.ts`.
**Pronto quando:** testes antigos "ok", `typecheck` e `build` passam; a página antiga cria Resumo e salva como antes
(nada do comportamento padrão mudou).

### YP3 (M) Componentes `app/components/youtube-painel.tsx`
Os 12 componentes da seção "Componentes", exportados; `Copiar` sai da página antiga e passa a ser importado de cá (a
antiga importa daqui). Sem lógica de servidor.
**Pronto quando:** `typecheck`; a prévia do YP12 (pode ser feita já com um cenário só de componentes) mostra os passos
nos 3 estados, os selos, o medidor com 6/7 e 3/7, o checklist com 2 itens feitos.

### YP4 (M) Tela A, Início
Loader e estrutura da Tela A; polling de 5 s se algum estiver escrevendo/na fila/montando (como a antiga).
**Pronto quando:** em 375 e 1440 px bate com o wireframe; com os dados de mentira do YP12 aparecem os 4 cenários (vazio,
rascunho com prazo, pronto a publicar, publicado em "Já feitos"); só 1 botão verde na tela.

### YP5 (M) Tela B, Passo 1 do Resumo
Loader, action `criar_resumo` (com `substitui`), lista com reservas, limite de 7, barra do pé, estados vazio/erro/carregando.
**Pronto quando:** no ar (ou com banco local), marcar 5 notícias e criar abre o vídeo novo no Passo 2 "escrevendo" com
as 5 matérias certas na ordem do ranking; 8ª marca recusada; menos de 3 desabilita o botão.

### YP6 (M) Tela B, Passo 1 da Lista
Rádios dos artigos por `?post=`, prévia dos itens com `previaDaLista`, `criar_lista`.
**Pronto quando:** trocar de artigo atualiza os itens e o medidor; criar abre o Passo 2 com os mesmos itens mostrados.

### YP7 (G) Tela C, Passo 2: ordem, itens e avançado
Cabeçalho, `FaixaSituacao`, "Ordem do vídeo" com ↑/↓, cards dos itens (título, fato/rumor, o que a voz fala com
`MedidorFala`, `<details>` avançado com todos os campos), estados escrevendo / não saiu.
**Pronto quando:** salvar um roteiro sem mexer em nada grava um `script` **idêntico** ao anterior (comparar o JSON antes/
depois no banco ou num teste com `aplicarFormulario` sobre o `FormData` renderizado); todos os nomes de campo da seção "O
que NÃO muda" estão no formulário.

### YP8 (G) Tela C: falta corrigir ao vivo, salvar sem perder, aprovar, abertura/final, miniatura e título, outras ações
`ListaProblemas` ao vivo com "Ir até lá" (abre o `<details>` e foca), action `salvar` sem exigir, `aprovar` devolvendo
`{ problemas }`, seção Abertura e final, Miniatura e título (destaque por toque), coluna lateral, Outras ações, `BarraPe`.
**Pronto quando:** (1) deixar um item com 150 palavras e clicar "Aprovar": a tela não recarrega o texto antigo, mostra
"Falta corrigir 1" e o link leva ao campo com foco; (2) corrigir faz o problema sumir sem salvar; (3) "Salvar rascunho"
com problema grava (recarregar a página mantém o texto); (4) aprovar sem problemas leva ao Passo 3.

### YP9 (M) Tela D, Passo 3
Card de andamento, etapas com nomes, chips das partes, cancelar/tirar da fila com `confirm`, falha com "Tentar de novo".
**Pronto quando:** aprovar um Resumo de 3 itens mostra as etapas avançando (polling) com os nomes das partes; cancelar
volta na hora para o Passo 2 com "MONTAGEM CANCELADA" e o roteiro intacto.

### YP10 (G) Tela E, Passo 4
Player, checklist de 7 itens (`localStorage` + "Marcar como publicado" no banco), vídeos curtos com datas, refazer
miniaturas.
**Pronto quando:** copiar/baixar marca o item; recarregar mantém as marcas; "Marcar como publicado" com um link
`https://youtu.be/XXXXXXXXXXX` grava `youtube_id` e o vídeo vai para "Já feitos" no Início com "Ver no YouTube ↗";
"desfazer" volta.

### YP11 (P) Estados de borda e acessibilidade
Conferir cada linha da tabela "Situação do vídeo" na tela; foco visível em tudo (o `:focus-visible` global já dá o
contorno verde); `aria-current` nos passos; rótulos acessíveis nos textareas sem rótulo visível; alvos de 44 px; ordem de
tabulação = ordem visual; nenhum texto `text-muted` menor que 11 px.
**Pronto quando:** navegar só com o teclado do Início até "Aprovar e montar" funciona; Lighthouse (aba Acessibilidade)
da Tela C ≥ 95 em 375 px.

### YP12 (P) Prévia sem banco `scripts/video/previa-youtube.tsx`
Molde de `scripts/video/previa-longos.tsx`: renderiza as 3 rotas novas com `createRoutesStub` e dados de mentira, cenários
`inicio-vazio`, `inicio-cheio`, `novo-resumo`, `novo-lista`, `conferir`, `conferir-problemas`, `escrevendo`, `montando`,
`montagem-falhou`, `pronto`, `publicado`; grava um HTML por cenário. Capturas em 375 e 1440 px em
`docs/screenshots/youtube-*.png` (a pasta já existe).
**Pronto quando:** as 22 capturas existem e batem com os wireframes; mandar ao dono para aprovar (ver Pendências).

### YP13 (P) Migração depois da aprovação do dono
1. `videos-longos.tsx` vira só um `loader` que redireciona: `/admin/videos/longos` → `/admin/videos/youtube`,
   `/admin/videos/longos/:id` → `/admin/videos/youtube/:id` (status 302, mantendo `?ok=`/`?erro=`).
2. `videos.tsx`: a aba vira "YouTube" → `/admin/videos/youtube`; o texto da Configuração (linha ~1078) idem.
3. Uma semana depois, apagar o redirecionamento e as 2 rotas de `routes.ts`; `previa-longos.tsx` apagado.
4. Docs: `video-horizontal.md` (VH8 aponta para cá), `admin.md`, `modulo-video.md` (arquivos do módulo), `README.md`.
**Pronto quando:** links antigos abrem a tela nova; `build` passa; commit + push.

## Riscos e cuidados

- **Nomes dos campos do formulário:** `aplicarFormulario` mantém o que não vem no `FormData` e apaga o que vem vazio.
  Campo esquecido não quebra, mas campo renderizado com nome errado apaga dado (ex.: `b0_c1_visual=""` apaga o visual).
  Por isso o critério do YP7 (salvar sem mexer = JSON idêntico). Os campos avançados ficam **sempre** no DOM, dentro do
  `<details>`.
- **Chaves dos cards:** manter `key` estável (`${b.postId}-${b.materia ?? b.titulo_curto}`, como hoje) para o texto
  digitado não se perder quando a action devolve dados sem redirect.
- **Polling de 5 s + texto sendo digitado:** a revalidação só roda em `aprovado`/`gerando`/escrevendo, nunca no Passo 2
  editável (o roteiro escrito por cima apagaria o que o dono digita). Conferir.
- **Loader do Passo 1 lento:** `noticiasDaSemana(…, 12)` lê até 48 matérias e consulta a Steam por nome; `artigosParaLista`
  tem orçamento de 12 s. Mostrar o estado "Buscando…" no clique (YP4) e nunca chamar isso no Início.
- **Seleção muda entre a prévia e o criar** (visitas sobem): `criarLongo` com `postIds` valida contra as 12 do momento e
  devolve erro claro; a tela mantém as marcas.
- **Resumo manual + automático na mesma semana:** o calendário só barra Resumo do **mesmo período**; um Resumo manual na
  sexta não impede o de sábado. No Passo 1 do Resumo, se já existir Resumo não descartado criado nos últimos 3 dias,
  mostrar `Notice tone="warn"` "Já existe o {Resumo #3} desta semana. Quer mesmo outro?" com link para ele.
- **Edição pula número ao excluir/refazer** (já acontece hoje: `MAX(edicao)` conta os descartados e a chave única impede
  reusar). "Trocar as notícias" gera #4 no lugar de #3. Aceitável; anotar em `video-horizontal.md`.
- **`localStorage` do checklist** é por aparelho/navegador (Decisão 2). O "publicado" (o que importa) fica no banco.
- **Imagens da Steam no painel:** `header.jpg` vem direto do CDN da Steam (como as candidatas de arte já vêm); se o CDN
  falhar, a `Capinha` mostra o quadro vazio (`onError`).
- **React Router:** loaders/actions nas rotas novas usam o caminho da rota (os cliques internos pedem `.data`);
  `npm run build` antes de todo push; nada de `*.server.ts` importado em componente (os tipos de `Longo` são `import type`).
- **Duas telas ao mesmo tempo (YP0–YP12):** as duas mexem no mesmo banco; tudo o que uma faz a outra enxerga. Não há
  conflito, mas o dono deve usar uma só por vídeo.

## Como verificar

1. `npx tsx --tsconfig tsconfig.json scripts/video/testes/painel-longo.teste.ts` → "ok"; os testes de `editor-longo`,
   `selecao`, `calendario`, `lista` → "ok" (rodar de `C:\` maiúsculo).
2. `npm run typecheck` e `npm run build`.
3. `npx tsx --tsconfig tsconfig.json scripts/video/previa-youtube.tsx <pasta>` (depois do build) e conferir os 11
   cenários em 375 e 1440 px contra os wireframes: um só botão verde por tela; passos e frase da situação sempre
   visíveis; nenhum termo da coluna "Termos (substituições)" aparece fora do avançado; nada estoura a largura em 375 px
   (sem rolagem horizontal).
4. No ar, ciclo completo com um Resumo de 3 notícias: Início → Escolher → Conferir (estragar e corrigir 1 item) → Aprovar
   → Montar (cancelar uma vez e aprovar de novo) → Publicar (checklist, marcar publicado com link) → aparece em "Já feitos".
5. Uma Lista: Escolher o artigo → itens com selos → criar → Conferir mostra "Item mais forte" só na lista sem ranking.

## Decisões que dependem do dono (cada uma com recomendação; sem resposta, segue a recomendação)

1. **Rota:** tela nova em `/admin/videos/youtube`, a antiga fica até você aprovar e depois redireciona (**recomendado**),
   ou trocar direto no lugar da antiga (mais rápido, sem comparar).
2. **Marcas do checklist "Publicar":** no navegador (sem migration; se trocar de aparelho, as marcas 1–6 não vão junto) e só
   "Publicado" no banco (**recomendado**), ou tudo no banco (migration 027 com uma coluna nova).
3. **Trocar notícia:** agora, escolher as notícias antes de criar (marcar/desmarcar e reservas) e "Trocar as notícias" no
   rascunho, que recomeça o roteiro (**recomendado**); depois, se fizer falta, "trocar só este item" refazendo só ele
   pelo Gemini (passo extra de tamanho M, lógica nova no servidor).
4. **Salvar rascunho com coisas a corrigir:** permitir (**recomendado**; nada do que você digitou se perde) e só o
   "Aprovar" exigir tudo certo, como hoje.
5. **"É fato ou rumor?" à vista** em cada item (**recomendado**: é uma decisão editorial que aparece no vídeo) ou dentro
   do avançado.
6. **Nome no menu:** "YouTube" na aba de Vídeos e "Vídeos do YouTube" no título (**recomendado**) ou manter "Longos".

## Ordem de implementação (resumo)

YP0 esqueleto → YP1 funções puras + teste → YP2 acréscimos no servidor → YP3 componentes → YP4 Início → YP5 Escolher
(Resumo) → YP6 Escolher (Lista) → YP7 Conferir (itens) → YP8 Conferir (correções, aprovar, miniatura) → YP9 Montar →
YP10 Publicar → YP11 bordas e acessibilidade → YP12 prévia e capturas → **dono aprova** → YP13 migração. Commit + push ao
fim de cada passo (com `npm run build` antes). Se o tempo for curto, a ordem mínima útil é YP0–YP4 + YP7–YP10 (o Passo 1
pode continuar sendo o da tela antiga por um tempo).
