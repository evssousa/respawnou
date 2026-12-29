# Matérias patrocinadas (plano dos 4 sites, piloto no Respawnou)

Plano de 2026-11-28, escrito pelo `planejador` a partir de [patrocinado-decisoes.md](patrocinado-decisoes.md) (decisões do
dono de 2026-11-27, que valem acima de qualquer coisa daqui). Executor: Sonnet, na ordem dos passos. Módulo copiável:
`app/patrocinado/` (mesmo padrão de `app/visitas/` e `app/analytics/`).

## Objetivo

Cobrar pelas matérias que chegam por e-mail pedindo publicação: o cliente envia o conteúdo por um link pessoal, o dono
aprova no `/admin`, o cliente paga (Pix ou cartão, Mercado Pago Checkout Pro) e a matéria entra no ar sozinha, marcada como
"Publicidade", e sai do ar sozinha quando vence. Primeiro no Respawnou, depois animeprofile → vibecoin → criasite.

## Contexto

- Hoje não existe nada: `/anuncie` (`app/routes/advertise.tsx`) só lista o "FORMATO 02 Patrocinado" e manda e-mail.
  `/politica-editorial#patrocinio` (`app/routes/editorial.tsx`) já promete o selo "patrocinado" no topo.
- **O Respawnou não envia e-mail.** O animeprofile já envia (SMTP da caixa `contato@` da Hostinger, `nodemailer`,
  `animeprofile/app/server/mail.server.ts`). Por isso os e-mails automáticos ficam na **etapa 2**; na etapa 1 o painel
  mostra o texto pronto com um botão "Copiar" e o cliente acompanha tudo pelo próprio link (que mostra a situação).
- **Mercado Pago:** o animeprofile usa as variáveis `MERCADO_PAGO_ACCESS_TOKEN` e `MERCADO_PAGO_WEBHOOK_SECRET` (mesmos nomes
  aqui) e já tinha um webhook (`animeprofile/app/routes/api.mp-webhook.ts`, só guarda). O `animeprofile-old` conferia o
  pagamento direto na API (`GET /v1/payments/:id`) em vez de confiar no aviso: mesma regra aqui.
- **A mesma conta Mercado Pago (CPF, já criada) recebe dos 4 sites.** Por isso: nome na fatura enviado por site em cada
  cobrança (`statement_descriptor`), nome neutro de reserva na conta (**REDE KEST**, decidido pelo dono em 2026-11-28),
  `external_reference` com prefixo do site (`rsp-<id>`) e um endereço de aviso (webhook) por site; cada site só processa
  os próprios pagamentos e a receita fica separada por site (cada um no próprio banco).
- Banco: última migration é a `017_video_melhorias.sql`; a nova é a **018**. O `server-app.js` aplica as pendentes a cada
  início do app (deploy na VPS/Coolify, `deploy-vps.md`). Migration nova: o executor aplica e confere sozinho (permissão do
  dono de 2026-11-28), conferindo no log do Coolify a linha `[migrate] 1 aplicada(s): 018_patrocinado`.
- Visibilidade das matérias: tudo passa pela constante `PUBLISHED` de `app/lib/repo/mysql.server.ts` (linha ~162). O
  vencimento entra **nessa condição SQL**: no instante em que vence, a matéria some da página, das listas e do sitemap,
  mesmo se a tarefa agendada falhar. Essa é a garantia de "link pago vencido nunca fica no ar".
- Tarefas agendadas: o `coletar` roda a cada 30 min (Coolify, `0,30 * * * *`). A varredura do patrocinado roda junto.

## Regras que o código precisa garantir (não negociáveis, do dono)

1. O cliente **nunca paga antes da aprovação**: o botão de pagamento só existe com `status = 'aguardando_pagamento'`, e
   só o dono, no `/admin`, leva o pedido a esse estado.
2. **Link vencido nunca fica no ar:** condição SQL de vencimento + varredura que arquiva + sitemap que usa a mesma condição.
3. Selo **"Publicidade"** no topo da matéria, nos cards e no fim do texto; **todos** os links externos da matéria com
   `rel="sponsored noopener"`.
4. Patrocínio nunca vai para `reviews`, não compra nota, consenso ou lugar em lista (escrito nos termos).
5. Página do link: `noindex`, fora do menu, do sitemap e do `robots.txt` (Disallow).
6. Sem relatório de visitas para o cliente. Mínimo de contato.

---

## Fluxo e estados do pedido

```
[dono cria no /admin] → aguardando_envio ──(cliente envia)──→ em_analise ──(aprovar)──→ aguardando_pagamento
                             │ 7 dias sem envio                  │  ├─(pedir ajuste)→ ajuste ──(cliente reenvia)→ em_analise
                             ↓                                   │  └─(recusar)→ recusado
                          expirado ←──── pagamento não feito em 7 dias ─────────────┘
aguardando_pagamento ──(Mercado Pago aprovou)──→ pago (agendada) ──(chega a data)──→ no_ar ──(venceu)──→ encerrado
                                               └─ ou direto no_ar se "publicar assim que pagar"
qualquer estado antes de pago ──(dono)──→ cancelado · no_ar ──(estorno/contestação)──→ encerrado + alerta
```

| Estado (`status`) | O cliente vê no link | O dono vê no painel |
|---|---|---|
| `aguardando_envio` | Formulário | "Esperando o cliente" + prazo do link |
| `em_analise` | "Recebemos. Resposta em até 2 dias úteis." (só leitura) | Conteúdo, checagem, rascunho, ações |
| `ajuste` | Formulário preenchido + motivos do ajuste no topo | "Esperando o ajuste" |
| `aguardando_pagamento` | Botão "Pagar R$ X" (Mercado Pago) + prazo | Link de pagamento, "Conferir pagamento" |
| `pago` | "Pagamento confirmado. Publica em DD/MM às HH:MM." | Agendada |
| `no_ar` | "No ar até DD/MM/AAAA" + link da matéria | Matéria, vencimento, "Tirar do ar" |
| `encerrado` | "Esta publicação terminou em DD/MM/AAAA." | Histórico |
| `recusado` | Motivos + "Nada foi cobrado." | Histórico |
| `expirado` | "Este link expirou. Responda o e-mail para pedir outro." | "Reabrir pedido" (escolhe os dias; 2026-12-29: também estende prazo antes de vencer e aceita pagamento por fora do Mercado Pago) |
| `cancelado` | "Este pedido foi cancelado." | Histórico |

Prazos: o link aceita envio por **7 dias** a partir da criação (e de novo 7 dias a partir de cada pedido de ajuste). A
cobrança do Mercado Pago vale **7 dias** a partir da aprovação. Depois de `encerrado/recusado/cancelado/expirado`, o link
continua mostrando só a situação por 90 dias e então responde 404.

## Pacotes e preços (etapa 1: constantes em `app/patrocinado/config.ts`; etapa 2: configuráveis no painel)

| Pacote | Preço | Palavras | Imagens | Links |
|---|---|---|---|---|
| `pequena` Matéria pequena | R$ 49,90 | 150 a 400 | exatamente 1 (vira a capa) | até 1 |
| `maior` Matéria maior | R$ 89,90 | 300 a 1.000 | 1 a 4 (a 1ª vira a capa) | até 3 |

Tempo no ar: `6m` incluído · `12m` + R$ 19,90 · `perm` (permanente) + R$ 39,90. Os mínimos de palavras (150/300) e a
imagem obrigatória são propostas deste plano (os limites estavam como "confirmar no plano"); ver pergunta 3.
Valores sempre em **centavos** no código e no banco (`4990`, `8990`, `1990`, `3990`).

---

> **Limites de palavras (dono, 2026-11-28):** pequena 150 a **600**, maior 300 a **3.000** (eram 400 e 1.000).

# ETAPA 1 — MVP para faturar (alvo: 1 a 2 dias de código)

> **PT14 feito (2026-11-28):** pagamento real de R$ 1 por Pix, matéria publicada; guia de instalação em `app/patrocinado/README.md`.
>
> **Andamento (2026-11-28):** PT1 a PT13 e PT15 feitos no código (`npx tsc` limpo, teste `patrocinado.teste.ts` ok,
> `npm run build` ok). Diferenças do plano: imagens e endereços em `app/patrocinado/enderecos.ts` (servem no navegador) e
> `referencia.ts` (prefixo `rsp-<id>`); coluna extra `sponsored_orders.closed_at` (base dos 90 dias do link e da limpeza);
> sem banco local, o teste ponta a ponta (PT14) é feito em produção depois do deploy, com o pagamento real de R$ 1 quando o
> dono cadastrar as credenciais.

O que fica manual nesta etapa (sem quebrar as regras do dono):
- **E-mails:** o painel mostra o texto pronto de cada situação com botão "Copiar"; o dono cola na resposta do e-mail. O
  cliente acompanha tudo pelo mesmo link. O recibo é o comprovante que o próprio Mercado Pago envia ao pagador.
- **Pré-checagem:** só regras fixas no código (tamanho, links, imagens, palavras da lista de recusa, link que não é
  https). Gemini e "texto copiado" ficam na etapa 2.
- **Preços:** constantes no código. Valor combinado diferente (desconto, teste de R$ 1) entra pelo campo "Valor combinado"
  no Aprovar.
- **Aviso de 15 dias / prorrogação:** etapa 2. Na etapa 1 a matéria simplesmente vence e sai do ar.

### PT1. Migration `db/migrations/018_patrocinado.sql`

```sql
-- 018: matérias patrocinadas (docs/patrocinado.md, módulo app/patrocinado).
SET NAMES utf8mb4;

-- Matéria patrocinada = posts.sponsor_order_id preenchido. Vencimento na própria linha: a condição de "publicada"
-- passa a exigir sponsored_until NULL (permanente/não patrocinada) ou no futuro.
ALTER TABLE posts
  ADD COLUMN sponsor_order_id INT UNSIGNED NULL AFTER origin,
  ADD COLUMN sponsor_name     VARCHAR(120) NULL AFTER sponsor_order_id,   -- nome no selo "Publicidade · <nome>"
  ADD COLUMN sponsored_until  DATETIME     NULL AFTER sponsor_name,       -- UTC; NULL = permanente
  ADD KEY ix_posts_sponsor (sponsor_order_id);

CREATE TABLE IF NOT EXISTS sponsored_orders (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  token              CHAR(43)     NOT NULL,                                -- 32 bytes aleatórios em base64url
  status             ENUM('aguardando_envio','em_analise','ajuste','aguardando_pagamento','pago','no_ar',
                          'encerrado','recusado','expirado','cancelado') NOT NULL DEFAULT 'aguardando_envio',
  contact_name       VARCHAR(120) NULL,                                    -- quem escreveu o e-mail (interno)
  contact_email      VARCHAR(190) NOT NULL,
  admin_note         VARCHAR(1000) NULL,                                   -- observação interna do dono
  advertiser         VARCHAR(120) NULL,                                    -- nome que aparece no selo
  package            ENUM('pequena','maior') NULL,
  duration           ENUM('6m','12m','perm') NULL,
  publish_at         DATETIME     NULL,                                    -- UTC; NULL = assim que pagar
  title              VARCHAR(200) NULL,
  body_text          MEDIUMTEXT   NULL,                                    -- texto como o cliente enviou
  links              JSON         NULL,                                    -- [{"url":"https://...","label":"..."}]
  images             JSON         NULL,                                    -- [{"file":"_pedidos/12/a1b2.webp","w":1600,"h":900,"caption":"","credit":""}]
  rights_ok          TINYINT(1)   NOT NULL DEFAULT 0,                      -- declarou direito de uso das imagens
  terms_at           DATETIME     NULL,                                    -- aceite dos termos (UTC)
  submissions        TINYINT UNSIGNED NOT NULL DEFAULT 0,
  submitted_at       DATETIME     NULL,
  check_result       JSON         NULL,                                    -- [{"level":"ok|alerta|bloqueio","code":"...","msg":"..."}]
  decision_reasons   JSON         NULL,                                    -- códigos dos motivos prontos
  decision_note      VARCHAR(1000) NULL,
  decided_at         DATETIME     NULL,
  price_cents        INT UNSIGNED NULL,                                    -- valor cobrado (fixado na aprovação)
  mp_preference_id   VARCHAR(80)  NULL,
  mp_init_point      VARCHAR(600) NULL,                                    -- endereço do Checkout Pro
  mp_pref_expires_at DATETIME     NULL,
  mp_payment_id      VARCHAR(40)  NULL,
  mp_status          VARCHAR(30)  NULL,
  paid_cents         INT UNSIGNED NULL,
  fee_cents          INT UNSIGNED NULL,                                    -- tarifa do Mercado Pago (receita líquida = paid - fee)
  paid_at            DATETIME     NULL,
  post_id            INT UNSIGNED NULL,
  live_until         DATETIME     NULL,                                    -- cópia de posts.sponsored_until
  link_expires_at    DATETIME     NOT NULL,
  created_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_sponsored_token (token),
  UNIQUE KEY uq_sponsored_payment (mp_payment_id),
  KEY ix_sponsored_status (status, updated_at),
  CONSTRAINT fk_sponsored_post FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Histórico de cada pedido (linha do tempo no painel e auditoria dos avisos do Mercado Pago).
CREATE TABLE IF NOT EXISTS sponsored_events (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_id   INT UNSIGNED NULL,                                            -- NULL = aviso que não achou pedido
  kind       VARCHAR(40)  NOT NULL,                                        -- criado|enviado|ajuste|aprovado|recusado|mp_aviso|pago|publicado|vencido|estorno|erro...
  detail     JSON         NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_sponsored_events_order (order_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO schema_migrations (version) VALUES ('018_patrocinado');
```

Datas sempre gravadas com `UTC_TIMESTAMP()` (o pool usa `timezone: "Z"`). Atualizar a tabela em `docs/banco-de-dados.md`.
Verificar: `npm run db:migrate` local aplica sem erro; `DESCRIBE posts` mostra as 3 colunas.

### PT2. Módulo `app/patrocinado/` — configuração e tipos

Criar a pasta com esta divisão (núcleo = igual nos 4 sites; **[SITE]** = muda em cada site):

| Arquivo | O que tem |
|---|---|
| `config.ts` **[SITE]** | `PREFIXO = "rsp"`, `MARCA_FATURA = "RESPAWNOU"` (≤ 13 caracteres, maiúsculas, sem acento/espaço), `REDE = "REDE KEST"`, `SECAO_DESTINO = "artigos"`, `TAG = "Publicidade"`, `AUTOR = "Publicidade"`, `PACOTES`, `DURACOES`, `LISTA_RECUSA` (palavras), `MOTIVOS_AJUSTE`, `MOTIVOS_RECUSA`, `PRAZO_LINK_DIAS = 7`, `PRAZO_PAGAMENTO_DIAS = 7`, `RESPOSTA_DIAS_UTEIS = 2`, rotas (`/pedido-patrocinado`, `/conteudo-patrocinado`, `/api/patrocinado/mp`) |
| `tipos.ts` | `Pedido`, `Status`, `Pacote`, `Duracao`, `ItemChecagem`, `Motivo` |
| `db.ts` **[SITE]** | reexporta `query`, `exec`, `json`, `iso` de `~/lib/db.server` (adaptador, como `app/visitas/db.ts`) |
| `precos.ts` | `precoCentavos(pacote, duracao)`, `formatarReais(cents)` → "R$ 109,80", `mesesNoAr(duracao)` (6, 12 ou null) |
| `checagem.ts` | regras fixas (PT3) |
| `pedidos.server.ts` | criar, carregar por token/id, salvar envio, decidir, cancelar, reabrir (PT3) |
| `arquivos.server.ts` | imagens privadas do pedido (PT4) |
| `rascunho.server.ts` | monta/atualiza o rascunho da matéria (PT6) |
| `mercadopago.server.ts` | preferência, consulta, assinatura do aviso, busca por referência (PT9) |
| `publicar.server.ts` | `marcarPago`, `retirar`, `varrer` (PT10) |
| `textos.ts` | textos prontos por situação, com `{nome}`, `{link}`, `{valor}`... (PT11) |
| `README.md` | o que o módulo faz e "Instalar em outro site" (copiar da seção final deste plano) |

`MOTIVOS_AJUSTE` (código → texto para o cliente):
`tamanho` "O texto passou do limite de palavras do pacote escolhido." · `curto` "O texto está curto demais para o pacote."
· `links` "Há mais links do que o pacote permite." · `imagem` "A imagem está com baixa qualidade ou sem relação com o texto."
· `direitos` "Precisamos que as imagens sejam suas ou de uso liberado (informe o crédito)." · `promessa` "O texto faz
promessas que não podemos publicar (resultado garantido, ganho fácil, 'o melhor do mundo')." · `portugues` "O texto precisa
de revisão de português." · `link_quebrado` "Um dos links não abre ou não é seguro (https)." · `tema` "O texto precisa falar
de games ou de algo ligado a quem joga." · `titulo` "O título precisa descrever o conteúdo, sem caixa alta ou exagero."

`MOTIVOS_RECUSA`: `apostas` "Apostas, cassino ou jogos de azar." · `cripto` "Criptomoedas ou investimentos com promessa de
ganho." · `remedios` "Remédios, suplementos ou tratamentos de saúde." · `adulto` "Conteúdo adulto." · `noticias` "Divulgação
de outro site de notícias." · `copiado` "Texto já publicado em outro lugar." · `ilegal` "Produto ilegal, pirataria ou
suspeita de golpe." · `review` "Pedido de nota, review ou posição em lista (não vendemos isso)." · `fora` "Assunto fora do
que o site cobre." Todos aceitam uma nota livre opcional do dono.

`LISTA_RECUSA` (palavras, sem acento, comparadas com o texto normalizado de `app/lib/format.ts`): bet, bets, aposta,
apostas, cassino, casino, roleta, slot, tigrinho, blaze, cripto, bitcoin, token, airdrop, renda extra, lucro garantido,
remedio, emagrec, suplemento, viagra, adulto, +18, onlyfans, apk modificado, crack, desbloqueado. No vibecoin a lista de
cripto vira "alerta" em vez de "bloqueio" (ver "Como copiar").

### PT3. Núcleo dos pedidos (`pedidos.server.ts` + `checagem.ts`)

- `criarPedido({ contactEmail, contactName?, adminNote? })`: token = `randomBytes(32).toString("base64url")` (43
  caracteres), `link_expires_at = UTC + 7 dias`, evento `criado`. Retorna `{ id, url }` com
  `absoluteUrl("/pedido-patrocinado/" + token)`.
- `pedidoPorToken(token)`: valida formato `^[A-Za-z0-9_-]{43}$` antes de consultar; devolve `null` se não existe ou se o
  pedido está fechado há mais de 90 dias.
- `salvarEnvio(pedido, form)` (só em `aguardando_envio` e `ajuste`, e só se `link_expires_at > agora`): valida no
  servidor tudo o que o formulário valida (PT5), grava, `submissions + 1`, `submitted_at`, roda `checar()`, grava
  `check_result`, monta o rascunho (PT6), `status = 'em_analise'`, evento `enviado`.
- `checar(pedido)` (puro, testável) devolve itens `{ level, code, msg }`:
  - bloqueio: palavras fora do mínimo/máximo do pacote; mais links que o pacote; imagens fora do pacote; link que não é
    `https://`; palavra da `LISTA_RECUSA` (mostra qual); mais de 2 links para o mesmo domínio.
  - alerta: título com mais de 50% em maiúsculas; mais de 3 "!" no texto; link encurtado (bit.ly, tinyurl, cutt.ly,
    encurtador.com.br); domínio do link com palavra da lista; texto com e-mail ou telefone.
  - ok: um item "Dentro do pacote" quando não há bloqueio.
  O resultado é **só para o dono** (decisão 4 do arquivo de decisões); o formulário do cliente só barra o que o pacote não
  permite (tamanho, quantidade, https), sem citar a lista de recusa.
- `decidir(id, acao, { motivos, nota, valorCentavos?, secao? })`:
  - `aprovar` (só de `em_analise`): fixa `price_cents` (combinado ou tabela), cria a preferência (PT9), grava
    `mp_preference_id`, `mp_init_point`, `mp_pref_expires_at`, `status = 'aguardando_pagamento'`, evento `aprovado`.
    Se a criação da preferência falhar, **não muda o status** e devolve o erro para o painel.
  - `ajuste` (de `em_analise`): exige ≥ 1 motivo; `link_expires_at = agora + 7 dias`; `status = 'ajuste'`.
  - `recusar` (de `em_analise` ou `ajuste`): exige ≥ 1 motivo; `status = 'recusado'`; apaga as imagens privadas e o
    rascunho (PT4/PT6).
- `cancelar(id)` (qualquer estado antes de `pago`); `estender(id, dias, porFora)` (substituiu `reabrir` em 2026-12-29; de `expirado`): volta para `aguardando_envio` se nunca
  enviou, para `ajuste` se já enviou, ou recria a preferência se estava em `aguardando_pagamento`; novo prazo de 7 dias.
- Toda mudança de estado usa `UPDATE ... WHERE id = ? AND status IN (...)` e confere `affectedRows` (evita corrida entre o
  aviso do Mercado Pago, a varredura e o painel).

Verificar: teste `app/patrocinado/patrocinado.teste.ts` (rodar com `npx tsx --tsconfig tsconfig.json`, como o de
analytics) cobrindo `checar()` e `precoCentavos()`: 400 palavras passa na pequena e 401 não; 2 links na pequena = bloqueio;
"cassino" = bloqueio; `http://` = bloqueio; `maior` + `12m` = 10980.

### PT4. Imagens privadas do pedido (`arquivos.server.ts`)

- O cliente não está logado: as imagens dele **não podem** ficar públicas antes da aprovação.
- Gravar em `join(mediaDir(), "_pedidos", String(id))` (dentro do volume persistente `/data/media`), reaproveitando o
  tratamento de `storeUpload`/`storeImage` de `app/lib/robot/media.server.ts`: converter para WebP até 1600 px com `sharp`
  (isso também limpa arquivo malicioso). Se precisar, extrair de `storeImage` uma função que recebe a pasta de destino.
- Aceitar só `image/jpeg`, `image/png`, `image/webp`; até **5 MB** cada; quantidade pelo pacote. Recusar se o `sharp` não
  conseguir ler.
- **`server-app.js`**: antes do `express.static` de `/media`, acrescentar
  `app.use("/media/_pedidos", (_req, res) => res.status(404).end());`.
- Rota de admin `admin/patrocinado/arquivo/:id/:file` (`routes/admin/patrocinado-arquivo.ts`): `requireAdmin`, valida
  `:file` com `^[a-z0-9-]+\.webp$`, devolve o arquivo com `Cache-Control: private, no-store`.
- Na página do cliente, a miniatura das imagens já enviadas usa a rota pública `pedido-patrocinado/:token/imagem/:file`
  (`routes/patrocinado-imagem.ts`), que só responde se o token bate com o pedido dono do arquivo.
- Ao publicar (PT10), as imagens são copiadas para o `/media` normal com `storeUpload(buf, "image/webp", "patrocinado-<slug>")`
  e o rascunho passa a apontar para elas. Ao recusar/cancelar, apagar a pasta do pedido.

### PT5. Página do link do cliente — `/pedido-patrocinado/:token` (`app/routes/patrocinado-pedido.tsx`)

Registrar em `app/routes.ts` (antes do `*`):
`route("pedido-patrocinado/:token", "routes/patrocinado-pedido.tsx")` e
`route("pedido-patrocinado/:token/imagem/:file", "routes/patrocinado-imagem.ts")`.
Usar `params.token` (nunca parsear `request.url`: o loader recebe o endereço com `.data` ao navegar no cliente).

**Cabeçalhos e SEO:** `meta` devolve `{ title: "Seu pedido de publicidade · Respawnou" }` e
`{ name: "robots", content: "noindex, nofollow" }`; o loader responde com `X-Robots-Tag: noindex, nofollow` e
`Cache-Control: private, no-store` (função `headers` igual à de `post.tsx`). Sem `<VisitBeacon>` contando (conferir se o
beacon ignora a rota; se não, acrescentar `/pedido-patrocinado` à lista de caminhos ignorados em `app/visitas/config.ts`)
e acrescentar o caminho à lista "sem GA" de `app/analytics/config.ts`. Sem `<AdSlot>`.

**Loader:** `pedidoPorToken` → 404 (`throw data("Não encontrado", { status: 404 })`) se não existe. Devolve só o que o
cliente pode ver (nunca `check_result`, `admin_note`, `contact_name`).
Se a URL vier de volta do Mercado Pago (`?payment_id=...`), chamar `processarPagamento(payment_id)` (PT9) antes de
montar a página, para mostrar "Pagamento confirmado" na hora.

**Action:** confere `sameOrigin(request)` (de `~/lib/admin/auth.server`) e chama `salvarEnvio`. Erros voltam por
`data({ erros }, { status: 400 })` com os campos preenchidos de volta.

#### Design (tema "Central de Comando", só escuro, igual ao resto do site)

**Direção visual:** um "terminal de envio" sóbrio: a mesma linguagem das páginas institucionais (`StaticPage`), com
cantos chanfrados (`.ch`/`.chs`), rótulos em mono com `>` e verde-limão só onde há ação ou seleção. Nada de banner
publicitário, gradiente ou ilustração. Clima: formulário de confiança, claro sobre preço e regras. O olho vê **primeiro**
o título e a régua de etapas, **depois** os campos e o total, **por último** as perguntas frequentes.

**Tokens (de `app/app.css`, não criar novos):** fundo `ink #060807`; cartões `ink-2 #0c110c`; destaque de cartão
selecionado/hover `ink-3 #111611`; texto principal `paper #eef3ea`; texto corrido `body #b4bfb0`; apoio `muted #8a9787`;
bordas `line #1c241a` e `line-soft #243022`; ação/seleção `acc #c8ff2e`; erro/alerta `warn #ffb020`. Fontes: títulos
`font-display` (Anton, maiúsculas), rótulos `font-mono` (JetBrains Mono, `text-xs font-bold uppercase`), texto `font-sans`
(Inter, 15–16 px). Raio: nenhum (os cantos são os chanfros `.ch` 18 px nos blocos grandes e `.chs` 8 px nos botões/opções).
Sombras: nenhuma. Espaçamento: blocos com `gap-10` entre seções, `gap-5` dentro de um bloco, `p-5 sm:p-6` nos cartões.

**Estrutura (de cima para baixo), `<main id="conteudo" className="mx-auto flex max-w-[1180px] flex-col gap-10 px-4 pt-8 pb-16 sm:px-6">`:**

1. **Cabeçalho:** kicker mono `text-acc` "> PEDIDO DE PUBLICIDADE · #12"; `h1` `font-display text-5xl sm:text-7xl uppercase
   leading-[0.9]` "Sua matéria no <span text-acc>Respawnou</span>"; linha fina `text-lg text-body max-w-2xl`: "Envie o texto,
   as imagens e os links. A gente revisa e, se aprovar, você paga e a matéria entra no ar marcada como publicidade."
   Abaixo, mono `text-xs text-muted`: "LINK PESSOAL · VÁLIDO ATÉ 05/12 ÀS 14:00 · NÃO COMPARTILHE".
2. **Régua de etapas** (`<ol>` em `grid grid-cols-4 gap-1`): "1 ENVIO", "2 ANÁLISE", "3 PAGAMENTO", "4 NO AR". Cada item
   `chs px-3 py-2 font-mono text-[10px] sm:text-xs font-bold uppercase`: concluído `bg-acc text-ink` com "✓" antes;
   atual `border border-acc text-acc` com `aria-current="step"`; futuro `border border-line text-muted`. Em `ajuste`, o
   item 1 fica atual e mostra "1 AJUSTE". Em `recusado/expirado/cancelado`, a régua some.
3. **Faixa de situação** (só quando não for formulário em branco): `Notice` do admin não serve (é do painel); fazer
   `div.ch border-l-4 bg-ink-2 px-5 py-4`: borda `acc` em situações boas (análise, pago, no ar), `warn` em ajuste,
   recusa e expirado. Título mono `text-xs font-bold` + frase `text-[15px] text-paper`. Em `ajuste`, lista dos motivos
   (`ul` com "▲" em `text-warn`) e a nota do dono, se houver.
4. **Corpo em 2 colunas no PC** (`grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]`): formulário à esquerda, resumo à
   direita (`lg:sticky lg:top-[92px] self-start`). No celular (até 1023 px) uma coluna: formulário, depois o resumo,
   depois o botão de envio dentro do resumo.
5. **Perguntas frequentes** (largura `max-w-[720px]`), título `SectionTitle` de `~/components/ui` com
   `code="> DÚVIDAS"` e texto "Perguntas frequentes".

**Formulário** (`<Form method="post" encType="multipart/form-data">`), em grupos `fieldset.ch bg-ink-2 p-5 sm:p-6 flex flex-col gap-5`
com `legend` mono `text-xs font-bold text-acc` "> 01 · QUEM ANUNCIA", "> 02 · O PACOTE", "> 03 · A MATÉRIA",
"> 04 · IMAGENS", "> 05 · LINKS", "> 06 · QUANDO PUBLICAR":

- 01: "Nome da marca, produto ou pessoa (aparece no selo)" (obrigatório, 2–80 caracteres); "E-mail para avisos"
  (preenchido com o do pedido, editável).
- 02: **Cartões de pacote** (`role="radiogroup"`, dois `label.chs` lado a lado em `sm:grid-cols-2`, input `radio` visualmente
  escondido com `sr-only`): normal `border border-line-soft bg-ink p-4`; hover `border-acc/60`; selecionado
  `border-acc bg-ink-3` com um quadrado `■` `text-acc` no canto; foco do teclado `outline 2px acc` por dentro (o `.chs`
  já trata `:focus-visible`, usar `has-[:focus-visible]:outline`). Conteúdo: nome mono `text-xs font-bold uppercase`,
  preço `font-display text-4xl text-paper`, limites em `ul` mono `text-[11px] text-muted` ("150 A 400 PALAVRAS",
  "1 IMAGEM", "1 LINK"). Abaixo, **tempo no ar** com 3 opções no mesmo estilo, menores (`grid-cols-3`, preço
  `text-xl`): "6 MESES · INCLUÍDO", "12 MESES · + R$ 19,90", "PERMANENTE · + R$ 39,90".
- 03: "Título" (input, contador "42 / 90"); "Texto" (`textarea` de 14 linhas, `font-sans text-[15px] leading-relaxed`),
  com dica "Parágrafos separados por uma linha em branco. Não cole HTML." e **contador de palavras** à direita do rótulo
  em mono: "312 / 400 PALAVRAS" em `text-acc` dentro da faixa, `text-warn` fora ("ABAIXO DO MÍNIMO (150)" /
  "ACIMA DO LIMITE"). O contador muda quando o pacote muda.
- 04: área de envio `label.chs flex min-h-36 flex-col items-center justify-center gap-2 border border-dashed
  border-line-soft bg-ink p-6 text-center hover:border-acc` com mono "ESCOLHER IMAGENS" e `text-xs text-muted`
  "JPG, PNG OU WEBP · ATÉ 5 MB CADA · ATÉ 4 (MATÉRIA MAIOR) OU 1 (PEQUENA) · A 1ª VIRA A CAPA". Input `type="file"
  name="imagens" multiple accept="image/jpeg,image/png,image/webp"`. Prévias em `grid grid-cols-2 sm:grid-cols-4 gap-3`
  (`URL.createObjectURL`), cada uma `aspect-video object-cover` com selo "CAPA" (`bg-acc text-ink font-mono text-[10px]
  px-2`) na primeira e, embaixo, input "Crédito da imagem (ex.: Divulgação/Marca)". Imagens já enviadas (em ajuste)
  aparecem no mesmo grid com caixa "Manter" marcada. Caixa obrigatória: "Tenho direito de usar estas imagens."
- 05: linhas com 2 inputs ("Endereço https://..." e "Texto do link (até 60 caracteres)"), botão `+ ADICIONAR LINK`
  (estilo `Button` default do admin, mas usar classes equivalentes aqui) até o limite; contador "1 / 3 LINKS". Dica:
  "O link entra no texto onde aparecer o 'texto do link'; se não aparecer, vai para o fim, em 'Saiba mais'. Todos os
  links são marcados como patrocinados para o Google."
- 06: dois rádios "Assim que o pagamento for confirmado" (padrão) e "Em uma data" (abre `input type="datetime-local"`,
  mínimo amanhã, máximo 60 dias; dica "Horário de Brasília. Se o pagamento chegar depois da data, publica na hora.").
- Caixa obrigatória: "Li e aceito os [termos do conteúdo patrocinado](/conteudo-patrocinado)" (abre em outra aba).

Campos: classe igual a `inputCls` do admin (`border border-line-soft bg-ink px-3 py-2 text-paper focus:border-acc`), com
`min-h-11`. Campo com erro: `border-warn` + mensagem `text-xs text-warn` logo abaixo + `aria-invalid` e
`aria-describedby`. No topo do formulário, quando o servidor devolver erros: caixa `border-l-4 border-warn bg-ink-2
p-4` "> CONFIRA OS CAMPOS" com a lista e links âncora para cada campo; mover o foco para ela.

**Resumo (coluna da direita)** `aside.ch bg-ink-2 p-5 sm:p-6 flex flex-col gap-4`: mono `text-xs text-acc` "> RESUMO";
`dl` com Pacote, Tempo no ar, Publicação; linha tracejada `border-t border-dashed border-line-soft`; "TOTAL" mono +
valor `font-display text-5xl text-paper`; texto `text-sm text-body`: "Você só paga depois da aprovação. Pix ou cartão, pelo
Mercado Pago. Se não aprovarmos, nada é cobrado." Botão de envio: `button.chs w-full min-h-14 bg-acc px-5 font-display
text-2xl uppercase text-ink hover:bg-paper` "ENVIAR PARA ANÁLISE →"; enquanto envia (`useNavigation().state !== "idle"`):
`disabled`, texto "ENVIANDO…" e `opacity-70`. Desabilitado também se o contador de palavras estiver fora da faixa.

**Estados da página** (substituem o formulário pelo cartão da situação, mesmo cabeçalho e régua):
- `em_analise`: cartão `ch bg-ink-2 p-6` com "> RECEBIDO EM 28/11 ÀS 14:02", texto "Vamos revisar em até 2 dias úteis.
  Você recebe a resposta por e-mail e pode acompanhar por este link." e o resumo (pacote, tempo, total) em leitura.
- `aguardando_pagamento`: cartão com borda `border border-acc`, "> APROVADO", valor `font-display text-6xl`, botão
  `a.chs` grande igual ao de envio "PAGAR COM PIX OU CARTÃO →" apontando para `mp_init_point` (mesma aba), embaixo
  "Pagamento seguro pelo Mercado Pago. O cartão não passa pelo nosso site." e "Este pagamento vale até 05/12 às 14:00."
  e a frase da fatura: **"A cobrança pode aparecer na fatura do cartão como RESPAWNOU ou REDE KEST. No Pix, o recebedor
  aparece como o titular da conta do Mercado Pago."** (texto final do Pix depende da pergunta 5). Ícones: só texto
  "PIX · CARTÃO" em mono; nada de logos de bandeiras (evita arquivos novos).
- `pago`: "> PAGAMENTO CONFIRMADO", "A matéria será publicada em 02/12 às 10:00." e a mesma frase da fatura.
- `no_ar`: "> NO AR", link `TextLink` para a matéria, "Fica no ar até 28/05/2027." (ou "Permanente.").
- `encerrado`, `recusado` (lista de motivos com "✕" `text-warn` + "Nada foi cobrado."), `expirado`, `cancelado`:
  cartão com borda `warn` e uma frase (tabela de estados).

**Perguntas frequentes** (`<details>` em `div.flex.flex-col.divide-y.divide-line.border-y.border-line`; `summary` com
`min-h-12 py-3 font-mono text-sm font-bold text-paper` e marcador "+"/"−" em `text-acc` à direita; resposta
`pb-4 text-[15px] leading-relaxed text-body`):
1. Quando eu pago? — Só depois da aprovação. Se não aprovarmos, nada é cobrado.
2. Como a matéria aparece? — Na editoria Artigos, com o selo "Publicidade" no topo, nos cards e no fim do texto, e o nome
   que você informou. Os links são marcados como patrocinados para o Google.
3. Vocês mudam o meu texto? — Só correções de português e formatação. Mudança de sentido, só pedindo ajuste a você.
4. O que vocês não aceitam? — Apostas e cassino, cripto com promessa de ganho, remédios, conteúdo adulto, outros sites
   de notícia, golpes e pirataria. Patrocínio não compra nota, review nem lugar em listas.
5. Quanto tempo fica no ar? — 6 meses incluídos, 12 meses ou permanente. Ao vencer, sai do site e do Google.
6. Posso pedir reembolso? — Depois de publicada, não. Antes da publicação agendada, responda o e-mail.
7. Vou receber número de visitas? — Não enviamos relatório de visitas.
8. Como aparece na fatura? — "A cobrança pode aparecer como RESPAWNOU ou REDE KEST" + a frase do Pix.

**Critério de pronto (PT5):** em 375 px sem rolagem lateral, régua cabe numa linha, cartões de pacote empilham, resumo
abaixo do formulário; em 1440 px formulário + resumo fixo ao rolar; tab percorre todos os campos com contorno verde
visível; enviar com 401 palavras na pequena mostra erro no campo e na caixa do topo; cada estado da tabela renderiza
(forçar no banco local); `curl -sI` na página mostra `X-Robots-Tag: noindex, nofollow`.

### PT6. Rascunho automático da matéria (`rascunho.server.ts`)

A cada envio do cliente, criar (1º envio) ou atualizar (ajustes) uma linha em `posts`:
- `status = 'draft'`, `origin = 'manual'`, `section = SECAO_DESTINO` (`artigos`; nunca `reviews`), `tag = 'Publicidade'`,
  `author = 'Publicidade'`, `sponsor_order_id`, `sponsor_name = advertiser`, `title`, `slug` pelo `slugify` do título
  (único na editoria: sufixo `-2`, `-3`), `excerpt` = 1ª frase do texto até 160 caracteres, `meta_description` igual,
  `art` qualquer variante.
- Corpo: parágrafos por linha em branco (`{type:"p"}`). Para cada link do cliente: se o "texto do link" aparece no texto,
  troca a 1ª ocorrência por `[texto](url)`; senão, acumula num parágrafo final `Saiba mais: [texto](url)`. Imagens 2 a 4
  entram como blocos `img` distribuídos depois dos parágrafos 2, 4 e 6 (ou no fim), com `credit` = crédito informado.
  Capa = imagem 1 (`image_url`, `image_alt` = título, `image_credit`).
  Enquanto não publica, as imagens apontam para a rota de admin `/admin/patrocinado/arquivo/<id>/<file>` (a prévia
  `?previa=1` só funciona logado, então carrega). Na publicação são trocadas pelas cópias em `/media` (PT4).
- Último bloco sempre: `{type:"p", text:"Este conteúdo é publicidade de <anunciante>. [Saiba como funciona](/conteudo-patrocinado)."}`
- O dono pode editar o rascunho no editor que já existe (`/admin/materias/:id`) e ver a prévia (`?previa=1`) antes de
  aprovar. Em `/admin/materias`, mostrar um `Pill` "patrocinado" ao lado do status quando `sponsor_order_id` existe.
- **Bloquear no editor** (`post-edit.tsx`/`data.server.ts`): para posts com `sponsor_order_id`, esconder/recusar o botão
  "Publicar" manual e o "destacar na home" — quem publica é o pagamento (PT10). Mostrar no lugar: "Matéria patrocinada:
  publica sozinha quando o pagamento for confirmado. Pedido #12 →".

### PT7. Visibilidade, vencimento e exclusões (`app/lib/repo/mysql.server.ts` e consultas diretas)

1. `PUBLISHED` passa a ser:
   `p.status = 'published' AND p.published_at <= UTC_TIMESTAMP() AND (p.sponsored_until IS NULL OR p.sponsored_until > UTC_TIMESTAMP())`.
2. `POST_COLS` ganha `p.sponsor_order_id, p.sponsor_name, p.sponsored_until`; `toPost` preenche
   `sponsor?: { name: string; until: string | null }` (novo campo opcional em `Post`, `app/lib/types.ts`). O mock não muda.
3. `PostFilter` ganha `sponsored?: "exclude" | "include"`, **padrão `exclude`** (`AND p.sponsor_order_id IS NULL`). Só passam
   `include`: a listagem da editoria (`section.tsx` → `listPosts`), a busca (`searchPosts`), `findPost` e `allPosts`
   (sitemap). Ficam **de fora** (padrão): `findFeatured` (destaque da home), `findMostRead`, "relacionadas" de `post.tsx`,
   blocos da home, página de autor, plataformas, `rss.ts`.
4. Consultas diretas a revisar e acrescentar `AND p.sponsor_order_id IS NULL` (lista do `grep "status = 'published'"`):
   `app/lib/robot/robot.server.ts` ~443 (links internos que o robô coloca nas matérias) e ~593; 
   `app/lib/robot/compilations.server.ts` ~187 (resumo da semana); `app/social/server/fila.server.ts` ~379
   (`RECENTES`, "Colocar as 30 últimas") e onde a fila do Instagram escolhe matérias novas; `app/video/fila.server.ts`
   ~704 (escolha automática de vídeo); `app/routes/links.tsx` (link na bio). O `visitas/config.ts` (soma de `views`) fica
   como está.
5. Sitemap (`sitemap.ts`) não muda: usa `allPosts`, que já respeita o vencimento. Conferir.

Verificar: com uma matéria patrocinada local `sponsored_until = agora + 2 min`, ela aparece em `/artigos`, na busca e no
`/sitemap.xml`; não aparece na home, no RSS nem em "mais lidas"; depois de 2 min, a página dá 404 e some do sitemap sem
rodar nada.

### PT8. Selo, links patrocinados e JSON-LD (`post.tsx`, `BodyBlock.tsx`, cards)

- `BodyBlock` ganha a prop `sponsored?: boolean` repassada ao `RichText`: link externo vira
  `rel="sponsored noopener"` (normal continua `noopener`). Link interno não muda. `post.tsx` passa
  `sponsored={Boolean(post.sponsor)}`.
- **Selo no topo** (acima do `<nav>` "Você está em", dentro do `<article>`): `div.ch flex flex-wrap items-center gap-x-4
  gap-y-1 border border-acc bg-ink-2 px-4 py-3 font-mono text-xs` com `span.font-bold.text-acc` "> PUBLICIDADE" e
  `span.text-paper` "Conteúdo pago por <ANUNCIANTE>" e, à direita (`ml-auto`), `Link` "COMO FUNCIONA →" para
  `/conteudo-patrocinado` (`text-muted hover:text-acc`, `min-h-11` de área de toque).
- Kicker: `// PUBLICIDADE` no lugar do rótulo da editoria (o `kicker` é calculado em `content.server.ts`: quando
  `post.sponsor`, usar "PUBLICIDADE").
- Autor: em vez do link para autor, "PUBLICIDADE · <ANUNCIANTE>" com link para `/conteudo-patrocinado`.
- Cards (`PostCard` e afins em `~/components/cards`): o `tag = 'Publicidade'` já aparece como rótulo; conferir que o
  rótulo aparece em **todas** as variantes de card usadas em `/artigos` e na busca.
- JSON-LD: quando `post.sponsor`, `"@type": "Article"` (não `NewsArticle`) e `author: { "@type": "Organization", name: anunciante }`.
- Anúncios do AdSense continuam na página (pergunta 6).

**Critério de pronto:** na prévia de um rascunho patrocinado em 375 e 1440 px, o selo é a 1ª coisa do artigo, o texto
final "Este conteúdo é publicidade..." aparece, e no HTML todos os `<a href="https://...">` do corpo têm `rel="sponsored noopener"`.

### PT9. Mercado Pago (`mercadopago.server.ts`, `routes/api.patrocinado-mp.ts`)

Sem SDK: `fetch` para `https://api.mercadopago.com` com `Authorization: Bearer ${process.env.MERCADO_PAGO_ACCESS_TOKEN}`
(mesmo jeito do `animeprofile-old`). Sem o token, o botão Aprovar mostra "Mercado Pago não configurado
(MERCADO_PAGO_ACCESS_TOKEN)" e não muda nada.

**Criar preferência** `POST /checkout/preferences` (cabeçalho `X-Idempotency-Key: rsp-<id>-<submissions>`):
```jsonc
{
  "items": [{ "id": "rsp-12", "title": "Publicidade Respawnou: Matéria maior (12 meses)", "quantity": 1,
              "unit_price": 109.80, "currency_id": "BRL", "category_id": "services" }],
  "payer": { "email": "<contact_email>" },
  "external_reference": "rsp-12",                       // PREFIXO-<id>: cada site só processa os seus
  "notification_url": "https://respawnou.com.br/api/patrocinado/mp?src=rsp",
  "back_urls": { "success": "<link do pedido>", "pending": "<link do pedido>", "failure": "<link do pedido>" },
  "auto_return": "approved",
  "statement_descriptor": "RESPAWNOU",                  // MARCA_FATURA do config.ts do site
  "payment_methods": { "excluded_payment_types": [{ "id": "ticket" }, { "id": "atm" }], "installments": 1 },
  "expires": true,
  "expiration_date_from": "<agora ISO -03:00>",
  "expiration_date_to": "<agora + 7 dias ISO -03:00>",
  "metadata": { "site": "rsp", "order_id": 12 }
}
```
- `statement_descriptor`: até **13 caracteres**, maiúsculas, sem acento nem espaço (RESPAWNOU 9, ANIMEPROFILE 12,
  VIBECOIN 8, CRIASITE 8). Algumas bandeiras/emissores **ignoram** o campo e mostram o nome da conta (REDE KEST) ou
  "MERCADOPAGO*...": por isso as telas dizem "pode aparecer como RESPAWNOU ou REDE KEST".
- Boleto e lotérica excluídos (demoram e a cobrança vence antes); só à vista (pergunta 4).
- Gravar `id` → `mp_preference_id` e `init_point` → `mp_init_point` (não usar `sandbox_init_point` em produção).

**Aviso (webhook)** — rota `route("api/patrocinado/mp", "routes/api.patrocinado-mp.ts")`:
- `loader` (GET) responde `200 "ok"`. `action` (POST):
  1. Ler `type`/`topic` e o id: `url.searchParams.get("data.id") ?? body.data?.id ?? url.searchParams.get("id")`. Se não for
     pagamento (`type !== "payment"` e `topic !== "payment"`), gravar evento `mp_aviso` e responder 200.
  2. Se `MERCADO_PAGO_WEBHOOK_SECRET` existir, validar a assinatura (abaixo). Inválida → evento `erro` e **401**.
  3. `processarPagamento(id)`; responde 200 depois de gravar; 500 se o banco falhar (o Mercado Pago tenta de novo).
- Assinatura (formato do Mercado Pago, cabeçalhos `x-signature: ts=...,v1=...` e `x-request-id`):
  ```ts
  const parts = Object.fromEntries(sig.split(",").map((p) => p.trim().split("=", 2)));
  const id = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId;
  const manifest = `id:${id};` + (requestId ? `request-id:${requestId};` : "") + `ts:${parts.ts};`;
  const ok = timingSafeEqual(Buffer.from(createHmac("sha256", secret).update(manifest).digest("hex")), Buffer.from(parts.v1 ?? ""));
  ```
  (comparar tamanhos antes do `timingSafeEqual`, como em `cron.ts`). A assinatura é um extra: **a segurança real é sempre
  consultar o pagamento na API**.
- `processarPagamento(paymentId)` (usado pelo aviso, pela volta do checkout, pelo botão do painel e pela varredura):
  1. `GET /v1/payments/{id}`.
  2. `external_reference` precisa casar com `^rsp-(\d+)$` (prefixo **deste** site). Outro prefixo (pagamento de outro site da
     mesma conta) → ignora e devolve "não é deste site" (aviso responde 200 para o Mercado Pago parar de tentar).
  3. Carrega o pedido; grava `mp_status` e evento `mp_aviso` com `{status, status_detail, amount}`.
  4. `approved` + `currency_id = 'BRL'` + `transaction_amount * 100 >= price_cents - 1` → `marcarPago` (PT10).
     Valor menor → evento `erro` "valor diferente" e **não publica** (alerta no painel).
  5. `refunded` ou `charged_back` com pedido `pago`/`no_ar` → `retirar(id, "estorno")`.
  6. `pending`/`in_process` → só registra.
  Idempotente: `mp_payment_id` é único e `marcarPago` só age se o pedido estiver em `aguardando_pagamento` ou `expirado`.
- **Conciliação** `conciliar(order)`: `GET /v1/payments/search?external_reference=rsp-12&sort=date_created&criteria=desc`
  e processa o 1º `approved`. Usada pelo botão "Conferir pagamento agora" e pela varredura (cobre aviso perdido).
- Tarifa: `fee_cents` = soma de `fee_details[].amount` × 100 (se vier); `paid_cents` = `transaction_amount` × 100.

### PT10. Publicar, vencer e retirar (`publicar.server.ts`) + varredura

- `marcarPago(order, payment)` numa transação:
  1. `momento = max(agora, publish_at)`; `ate = momento + 6/12 meses` (`DATE_ADD(..., INTERVAL n MONTH)`) ou `NULL` (permanente).
  2. Copiar as imagens privadas para `/media` (PT4) e trocar os `src` no corpo e na capa do post.
  3. `UPDATE posts SET status='published', published_at=momento, sponsored_until=ate, updated_at=NULL WHERE id=? AND sponsor_order_id=?`.
  4. `UPDATE sponsored_orders SET status = (momento > agora ? 'pago' : 'no_ar'), mp_payment_id, paid_cents, fee_cents,
     paid_at = UTC_TIMESTAMP(), live_until = ate WHERE id = ? AND status IN ('aguardando_pagamento','expirado')`.
  5. Eventos `pago` e `publicado`/`agendado`. Pagamento que chega com o pedido `expirado` (cliente pagou no limite) publica
     do mesmo jeito: o cliente pagou algo aprovado.
- `retirar(id, motivo)`: `posts.status = 'archived'`, pedido `encerrado`, evento (`vencido`, `estorno` ou `manual`).
- `varrer()` — chamada em `app/routes/cron.ts` quando `params.job === "coletar"`: `varrer().catch((e) => console.error("[patrocinado]", e))`
  sem esperar (como o Instagram). Passos:
  1. `aguardando_envio`/`ajuste` com `link_expires_at < agora` → `expirado` (apaga imagens só depois de 30 dias).
  2. `aguardando_pagamento` com `mp_pref_expires_at < agora` → `conciliar`; sem pagamento → `expirado`.
  3. `aguardando_pagamento` criados há mais de 10 min → `conciliar` (no máximo 10 por rodada).
  4. `pago` com `posts.published_at <= agora` → `no_ar`.
  5. `no_ar` com `live_until < agora` → `retirar(id, "vencido")`. (A página já tinha saído do ar pela condição SQL; aqui só
     arquiva e fecha o pedido.)
  6. Pedidos fechados há mais de 90 dias → apagar a pasta `_pedidos/<id>` (o pedido fica no banco).

### PT11. Painel: lista e novo pedido — `/admin/patrocinado` (`routes/admin/patrocinado.tsx`)

Rotas dentro do bloco `admin` de `app/routes.ts`: `route("patrocinado", "routes/admin/patrocinado.tsx")`,
`route("patrocinado/:id", "routes/admin/patrocinado-pedido.tsx")`, `route("patrocinado/arquivo/:id/:file", "routes/admin/patrocinado-arquivo.ts")`.
`NAV` em `app/components/admin-ui.tsx`: incluir `{ to: "/admin/patrocinado", label: "Patrocinado" }` depois de "Matérias".
No painel inicial (`/admin`, `routes/admin/home.tsx`), nas pendências: "N pedidos patrocinados em análise →" quando houver.
`PILL`/`PILL_LABEL`: acrescentar os estados (`em_analise` e `ajuste` → `bg-warn/15 text-warn` "em análise"/"ajuste";
`aguardando_envio` → `bg-paper/10 text-paper` "esperando envio"; `aguardando_pagamento` → `bg-paper/10 text-paper`
"aguardando pgto."; `pago` → `bg-acc/15 text-acc` "agendada"; `no_ar` → `bg-acc/15 text-acc` "no ar";
`encerrado`/`expirado`/`cancelado` → `bg-line text-muted`; `recusado` → `bg-warn/15 text-warn` "recusado").

**Design** (reusar só `AdminShell`, `PageTitle`, `Card`, `Stat`, `Pill`, `Button`, `Field`, `inputCls`, `Notice`, `when`
de `app/components/admin-ui.tsx`; nada de estilo novo além do descrito):
1. `PageTitle` "Patrocinado", `aside` = `Button tone="primary"` "+ NOVO PEDIDO" (abre/fecha o cartão abaixo; estado local).
2. **Cartão "Novo pedido"** (`Card title="Novo pedido"`, `grid gap-4 sm:grid-cols-2`): `Field` "E-mail de quem pediu"
   (obrigatório), "Nome (opcional)", "Observação interna (opcional)" ocupando 2 colunas; `Button primary` "CRIAR LINK".
   Depois de criar: `Notice tone="ok"` com o link num `input` só leitura (`inputCls font-mono text-xs`) + `Button`
   "COPIAR LINK" e um `textarea` só leitura com o **texto pronto do e-mail** (abaixo) + `Button` "COPIAR TEXTO". O botão
   troca o rótulo para "COPIADO ✓" por 2 s (`navigator.clipboard.writeText`); sem permissão de área de transferência,
   seleciona o texto do campo.
3. **Números do mês** em `grid grid-cols-2 gap-3 lg:grid-cols-4`: `Stat` "Em análise" (`tone="warn"` se > 0),
   "Aguardando pagamento", "No ar", "Recebido no mês" (soma de `paid_cents` com `paid_at` no mês de Brasília, em reais;
   `Stat` aceita `ReactNode`, mostrar o líquido embaixo em `text-xs text-muted` "líquido R$ X").
4. **Abas** iguais às de `queue.tsx`: "Em análise" (`em_analise`), "Esperando cliente" (`aguardando_envio`,`ajuste`),
   "Pagamento" (`aguardando_pagamento`), "No ar" (`pago`,`no_ar`), "Encerrados" (`encerrado`,`recusado`,`expirado`,`cancelado`),
   com contagem. Padrão: "Em análise".
5. **Lista** `ul.flex.flex-col.divide-y.divide-line.border.border-line`, cada `li` um `Link` para o detalhe com
   `flex flex-wrap items-center gap-x-4 gap-y-1 p-3 text-sm hover:bg-ink-3`: à esquerda anunciante (ou e-mail) em
   `font-semibold text-paper` e, embaixo, mono `text-[11px] text-muted` "#12 · MAIOR · 12 MESES · R$ 109,80 · enviado
   28/11 14:02"; à direita selo da checagem (mono `text-[11px] font-bold`: "✓ OK" `text-acc` / "▲ 2 ALERTAS" `text-warn`
   / "✕ BLOQUEIO" `text-warn`) e `Pill`. Vazio: `li.p-6.text-center.text-muted` "Nada aqui.". 50 por página.

**Texto pronto do e-mail (3 linhas, em `textos.ts`):**
> Olá, {nome}! Obrigado pelo contato. O Respawnou publica conteúdo de parceiros como publicidade: a matéria sai marcada como "Publicidade" e os links como patrocinados, a partir de R$ 49,90.
> Envie o texto, as imagens e os links por este link pessoal (vale 7 dias): {link}. Lá estão os pacotes, o tempo no ar, as regras e as perguntas frequentes.
> Você só paga depois que aprovarmos o texto, por Pix ou cartão. Se não aprovarmos, nada é cobrado.

(sem `{nome}`: "Olá!").

### PT12. Painel: detalhe do pedido — `/admin/patrocinado/:id` (`routes/admin/patrocinado-pedido.tsx`)

Layout `grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]`; a coluna direita `lg:sticky lg:top-6 self-start flex flex-col gap-4`.
No celular, a coluna direita vem **primeiro** (situação e ações antes do conteúdo): `order-first lg:order-none`.

**Coluna esquerda (conteúdo):**
- `Card title="Conteúdo enviado"`: título `font-display text-3xl uppercase leading-none text-paper`; linha mono
  `text-[11px] text-muted` "ENVIO 2 · 28/11 14:02 · 812 PALAVRAS · 3 IMAGENS · 2 LINKS"; texto em parágrafos
  `text-[15px] leading-relaxed text-body` com os "textos do link" destacados (`text-acc underline`). Links "Abrir rascunho
  no editor →" (`/admin/materias/<post_id>`) e "Pré-visualizar como vai ficar ↗" (`<url>?previa=1`, nova aba).
- `Card title="Imagens"`: `grid grid-cols-2 gap-3 sm:grid-cols-4`, `aspect-video object-cover border border-line`, selo
  "CAPA" na 1ª, crédito embaixo em `text-xs text-muted`; clique abre a imagem em tamanho real (nova aba).
  "Direito de uso declarado: sim/não".
- `Card title="Links"`: tabela simples (`text-sm`, `divide-y divide-line`) com texto do link, domínio em `font-mono`
  e o endereço completo (`break-all text-muted`), abrindo em nova aba com `rel="noopener noreferrer nofollow"`.
- `Card title="Histórico"`: `ol` dos eventos (`when(created_at)` em mono `text-muted` + descrição), mais novo no topo.
  Avisos do Mercado Pago mostram status e valor; erros em `text-warn`.

**Coluna direita (decisão):**
- `Card title="Situação"`: `Pill` + frase `text-paper` (ex.: "Aguardando pagamento até 05/12 14:00"); `dl` mono
  `text-xs` com Pacote, Tempo no ar, Publicação, Valor (tabela ou combinado), Link vence em, No ar até.
- `Card title="Checagem"`: lista dos itens de `check_result`: "●" `text-acc` ok, "▲" `text-warn` alerta, "✕" `text-warn`
  bloqueio (em negrito). Texto: "Só você vê. Etapa 2: checagem com IA."
- `Card title="Decisão"` (só em `em_analise`), com 3 blocos que abrem um de cada vez (estado local, `aria-expanded`):
  - **Aprovar**: `Field` "Valor combinado (R$, opcional)" (vazio = tabela; aceita "1,00" para o teste), `Button
    tone="primary"` "APROVAR E GERAR PAGAMENTO". Se houver bloqueio na checagem, o botão pede confirmação
    (`confirm("A checagem tem bloqueio. Aprovar mesmo assim?")`).
  - **Pedir ajuste**: caixas de seleção dos `MOTIVOS_AJUSTE` (`grid gap-2`, cada `label` com `min-h-10`), `textarea`
    "Nota para o cliente (opcional)", `Button` "PEDIR AJUSTE".
  - **Recusar**: caixas dos `MOTIVOS_RECUSA` + nota, `Button tone="danger"` "RECUSAR" com `confirm`.
  Erro (ex.: Mercado Pago fora) volta como `Notice tone="warn"` no topo do cartão; sucesso como `Notice tone="ok"`.
- `Card title="Pagamento"` (em `aguardando_pagamento`/`expirado`): link do checkout (input só leitura + COPIAR),
  `Button` "CONFERIR PAGAMENTO AGORA" (`conciliar`), `Button` "REABRIR (NOVO PRAZO)" em `expirado`.
- `Card title="Publicação"` (em `pago`/`no_ar`): "Ver matéria ↗", datas, `Button tone="danger"` "TIRAR DO AR AGORA"
  (`retirar(id, "manual")`, com `confirm`).
- `Card title="Texto pronto"`: `textarea` só leitura com a mensagem da situação atual + COPIAR. Textos (`textos.ts`):
  - inicial: o de 3 linhas do PT11;
  - ajuste: "Olá! Revisamos seu texto e precisamos de um ajuste antes de seguir: {motivos}. {nota} É só abrir o mesmo
    link, corrigir e enviar de novo (vale até {prazo}): {link}";
  - aprovado: "Olá! Seu texto foi aprovado. O pagamento (R$ {valor}, Pix ou cartão) está no mesmo link, válido até
    {prazo}: {link}. Assim que o pagamento for confirmado, a matéria entra no ar {quando}. A cobrança pode aparecer na
    fatura como RESPAWNOU ou REDE KEST.";
  - recusado: "Olá! Obrigado pelo interesse, mas não vamos publicar este conteúdo: {motivos}. {nota} Nada foi cobrado.";
  - no ar: "Olá! Pagamento confirmado e matéria no ar: {url}. Ela fica publicada até {ate}. A cobrança pode aparecer na
    fatura como RESPAWNOU ou REDE KEST.";
  - expirado: "Olá! O link do seu pedido expirou. Se ainda quiser publicar, responda este e-mail que mandamos outro."
- `Button` "CANCELAR PEDIDO" discreto no fim (`tone="danger"`, antes de `pago`).

Todas as ações: `<Form method="post">` com `intent`; a action chama `requireAdmin` (já confere `Origin`) e redireciona de
volta para `/admin/patrocinado/<id>` (usar `params.id`, nunca `request.url`, por causa do `.data`).

**Critério de pronto (PT11/PT12):** em 375 px a situação e as ações aparecem antes do conteúdo e nada estoura a largura;
em 1440 px a coluna direita fica fixa ao rolar um texto de 1.000 palavras; os 3 blocos de decisão abrem um por vez; o
botão COPIAR mostra "COPIADO ✓"; aprovar sem token do Mercado Pago mostra o aviso e mantém `em_analise`.

### PT13. Termos e ligações — `/conteudo-patrocinado` (`app/routes/sponsored-terms.tsx`)

- Página `StaticPage` (como `advertise.tsx`), `path="/conteudo-patrocinado"`, título "Conteúdo" + accent "patrocinado",
  entrada em `DOC_PAGES` (`group: "site"`, `updated: "<data do deploy>"`): vai para o sitemap e o mapa do site, indexável.
- Seções (`id`): `como-funciona` (pedido por e-mail → link → análise → pagamento → publicação, sem página pública de
  envio); `pacotes` (tabela de pacotes, limites e tempo no ar, valores de `config.ts`); `regras` (selo "Publicidade" no
  topo, nos cards e no fim; links `rel="sponsored"`; pequenas correções de português e formatação sem aviso; mudança de
  sentido só com ajuste; editoria Artigos); `nao-aceitamos` (lista de recusa); `independencia` ("o patrocínio nunca compra
  nota de review, consenso da crítica, lugar em listas ou 'Top 5', nem muda a cobertura editorial"); `pagamento` (Pix ou
  cartão pelo Mercado Pago, só depois da aprovação; recusa não custa nada; **"A cobrança pode aparecer na fatura como
  RESPAWNOU ou REDE KEST."** + frase do Pix); `tempo-no-ar` (6/12 meses ou permanente; ao vencer sai do site e do mapa
  do site; o site pode retirar antes se o conteúdo passar a violar a lei ou estas regras, sem reembolso só nesse caso — ver
  pergunta 8); `reembolso` (sem reembolso depois de publicada; antes da data agendada, por e-mail); `relatorio` (não
  enviamos relatório de visitas); `contato`.
- `advertise.tsx`: no "FORMATO 02", trocar o texto por "Matéria enviada por você, revisada pela redação e marcada como
  publicidade, a partir de R$ 49,90." e incluir em "Regras do jogo" um link para `/conteudo-patrocinado`.
- `editorial.tsx#patrocinio`: acrescentar "Regras e preços em [conteúdo patrocinado](/conteudo-patrocinado)."
- `robots.ts`: `Disallow: /pedido-patrocinado/`.
- `server-app.js`: no middleware de `noindex` (`["/admin", "/api"]`), incluir `"/pedido-patrocinado"`.

### PT14. Teste ponta a ponta (local) + build + deploy + pagamento real de R$ 1

1. Local com MySQL de teste (como em `arquitetura.md`): criar pedido no painel → abrir o link numa janela anônima → enviar
   com erro (texto longo) → corrigir → enviar → ver checagem e rascunho → pré-visualizar → pedir ajuste → reenviar →
   aprovar sem token (aviso) → com **credenciais de teste** do Mercado Pago (`TEST-...`, se o dono quiser criar; senão,
   pular para o teste real) aprovar, pagar com cartão de teste, voltar ao link (`?payment_id=`) e ver "No ar".
2. Simular o aviso: `curl -X POST "http://localhost:3000/api/patrocinado/mp?data.id=123&type=payment"` com e sem
   assinatura; pagamento de outro prefixo (`anp-5`) é ignorado com 200.
3. Vencimento: mudar `sponsored_until` para daqui a 1 min no banco local e conferir 404 + saída do sitemap; rodar
   `/api/cron/coletar?wait=1` e ver o pedido `encerrado` e o post `archived`.
4. `npx tsc --noEmit`, teste do PT3, **`npm run build`** (obrigatório antes do push).
5. Commit + push → deploy automático no Coolify → log: `[migrate] 1 aplicada(s): 018_patrocinado`.
6. Em produção, com as variáveis cadastradas: pedido de teste para o e-mail do dono → enviar → aprovar com **Valor
   combinado R$ 1,00** → pagar com Pix de outra conta → conferir: aviso chegou (histórico), matéria no ar com selo, `rel`
   nos links, nome do recebedor no Pix e na fatura → "Tirar do ar agora" → pedido `encerrado`.

### PT15. Documentação da etapa 1

`docs/patrocinado.md` (marcar passos feitos), `docs/banco-de-dados.md` (migration 018 e tabelas), `docs/admin.md` (telas
Patrocinado), `docs/arquitetura.md` (variáveis `MERCADO_PAGO_*`), `docs/README.md` (status, próximos passos, pendências),
`docs/decisoes.md`, `app/patrocinado/README.md`.

---

# ETAPA 2 — automático (e-mails, IA, prorrogação, pacote de 3, preços, Receita)

> **Feito em 2026-11-28 (pedidos do dono depois do 1º teste):** e-mails automáticos (PT16/PT17: `app/lib/mail.server.ts`,
> `app/patrocinado/avisos.server.ts`; link ao criar o pedido, recebido, ajuste, aprovado, recusado, pago/no ar com recibo,
> encerrado, expirado; aviso ao dono a cada envio; sem `SMTP_*` só registra no histórico); **formatação do cliente**
> (`formato.ts`: **negrito**, *itálico*, ## H2, ### H3, lista, citação, barra de botões e "Ver como fica"; negrito/itálico
> passaram a valer em todas as matérias via `BodyBlock`); **imagens no meio do texto** (`[imagem N]`, botões "+ IMAGEM N";
> limites: pequena até 2 imagens, maior até 6); **editoria escolhida pelo cliente** (Notícias, Artigos, Guias, Promoções;
> migration 019 `sponsored_orders.section`); **selo discreto** na matéria (linha pequena "PUBLICIDADE · conteúdo pago por");
> **rodapé "faz parte da Rede Kest"** (PT23); **cancelar pedido cancela a order no Mercado Pago** (e reabrir cancela a
> antiga); pagamento que chega em pedido cancelado/recusado gera alerta e e-mail "ESTORNAR" ao dono; "Será cobrado: R$ X"
> no Aprovar.
>
> **Imagens (2026-11-28, 2º pedido do dono):** gerenciador no link do cliente (seção 03, antes do texto): cada imagem sobe na
> hora (`intent=imagem`, uma por vez, até 8 guardadas; o pacote é conferido no envio), aparece numa grade com "Usar como capa"
> (qualquer uma; vai em 1º no pedido), "Colocar no texto" (escreve `[imagem:<id>]` no cursor; id = nome do arquivo sem
> `.webp`, estável ao remover outras), "Remover" (`intent=remover`, apaga o arquivo e tira a marca do texto) e crédito. Selo na
> miniatura: CAPA / NO TEXTO / AUTOMÁTICA (as não posicionadas são distribuídas). A barra do texto também tem as miniaturas.
> O formato antigo `[imagem N]` continua aceito.

### PT15b. Migrar de Preferences para a API de Orders — FEITO em 2026-11-28 (antes da 1ª cobrança, a pedido do dono)
Como ficou: `mercadopago.server.ts` cria `POST /v1/orders` (`type: "online"`, `processing_mode: "manual"`, valores em texto,
`expiration_time: "P7D"`, `config.statement_descriptor`, `config.online.success_url/failure_url/pending_url`,
`config.payment_method.max_installments: 1`) e guarda o id da order (`ORD...`) em `mp_preference_id` e o `checkout_url` em
`mp_init_point`; pago = `status "processed"` + `status_detail "accredited"`; `mp_payment_id` guarda o id da order; estorno =
`status "refunded"` ou `transactions.chargebacks` com item. O aviso (`api.patrocinado-mp.ts`) aceita só `type=order` e sempre
consulta `GET /v1/orders/{id}`; a assinatura é conferida e só registrada quando falha (o manifesto da API de Orders não está
documentado). A conciliação consulta a order guardada do pedido. Sem `notification_url` na order: o aviso vem só do endereço
cadastrado na aplicação do site (por isso uma aplicação por site). A API de Orders não traz a tarifa: `fee_cents` fica vazio.
Texto original do passo:
O Mercado Pago marcou a API de Preferences como legada: ela continua funcionando, mas recursos novos só saem na API de
Orders, e o painel avisa que ela "será descontinuada" (2026-11-28, sem data oficial). A etapa 1 usa Preferences para faturar
já (mesmo token de acesso). Migrar `mercadopago.server.ts` para `POST /v1/orders` (Checkout Pro devolve `checkout_url`),
conferência por `GET /v1/orders/{id}` e aviso do tipo `order` no `api.patrocinado-mp.ts`, mantendo o prefixo `rsp-<id>` em
`external_reference`, o `statement_descriptor` e a regra de sempre consultar na API. Ler a documentação oficial antes.

### PT16. E-mail de saída (`app/lib/mail.server.ts`)
Copiar `animeprofile/app/server/mail.server.ts`, acrescentando o parâmetro `to` (hoje ele só manda para a caixa do site)
e `html` opcional (texto simples basta). `npm i nodemailer` + `@types/nodemailer`. Variáveis (Coolify, só execução):
`SMTP_HOST=smtp.hostinger.com`, `SMTP_PORT=465`, `SMTP_USER=contato@respawnou.com.br`, `SMTP_PASSWORD`,
`MAIL_FROM="Respawnou <contato@respawnou.com.br>"`. Sem as variáveis, nada é enviado e o painel continua com "Copiar".
Toda mensagem leva `Reply-To: contato@...` e uma linha final "Responda este e-mail se precisar de ajuda."

### PT17. E-mails automáticos (`app/patrocinado/avisos.server.ts`)
Disparados depois de cada mudança de estado (nunca dentro da transação; falha vira evento `erro` e o botão "Copiar"
continua): ajuste, recusa, aprovado (com o link), **recibo** (pago: valor, data, pacote, tempo no ar, link da matéria ou
data agendada, frase "pode aparecer na fatura como RESPAWNOU ou REDE KEST"), publicado (quando agendada entra no ar),
**aviso de 15 dias** (varredura: `no_ar` com `live_until` entre agora+14 e agora+15 dias e sem evento `aviso15`) com link
para prorrogar, e "saiu do ar". Uma coluna nova `sponsored_orders.last_mail` não é necessária: usar `sponsored_events`.
O recibo diz "recibo simples, sem valor fiscal" (pessoa física, carnê-leão).

### PT18. Pré-checagem com Gemini (`app/patrocinado/checagem-ia.server.ts`)
Usar `generateJson` de `app/lib/robot/gemini.server.ts` com esquema `{ veredito: "ok"|"alerta"|"bloqueio", itens: [{nivel, motivo}],
categoria_recusa: string|null, parece_release_ou_copiado: boolean, resumo: string }` e instrução de sistema com a lista de
recusa, as regras do site (vibecoin e animeprofile com cuidado dobrado) e "responda só com base no texto". Roda em segundo
plano depois do envio (como o roteiro dos vídeos) e acrescenta os itens ao `check_result` com prefixo "IA:". "Texto copiado":
o Gemini só avalia se parece texto de outro lugar; para conferir de verdade, o painel ganha o botão "Procurar trecho no
Google" (abre `https://www.google.com/search?q="<frase de 12 palavras>"` em nova aba). Falha do Gemini não trava nada.

### PT19. Prorrogação
No link do pedido, em `no_ar` (só nos últimos 30 dias antes de vencer): cartão "Prorrogar" com opções (+6 meses, +12
meses, tornar permanente; preços na pergunta 7). Gera preferência com `external_reference = rsp-<id>-p<n>`; o
`processarPagamento` aceita esse formato e, aprovado, soma o tempo a `live_until`/`sponsored_until`. Tabela nova
`sponsored_payments` (migration 019: `order_id`, `kind` inicial|prorrogacao|pacote, `mp_payment_id` único, `paid_cents`,
`fee_cents`, `paid_at`, `months`), passando a ser a fonte da tela Receita (copiar os pagamentos da etapa 1 na migration).
Matéria já vencida (`encerrado`) também pode ser reativada pelo mesmo cartão por 30 dias.

### PT20. Pacote de 3
No painel, "Novo pedido" ganha "Pacote de 3" (mesmo cliente/e-mail): a 1ª matéria é cobrada pelo preço do pacote
(`pacote3_pequena`/`pacote3_maior`) e o pedido guarda 2 créditos (`sponsored_credits`: e-mail, pacote, restantes, validade
12 meses). Pedidos seguintes do mesmo e-mail com crédito pulam o pagamento: o Aprovar vira "APROVAR E USAR CRÉDITO" e
publica direto (regra do dono mantida: pagou antes, por algo do pacote, e cada texto ainda é aprovado). Preço na pergunta 7.

### PT21. Preços por site no painel
Card "Preços" em `/admin/patrocinado` (ou `/admin/config`), salvo em `settings.sponsored_prices` (JSON com os centavos de
cada pacote, duração, prorrogação e pacote de 3). `precos.ts` lê do banco com cache de 1 min, caindo para as constantes.
O pedido sempre guarda o preço do momento da aprovação.

### PT22. Tela Receita (`/admin/receita`)
Entrada "Receita" na `NAV`. Cartões: Recebido no mês, Líquido no mês (menos tarifas), Últimos 12 meses, Ticket médio;
tabela mês a mês (bruto, tarifa, líquido, nº de pagamentos) e lista dos pagamentos (data, pedido, tipo, valor). Botão
"Baixar CSV" (para o carnê-leão). Só deste site (cada site tem o próprio banco); o total dos 4 sites fica para o
Escritório (`/api/escritorio/receita` com o `CRON_TOKEN`, opcional).

### PT23. Rodapé "faz parte da Rede Kest" (opcional, etapa 2 ou 3)
Linha pequena no rodapé (`app/components/Footer.tsx`), mono `text-[11px] text-muted`: "Respawnou faz parte da Rede Kest."
(sem link, ou com link para `/conteudo-patrocinado#pagamento`). Mesma linha nos 4 sites, para o cliente reconhecer o nome
na fatura. Pergunta 9.

---

# ETAPA 3 — extras e mídia kit

> **Substituída por [patrocinado-v2.md](patrocinado-v2.md) (2026-11-28; executada em 2026-12-02):** destaque na home, card na lateral, botão de ação, Vitrine e pedido pelo site. PT24 (7 dias) virou "Destaque principal" de 24/48/72 h; PT25 (Instagram) e PT26 ("Escrito pela redação") seguem para depois.

Extras escolhidos no link (seção "07 · EXTRAS", caixas de seleção com preço) ou oferecidos pelo dono; preços na pergunta 7.
- **PT24. Destaque na home por 7 dias:** coluna `posts.sponsor_featured_until`; a home mostra **um** card "Publicidade" num
  lugar fixo (definir no plano visual da etapa 3, sem tirar o destaque editorial), só enquanto `featured_until > agora`.
- **PT25. Post no Instagram/Stories:** cria item manual na fila do `app/social` (origem `manual`, legenda com "Publicidade"
  e "#publi"), que só sai com "Postar agora". Marcação de parceria paga da Meta, se exigida, fica com o dono.
- **PT26. "Escrito pela redação":** o link troca o campo "Texto" por "Briefing" (o que é, para quem, 3 pontos, links);
  o Gemini gera o rascunho no padrão do site; o dono revisa antes de aprovar. Prazo de entrega maior (dizer no link).
- **PT27. Reel narrado:** botão no detalhe do pedido publicado "Fazer vídeo desta matéria" (usa `app/video`, série nova
  `publi` com a frase "Publicidade" na tela e na legenda). Só depois do 1º vídeo real na VPS estar aprovado pelo dono.
- **PT28. Mídia kit:** quando o plano do mídia kit for executado (`criasite/docs/midia-kit.md`, Partes G e H; no
  respawnou só depois do AdSense), o formato "Patrocinado" do kit aponta para `/conteudo-patrocinado` e usa os mesmos
  preços (`precos.ts`). Atenção ao conflito do criasite (pergunta 10).

---

## Como copiar para os outros sites (animeprofile → vibecoin → criasite)

**O que é igual nos 4 sites:** a **conta** do Mercado Pago (CPF do dono, nome na fatura de reserva **REDE KEST**), o
módulo `app/patrocinado/` (núcleo), a migration (renumerar), as telas (refazer o visual no tema de cada site), as regras
e os textos (trocando o nome do site).

**O que muda por site:**

| Item | respawnou | animeprofile | vibecoin | criasite |
|---|---|---|---|---|
| `PREFIXO` (`external_reference`) | `rsp` | `anp` | `vbc` | `crs` |
| `MARCA_FATURA` (`statement_descriptor`) | `RESPAWNOU` | `ANIMEPROFILE` | `VIBECOIN` | `CRIASITE` |
| Aviso (`notification_url` + webhook da aplicação) | `https://respawnou.com.br/api/patrocinado/mp` | `https://animeprofile.com.br/api/patrocinado/mp` (não usar o `/api/public/payments/*` dos Rubis) | `https://vibecoin.com.br/api/patrocinado/mp` | `https://criasite.app/api/patrocinado/mp` |
| Aplicação no Mercado Pago | "Respawnou" | "Animeprofile Publicidade" (separada da dos Rubis) | "Vibecoin" | "CriaSite" |
| Credenciais (`MERCADO_PAGO_ACCESS_TOKEN`, `MERCADO_PAGO_WEBHOOK_SECRET`) | da aplicação do site | **já existem para os Rubis**: ver nota abaixo | da aplicação do site | da aplicação do site |
| Editoria de destino / tag | `artigos` / Publicidade | a definir (ex.: notícias com tag) | a definir | guias |
| Lista de recusa | padrão | padrão + cuidado com público jovem (sem bebida, energético com apelo, apostas em jogos) | cripto/finanças: bloqueia promessa de ganho, corretora sem registro, "sinal" de trade; **alerta** (não bloqueio) para cripto educativo; aviso extra no selo "Não é recomendação de investimento" | padrão |
| Preços | tabela do dono | pode cobrar mais (mais visitas; etapa 2, PT21) | idem | idem |
| Visual | Central de Comando | tema do animeprofile | Dia e Noite (claro e escuro) | tema do criasite |
| E-mail | etapa 2 (SMTP) | **já tem** `mail.server.ts`: usar desde a etapa 1 | SMTP | SMTP |

Nota sobre as credenciais: a conta é a mesma; cada site deve ter **a própria aplicação** em "Suas integrações" (cada uma
com token, segredo do aviso e endereço do aviso próprios), e o dinheiro cai na mesma conta. Se o dono preferir usar uma
aplicação só (mesmo token nos 4), funciona igual, porque cada cobrança leva o próprio `notification_url` e cada site
ignora referência com prefixo de outro; nesse caso **não** cadastrar endereço de aviso no painel da aplicação (ou
cadastrar só um, e os outros sites dependem do `notification_url` + conciliação). No animeprofile, a aplicação dos Rubis
continua como está.

**Passos para copiar (por site):**
1. Copiar `app/patrocinado/` e ajustar `config.ts` e `db.ts` (adaptador para a camada de banco do site).
2. Migration com o próximo número do site; adaptar o `ALTER TABLE` à tabela de matérias do site (nome das colunas) e a
   condição de "publicada" do site (equivalente ao `PUBLISHED`), com o mesmo critério de vencimento.
3. Rotas: link do cliente, imagem do pedido, aviso do Mercado Pago, termos, painel (lista, detalhe, arquivo). Bloquear
   `/media/_pedidos` (ou a pasta de mídia do site) no servidor e marcar `noindex` no link.
4. Selo, `rel="sponsored"` e JSON-LD no componente de matéria do site; exclusões (home, mais lidas, RSS, redes, vídeos,
   compilações, links internos automáticos).
5. Varredura chamada pela tarefa agendada que o site já tem.
6. Mercado Pago: aplicação, credenciais e aviso do site (seção de pendências, passos 3 a 6); variáveis no app do Coolify
   do site; pagamento de teste de R$ 1.
7. Textos legais do site (termos do patrocinado, política editorial, anuncie) e a linha "faz parte da Rede Kest" (PT23).
8. Docs do site: `docs/patrocinado.md` curto apontando para este plano + diferenças.

---

## Pendências do dono para começar a faturar

A conta Mercado Pago (CPF) **já está criada**. Falta, nesta ordem:

1. **Pix de teste de R$ 1 (para ver o que aparece de recebedor):** no app do Mercado Pago, "Cobrar" (ou "Receber" →
   "Pix") → valor R$ 1,00 → gerar o QR/código. Pague de **outro banco** (de preferência de outra pessoa, ou sua conta de
   outro banco) e anote o que aparece na tela de confirmação e no comprovante: nome completo ou abreviado, CPF mascarado,
   instituição "Mercado Pago". **Isso não muda por site:** o Pix sempre mostra o titular da conta (você), seja qual for o
   site. As telas do site dizem isso de forma neutra (pergunta 5).
2. **Nome na fatura = REDE KEST:** no Mercado Pago, em **Seu negócio → Configurações** (ou "Seu perfil → Dados do negócio";
   o menu muda de vez em quando, procure por "fatura" na busca), preencher o **nome do negócio/nome fantasia** e o
   **"nome que aparece na fatura"** como `REDE KEST`. É o nome de reserva quando a bandeira ignora o nome do site.
3. **Criar a aplicação do Respawnou:** em `mercadopago.com.br/developers/panel/app` → **Criar aplicação** → nome
   "Respawnou" → tipo de solução **Pagamentos online** → produto **Checkout Pro** → "não uso plataforma de e-commerce"
   → aceitar os termos. (Se já houver uma aplicação do animeprofile, dos Rubis, **não mexa nela**.)
4. **Credenciais de produção:** dentro da aplicação → **Credenciais de produção** → ativar (pede ramo "Mídia/Publicidade"
   ou parecido e o site `https://respawnou.com.br`) → copiar o **Access Token** (começa com `APP_USR-`). Não copiar a
   Public Key (não é usada).
5. **Cadastrar no Coolify:** painel → projeto `respawnou` → app `respawnou` → **Environment Variables** → adicionar
   `MERCADO_PAGO_ACCESS_TOKEN` = o Access Token (marcar só "Runtime", **não** "Build") → salvar. Ainda não reiniciar.
6. **Webhook (aviso de pagamento):** na aplicação → **Webhooks** → **Configurar notificações** → **Modo produção** → URL
   `https://respawnou.com.br/api/patrocinado/mp` → evento **Order (Mercado Pago)** → salvar. Clicar em **Revelar** na "assinatura
   secreta" e cadastrar no Coolify como `MERCADO_PAGO_WEBHOOK_SECRET` (só "Runtime"). Depois **Restart/Redeploy** no
   Coolify. (Este passo só funciona depois que o PT9 estiver no ar; antes disso o "Simular" dá 404.)
7. **Me avisar no chat só com os nomes:** "cadastrei `MERCADO_PAGO_ACCESS_TOKEN` e `MERCADO_PAGO_WEBHOOK_SECRET` no
   Coolify". **Nunca cole o token ou o segredo no chat.**
8. **Pagamento real de R$ 1 pelo site (PT14, item 6)**, junto com o Claude: aprovar um pedido de teste com valor combinado
   R$ 1,00, pagar com Pix e com cartão (se quiser, depois estornar pelo app) e conferir o nome no Pix e na fatura.
9. **Etapa 2:** senha da caixa `contato@respawnou.com.br` cadastrada no Coolify como `SMTP_PASSWORD` (e as outras
   `SMTP_*`, valores no PT16) para os e-mails automáticos.
10. **Imposto:** os valores entram no carnê-leão (pessoa física); a tela Receita (etapa 2) exporta CSV. MEI de
    publicidade com contador quando o volume crescer (não trava).

---

## Riscos e cuidados

- **React Router:** loaders/actions recebem o endereço com `.data`; usar `params` (`token`, `id`), não parsear
  `request.url`, e redirecionar para caminhos montados à mão (como `queue.tsx`). **`npm run build` antes do push.**
- **Migration 018** roda sozinha no deploy; conferir no log do Coolify. O `ALTER TABLE posts` é rápido (tabela pequena).
- **`PUBLISHED` mexe no site inteiro:** depois do PT7, conferir home, editorias, busca, plataforma, autor, sitemap e RSS
  com dados reais (nenhuma matéria normal pode sumir: elas têm `sponsored_until` NULL).
- **Consultas diretas** fora do `mysql.server.ts` (PT7, item 4): esquecer uma = matéria patrocinada indo para o
  Instagram, vídeo ou resumo da semana. Rodar `grep "status = 'published'"` no fim e conferir uma por uma.
- **Imagens do cliente** nunca públicas antes de pagar (bloqueio de `/media/_pedidos` no `server-app.js`); testar com
  `curl -I https://respawnou.com.br/media/_pedidos/1/x.webp` → 404.
- **Tamanho do envio:** `request.formData()` carrega tudo na memória (até ~20 MB); recusar acima disso antes de ler.
- **Mercado Pago:** nunca confiar no corpo do aviso (sempre `GET /v1/payments`); idempotência por `mp_payment_id` único;
  pagamento de outro site (prefixo diferente) responde 200 e é ignorado; valor menor não publica. `statement_descriptor`
  pode ser ignorado pela bandeira (texto "RESPAWNOU ou REDE KEST" cobre isso).
- **Pagamento depois do vencimento da cobrança:** publica (o cliente pagou algo aprovado); se o dono não quiser mais,
  estorna pelo app do Mercado Pago e o aviso de `refunded` tira do ar.
- **Estorno/contestação** (`refunded`, `charged_back`) tira do ar na hora e registra.
- **Vencimento** não depende da tarefa agendada (condição SQL); a varredura só arquiva e fecha.
- **Selo e `rel="sponsored"`** em todas as variantes de card e em todo link externo da matéria (AdSense e Google).
- **Sem token no Git nem no chat** (repositório público). `.env.example` ganha só os nomes.
- **Uso da VPS:** nada pesado; a varredura roda junto do `coletar` sem esperar.

## Como verificar (resumo)

- `npx tsc --noEmit` · `npx tsx --tsconfig tsconfig.json app/patrocinado/patrocinado.teste.ts` · `npm run build`.
- Local: fluxo completo do PT14 (envio, ajuste, aprovação, pagamento de teste ou simulado, publicação, vencimento).
- Produção: `curl -sI https://respawnou.com.br/pedido-patrocinado/<token>` → `X-Robots-Tag: noindex, nofollow`;
  `curl -s https://respawnou.com.br/robots.txt` mostra `Disallow: /pedido-patrocinado/`; `/sitemap.xml` tem
  `/conteudo-patrocinado` e não tem nenhum `/pedido-patrocinado`; pagamento real de R$ 1 publica e "Tirar do ar" retira.
- Larguras: 375, 768, 1024 e 1440 px no link do cliente e no detalhe do painel (critérios dos PT5, PT8, PT11 e PT12).

## Perguntas em aberto (cada uma com a recomendação; a execução segue a recomendação se não houver resposta)

1. **Uma aplicação do Mercado Pago por site ou uma só para os 4?** Recomendo **uma por site** (aviso, segredo e token
   separados, falha de um não afeta os outros). O dinheiro cai na mesma conta nos dois casos.
2. **Editoria das patrocinadas:** criar uma editoria nova "Publicidade" ou usar **Artigos com a tag "Publicidade"**?
   Recomendo **Artigos + tag** (sem rota nova, sem mexer no menu; o selo deixa claro).
3. **Limites:** confirmar mínimo de 150/300 palavras e imagem obrigatória (1 na pequena, 1 a 4 na maior). Recomendo
   **sim** (sem imagem não há capa e a matéria não publica).
4. **Cartão parcelado?** Recomendo **só à vista** na etapa 1 (valores baixos; parcelamento tem custo e complica o
   estorno). Pix e cartão à vista.
5. **Frase sobre o Pix nas telas:** "No Pix, o recebedor aparece como o titular da conta do Mercado Pago" (neutra) ou
   "...como o responsável pelo site"? Recomendo a **neutra**; ajustar depois do Pix de R$ 1 se aparecer algo diferente.
6. **Anúncios do AdSense dentro da matéria patrocinada?** Recomendo **manter** (a política do Google aceita com selo e
   `rel="sponsored"`; tirar só se o anunciante pedir, como extra futuro).
7. **Preços que o dono ainda não definiu** (etapas 2 e 3): prorrogação **+6 meses R$ 19,90 / +12 meses R$ 34,90 /
   permanente R$ 39,90**; pacote de 3 com **20% de desconto** (3 pequenas R$ 119,90; 3 maiores R$ 214,90); extras:
   destaque na home 7 dias **R$ 29,90**, Instagram feed + Stories **R$ 39,90**, escrito pela redação **R$ 59,90**, Reel
   narrado **R$ 79,90**. Recomendo esses como ponto de partida.
8. **Retirada antecipada:** se o conteúdo passar a violar a lei ou as regras (ex.: o site do link vira cassino), o site
   tira do ar sem reembolso? Recomendo **sim, escrito nos termos**, com aviso ao cliente.
9. **Linha "faz parte da Rede Kest" no rodapé dos 4 sites** (PT23)? Recomendo **sim, na etapa 2**, sem link e discreta.
10. **Conflito com o mídia kit do criasite** (`criasite/docs/midia-kit.md`): lá o patrocinado é "escrito pela equipe" e
    promete "número de leituras 30 dias depois"; aqui o cliente envia o texto e não há relatório (decisão do dono).
    Recomendo: no criasite, o formato padrão vira o deste plano (texto do cliente, revisado, sem relatório) e "escrito
    pela redação" fica como extra (PT26); ajustar o mídia kit quando ele for executado.

## Promoção de ano novo (temporário, 2026-12-29)

- Código: `app/patrocinado/promocao.ts` (datas, tabela e textos), `promocao.server.ts` (quem recebe e envio) e `promocao-card.tsx`. Nada acontece sem clique, e o servidor recusa antes de `PROMO_INICIO`.
- Recebe o e-mail: pedido criado antes de 02/01/2027, sem nenhum envio, expirado ou com link aberto; um por endereço. O link passa a valer 15 dias.
- Pedido aprovado e não pago: valor recalculado pela tabela nova, prazo de 15 dias, com ou sem Mercado Pago.
- O e-mail só sai com a tabela nova no ar. Quem já recebeu não recebe de novo; falha pode ser reenviada (evento `email`, tipo `promo_ano_novo`).
- Desfazer os preços: Mudar preços → "Voltar ao padrão". Depois de fevereiro, os três arquivos podem ser apagados.
