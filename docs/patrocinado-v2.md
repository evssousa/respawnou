# Matérias patrocinadas v2: autoatendimento, Vitrine de jogos e extras pagos

> **2026-11-28 (dono):** o bloco "FORMATO 02 · SOB CONSULTA · Parcerias" foi **desligado** no `/anuncie` e no mídia kit
> (`PARCERIAS_ATIVAS = false` em `app/midia-kit/config.ts`) até definir como fica junto com os extras deste plano. Decidir na execução.

## Status da execução (2026-12-02)

**P2-1 a P2-18 feitos no código; P2-19 (build e testes) feito; falta a conferência em produção (P2-19, item 3) e o recibo de
migration no log do Coolify.** Passos: P2-1 migration 022 ✅ · P2-2 tipos/config/preços ✅ · P2-3 agenda pura ✅ · P2-4 Vitrine pura +
checagem ✅ · P2-5 editoria Vitrine ✅ · P2-6 envio/rascunho ✅ · P2-7 link do cliente (Vitrine, ficha, vídeo, extras) ✅ · P2-8
aprovação e cobrança com extras ✅ · P2-9 reservar/aplicar/comprar depois (`extras.server.ts`) ✅ · P2-10 compra depois no link ✅ ·
P2-11 dados da home e lateral (`findBoosted`, `getBoosts`) ✅ · P2-12 home ✅ · P2-13 matéria (lateral, ficha, botão, sem AdSense do
meio) ✅ · P2-14 autoatendimento (`autoatendimento.server.ts`) ✅ · P2-15 `/anuncie/pedir` ✅ · P2-16 link com pedido do site ✅ ·
P2-17 painel ✅ · P2-18 textos e e-mails ✅ · P2-19 `tsc`, testes e `npm run build` ✅ · P2-20 docs ✅. Decisões de execução: perguntas
1 a 11 seguiram as recomendações; o botão de ação não aparece no pacote Vitrine; a migration usa `ADD COLUMN IF NOT EXISTS`
(MariaDB); o botão fica em `posts.sponsor_meta` lido e regravado em JS (sem `CAST(? AS JSON)`, que o MariaDB não tem).

Plano de 2026-11-28, escrito pelo `planejador` a partir dos pedidos do dono do mesmo dia. Executor: Sonnet, na ordem dos
passos **P2-1 a P2-20**. Continua o [patrocinado.md](patrocinado.md) (etapas 1 e 2 no ar, com pagamento real) e substitui
a "Etapa 3 / PT24" de lá. Piloto no Respawnou; tudo no módulo copiável `app/patrocinado/` para animeprofile → vibecoin → criasite.

Marcadores: **[NÚCLEO]** = igual nos 4 sites (copiar sem mexer) · **[SITE]** = muda em cada site.

## Objetivo

1. O cliente começa o pedido sozinho pelo site (nome + e-mail → recebe o link pessoal por e-mail), sem o dono criar nada.
2. Uma editoria própria para quem divulga o próprio jogo (**Vitrine**), com um pacote próprio que tem ficha do jogo,
   botão da loja e trailer.
3. Extras pagos e baratos que o cliente monta no pacote (destaque na home, card na lateral das matérias, botão de ação),
   cobrados na mesma order e também compráveis depois, cada um com período próprio que vence sozinho.

## Contexto

- Hoje (`patrocinado.md`): o pedido só nasce no painel (`/admin/patrocinado` → "+ Novo pedido" → `criarPedido` em
  `app/patrocinado/pedidos.server.ts`), que manda o link pessoal por e-mail (`avisarCliente`, status `aguardando_envio`).
  O `/anuncie` (`app/routes/advertise.tsx`) diz "Não há formulário público" e o botão "Pedir uma matéria" é um `mailto:`.
  Isso obriga o dono a ler cada e-mail, criar o pedido e responder. A maioria dos e-mails é de quem quer divulgar o próprio
  jogo (web, Steam, Roblox, celular, indie).
- A decisão antiga "Não existe página pública de envio" (`patrocinado-decisoes.md`, Fluxo 1) foi **revista pelo dono em
  2026-11-28**: o cliente pode pedir o link pelo site. Continua valendo: link pessoal com prazo, conteúdo só entra pelo
  link, aprovação manual, pagamento só depois da aprovação.
- A regra atual "patrocinada não entra no destaque da home" (`NOT_SPONSORED` em `findFeatured`,
  `app/lib/repo/mysql.server.ts` linha ~214, e o texto do `/anuncie` e de `app/midia-kit/config.ts`) também é revista: o
  dono acha que o destaque dá credibilidade ao anunciante. Ela vira "só entra na home quem comprou o extra, por pouco tempo,
  com o selo".
- Preços já são editáveis no painel (`settings.sponsored_prices`, `app/patrocinado/precos.ts` + `precos.server.ts`).
  Pagamentos ficam em `sponsored_payments` (migration 020: `inicial` e `prorrogacao`, referência `rsp-<id>-p<pagamento>`).
  A prorrogação (`prorrogacao.server.ts`) é o modelo para "comprar depois".
- Última migration: `021_links_termos.sql`. A nova é a **022**. O executor aplica e confere sozinho (permissão do dono de
  2026-11-28): log do Coolify com `[migrate] 1 aplicada(s): 022_patrocinado_v2`.
- E-mail: `app/lib/mail.server.ts` (`mailConfigured()`, `sendMail({ to, replyTo, subject, text, html })`) já funciona.
- O app roda num único processo Node na VPS (Coolify): um "cadeado" em memória basta para a agenda dos extras.
- O Instagram ainda não está conectado (IG0 pendente) e o 1º vídeo real na VPS ainda não foi feito: extras de Instagram e
  Reel **não** entram agora.

---

## Decisões deste plano (com o porquê)

| # | Assunto | Decisão | Por quê |
|---|---|---|---|
| D1 | Como o cliente começa | Página **`/anuncie/pedir`**: nome, e-mail, "o que quer divulgar" e link opcional → o site cria o pedido (`origin = 'site'`) e manda o **link pessoal** por e-mail. **Abrir o link é a confirmação do e-mail** (só o dono da caixa tem o token). | Zero passo extra para o cliente; reaproveita 100% o link e os e-mails que já existem. O conteúdo só entra pelo link, então só entra conteúdo de quem provou ter o e-mail. |
| D2 | Pedido não aberto | Pedido do site **não aberto em 48 h** é cancelado em silêncio (sem e-mail) e some das listas do painel. | Evita mandar um 2º e-mail ("link expirou") para alguém que talvez nem pediu, e mantém a fila limpa de lixo. |
| D3 | Antispam | **Sem chave externa**: campo isca (honeypot), tempo mínimo de preenchimento com carimbo assinado (HMAC), limites por IP (3/h, 6/dia), por e-mail (1 pedido aberto; reenvio do mesmo link no máx. 2×/dia) e global (40/dia), nome sem link/@, chave liga/desliga no painel. Turnstile **só se** o spam passar disso (pergunta 9). | O formulário não aceita texto livre que vá no e-mail, então o único abuso real é mandar o nosso e-mail para terceiros; os limites cortam isso. Turnstile exige conta e script de terceiro (e banner de cookies). |
| D4 | Mensagem de sucesso | Sempre a mesma ("se o e-mail estiver certo, o link chega em minutos"), exista ou não pedido aberto para o e-mail. | Não revela quem já é cliente. |
| D5 | Aviso ao dono | E-mail para a caixa do site **quando o cliente abre o link pela 1ª vez** (pedido confirmado) + contador na home do painel. O aviso de envio para análise (`avisarDono`) continua. | Avisar na criação geraria aviso de spam; na abertura só chega quem é real. |
| D6 | Jogos | **Editoria nova "Vitrine"** (`/vitrine`), 100% publicidade, com **pacote próprio "Vitrine do jogo"** (ficha + botão da loja + trailer). Ver comparação abaixo. | Dá um destino claro e vendável ("sua página na Vitrine"), separa a divulgação dos jogos da cobertura editorial (credibilidade das Notícias) e vira uma página de SEO de "jogos independentes". |
| D7 | Destaque na home | Permitido **só como extra pago**, por 24/48/72 h, 1 anunciante por vez em cada vaga, **intervalo mínimo de 24 h** entre dois destaques principais pagos, selo "PUBLICIDADE" visível no card. A matéria editorial que sairia do destaque desce para o 1º lugar do Log. | Credibilidade para o anunciante sem tomar a home: no máximo metade do tempo há destaque pago, nada editorial some, e o período curto é explicado ao cliente. |
| D8 | Agenda | Cada extra com período é **reservado na próxima vaga livre** no momento do pagamento (a partir da entrada no ar). O cliente vê a "próxima vaga" antes de pagar. | Justo (quem paga tem a vaga inteira, sem dividir exposição) e simples de explicar. |
| D9 | Lateral das matérias | Card "Publicidade em destaque" na lateral, **até 4 anunciantes ao mesmo tempo**, sorteio a cada página aberta, nunca em Reviews, em matéria patrocinada nem na prévia. | Cada página mostra 1 card; com até 4 ativos cada um fica com ~25% das exibições, o que é dito ao cliente. Fora de Reviews para ninguém achar que o anúncio tem a ver com a nota. |
| D10 | Extras agora | **Destaque principal**, **Log de transmissões**, **Lateral das matérias** e **Botão de ação**. Vídeo do YouTube passa a ser **incluído** (sem custo) em todos os pacotes. Depois: Instagram (após IG0), Reel narrado (após o 1º vídeo real), Topo da Vitrine (quando ela tiver volume), Escrito pela redação. Matéria em inglês: não (o site não tem versão em inglês). | Os 4 escolhidos não dão trabalho manual nenhum (tudo automático) e não dependem de nada pendente. Vídeo embutido não custa nada e melhora a página. |
| D11 | AdSense | A matéria patrocinada **mantém** os anúncios da lateral e do fim, mas **perde o anúncio do meio do texto** (sempre, com ou sem extra). Extra "sem anúncios" fica para depois da aprovação do AdSense (pergunta 7). | O anúncio no meio corta a mensagem que o cliente pagou e pode mostrar concorrente logo acima do botão dele; o da lateral/fim mantém a receita. O AdSense ainda nem foi aprovado, então a perda é zero hoje. |
| D12 | Cobrança | Extras escolhidos no envio entram no **mesmo valor** da aprovação (uma order só). Comprados depois: nova linha em `sponsored_payments` (`kind = 'extra'`), referência `rsp-<id>-p<pagamento>` (o formato que já existe). | Reaproveita o fluxo da prorrogação sem mudar `referencia.ts`. |

### Vitrine: editoria nova × tag dentro de uma editoria (D6)

| Opção | Prós | Contras |
|---|---|---|
| **A. Editoria nova `/vitrine` (recomendada)** | Página própria para mandar ao cliente e para o Google; Notícias/Artigos ficam só editoriais; pacote com ficha padronizada; aparece no menu só quando tiver conteúdo (`availability.ts`) | Mexe em `SECTIONS`, `routes.ts`, menu e alguns consumidores; uma editoria só de publicidade precisa dizer isso claramente no topo |
| B. Tag "Vitrine" em Notícias ou Artigos | Nada novo de rota/menu | Divulgação de jogo misturada com a cobertura (pior para credibilidade); sem página de destino boa; sem ficha |
| C. Editoria mista (redação + pagos) | Mais conteúdo na página | Mistura pago e editorial na mesma lista: exatamente o que a política editorial evita |

Regras da Vitrine: só recebe o pacote `vitrine`, e o pacote `vitrine` só vai para a Vitrine. Nunca Reviews. O robô não
escreve nela. Selo "Publicidade" como em toda patrocinada. Quem divulga jogo ainda pode comprar "Matéria pequena/maior"
em Notícias (ex.: anúncio de lançamento) se preferir (pergunta 2).

---

## Banco: migration `db/migrations/022_patrocinado_v2.sql`

```sql
-- 022: patrocinado v2 (docs/patrocinado-v2.md): pedido pelo site, pacote Vitrine, extras pagos com agenda.
SET NAMES utf8mb4;

ALTER TABLE sponsored_orders
  ADD COLUMN origin             ENUM('painel','site') NOT NULL DEFAULT 'painel' AFTER token,
  ADD COLUMN email_confirmed_at DATETIME     NULL AFTER contact_email,     -- 1ª abertura do link (UTC); painel = NULL
  ADD COLUMN ip_hash            CHAR(64)     NULL AFTER email_confirmed_at, -- sha256(ip + segredo): limites por IP
  ADD COLUMN lead               JSON         NULL AFTER ip_hash,            -- {"tipo":"jogo|loja|evento|outro","link":"https://..."}
  ADD COLUMN game               JSON         NULL AFTER links,              -- ficha da Vitrine (ver P2-4)
  ADD COLUMN video_url          VARCHAR(300) NULL AFTER game,               -- YouTube opcional (todos os pacotes)
  ADD COLUMN extras             JSON         NULL AFTER video_url,          -- [{"codigo":"home_principal","opcao":"24h"},{"codigo":"botao","opcao":"sempre","url":"...","label":"..."}]
  MODIFY COLUMN package ENUM('pequena','maior','vitrine') NULL,
  ADD KEY ix_sponsored_origin (origin, created_at),
  ADD KEY ix_sponsored_email (contact_email, created_at),
  ADD KEY ix_sponsored_ip (ip_hash, created_at);

-- Dados da matéria publicada que a página precisa (ficha do jogo, botão de ação). Só patrocinadas usam.
ALTER TABLE posts
  ADD COLUMN sponsor_meta JSON NULL AFTER sponsored_until;   -- {"jogo":{...},"botao":{"url":"...","label":"..."}}

ALTER TABLE sponsored_payments
  MODIFY COLUMN kind ENUM('inicial','prorrogacao','extra') NOT NULL,
  ADD COLUMN itens JSON NULL AFTER opcao;                    -- extra comprado depois: o mesmo formato de sponsored_orders.extras

-- Cada extra contratado (uma linha por extra pago). Visível quando starts_at <= agora < ends_at (ends_at NULL = enquanto a matéria estiver no ar).
CREATE TABLE IF NOT EXISTS sponsored_boosts (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_id    INT UNSIGNED NOT NULL,
  payment_id  INT UNSIGNED NULL,                             -- sponsored_payments.id que pagou
  kind        VARCHAR(20)  NOT NULL,                         -- home_principal | home_log | lateral | botao
  opcao       VARCHAR(10)  NOT NULL,                         -- 24h | 48h | 72h | 7d | 15d | 30d | sempre
  price_cents INT UNSIGNED NOT NULL,
  starts_at   DATETIME     NOT NULL,                         -- UTC
  ends_at     DATETIME     NULL,                             -- UTC; NULL = sem fim próprio (botão)
  status      ENUM('agendado','cancelado') NOT NULL DEFAULT 'agendado',
  data        JSON         NULL,                             -- botão: {"url","label"}
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_boost_janela (kind, status, starts_at, ends_at),
  KEY ix_boost_order (order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO schema_migrations (version) VALUES ('022_patrocinado_v2');
```

Cuidados: o `MODIFY ... ENUM` precisa repetir **todos** os valores antigos na mesma ordem (senão o MySQL rejeita ou
apaga dados). `posts.section` é `VARCHAR(20)`: `vitrine` cabe sem mudar nada. Atualizar `docs/banco-de-dados.md`.

---

## Regras de exibição (o código precisa garantir)

| Extra (`codigo`) | Onde aparece | Opções (padrão de preço) | Vagas ao mesmo tempo | Regras |
|---|---|---|---|---|
| `home_principal` Destaque principal | "Transmissão principal" da home (o bloco grande) | 24 h R$ 24,90 · 48 h R$ 44,90 · 72 h R$ 59,90 | **1** | Intervalo mínimo de **24 h** entre o fim de um e o começo do próximo (`intervaloHoras` no `config.ts`). A matéria editorial do destaque desce para o 1º item do Log. Capa com **≥ 1200 px de largura** (conferido no envio). |
| `home_log` Log de transmissões | Lista "Log de transmissões" ao lado do destaque, **sempre na 3ª posição** (visível no celular) | 24 h R$ 9,90 · 48 h R$ 17,90 · 72 h R$ 24,90 | **1** | Se o mesmo pedido também tem destaque principal, o Log é reservado para **depois** do fim do principal (nunca os dois juntos). O Log continua com 6 itens (5 editoriais + 1 pago). |
| `lateral` Publicidade em destaque | Lateral direita das matérias (`post.tsx`), acima de "Mais lidas" | 7 dias R$ 14,90 · 15 dias R$ 24,90 · 30 dias R$ 39,90 | **4** | Sorteio a cada página aberta entre os ativos. Não aparece em matérias de Reviews, em matéria patrocinada nem na prévia. |
| `botao` Botão de ação | Botão grande no fim do texto da própria matéria | enquanto estiver no ar R$ 9,90 | sem limite | Não é oferecido no pacote Vitrine (o botão da loja já vem incluído). `rel="sponsored noopener"`. |

Regras gerais:
- Na home há **no máximo 2 patrocinadas ao mesmo tempo** (1 no destaque + 1 no Log). Nenhum módulo editorial some.
- Um extra só aparece se a matéria estiver publicada pela condição `PUBLISHED` (vencida, estornada ou retirada = some
  sozinha, sem depender da varredura). Ao retirar/estornar, os extras viram `cancelado` (libera a agenda).
- Início do período: **quando a matéria entra no ar** (ou na hora do pagamento do extra comprado depois), ou na próxima
  vaga livre depois disso. Fim = início + duração da opção. Se a matéria vence antes do fim, o extra some com ela.
- Selo sempre visível: "PUBLICIDADE · <ANUNCIANTE>" em todos os cards de extra.
- `findFeatured` **continua** excluindo patrocinadas (o "destacar na home" do editor segue proibido para patrocinadas):
  patrocinada só chega à home pelo extra pago.
- Fora de tudo, como hoje: "mais lidas", relacionadas, RSS, Instagram, vídeos, compilações, links internos do robô.

---

## Arquivos afetados

Criar:
- `db/migrations/022_patrocinado_v2.sql`
- `app/patrocinado/extras.ts` **[NÚCLEO]**: tipos dos extras, soma, `proximaVaga()` (pura, testável).
- `app/patrocinado/extras.server.ts` **[NÚCLEO]**: reservar na agenda, aplicar extras pagos, compra posterior, adiar/cancelar, consultas da agenda.
- `app/patrocinado/vitrine.ts` **[NÚCLEO]**: ficha do jogo (tipo, validação), rótulo do botão pela loja, id do YouTube.
- `app/patrocinado/autoatendimento.server.ts` **[NÚCLEO]**: limites, isca, carimbo assinado, criar/reenviar pedido do site, confirmar na abertura, aviso ao dono.
- `app/routes/patrocinado-inicio.tsx`: página `/anuncie/pedir`.
- `app/components/patrocinado/ExtrasPedido.tsx` **[SITE]**: seção "Extras" (no envio e na compra posterior).
- `app/components/patrocinado/FichaVitrine.tsx` **[SITE]**: ficha do jogo na matéria.
- `app/components/patrocinado/PublicidadeLateral.tsx` **[SITE]**: card da lateral.
- `app/components/patrocinado/BotaoAnunciante.tsx` **[SITE]**: botão de ação no fim do texto.

Alterar:
- `app/patrocinado/tipos.ts`, `config.ts` **[SITE]**, `precos.ts`, `precos.server.ts`, `checagem.ts`, `pedidos.server.ts`,
  `rascunho.server.ts`, `publicar.server.ts`, `prorrogacao.server.ts`, `mercadopago.server.ts`, `avisos.server.ts`,
  `modelos.ts`, `patrocinado.teste.ts`, `README.md`.
- `app/lib/site.ts` (`SectionSlug`, `SECTIONS` com `vitrine` e `paga: true`), `app/routes.ts` (`SECTION_SLUGS` + rota
  `anuncie/pedir`), `app/lib/availability.ts` (`navFor`), `app/lib/content.server.ts` (`getSectionStats`, nova `getBoosts`),
  `app/lib/types.ts` (`Post.sponsor.meta`), `app/lib/repo/types.ts` + `mysql.server.ts` + `mock.server.ts` (`findBoosted`,
  `sponsor_meta` no `findPost`).
- `app/routes/home.tsx`, `app/components/home-modules.tsx` (`MainBroadcast`), `app/routes/post.tsx`, `app/routes/section.tsx`
  (nota no topo da Vitrine).
- Consumidores de `SECTIONS` que **não** devem mostrar a Vitrine: `app/routes/admin/settings.tsx` (`ROBOT_SECTIONS`),
  `app/routes/admin/post-new.tsx`, `app/routes/about.tsx`, `app/midia-kit/ui/MidiaKit.tsx` (lista de editorias), home
  `ModuleGrid` (via `getSectionStats`). Conferir `mock.server.ts` (não gerar posts de exemplo na Vitrine).
- `app/routes/patrocinado-pedido.tsx`, `app/routes/admin/patrocinado.tsx`, `app/routes/admin/patrocinado-pedido.tsx`,
  `app/routes/admin/home.tsx`, `app/routes/advertise.tsx`, `app/components/PacotesPatrocinado.tsx`, `app/midia-kit/config.ts`,
  `app/routes/editorial.tsx` (`#patrocinio`).
- Docs: `docs/patrocinado-v2.md` (marcar passos), `docs/patrocinado.md` (nota no topo da etapa 3), `docs/banco-de-dados.md`,
  `docs/admin.md`, `docs/README.md`, `docs/decisoes.md`, `app/patrocinado/README.md`.

---

## Design (tema "Central de Comando", só escuro — os mesmos tokens do link do cliente)

**Direção visual:** a mesma linguagem do link do cliente e do `/anuncie`: terminal sóbrio, cantos chanfrados (`.ch` 18 px
nos blocos, `.chs` 8 px em botões/opções), rótulos mono com `>`, verde-limão só em ação/seleção e no selo. Nada de
banner chamativo, gradiente novo, ícone de "estrela"/"fogo" ou contagem regressiva de urgência. Publicidade na home e na
lateral tem que parecer **parte do site, mas claramente marcada**: o olho lê "PUBLICIDADE" antes do título.

**Tokens (de `app/app.css`, não criar novos):** `ink #060807` fundo · `ink-2 #0c110c` cartões · `ink-3 #111611`
selecionado/hover · `paper #eef3ea` texto forte · `body #b4bfb0` texto corrido · `muted #8a9787` apoio · `line #1c241a` e
`line-soft #243022` bordas · `acc #c8ff2e` ação/seleção/selo · `warn #ffb020` erro/alerta. Fontes: `font-display` (Anton,
maiúsculas) títulos e preços; `font-mono` (JetBrains Mono) rótulos `text-xs font-bold uppercase`; `font-sans` (Inter)
texto 15–16 px. Sem sombras, sem raio. Espaços: `gap-10` entre seções, `gap-5` dentro de bloco, `p-5 sm:p-6` em cartões.
Áreas de toque `min-h-11` (44 px). Foco: `outline 2px acc` (`has-[:focus-visible]:outline` nos `label` de opção, como o
componente `Opcao` de `patrocinado-pedido.tsx`).

**Reuso obrigatório:** `Opcao`, `Faixa`, `inputCls`, `rotulo` de `app/routes/patrocinado-pedido.tsx` (mover `Opcao`,
`Faixa`, `inputCls` e `rotulo` para `app/components/patrocinado/form-ui.tsx` **[SITE]** e importar nas duas páginas);
`SectionTitle`, `Art`, `Hud`, `Kicker`, `Badge` de `~/components/ui`; `AdminShell`, `Card`, `Stat`, `Pill`, `Button`,
`Field`, `inputCls`, `Notice`, `when` de `app/components/admin-ui.tsx`; `PacotesPatrocinado` (`app/components/PacotesPatrocinado.tsx`).

### Tela 1 — `/anuncie/pedir` (página pública de início do pedido)

Hierarquia: **1º** título + promessa ("seu link chega no e-mail"), **2º** o formulário curto e o botão verde, **3º** os 4
passos e o "você só paga depois da aprovação" ao lado, **por último** o caminho alternativo por e-mail.

`<main id="conteudo" className="mx-auto flex max-w-[1180px] flex-col gap-10 px-4 pt-8 pb-16 sm:px-6">`

1. **Cabeçalho** (igual ao do link do cliente): kicker mono `text-acc` "> PUBLICIDADE · PEDIR UMA MATÉRIA"; `h1`
   `font-display text-5xl sm:text-7xl uppercase leading-[0.9]` "Divulgue no <span text-acc>Respawnou</span>"; linha
   `text-lg text-body max-w-2xl`: "Informe seu nome e e-mail. Mandamos na hora um link pessoal para você montar a matéria,
   escolher o pacote e ver o preço. Você só paga depois da aprovação."
2. **Corpo** `grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]`:
   - Esquerda: `Form method="post"` dentro de `div.ch bg-ink-2 p-5 sm:p-6 flex flex-col gap-5` com `noValidate={false}`:
     - "Seu nome" (`input name="nome" autoComplete="name" required minLength=2 maxLength=60`, `inputCls`).
     - "Seu e-mail" (`type="email" name="email" autoComplete="email" required maxLength=190`) + dica `text-xs text-muted`
       "O link pessoal chega neste e-mail. Abrir o link confirma que o e-mail é seu."
     - "O que você quer divulgar?" `role="radiogroup"` com 4 `Opcao` em `grid gap-2 sm:grid-cols-2`, cada uma com nome mono
       `text-xs font-bold uppercase text-paper` e dica `text-xs text-muted`:
       `jogo` "MEU JOGO" / "Steam, itch.io, Roblox, celular ou navegador. Vai para a Vitrine." ·
       `loja` "LOJA, PRODUTO OU SERVIÇO" / "Periféricos, cursos, serviços para quem joga." ·
       `evento` "EVENTO OU CAMPEONATO" / "Torneios, feiras, lives especiais." ·
       `outro` "OUTRO" / "Conte no próprio link." Padrão: nenhuma marcada; obrigatório.
     - "Link (opcional)" `type="url" name="link" placeholder="https://..."` dica "Página do jogo, loja ou site."
     - Isca: `<div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden"><label>Não preencha<input name="empresa" tabIndex={-1} autoComplete="off" /></label></div>`
       (o `form` precisa de `relative`).
     - `<input type="hidden" name="t" value={loaderData.carimbo} />` (carimbo assinado, P2-14).
     - Caixa obrigatória: "Li o que [não aceitamos](/anuncie#nao-aceitamos) (apostas, cripto com promessa de ganho, adulto...)."
     - Botão `button.chs w-full min-h-14 bg-acc px-5 font-display text-2xl uppercase text-ink hover:bg-paper
       disabled:opacity-70` "RECEBER MEU LINK →"; enviando: "ENVIANDO…" e `disabled`.
     - Erros: mesma caixa do link do cliente (`border-l-4 border-warn bg-ink-2 p-4`, "> CONFIRA OS CAMPOS", foco nela) e
       `border-warn` + `aria-invalid` no campo.
   - Direita: `aside.ch bg-ink-2 p-5 sm:p-6 flex flex-col gap-4 self-start lg:sticky lg:top-[92px]`: mono `text-acc`
     "> COMO FUNCIONA"; `ol` com 4 itens (número `font-display text-3xl text-acc` + texto `text-sm text-body`):
     "1 Você recebe o link no e-mail" · "2 Monta a matéria: texto, imagens, pacote e extras" · "3 A redação revisa em até 2
     dias úteis" · "4 Aprovada, você paga por Pix ou cartão e ela entra no ar"; linha tracejada; "A PARTIR DE" mono +
     `font-display text-5xl text-paper` com `aPartirDe(precos)`; `text-sm text-body` "Se não aprovarmos, nada é cobrado.";
     `TextLink` "Ver pacotes, extras e regras →" para `/anuncie#patrocinado`.
   - Celular (< 1024 px): formulário, depois o "Como funciona".
3. **Rodapé da página** `p.text-sm text-muted max-w-[720px]`: "Prefere por e-mail? Escreva para contato@respawnou.com.br
   com o assunto “Publicidade”."

**Estados:**
- **Enviado** (action devolve `{ ok: true }`): o formulário vira `div.ch border border-acc bg-ink-2 p-6 flex flex-col gap-3`
  com "> CONFIRA SEU E-MAIL" (mono acc), `font-display text-4xl uppercase` "O link está a caminho", texto: "Se o endereço
  <strong>{email}</strong> estiver certo, o link chega em até 5 minutos. Procure também em Spam e Promoções. O link vale 7
  dias; se não abrir em 48 horas, ele é cancelado." + "Não chegou? Escreva para contato@respawnou.com.br." Foco vai para o
  título (`tabIndex={-1}`). Sem botão de reenviar (evita repetição); o cliente pode voltar e enviar de novo (o limite trata).
- **Limite de IP / global** (`{ erro: "limite" }`): `Faixa tom="warn" titulo="MUITOS PEDIDOS"` "Recebemos muitos pedidos
  deste endereço hoje. Tente amanhã ou escreva para contato@respawnou.com.br." (formulário continua embaixo, desabilitado).
- **Desligado no painel ou sem SMTP** (loader devolve `aberto: false`): no lugar do formulário, `Faixa tom="warn"
  titulo="PEDIDOS POR E-MAIL"` "No momento, os pedidos são feitos por e-mail." + botão `a.chs` verde "ESCREVER PARA
  CONTATO@ →" (`mailtoKit` como em `advertise.tsx`).

SEO/medição: `meta` `{ title: "Pedir uma matéria patrocinada · Respawnou" }` + `robots: noindex, follow`; fora do sitemap
e do `DOC_PAGES`; sem `<AdSlot>` (o `NO_ADS` de `app/lib/ads.ts` já cobre `/anuncie/...`); visitas e GA contam normalmente
(é a página do funil). `Cache-Control: private, no-store` no loader e na action (carimbo é por visita).

**Critério de pronto:** em 375 px o formulário cabe sem rolagem lateral, as 4 opções empilham e o botão fica com 56 px de
altura; em 1440 px o "Como funciona" fica fixo ao rolar; Tab passa por todos os campos com contorno verde e **pula** a isca;
enviar com o campo isca preenchido mostra o mesmo "O link está a caminho" e não cria pedido nem manda e-mail.

### Tela 2 — Link do cliente (`/pedido-patrocinado/:token`), mudanças

Ordem nova das seções (numeração calculada, sem buracos): **01 Quem anuncia · 02 O pacote · 03 O jogo** (só Vitrine) **·
04 Imagens · 05 A matéria · 06 Links e vídeo · 07 Extras · 08 Quando publicar**.

- **01:** pedido `origin = 'site'`: o e-mail aparece `readOnly` com `bg-ink-2 text-muted` e dica "Confirmado ao abrir este
  link. Para trocar, peça um novo link em /anuncie/pedir." (trocar o e-mail aqui furaria a confirmação). A action ignora o
  campo `email` nesses pedidos.
- **02 O pacote:** 3 cartões (`grid gap-3 sm:grid-cols-3`): Matéria pequena, Matéria maior, **Vitrine do jogo**. O cartão
  Vitrine tem, abaixo dos limites, um selo `chs bg-acc px-2 font-mono text-[10px] font-bold text-ink` "PARA JOGOS". Se o
  pedido veio de `/anuncie/pedir` com `lead.tipo = 'jogo'` e ainda não tem pacote, a Vitrine vem marcada. Limites mostrados:
  "150 A 600 PALAVRAS", "1 A 5 IMAGENS", "BOTÃO DA LOJA + ATÉ 2 LINKS", "FICHA + TRAILER".
- **Editoria:** para `pequena`/`maior`, o seletor atual (sem a Vitrine). Para `vitrine`, o seletor some e aparece em seu
  lugar a linha mono `text-xs text-muted` "EDITORIA: VITRINE (JOGOS APRESENTADOS POR QUEM FEZ)".
- **03 O jogo** (só `vitrine`), `fieldset` no mesmo estilo, `grid gap-5 sm:grid-cols-2`:
  "Nome do jogo" (obrigatório, 2–60) · "Desenvolvedor ou estúdio" (obrigatório, 2–60) · "Gênero" (obrigatório, até 40,
  placeholder "Plataforma 2D, roguelike...") · "Situação" (`select`: Já lançado / Em acesso antecipado / Demo disponível /
  Em breve) + "Data de lançamento" (`input type="date"`, só se "Em breve", opcional) · "Preço" (`select`: Grátis / Grátis
  com compras no jogo / Pago) + "Valor" (texto até 20, só se "Pago", ex. "R$ 19,99") · **Plataformas** (ocupa 2 colunas):
  chips de seleção múltipla `label.chs min-h-10 border px-3 font-mono text-xs font-bold` com `input type="checkbox" sr-only`,
  marcado `border-acc bg-ink-3 text-acc` com "✓ " antes; opções PC, PLAYSTATION, XBOX, SWITCH, CELULAR, NAVEGADOR, ROBLOX;
  mínimo 1 · **Link da loja** (2 colunas, obrigatório, `https://`) com prévia ao vivo do rótulo do botão em mono
  `text-[11px] text-acc` "O BOTÃO VAI DIZER: VER NA STEAM →" (de `rotuloLoja()`, P2-4).
- **06 Links e vídeo:** acrescentar no fim "Vídeo do YouTube (opcional)" (`type="url"`, dica "Trailer ou gameplay. Entra
  depois do 1º parágrafo.", na Vitrine o rótulo vira "Trailer do YouTube (opcional)"). Erro se não for YouTube.
- **07 Extras** — componente `ExtrasPedido` (abaixo).
- **Resumo (aside):** depois de "PUBLICAÇÃO", uma linha por extra marcado (`dt` "+ DESTAQUE PRINCIPAL 24 H", `dd` "R$ 24,90",
  `dd` à direita com `text-right`), e o TOTAL soma tudo. Embaixo do total, se houver extra com período: `text-xs text-muted`
  "Os extras começam quando a matéria entrar no ar, na próxima vaga livre."

#### Componente `ExtrasPedido` (`app/components/patrocinado/ExtrasPedido.tsx`)

Props: `{ catalogo, precos, vagas, selecionados, onChange, pacote, capaLargura, modo: "envio" | "depois" }`.

- `fieldset.ch bg-ink-2 p-5 sm:p-6 flex flex-col gap-4`, `legend` "> 07 · EXTRAS (OPCIONAL)".
- Texto `text-sm text-body max-w-[60ch]`: "Apareça mais, por pouco tempo. Os períodos são curtos de propósito: a home e as
  laterais mudam o dia todo com a cobertura da redação, e cada vaga é de um anunciante por vez. Tudo com o selo “Publicidade”."
- Lista `ul.flex.flex-col.gap-3`, um `li` por extra **ligado no painel** (e `botao` some no pacote Vitrine). Cada item:
  - `div.chs border p-4 flex flex-col gap-3` — normal `border-line-soft bg-ink`, hover `border-acc/60`, marcado `border-acc bg-ink-3`.
  - Linha de cima `flex items-start gap-4`: **esquema** (miniatura de onde aparece, abaixo) · bloco com `label` contendo
    `input type="checkbox" className="size-4 accent-[var(--color-acc)]"` + nome mono `text-xs font-bold uppercase
    text-paper` e, embaixo, descrição `text-xs text-muted` · à direita `font-mono text-[11px] text-muted` "A PARTIR DE" +
    `font-display text-2xl text-paper` com o menor preço.
  - **Esquema** `div aria-hidden className="relative h-12 w-[72px] shrink-0 border border-line-soft bg-ink-2"` com
    retângulos `absolute` em `bg-line-soft` (o resto da página) e **um** em `bg-acc` (o lugar do extra):
    `home_principal` = retângulo grande à esquerda (`left-1 top-1 bottom-1 w-[44px]` acc) + coluna fina à direita (line-soft);
    `home_log` = grande à esquerda (line-soft) + 3 traços à direita, o do meio em acc;
    `lateral` = coluna de texto à esquerda (line-soft) + quadrado no topo da coluna direita em acc;
    `botao` = 3 linhas de texto (line-soft) + barra larga embaixo em acc.
  - Marcado: aparece embaixo a fileira de opções `role="radiogroup" grid grid-cols-3 gap-2` com `Opcao` pequenos (rótulo
    mono `text-[11px]` "24 H" / "48 H" / "72 H" ou "7 DIAS"..., preço `font-display text-xl`), a 1ª opção marcada por
    padrão; e a linha mono `text-[11px] text-muted` "PRÓXIMA VAGA: ASSIM QUE ENTRAR NO AR" ou "PRÓXIMA VAGA: A PARTIR DE
    02/12 ÀS 10:00" (de `vagas[codigo]`). `lateral` acrescenta "ATÉ 4 ANUNCIANTES DIVIDEM AS EXIBIÇÕES".
  - `botao` marcado: em vez das opções, 2 campos `grid gap-2 sm:grid-cols-[1fr_220px]`: "Endereço https://..." e "Texto do
    botão (até 30)" com placeholder "Comprar agora".
  - `home_principal` com capa < 1200 px de largura: linha `text-xs text-warn` "▲ A capa precisa ter pelo menos 1200 px de
    largura para o destaque principal." e o envio é barrado no servidor.
- Descrições: `home_principal` "Sua matéria no bloco grande do topo da home." · `home_log` "Na lista ao lado do destaque,
  sempre em 3º lugar." · `lateral` "Card na lateral das matérias do site (fora de Reviews)." · `botao` "Botão grande no fim
  da sua matéria, levando ao seu link."
- Campos enviados: `extra` (vários, valor = código) e `extra_<codigo>` (opção), `botao_url`, `botao_label`.
- `modo="depois"`: mesma lista, sem o número na legenda ("> EXTRAS"), com um total próprio e o botão
  `button.chs min-h-14 w-full bg-acc font-display text-2xl uppercase text-ink` "PAGAR EXTRAS · R$ 34,80 →" (desabilitado
  sem seleção), dentro de um `Form method="post"` com `intent=extras`.

**Compra depois (estados `pago` e `no_ar` do link):** abaixo da `Faixa` "NO AR"/"PAGAMENTO CONFIRMADO", um bloco
`section.ch bg-ink-2 p-5 sm:p-6 flex flex-col gap-4` com:
1. "> SEUS EXTRAS" e a lista dos já contratados (`ul` mono `text-xs`): "DESTAQUE PRINCIPAL · 02/12 10:00 → 03/12 10:00 ·
   ATIVO" (estado em `text-acc` ATIVO, `text-paper` AGENDADO, `text-muted` ENCERRADO). Vazio: não mostra a lista.
2. `ExtrasPedido modo="depois"` (só os extras que ainda cabem: `botao` some se já tiver; nada aparece se a matéria vence
   em menos de 3 dias).
A `Prorrogar` continua onde está.

**Critério de pronto (Tela 2):** em 375 px os 3 pacotes empilham, os chips de plataforma quebram linha, o esquema dos
extras fica à esquerda do nome sem espremer o preço; marcar/desmarcar extras muda o TOTAL na hora; Vitrine marcada esconde
o seletor de editoria e mostra a seção 03; enviar Vitrine sem link da loja dá erro no campo e na caixa do topo.

### Tela 3 — Home: destaque e Log com patrocinada

**`MainBroadcast` com prop nova `patrocinado?: { nome: string }`** (`app/components/home-modules.tsx`):
- `Hud left="> TRANSMISSÃO PATROCINADA" right="PUBLICIDADE"` (sem o "● REC" piscando).
- `Badge`: "PUBLICIDADE // {NOME EM MAIÚSCULAS}" no lugar de "{kicker} // {ago}".
- Embaixo do resumo: `p.font-mono text-[11px] text-muted` "Conteúdo pago por {nome}." (texto, sem link: o card inteiro já é link).
- Título continua `h1`, mesmo tamanho; hover igual (o destaque pago não ganha cor nem borda diferente: o selo faz a diferença).
- Log da direita: quando o destaque é pago, o item 1 do Log é a **matéria editorial** que estaria no destaque.

**Item pago no Log** (3ª posição, `li` normal, visível no celular):
- Coluna da hora: `span.w-11 font-mono text-xs font-bold text-acc` "PUBLI" (no lugar do horário).
- `Kicker`: "PUBLICIDADE · {NOME}".
- Título igual aos outros (`text-[15px] font-semibold`, hover `text-acc`).

**Critério de pronto:** com um destaque principal ativo (forçar no banco local), em 375 e 1440 px a 1ª coisa legível do
card é "TRANSMISSÃO PATROCINADA" / "PUBLICIDADE // NOME"; a matéria editorial que era o destaque está em 1º no Log; com um
Log ativo, a 3ª linha mostra "PUBLI" e "PUBLICIDADE · NOME"; nunca há mais de 2 patrocinadas na home; sem extras ativos a
home fica idêntica à de hoje.

### Tela 4 — Matéria: lateral, ficha da Vitrine e botão

**`PublicidadeLateral`** (no `aside` de `post.tsx`, logo depois do card "FICHA DO JOGO" se existir, senão o 1º; antes de
`MostRead`):
```
aside[aria-label="Publicidade"].ch.bg-ink-2
  Link.group.flex.flex-col (to = url da patrocinada)
    Art(aspect-video, image da capa) + Hud left="> PUBLICIDADE EM DESTAQUE"
    div.flex.flex-col.gap-2.p-4
      span.font-mono.text-[11px].font-bold.text-muted  "PUBLICIDADE · {NOME}"
      span.font-display.text-2xl.uppercase.leading-none.line-clamp-3.group-hover:text-acc  {título}
      span.text-sm.text-body.line-clamp-2  {resumo}
      span.font-mono.text-xs.font-semibold.text-acc  "LER MATÉRIA →"
```
Hover: `bg-ink-3` no card. Sem imagem: `Art` com a variante da matéria (como os outros cards). No celular o `aside` desce
para baixo do texto: o card aparece ali, sem mudança.

**`FichaVitrine`** (no topo da coluna do texto, antes do 1º `BodyBlock`, só quando `post.sponsor.meta.jogo` existe):
```
section[aria-label="Ficha do jogo"].ch.mb-8.flex.flex-col.gap-5.bg-ink-2.p-5.sm:p-6
  p.font-mono.text-xs.font-bold.text-acc  "> FICHA DO JOGO · VITRINE"
  p.font-display.text-4xl.uppercase.leading-none.text-paper  {nome do jogo}
  dl.grid.grid-cols-[auto_1fr].gap-x-4.gap-y-1.5.text-sm
    Plataformas → chips mono text-[11px] border border-line-soft px-2 (PC, CELULAR, ROBLOX...)
    Gênero · Desenvolvedor · Situação ("Já lançado" / "Em breve · 12/2026") · Preço ("Grátis" / "R$ 19,99")
  a.chs.flex.min-h-14.items-center.justify-between.gap-4.bg-acc.px-5.font-display.text-2xl.uppercase.text-ink.hover:bg-paper
     href = link da loja, target=_blank, rel="sponsored noopener"   {rotuloLoja()} <span aria-hidden>→</span>
```
No PC o botão ocupa a largura da ficha (máx. 720 px da coluna); no celular também. O card "FICHA DO JOGO" do IGDB na
lateral continua só para jogos do banco (não confundir).

**`BotaoAnunciante`** (fim do texto, depois do último bloco e antes do quadro de consenso/tags; só com `meta.botao`):
`p.font-mono.text-[11px].font-bold.text-muted.mt-8` "> LINK DO ANUNCIANTE" + o mesmo botão verde da ficha com o texto do
cliente em maiúsculas.

**AdSense na patrocinada (D11):** `adSlots = preview || post.sponsor ? [] : inArticleSlots(...)`. Lateral e multiplex
seguem a regra de hoje (`adsOk`).

**Critério de pronto:** numa matéria normal com 1 extra lateral ativo, o card aparece na lateral (PC) e abaixo do texto
(375 px) com "PUBLICIDADE · NOME"; em `/reviews/...` e numa patrocinada ele não aparece; recarregar com 2 ativos alterna
entre eles; a ficha da Vitrine mostra o botão "VER NA STEAM →" com `rel="sponsored noopener"` no HTML; a patrocinada não
tem `AdSlot kind="meio"` no HTML.

### Tela 5 — Vitrine (`/vitrine`, `section.tsx`)

Usa a listagem normal da editoria. Acrescentar, só nas seções com `paga: true`, logo abaixo do cabeçalho da editoria, uma
faixa `div.ch flex flex-wrap items-center gap-x-4 gap-y-2 border border-line-soft bg-ink-2 px-4 py-3 font-mono text-xs`:
`span.font-bold.text-acc` "> TODO CONTEÚDO DA VITRINE É PUBLICIDADE" + `span.text-body` "Jogos apresentados por quem fez,
revisados pela redação." + `Link` `ml-auto text-paper underline decoration-acc` "QUERO MEU JOGO AQUI →" para `/anuncie/pedir`.
Descrição da editoria (`SECTIONS`): "Jogos independentes, de navegador, Roblox, celular e PC apresentados pelos próprios
criadores. Todo conteúdo desta editoria é publicidade."

### Tela 6 — Painel

**`/admin/patrocinado`:**
1. Card novo **"Pedidos pelo site"** (antes de "Novo pedido"): `Field` caixa "Aceitar pedidos pelo site (/anuncie/pedir)"
   (`settings.sponsored_selfservice`, padrão ligado) + `Button` "SALVAR"; 3 `Stat` em `grid-cols-3`: "Pedidos hoje",
   "Abertos (confirmados) hoje", "Barrados hoje" (isca + limites, contados em memória desde o último início do app; legenda
   `text-xs text-muted` "desde DD/MM HH:MM"). Link "Ver a página ↗".
2. **Lista:** pedidos `origin = 'site'` ganham `span` mono `text-[10px] font-bold border border-line-soft px-1.5` "SITE"
   antes do nome; o subtítulo mostra o tipo do lead ("MEU JOGO · store.steampowered.com"). Pedidos do site **não abertos**
   não entram nas abas; embaixo das abas, linha `text-xs text-muted` "N pedidos pelo site ainda não abertos (cancelados
   sozinhos depois de 48 h)".
3. Card **"Agenda dos extras"** (depois de "Números do mês"): 3 blocos (Destaque principal, Log, Lateral), cada um com
   `ul.divide-y.divide-line` dos agendados e ativos das próximas 2 semanas: mono `text-xs` "02/12 10:00 → 03/12 10:00",
   `Link` "#12 Nome do anunciante", `Pill` "ativo" (`bg-acc/15 text-acc`) ou "agendado" (`bg-paper/10 text-paper`).
   Vazio: "Nenhum extra agendado." Embaixo: "Próxima vaga livre: ..." por bloco.
4. Card **"Preços"**: acrescentar o pacote "Vitrine do jogo" e a seção "Extras": uma linha por extra com caixa "Oferecer" e
   um campo de preço por opção (R$), no mesmo estilo dos campos que já existem.

**`/admin/patrocinado/:id`:**
- Card "Conteúdo enviado": se houver `game`, uma `dl` mono `text-xs` com a ficha + link da loja (nova aba,
  `rel="noopener noreferrer nofollow"`); se houver `video_url`, link "Vídeo ↗". Se `origin = 'site'`: linha "Pelo site ·
  {tipo} · {link} · e-mail confirmado em DD/MM HH:MM".
- Card "Decisão → Aprovar": antes do "Valor combinado", lista "Extras pedidos" com caixas **marcadas** (uma por extra, com o
  preço); desmarcar tira o extra do pedido ao aprovar. Linha de conta mono `text-xs`: "Pacote R$ 89,90 + Tempo R$ 19,90 +
  Extras R$ 34,80 = R$ 144,60" e o "Será cobrado" que já existe.
- Card novo **"Extras"** (em `pago`/`no_ar`/`encerrado`): tabela `text-sm` com extra, opção, início → fim, estado,
  valor, e dois botões por linha ainda não encerrada: "ADIAR P/ PRÓXIMA VAGA (+24 H)" e "CANCELAR EXTRA" (`tone="danger"`,
  `confirm("Cancelar este extra? O estorno, se houver, é pelo app do Mercado Pago.")`).

**`/admin` (home do painel):** pendência "N pedidos novos pelo site (abertos) →" quando houver pedido do site aberto e
ainda em `aguardando_envio`.

**Critério de pronto (painel):** com um pedido do site não aberto, ele não aparece nas abas e aparece no contador; com
extras pagos, a agenda mostra os horários certos (Brasília); desmarcar um extra no Aprovar reduz o "Será cobrado".

---

## Passos

### P2-1. Migration 022
Criar `db/migrations/022_patrocinado_v2.sql` (SQL acima). Atualizar `docs/banco-de-dados.md`. Verificar: `npx tsc
--noEmit` não muda; no deploy, log `[migrate] 1 aplicada(s): 022_patrocinado_v2`; `DESCRIBE sponsored_boosts` ok.

### P2-2. Tipos, config e preços [NÚCLEO + SITE]
- `tipos.ts`: `Pacote = "pequena" | "maior" | "vitrine"`; `ExtraCodigo = "home_principal" | "home_log" | "lateral" | "botao"`;
  `ExtraPedido { codigo; opcao; url?; label? }`; `Pedido` ganha `origin`, `emailConfirmedAt`, `lead`, `game`, `videoUrl`,
  `extras` (e `paraPedido` em `pedidos.server.ts` lê as colunas novas).
- `config.ts` **[SITE]**:
  - `PACOTES.vitrine = { nome: "Vitrine do jogo", centavos: 5990, minPalavras: 150, maxPalavras: 600, minImagens: 1, maxImagens: 5, maxLinks: 2 }`
    (os 2 links são além do link da loja).
  - `SECAO_VITRINE = "vitrine"`; `EDITORIAS` **não** ganha a Vitrine (o pacote decide).
  - `EXTRAS: Record<ExtraCodigo, { nome; curto; descricao; opcoes: Record<string, { rotulo: string; horas: number | null; centavos: number }>; capacidade: number | null; intervaloHoras: number; soNaoVitrine?: boolean }>`
    com os valores da tabela "Regras de exibição" (`home_principal` capacidade 1, intervalo 24; `home_log` 1, 0;
    `lateral` 4, 0; `botao` null, `soNaoVitrine: true`, opção `sempre` com `horas: null`).
  - `CAPA_MIN_DESTAQUE = 1200`.
  - `AUTO = { porIpHora: 3, porIpDia: 6, reenviosPorEmailDia: 2, globalDia: 40, minSegundos: 4, maxIdadeHoras: 24, horasParaAbrir: 48 }`.
  - `ROTA_INICIO = "/anuncie/pedir"`.
- `precos.ts`: `TabelaPrecos` ganha `extras: Record<ExtraCodigo, Record<string, number>>` e
  `extrasAtivos: Record<ExtraCodigo, boolean>` (padrão: todos `true`); `TABELA_PADRAO` preenche a partir de `EXTRAS` e
  `pacotes.vitrine`. `precoCentavos(pacote, duracao, t, extras = [])` soma os extras. `aPartirDe` continua pelo menor pacote.
- `precos.server.ts` → `normalizar` completa e valida `extras`/`extrasAtivos` como já faz com o resto (preço mínimo 100).
- Teste (`patrocinado.teste.ts`): `vitrine` + `6m` = 5990; `maior` + `12m` + `home_principal/24h` + `botao` = 8990 + 1990 + 2490 + 990.

### P2-3. Agenda dos extras (pura) — `extras.ts` [NÚCLEO]
- `somarExtras(extras, tabela)`, `extrasValidos(extras, pacote, tabela)` (descarta código/opção desconhecidos, desligados no
  painel, `botao` na Vitrine, repetidos).
- `proximaVaga(reservas: {inicio: number; fim: number}[], cfg: {capacidade: number; intervaloMs: number}, desde: number, duracaoMs: number): number`:
  candidatos = `desde` e cada `fim + intervaloMs` ≥ `desde`, em ordem; devolve o 1º candidato em que, no intervalo
  `[c, c + duracaoMs)`, o número de reservas que se sobrepõem (considerando o intervalo como "folga" em volta de cada
  reserva quando `capacidade = 1`) é menor que `capacidade`.
- Testes: agenda vazia → `desde`; principal ocupado até T → T + 24 h; lateral com 4 sobrepostas → fim da 1ª que acaba;
  log do mesmo pedido depois do principal (o chamador passa `desde = fim do principal`).

### P2-4. Vitrine (pura) — `vitrine.ts` [NÚCLEO] + checagem
- `FichaJogo { nome; dev; genero; situacao: "lancado"|"antecipado"|"demo"|"embreve"; lancamento?: string; preco: "gratis"|"gratis_compras"|"pago"; valor?: string; plataformas: string[]; loja: string }`.
- `PLATAFORMAS_VITRINE` **[SITE, pode ficar no config]**: `pc, playstation, xbox, switch, celular, navegador, roblox`
  (rótulos "PC", "PlayStation", "Xbox", "Switch", "Celular", "Navegador", "Roblox"); mapa para `posts.platforms` do site:
  `pc→pc`, `playstation→playstation`, `xbox→xbox`, `switch→switch`, `celular→mobile` (navegador e Roblox não têm plataforma
  no site).
- `rotuloLoja(url)`: steampowered.com → "VER NA STEAM"; itch.io → "JOGAR NO ITCH.IO"; roblox.com → "JOGAR NO ROBLOX";
  play.google.com → "BAIXAR NO GOOGLE PLAY"; apps.apple.com → "BAIXAR NA APP STORE"; epicgames.com → "VER NA EPIC";
  gog.com → "VER NA GOG"; nintendo.com / playstation.com / xbox.com → "VER NA LOJA"; outro → "CONHECER O JOGO".
- `youtubeId(url)`: aceita `youtube.com/watch?v=`, `youtu.be/`, `youtube.com/shorts/`, `youtube.com/embed/`; id
  `^[A-Za-z0-9_-]{11}$`; senão `null`.
- `validarFicha(f)` → lista de erros para o cliente (campos obrigatórios, ≥ 1 plataforma, loja `https://`).
- `checagem.ts`: `validarEnvio` passa a receber `{ ..., ficha?, videoUrl?, extras, capaLargura }` e barra: ficha inválida na
  Vitrine; vídeo que não é YouTube; `home_principal` com capa < `CAPA_MIN_DESTAQUE`; `botao` sem `https://` ou texto > 30.
  `checar` (só para o dono) acrescenta alerta "Link da loja com domínio diferente dos links" quando for o caso e conta o
  link da loja e do botão nas regras de domínio repetido/encurtador.

### P2-5. Editoria Vitrine no site
- `site.ts`: `SectionSlug` ganha `"vitrine"`; `Section` ganha `paga?: boolean`; `SECTIONS` acrescenta no **fim**
  `{ slug: "vitrine", label: "Vitrine", kicker: "Vitrine", paga: true, description: "<texto da Tela 5>" }`.
- `routes.ts`: `SECTION_SLUGS` acrescenta `"vitrine"`.
- `availability.ts` `navFor`: editorias não pagas, depois Lançamentos, Arcade e **por último** a Vitrine (se disponível).
  `site.ts` `NAV` igual.
- `getSectionStats` (home `ModuleGrid`): filtrar `!s.paga`. `ROBOT_SECTIONS` em `admin/settings.tsx`: filtrar `!s.paga`.
  `post-new.tsx`, `about.tsx`, lista de editorias do `MidiaKit.tsx`: filtrar `!s.paga`. `mock.server.ts`: não criar posts
  de exemplo em editoria paga. `section.tsx`: faixa da Tela 5 quando `section.paga`.
- O sitemap e o `noindex` de editoria vazia já vêm de `availability.ts`: a Vitrine só aparece no menu/sitemap com a 1ª
  matéria publicada. Conferir `sitemap.ts`.
Verificar: `/vitrine` vazia → `noindex` e fora do menu; com uma patrocinada local em `vitrine`, aparece no menu (por último),
na listagem e no sitemap; não aparece no `ModuleGrid` nem no seletor de editorias do robô.

### P2-6. Envio do cliente e rascunho
- `pedidos.server.ts` `Envio` ganha `game`, `videoUrl`, `extras`; `salvarEnvio` grava as colunas novas e força
  `section = 'vitrine'` quando `pacote = 'vitrine'` (e nunca `vitrine` para os outros pacotes).
- `rascunho.server.ts` `montarCorpo`: se `videoUrl` tem id, insere `{ type: "video", youtubeId, title: <título ou nome do jogo> }`
  depois do 1º parágrafo. `montarRascunho`: grava `posts.sponsor_meta = { jogo: game }` na Vitrine (o `botao` só entra
  depois do pagamento, P2-9) e `posts.platforms` pelo mapa do P2-4; `excerpt` da Vitrine começa pelo nome do jogo se o 1º
  parágrafo não citar.
- O link da loja **não** vira link no texto: ele fica só no botão da ficha (contado à parte dos 2 links do pacote).

### P2-7. Link do cliente: pacote Vitrine, ficha, vídeo e Extras (`patrocinado-pedido.tsx`)
- Mover `Opcao`, `Faixa`, `inputCls`, `rotulo` para `app/components/patrocinado/form-ui.tsx`.
- Implementar a Tela 2 e o `ExtrasPedido`. O loader passa `catalogo` (de `EXTRAS` + `extrasAtivos`), `vagas`
  (`proximasVagas()` do P2-9, calculadas a partir de "agora"), `origin`, `lead`, `game`, `videoUrl`, `extras`.
- Action: lê `extra`, `extra_<codigo>`, `botao_url`, `botao_label`, campos da ficha e `video`; `extrasValidos()`; valida
  com o `validarEnvio` novo (a largura da capa vem de `p.images` → `w` da imagem escolhida como capa); em pedido
  `origin = 'site'` ignora o `email` do formulário.
- FAQ: trocar "Como a matéria aparece?" para citar a Vitrine e acrescentar "O que são os extras?" ("Destaque na home, card
  na lateral e botão de ação, por pouco tempo e sempre com o selo Publicidade. Começam quando a matéria entra no ar, na
  próxima vaga livre. Dá para comprar depois, por este link.").

### P2-8. Aprovação com extras e cobrança
- `decidir("aprovar")` recebe `extrasMantidos: string[]` (códigos marcados no painel): grava `extras` filtrado e calcula
  `price_cents = valor combinado ?? precoCentavos(pacote, duracao, tabela, extras)`. Evento `aprovado` com `{ preco, extras }`.
- `mercadopago.server.ts` `criarPreferencia`: título "Respawnou · Matéria maior patrocinada (12 meses) + 2 extras" (até 120
  caracteres); a order continua com **1 item** e o valor total.
- Nova `criarCobrancaExtras(p, pagamentoId, itens, centavos)` (igual a `criarCobrancaProrrogacao`, título "Respawnou ·
  Extras da matéria patrocinada: Destaque principal 24 h, Lateral 7 dias").

### P2-9. Extras pagos: reservar, aplicar, comprar depois — `extras.server.ts` [NÚCLEO]
- `comCadeado(kind, fn)`: fila de Promises por tipo de extra (o app é um processo só); toda reserva passa por ele.
- `proximasVagas(desde)`: lê `sponsored_boosts` agendados de cada tipo (`ends_at > desde`) e devolve, por código, o início
  estimado da opção padrão (para o loader do link e o painel).
- `reservarExtras(p, pagamentoId, extras, inicio)`: para cada extra (principal primeiro, depois log, lateral, botão), calcula
  `proximaVaga` (log do mesmo pedido com `desde = fim do principal`), grava a linha em `sponsored_boosts` (`starts_at`,
  `ends_at`, `price_cents` da tabela no momento) e, para `botao`, `UPDATE posts SET sponsor_meta = JSON_SET(COALESCE(sponsor_meta, '{}'), '$.botao', CAST(? AS JSON))`.
  Evento `extras_reservados` com os horários.
- `publicar.server.ts` `marcarPago`: depois de publicar/agendar, `reservarExtras(p, idDoPagamentoInicial, p.extras, momento)`.
  `registrarInicial` passa a devolver o `id` do pagamento.
- Compra depois: `iniciarExtras(p, itens, tabela)` em `extras.server.ts`, como `iniciarProrrogacao`: só em `pago`/`no_ar`,
  matéria vencendo em mais de 3 dias, reaproveita cobrança aberta igual, cancela as outras; insere `sponsored_payments`
  (`kind = 'extra'`, `itens`, `price_cents` = soma) e cria a order.
- `publicar.server.ts` `aplicarOrder`: quando `ref.pagamento != null`, ler o `kind` da linha de `sponsored_payments`:
  `prorrogacao` → `aplicarProrrogacao` (como hoje); `extra` → `aplicarExtras` (marca pago com o mesmo "claim" idempotente
  da prorrogação, `reservarExtras(..., agora)`, e-mail `avisarExtras`).
- `conciliarProrrogacoes` passa a conferir também `kind = 'extra'` (renomear para `conciliarPagamentosAvulsos`);
  `pendentesParaConferir` já pega todos os pendentes.
- `retirar()`: `UPDATE sponsored_boosts SET status = 'cancelado' WHERE order_id = ? AND status = 'agendado' AND (ends_at IS NULL OR ends_at > UTC_TIMESTAMP())`.
- Painel: `adiarExtra(id)` (novo início = `proximaVaga` a partir de agora + 24 h, mesma duração) e `cancelarExtra(id)`.

### P2-10. Compra depois no link do cliente
Action `intent=extras` (formulário `x-www-form-urlencoded`, como a prorrogação): `iniciarExtras` → `redirect(checkoutUrl)`.
Loader: na volta do checkout (`?` na URL) em `pago`/`no_ar`, `conciliarPagamentosAvulsos`. Mostrar "SEUS EXTRAS" e o
`ExtrasPedido modo="depois"` (Tela 2).

### P2-11. Dados para a home e a lateral
- `repo/types.ts` + `mysql.server.ts`: `findBoosted(kind: "home_principal" | "home_log" | "lateral", limit: number)`:
  `SELECT ${POST_COLS}, b.id AS boost_id FROM posts p LEFT JOIN games g ON g.id = p.game_id JOIN sponsored_boosts b ON b.order_id = p.sponsor_order_id
   WHERE ${PUBLISHED} AND b.kind = ? AND b.status = 'agendado' AND b.starts_at <= UTC_TIMESTAMP() AND (b.ends_at IS NULL OR b.ends_at > UTC_TIMESTAMP())
   ORDER BY b.starts_at LIMIT ?`. `mock.server.ts`: devolve `[]`.
- `findPost` passa a ler `p.sponsor_meta`; `toPost` coloca em `post.sponsor.meta` (`types.ts`).
- `content.server.ts`: `getBoosts()` com cache de 60 s devolvendo `{ principal: PostView | null, log: PostView | null, laterais: PostView[] }`
  (`laterais` até 4). Conferir que `PostView` leva `sponsor.name`.

### P2-12. Home (`home.tsx` + `MainBroadcast`)
- Loader: `getBoosts()` junto do resto. Se `principal`: o destaque vira a patrocinada (`MainBroadcast patrocinado={{ nome }}`)
  e o Log é `[featuredEditorial, ...log]` cortado em 6 (tirando a própria patrocinada, se estiver). Se `log` (e diferente do
  principal): inserir na posição 2 e cortar o editorial em 5 (total 6). O `exclude` das outras listas continua usando o
  destaque editorial.
- Tela 3. O `AdSlot` da home não muda.

### P2-13. Matéria (`post.tsx`)
- Loader: `getBoosts()`; escolher **1** de `laterais` por sorteio (`Math.random()` no servidor), excluindo a própria
  matéria, e só quando `!preview && !post.sponsor && post.section !== "reviews"`. Passar `lateral` no resultado.
- Componentes `PublicidadeLateral`, `FichaVitrine`, `BotaoAnunciante` (Tela 4). `BodyBlock` do vídeo já existe.
- D11: sem `AdSlot` do meio em patrocinada.

### P2-14. Autoatendimento (servidor) — `autoatendimento.server.ts` [NÚCLEO]
- Segredo: o mesmo da sessão do painel (`auth.server.ts`; usar a mesma variável). `carimbo()` = `${Date.now()}.${hmac(ts)}`;
  `carimboValido(t)` confere a assinatura, idade ≥ `AUTO.minSegundos` e ≤ `AUTO.maxIdadeHoras`.
- `ipHash(request)` = sha256(`clientIp(request)` + segredo).
- `pedirPeloSite(request, form)` → `{ ok: true } | { erros: string[] } | { erro: "limite" }`, nesta ordem:
  1. Chave desligada ou `!mailConfigured()` → `{ erros: ["..."] }` (a tela já mostra o caminho por e-mail).
  2. `sameOrigin(request)`; isca preenchida ou carimbo inválido → conta "barrado" e devolve `{ ok: true }` **sem fazer nada**.
  3. Validar: nome 2–60, sem `http`, `www.`, `@`, `.com`, `.br` nem mais de 4 dígitos; e-mail com o mesmo regex da action
     do link, minúsculo, ≤ 190; `tipo` em `jogo|loja|evento|outro`; link opcional `https://` ≤ 300; caixa "não aceitamos".
  4. Limites (consultas em `sponsored_orders` `origin = 'site'`): mesmo `ip_hash` ≥ 3 na última hora ou ≥ 6 em 24 h, ou
     ≥ 40 no total em 24 h → `{ erro: "limite" }` (e, ao bater o global pela 1ª vez no dia, um e-mail ao dono
     "[Patrocinado] Limite diário de pedidos pelo site atingido").
  5. Já existe pedido do mesmo e-mail em `aguardando_envio`/`ajuste` com link no prazo → **reenvia o mesmo link**
     (`avisarCliente`) se houve menos de `AUTO.reenviosPorEmailDia` reenvios (evento `reenviado`) nas últimas 24 h e o
     último foi há mais de 10 min; senão não faz nada. Devolve `{ ok: true }` nos dois casos.
  6. Senão: `criarPedido({ contactEmail, contactName: nome, adminNote: "Pelo site: <tipo> · <link>", origin: "site", ipHash, lead })`
     (`criarPedido` ganha esses campos opcionais) e `avisarCliente(id)` (o e-mail `aguardando_envio` que já existe).
- `confirmarAbertura(p)`: chamada no loader do link quando `origin = 'site'` e `email_confirmed_at IS NULL`:
  `UPDATE ... SET email_confirmed_at = UTC_TIMESTAMP() WHERE id = ? AND email_confirmed_at IS NULL`; se afetou, evento
  `confirmado` e e-mail ao dono: assunto "[Patrocinado] Novo pedido pelo site #N: <nome>", texto com nome, e-mail, tipo,
  link e o botão "Ver no painel". (Leitores de e-mail corporativos que abrem links sozinhos também "confirmam": aceitável,
  porque o conteúdo ainda precisa ser enviado pelo formulário.)
- `avisos.server.ts`, e-mail `aguardando_envio` com `origin = 'site'`: rodapé extra "Você pediu este link em
  respawnou.com.br/anuncie/pedir. Se não foi você, ignore: sem abrir, ele é cancelado em 48 horas e nada acontece." e o
  "Link válido até" continua.
- `varrer()`: novo passo 0: `origin = 'site' AND email_confirmed_at IS NULL AND status = 'aguardando_envio' AND created_at < agora - 48 h`
  → `status = 'cancelado', closed_at = agora`, evento `nao_aberto`, **sem e-mail**.
- Contadores em memória (criados, barrados) para o card do painel.

### P2-15. Página `/anuncie/pedir` (`routes/patrocinado-inicio.tsx`)
`route("anuncie/pedir", "routes/patrocinado-inicio.tsx")` em `routes.ts`. Loader: `{ aberto, carimbo, precos }` +
`Cache-Control: private, no-store`. Action: `pedirPeloSite`. Tela 1 inteira. Não usar `request.url` para montar caminhos.

### P2-16. Link do cliente com pedido do site
Loader de `patrocinado-pedido.tsx`: `confirmarAbertura(p)` antes de montar a página; pedido `cancelado` por `nao_aberto`
mostra a `Faixa` "LINK CANCELADO" "Este link não foi aberto em 48 horas e foi cancelado. Peça outro em /anuncie/pedir."
(link). E-mail somente leitura (Tela 2, 01). Pacote Vitrine pré-marcado quando `lead.tipo = 'jogo'`.

### P2-17. Painel
Tela 6 inteira: card "Pedidos pelo site" (`settings.sponsored_selfservice`), marca "SITE" e filtro dos não abertos na
lista, "Agenda dos extras", Preços com Vitrine e Extras, no detalhe: ficha/vídeo/origem, extras no Aprovar, card "Extras"
com adiar/cancelar (intents `extra_adiar`, `extra_cancelar` com `boost` = id), pendência na home do painel. O editor
(`post-edit.tsx`) segue bloqueando Publicar/Destaque em patrocinadas.

### P2-18. Textos públicos e e-mails
- `advertise.tsx`:
  - "Como funciona" 1: "Você pede o link pelo site, em [Pedir uma matéria](/anuncie/pedir) (só nome e e-mail), ou por
    e-mail para contato@. O link chega na hora." (tirar "Não há formulário público").
  - Botão "Pedir uma matéria →" passa a ir para `/anuncie/pedir`; ao lado, link discreto "OU POR E-MAIL".
  - Nova seção `id="vitrine"` depois dos pacotes: kicker "> VITRINE · PARA QUEM FEZ O JOGO", título "Vitrine do jogo",
    texto "Para estúdios e criadores independentes: ficha do jogo com plataformas e preço, botão para a loja (Steam,
    itch.io, Roblox, Google Play...), trailer e a matéria na editoria Vitrine." e o preço do painel.
  - Nova seção `id="extras"`: tabela simples (extra, onde aparece, opções e preços do painel, vagas) + a frase do
    período curto: "Os extras duram pouco de propósito: a home e as laterais mudam o dia todo com a cobertura da redação,
    e cada vaga é de um anunciante por vez. Eles começam quando a matéria entra no ar, na próxima vaga livre."
  - "Como a matéria aparece": trocar o item "A matéria patrocinada não entra no destaque da home..." por "A matéria
    patrocinada só entra na home ou na lateral das matérias quando o anunciante compra um extra, por tempo curto e sempre
    com o selo “Publicidade”. Nunca entra nas “mais lidas”, no RSS nem nas redes sociais do site." Editorias: acrescentar
    "VITRINE (JOGOS)" nos selos.
  - `PacotesPatrocinado`: 3º cartão Vitrine.
- `midia-kit/config.ts`: `nunca` → trocar "lugar em listas, \"Top 5\" ou no destaque da home" por "lugar em listas ou
  \"Top 5\""; `passos[0]` → "Você pede o link em respawnou.com.br/anuncie/pedir"; o kit mostra os extras se ler de `PACOTES`/`EXTRAS`.
- `editorial.tsx#patrocinio`: uma frase "Patrocinadas só aparecem na home e na lateral como extra pago, por tempo curto e
  com o selo." (conferir o texto atual antes).
- `modelos.ts` "publicar": trocar "Vou te enviar em seguida, em outro e-mail, um link pessoal" por "Você pode pedir o seu
  link pessoal aqui, só com nome e e-mail: {siteUrl}/anuncie/pedir (ou responda este e-mail que eu mando)."
- `avisos.server.ts`: recibo (`pago`/`no_ar`) lista os extras com início → fim; novo `avisarExtras(id)` (recibo da compra
  depois, mesmo formato do de prorrogação).

### P2-19. Testes, build, deploy e conferência em produção
1. `npx tsc --noEmit` · `npx tsx --tsconfig tsconfig.json app/patrocinado/patrocinado.teste.ts` (preços, `proximaVaga`,
   `rotuloLoja`, `youtubeId`, `validarFicha`, `extrasValidos`) · **`npm run build`** (obrigatório antes do push).
2. Commit + push → Coolify → log da migration 022.
3. Produção (o dono ou o executor com um e-mail de teste do dono):
   - `/anuncie/pedir` com o e-mail do dono → e-mail chega com o rodapé do site → abrir → painel recebe "Novo pedido pelo
     site" → montar uma **Vitrine** com trailer e os extras Log 24 h + Lateral 7 dias → aprovar com **valor combinado R$ 1,00**
     → Pix → conferir: matéria em `/vitrine` com ficha e botão `rel="sponsored noopener"`, Log com "PUBLI" na 3ª linha,
     card na lateral de outra matéria (não em review), agenda no painel, recibo com os extras.
   - Comprar depois "Destaque principal 24 h" com valor combinado? (não existe valor combinado na compra depois: para o
     teste, mudar o preço do extra para R$ 1,00 no painel, comprar, e voltar o preço) → hero com "TRANSMISSÃO PATROCINADA".
   - "Cancelar extra" e "Tirar do ar agora" → tudo some da home e da lateral na hora.
   - Antispam: enviar 4 vezes do mesmo IP em 1 hora → a 4ª mostra "MUITOS PEDIDOS"; isca preenchida (pelo console do
     navegador) → sucesso falso sem e-mail; pedido não aberto some das abas.
4. `curl -sI https://respawnou.com.br/anuncie/pedir` → `noindex` no HTML (`meta robots`) e `Cache-Control: private, no-store`.

### P2-20. Documentação
Marcar os passos aqui; `patrocinado.md` (nota no topo da Etapa 3: "substituída por patrocinado-v2.md"), `banco-de-dados.md`
(022), `admin.md` (cards novos), `app/patrocinado/README.md` (arquivos novos, núcleo × site, passo "Instalar" com
autoatendimento, extras e Vitrine), `docs/README.md` (status, Próximos passos, Pendências suas), `docs/decisoes.md`.

---

## Como copiar para os outros sites

- **Núcleo:** `extras.ts`, `extras.server.ts`, `vitrine.ts`, `autoatendimento.server.ts` e as mudanças nos arquivos que já
  existem. **Site:** `config.ts` (`EXTRAS`, `AUTO`, `PACOTES.vitrine`, `PLATAFORMAS_VITRINE`, `SECAO_VITRINE`), os 4
  componentes de `app/components/patrocinado/`, `findBoosted` no repositório, home/lateral do tema do site.
- **Vitrine por site:** respawnou = jogos; animeprofile = "Vitrine" de projetos de fãs/lojas/eventos de anime (avaliar);
  vibecoin = **sem Vitrine** (finanças: pacote próprio é arriscado); criasite = "Vitrine" de ferramentas/apps feitos pelos
  leitores. Onde não houver Vitrine, `PACOTES` fica sem `vitrine` e os tipos continuam iguais.
- **Extras:** os 4 nascem iguais; os lugares (destaque/log/lateral) são adaptados ao layout de cada home. Os preços saem do
  painel de cada site.
- Migration com o próximo número do site, juntando a 022 com as anteriores se o site ainda não tiver o patrocinado.

## Riscos e cuidados

- **React Router:** usar `params` e caminhos montados à mão; a nova rota `anuncie/pedir` não pode ser capturada por outra.
  **`npm run build` antes do push.**
- **Migration 022:** `MODIFY ENUM` com todos os valores antigos; conferir no log do Coolify.
- **Spam e reputação do e-mail:** o formulário manda e-mail para endereços digitados por estranhos. Por isso: o e-mail só
  leva o nome (primeira palavra, sem link), limites por IP/e-mail/dia, isca, carimbo e chave liga/desliga. Se o painel do
  SMTP/Zoho/Hostinger avisar de envio em massa, desligar a chave e avisar o dono (pergunta 9: Turnstile).
- **Enumeração:** mesma resposta de sucesso sempre (exceto limite de IP).
- **Credibilidade:** no máximo 2 patrocinadas na home, intervalo de 24 h entre destaques principais, selo em todos os
  cards, nada em Reviews, editorial nunca some. Se o dono achar demais, desligar o `home_principal` no painel.
- **SEO:** a Vitrine é uma editoria 100% paga: deixar isso escrito no topo (faixa da Tela 5) e manter `rel="sponsored"` em
  todo link, inclusive o botão da loja e o botão de ação. A home com `h1` de patrocinada por 24 h é aceitável. O sorteio da
  lateral acontece no servidor (sem diferença de hidratação).
- **AdSense:** patrocinada sem anúncio do meio; os outros espaços seguem as regras de `anuncios.md`. Quando o AdSense for
  aprovado, conferir se os cards de extra não ficam colados num `AdSlot` (deixar `gap-8` entre eles na lateral).
- **Agenda:** reserva só no pagamento (pedido aprovado e não pago não segura vaga); o "próxima vaga" do link é estimativa.
  Cadeado em memória vale porque o app é um processo só; se um dia rodar em mais de uma instância, trocar por transação.
- **Extras e vencimento:** extra nunca passa da matéria (some com ela pela condição `PUBLISHED`); retirada/estorno cancela
  os extras. Estorno de extra comprado depois fica manual (histórico + app do Mercado Pago), como a prorrogação.
- **Consultas diretas** que excluem patrocinadas (`robot.server.ts`, `compilations.server.ts`, `social/server/fila.server.ts`,
  `video/fila.server.ts`, `rss.ts`, `links.tsx`) **não mudam**: os extras entram só pelos lugares novos.
- **Sem token/segredo no Git nem no chat.**

## Como verificar (resumo)

- `npx tsc --noEmit` · teste do módulo · `npm run build`.
- Larguras 375, 768, 1024 e 1440 px: `/anuncie/pedir`, link do cliente (pacote Vitrine + extras), home com destaque/log
  pagos, matéria com card lateral e com ficha da Vitrine, `/vitrine`, painel (lista, agenda, detalhe).
- Produção: fluxo do P2-19, item 3.

## Perguntas em aberto (cada uma com recomendação; sem resposta, a execução segue a recomendação)

1. **Nome da editoria:** "Vitrine" (`/vitrine`), "Jogos independentes" (`/indies`) ou "Divulgação"? **Recomendo Vitrine**
   (curto, vendável, cabe jogo de Roblox e de celular, que nem sempre é "indie").
2. **Jogo pode ir para Notícias** com Matéria pequena/maior (ex.: anúncio de lançamento) ou só pela Vitrine? **Recomendo
   permitir** (a Vitrine vem pré-marcada para quem escolhe "Meu jogo").
3. **Preço da Vitrine do jogo:** **R$ 59,90** com 6 meses (recomendado; ficha + botão + trailer valem mais que a pequena) ou
   R$ 49,90 (igual à pequena, mais fácil para o dev solo)?
4. **Preços dos extras** (todos mudam no painel): Destaque principal **24 h R$ 24,90 / 48 h R$ 44,90 / 72 h R$ 59,90**; Log
   **R$ 9,90 / 17,90 / 24,90**; Lateral **7 dias R$ 14,90 / 15 dias R$ 24,90 / 30 dias R$ 39,90**; Botão **R$ 9,90**.
   Recomendo esses para começar e revisar com 1 mês de vendas.
5. **Destaque principal pago:** vender (recomendado, com o intervalo de 24 h e o selo) ou só o Log, para não mexer no topo?
6. **Intervalo entre destaques principais pagos:** **24 h** (recomendado: no máximo metade do tempo), 0 h (pode ficar pago
   o tempo todo) ou 48 h?
7. **AdSense na patrocinada:** tirar só o anúncio do meio (recomendado) ou todos? E criar um extra "Sem anúncios do Google
   na matéria" (R$ 9,90) depois da aprovação do AdSense? **Recomendo decidir só depois da aprovação.**
8. **Pedidos pelo site ligados já no deploy?** **Recomendo sim** (a chave no painel desliga na hora).
9. **Turnstile (Cloudflare):** **não agora**; ligar só se aparecerem mais de ~10 pedidos falsos por dia mesmo com os limites
   (o plano do animeprofile serve de base).
10. **Vitrine no menu:** **por último, depois do Arcade** (recomendado, longe das editorias), entre as editorias, ou só no
    rodapé?
11. **Extras de Instagram (feed + Stories) e Reel narrado:** entram como extras quando o Instagram estiver conectado (IG0) e
    o 1º vídeo real na VPS estiver aprovado. **Recomendo** Instagram R$ 39,90 e Reel R$ 79,90 (valores do `patrocinado.md`)
    nessa hora, sempre com "Publicidade"/#publi na legenda.
