# Módulo `patrocinado` — matérias patrocinadas

Piloto no Respawnou (no ar e com o 1º pagamento real em 2026-11-28). Plano completo e histórico: `docs/patrocinado.md`.
Fluxo: o dono cria o pedido no `/admin/patrocinado` → o cliente monta a matéria num link pessoal (texto formatado, imagens,
links, pacote, editoria, data) → o dono aprova/pede ajuste/recusa → o cliente paga (Mercado Pago, API de Orders, Pix ou
cartão) → a matéria entra no ar sozinha com o selo "Publicidade" e sai sozinha quando vence. E-mails automáticos em cada etapa.

## O que é núcleo (copiar sem mexer) e o que é do site

| Arquivo | Núcleo / site | Para quê |
|---|---|---|
| `config.ts` | **SITE** | prefixo (`rsp`), nome na fatura, editorias, pacotes, preços, motivos, lista de recusa, rotas |
| `db.ts` | **SITE** | ponte com o banco do site (`query`, `exec`, `json`, `iso`) |
| `email-modelo.ts` | **SITE** (só o objeto `MARCA`) | cores, nome e endereço no topo dos e-mails |
| `tipos.ts`, `precos.ts`, `checagem.ts`, `formato.ts`, `referencia.ts`, `enderecos.ts`, `textos.ts` | núcleo | regras puras (servem no navegador) |
| `pedidos.server.ts`, `publicar.server.ts`, `mercadopago.server.ts`, `avisos.server.ts`, `arquivos.server.ts`, `rascunho.server.ts` | núcleo* | pedidos, Mercado Pago, publicação/vencimento, e-mails, imagens privadas, rascunho |
| `extras.ts`, `vitrine.ts` | núcleo | v2: regras puras dos extras (válidos, `proximaVaga`) e da Vitrine (ficha, `rotuloLoja`, `youtubeId`) |
| `extras.server.ts`, `autoatendimento.server.ts` | núcleo | v2: agenda e compra dos extras; pedido pelo site (antispam, limites, confirmação na abertura do link) |
| `ui.tsx` | núcleo (usa o `admin-ui` do site) | botão Copiar |
| `patrocinado.teste.ts` | núcleo | `npx tsx --tsconfig tsconfig.json app/patrocinado/patrocinado.teste.ts` |

\* `rascunho.server.ts` grava na tabela `posts` do Respawnou (colunas `section`, `slug`, `body` em blocos, `image_url`...) e
usa `freeSlug` de `~/lib/admin/data.server`; `arquivos.server.ts` usa `mediaDir()` e `storeUpload()` do site. No outro
site, ajuste esses dois pontos à tabela e ao armazenamento de imagens dele.

## v2: pedido pelo site, Vitrine e extras (2026-12-02, `docs/patrocinado-v2.md`)

- **Pedido pelo site:** `/anuncie/pedir` (nome + e-mail + o que divulgar) cria o pedido (`origin = 'site'`) e manda o link
  pessoal. Abrir o link confirma o e-mail e avisa o dono; link não aberto em 48 h é cancelado em silêncio. Antispam sem chave
  externa (isca, carimbo assinado com `SESSION_SECRET`, limites por IP/e-mail/dia em `config.ts` → `AUTO`) e chave liga/desliga
  em `settings.sponsored_selfservice`. Precisa de SMTP e de `SESSION_SECRET`; sem eles a página mostra só o caminho por e-mail.
- **Vitrine (só onde fizer sentido):** pacote `vitrine` + editoria `vitrine` (`SECTIONS` com `paga: true`, fora do robô, da
  home em módulos e do "nova matéria"), ficha do jogo em `posts.sponsor_meta`. Sem Vitrine no site: tirar `PACOTES.vitrine`.
- **Extras:** `EXTRAS` em `config.ts` (preços, opções, vagas); tabela `sponsored_boosts`; reserva só no pagamento, na próxima
  vaga livre, com cadeado em memória por tipo (um processo só). `findBoosted` no repositório e `getBoosts()` (cache de 60 s)
  alimentam a home (`MainBroadcast patrocinado`, item "PUBLI" no Log) e a lateral das matérias.
- **Copiar para outro site:** o núcleo acima + `findBoosted` + os 4 componentes de `app/components/patrocinado/` (visual do tema).

## Instalar em outro site (checklist)

1. **Copiar** `app/patrocinado/` e ajustar `config.ts` (prefixo `anp`/`vbc`/`crs`, `MARCA_FATURA` até 13 letras sem
   espaço, `SITE_NOME`, `EDITORIAS` do site, `TEMA_SITE`, lista de recusa: no vibecoin cripto vira alerta), `db.ts` e o
   `MARCA` de `email-modelo.ts`.
2. **Banco:** juntar `db/migrations/018_patrocinado.sql` + `019` + `020` + `022_patrocinado_v2.sql` numa migration com o próximo
   número do site, adaptando o `ALTER TABLE posts` ao nome da tabela de matérias.
3. **Condição de "publicada"** do site (no Respawnou, `PUBLISHED` em `app/lib/repo/mysql.server.ts`): acrescentar
   `AND (sponsored_until IS NULL OR sponsored_until > UTC_TIMESTAMP())`. É isso que garante que matéria vencida sai do ar
   mesmo se a varredura falhar.
4. **Exclusões:** matéria patrocinada fora do destaque da home, "mais lidas", relacionadas, RSS, Instagram, vídeos,
   compilações e links internos do robô (`sponsor_order_id IS NULL`). Só a listagem da editoria, a busca, a página e o
   sitemap mostram. No Respawnou: `PostFilter.sponsored`, `rss.ts`, `robot.server.ts`, `compilations.server.ts`,
   `social/server/fila.server.ts`, `video/fila.server.ts`.
5. **Matéria:** selo discreto "PUBLICIDADE · conteúdo pago por X · como funciona" no topo, autor "Publicidade · X",
   JSON-LD `Article` com o anunciante como autor, `rel="sponsored noopener"` em todo link externo (`BodyBlock sponsored`),
   negrito/itálico no renderizador do corpo (`**x**`, `*x*`).
6. **Rotas:** `/pedido-patrocinado/:token` (+ `/imagem/:file`), `/conteudo-patrocinado` (termos), `/api/patrocinado/mp`
   (aviso), `/admin/patrocinado`, `/admin/patrocinado/:id`, `/admin/patrocinado/arquivo/:id/:file`. Refazer o visual das
   telas no tema do site (a lógica dos loaders/actions é igual).
7. **Privacidade/SEO:** bloquear `/media/_pedidos` no servidor (404), `noindex` e `Cache-Control: private` no link do
   cliente, `Disallow: /pedido-patrocinado/` no robots, link fora do contador de visitas e do GA.
8. **Varredura:** chamar `varrer()` de `publicar.server.ts` na tarefa agendada que o site já tem (a cada 30 min).
9. **Editor do painel:** bloquear Publicar/Destaque/Vídeo em post com `sponsor_order_id` (quem publica é o pagamento).
10. **Mercado Pago** (a conta é a mesma dos 4 sites): criar **uma aplicação por site** (Checkout Pro, **API de Orders**),
    credenciais de produção, webhook `https://<site>/api/patrocinado/mp` com o evento **Order (Mercado Pago)**; variáveis
    `MERCADO_PAGO_ACCESS_TOKEN` e `MERCADO_PAGO_WEBHOOK_SECRET` (só Runtime). A order não leva endereço de aviso: sem a
    aplicação do site com o webhook certo, o aviso vai para outro site (que ignora pelo prefixo) e só a conferência na volta
    do checkout e a varredura publicam.
11. **E-mail:** `app/lib/mail.server.ts` + variáveis `SMTP_*` do Zoho (usuário `admin@animeprofile.com.br`, senha de
    aplicativo própria do site, `MAIL_FROM` com o `contato@` do site).
12. **Textos legais:** termos (`/conteudo-patrocinado`), política editorial, Anuncie, e a linha "faz parte da Rede Kest" no
    rodapé.
13. **Teste real:** pedido para o e-mail do dono → enviar com 2 ou 3 imagens → aprovar com valor combinado **1,00** →
    pagar por Pix → conferir publicação, selo, `rel`, e-mails e o histórico (evento `mp_aviso` vindo do aviso) → "Tirar do
    ar agora".

## Regras que não podem quebrar

- O cliente nunca paga antes da aprovação; cancelar o pedido cancela a order no Mercado Pago.
- Nunca confiar no corpo do aviso: sempre consultar `GET /v1/orders/{id}`; order de outro prefixo é ignorada com 200.
- Link pago vencido nunca fica no ar (condição de "publicada" + varredura).
- Patrocínio nunca vai para Reviews nem compra nota, consenso ou lugar em lista.

## Editor do cliente (2026-12)

Pasta `editor/`: editor visual (Tiptap) da seção "A matéria" do link do cliente.

- **Entra e sai texto com marcas**, o mesmo que o servidor sempre leu: `## `, `### `, `- `, `> `, `**negrito**`, `*itálico*`,
  `[texto](https://...)`, `[imagem:ID]` e `[video]`. O servidor nunca recebe HTML.
- **Núcleo (copiar sem mexer):** tudo em `editor/`, menos `tema.ts`. **Do site:** `tema.ts` (classes, cores e altura do
  cabeçalho fixo da barra).
- **Dependências:** `@tiptap/core`, `extension-document`, `-paragraph`, `-text`, `-bold`, `-italic`, `-heading`, `-link`,
  `-list` e `extensions`, todos na mesma versão do `@tiptap/react` do site.
- O Tiptap só entra pelo `lazy` do `CampoMateria`; nenhuma página pública baixa o editor.
- **Cópia no navegador:** o texto não enviado fica no `localStorage` (por link de pedido) e é oferecido na volta.
- **Modo simples:** caixa de texto com marcas, usada se o editor não carregar ou se a pessoa preferir.
- Teste: `npx tsx --tsconfig tsconfig.json app/patrocinado/editor/editor.teste.ts`.

v3 (2026-12-16): o tipo `ExtraCodigo` fica no `config.ts` do site; capa mínima por extra em `capaMin`; extra novo nasce desligado quando já há tabela de preços gravada.

Despublicar (`despublicar` em `publicar.server.ts`, 2026-12-16): post `archived` com o pedido ainda `pago`/`no_ar`; volta com Republicar. `retirar` ("Encerrar de vez") é definitivo.
