# Registro de decisões

Mais recente no topo. Cada decisão diz o que foi decidido, quando e por quê.

## 2026-12-24: `/redacao` sem nome do responsável

- **O quê:** a página não cita o nome do dono. Continua com os autores por editoria, a informação de que uma pessoa confere as matérias
  por amostragem depois de publicadas (mesma frase na política editorial) e o contato. Não escrever o nome em páginas, dados estruturados nem documentos (o repositório é público).
- **Por quê:** o dono prefere não aparecer, e o AdSense não exige nome; pede site com conteúdo próprio, contato e políticas claras.

## 2026-12-19: agenda de vídeos v2 (`agenda-videos-v2.md`, aprovada pelo dono e implementada no mesmo dia)

- **O quê:** a agenda vira checklist por dia ("Minha semana"): faixa dos 7 dias + lista do dia só com o que é do dono, cada
  tarefa com número da edição, dado real, prazo e botão direto; o dono cria, edita, move, conclui e apaga tarefas; o que o
  robô faz vai para uma coluna "Sai sozinho".
- **Por quê:** o dono achou a v1 bagunçada (05/12): tarefas genéricas, robô e dono com o mesmo peso, cortes listados como
  automáticos embora não sejam mais criados sozinhos desde 01/12, e nenhum controle sobre a agenda.
- **Como (proposto):** revoga o "sem migration e sem checklist manual" da v1. Migration 027 `video_agenda_tarefas` guarda as
  tarefas do dono e **ajustes** das tarefas do calendário por chave estável `<tipo>:<dia do calendário>`; o calendário continua
  derivado de `marca.ts` + banco. Mover uma tarefa não muda o robô (prazo de domingo 9h segue). Sem arrastar e soltar nesta versão.

## 2026-12-10: vídeo do YouTube no estilo "programa de TV" (`video-formato-tv.md`, protótipo TV0–TV6 feito)

- **Dono aceitou todas as recomendações do plano (2026-12-10)** e mandou fazer o protótipo (TV0–TV6, local, 0 crédito). Feito; falta ele assistir.

- **O quê:** 2º estilo do vídeo horizontal ("tv"), ao lado do atual ("classico", que continua selecionável): trailer em tela
  cheia com o som original, baixo sob a voz (−18 dB, ajuste no painel) e cheio nas pausas, **sem música de fundo**; abertura
  com o destaque → todos os jogos de uma vez → cartão-título → jogos um por um com faixa do nome (4 s) e selos de data e
  plataforma; sem legenda queimada (vira `.srt`), contador, trilho, "#N", cartões, palavras gigantes e efeitos de câmera.
- **Por quê:** pedido do dono a partir do vídeo de referência analisado em `referencies-video-format/ANALISE.md` (sensação de
  programa de TV, o jogo "falando por si").
- **Como:** ganho do trailer por **envelope calculado** a partir dos tempos de voz que o plano já conhece (não sidechain);
  rampas de ~0,5 s; sem `loudnorm` na mistura, limitador no fim; plano B com trilha sintetizada para trailer sem som. O volume de
  música do painel continua só para os verticais. Cortes verticais seguem com 0 crédito (mesmas falas dos blocos). Protótipo
  local (TV6) antes de qualquer mudança no painel. Teto de trailer por proporção de voz é decisão do dono (pergunta 1 do plano).
- **Fase 2:** tipo novo "Lançamentos do mês" a partir do calendário do IGDB (`games`), depois do estilo TV aprovado no Resumo.

## 2026-12-03: agenda de vídeos no painel (`agenda-videos.md`)

- **O quê:** cartão "Hoje nos vídeos" no Painel e aba "Agenda" (`/admin/videos/agenda`) que dizem o que fazer hoje, como
  (passos + botão para a tela certa), o que sai sozinho e os próximos dias.
- **Por quê:** o dono se perde no painel e o calendário (Decisão 10) só existia no código.
- **Como:** tudo derivado de `MARCA.video.longo.calendario`/`MARCA.video.quente` e do estado de `video_longos`, `video_jobs`
  e `social_posts`; **sem migration e sem checklist manual** ("feito" vem do banco, inclusive "Já publiquei"/"Já postei").
  Núcleo puro e copiável em `app/video/agenda/` (textos do site em `textos.ts`). Lista de missão, não grade de calendário,
  para funcionar no celular.

## 2026-12-03: preço de lançamento do patrocinado

Quem entrou em contato achou caro e não houve cliente. Padrão novo (config.ts/precos.ts): pequena R$ 14,90, Vitrine
R$ 19,90, maior R$ 29,90; 12 meses + 7,90, permanente + 14,90; extras de R$ 3,90 a 17,90. É o piso recomendado: menos que
isso não paga o tempo de análise e passa pouca confiança. Aviso no /anuncie pela chave `PRECO_LANCAMENTO`; modelos de
resposta reescritos, com dois novos (desenvolvedor independente e voltar a quem achou caro).

## 2026-12-02 — Juntar os menus do /admin em 5, sem mudar endereços (`admin-menus.md`)

- **Dono:** juntar menus que tratam da mesma coisa (Painel + Visitas; Instagram + TikTok + Vídeos; Patrocinado + Receita;
  Fila + Fontes + Robô + Config) e melhorar a página de cada menu fundido; piloto no respawnou, depois vibecoin, criasite e
  sites futuros (animeprofile fora).
- **Decisão (planejador):** os endereços atuais **não mudam**. As rotas entram em rotas de layout sem caminho
  (`layout()` do React Router) que desenham rótulo do grupo + abas por caminho + faixa "Precisa de você". Novos só
  `/admin/redes` (visão geral) e os atalhos 302 `/admin/anuncios` e `/admin/configuracao`.
- **Por quê:** há 70+ arquivos com `/admin/...` gravado (e-mails e link do cliente do patrocinado, OAuth do TikTok, filas,
  redirects das actions); redirecionar tudo traria risco sem ganho. As páginas já usam `?aba=` para abas internas (Vídeos,
  TikTok, Patrocinado), então a aba do grupo não pode usar `?aba=`. Pendências calculadas uma vez no layout do admin
  (com teto de 1,5 s e `shouldRevalidate`) alimentam selos, chips e o Resumo, sem consultas repetidas.
- **Módulo copiável** `app/admin-menus/` (núcleo × `menus.ts`/`tema.ts`/`pendencias.server.ts` do site).

## 2026-12-02 — Patrocinado v2: pedido pelo site, Vitrine e extras pagos (`patrocinado-v2.md`)

- **Decisão:** o cliente pode pedir o link pelo site (`/anuncie/pedir`); existe a editoria **Vitrine** com o pacote "Vitrine do jogo";
  patrocinada pode aparecer na home e na lateral das matérias **só como extra pago**, por 24/48/72 h (home) ou 7/15/30 dias
  (lateral), com selo "Publicidade", no máximo 2 patrocinadas na home e 24 h de intervalo entre destaques principais.
  **Revoga** "não existe página pública de envio" e "patrocinada não entra no destaque da home" (decisões do dono de 2026-11-28).
- **Por quê:** o dono perdia tempo lendo e-mail e criando pedido à mão; a maioria dos pedidos é de quem quer divulgar o próprio jogo;
  o destaque dá credibilidade ao anunciante.
- **Execução:** as 11 perguntas seguiram as recomendações; vídeo do YouTube é incluído em todos os pacotes; a matéria patrocinada
  perde só o anúncio do meio do texto (AdSense); antispam sem Turnstile (pergunta 9). A migration 022 foi escrita antes da 023 (TikTok)
  e roda fora de ordem com `IF NOT EXISTS`.

## 2026-12-01 — Página nova e guiada do gerador de vídeos do YouTube (`video-horizontal-pagina.md`)

- **Dono:** "Achei o gerador de vídeos longos confuso." Causas achadas no código: tudo na mesma tela sem ordem, jargão
  interno (gancho, bloco, cena, clima, prévia, cortes, PRAZO), tamanho em palavras e não em tempo, validação que recusa
  salvar e **perde o texto digitado** (redirect), Resumo criado às cegas, estado sem história e sem "publicado", pronto
  sem sequência de publicação, montagem com "Parte 4 de 9".
- **Plano (recomendações, valem até o dono dizer outra coisa):** rota nova `/admin/videos/youtube` em paralelo (a antiga
  fica até a aprovação e depois redireciona), fluxo em 4 passos (Escolher → Conferir → Montar → Publicar) com um único
  botão principal por tela; prévia das notícias com selo TRAILER/SÓ IMAGENS e reservas antes de criar; avançado
  recolhido; "Falta corrigir" ao vivo com link até o campo; salvar rascunho mesmo com pendências (só aprovar exige tudo
  certo); checklist "Publicar" com marcas no navegador e "publicado" no banco (colunas `youtube_id`/`youtube_status` da
  024, sem migration). Servidor: só 4 acréscimos compatíveis (`criarLongo` com `postIds`, `salvarLongo` com
  `exigirValido`, `marcarPublicado`, `previaDaLista`).




## 2026-11-30 — Vídeo horizontal para o YouTube, cortes verticais e trailer automático (`video-horizontal.md`)

- **Dono (conversa de 2026-11-29):** matérias demais para vídeo uma a uma, o vertical dá trabalho (baixar e alinhar o
  trailer), vídeo de Artigo não pega view no YouTube e notícia morre cedo. Continuam Notícias, Artigos e Reviews; saem
  dos vídeos Guias, Promoções e Lançamentos (seguem só no carrossel do Instagram). Formato novo: "Resumo da semana"
  horizontal (dom, 5–6 min, #7→#1 das mais lidas) e "Artigo-lista" (qui, semana sim semana não); "Review em 3 min" fora
  no plano Starter. Cada horizontal vira 3–4 cortes verticais; notícia quente vertical sem aprovação (1–2 por semana).
  Trailers oficiais e screenshots pela API da loja da Steam, também para o vertical dividido (fim do passo manual).
  Fonte do vídeo configurável por site (animeprofile sem fonte: nada de baixar do YouTube). Respawnou piloto; o
  animeprofile copia; vibecoin e criasite sem vídeos.
- **Prioridade do dono:** primeiro um **protótipo local** (VH0) para assistir e aprovar a receita visual; painel, fila e
  publicação só depois.
- **Plano (recomendações):** render por partes juntadas com `-c copy` e áudio global único (retomável, sem estalo nas
  emendas); cada bloco escrito no formato do roteiro vertical (gancho + cenas) para o corte achar a voz no cache (0
  crédito), com `montarFala` por bloco (limite de 4 pausas por vídeo) e cache dos longos por 14 dias; voz do Windows no
  protótipo; sem áudio original do trailer em produção até o dono decidir; tabela nova `video_longos` e cortes como
  linhas de `video_jobs` (`longo_id`, `bloco`, única `(post_id, corte_chave)`), migration 024; publicação no YouTube
  manual (MP4 + 2 miniaturas + título + descrição com capítulos), Data API só depois (fica privado até a auditoria).
  Orçamento ElevenLabs ~30 mil/mês (4 resumos ~20 mil, 2 listas ~7,2 mil, notícias quentes ~3 mil, cortes 0).

## 2026-11-29 — TikTok recebe o vídeo sem a música de fundo

- Pedido do dono: o som em alta posto no app do TikTok brigava com a nossa trilha. Agora o gerador grava, ao lado do
  `v{id}-{hash}.mp4`, um `v{id}-{hash}-tiktok.mp4`: a mesma imagem (copiada, sem recodificar) com áudio só de voz e
  efeitos, sem a trilha (os whoosh das transições vêm junto da trilha e também saem). `comandoSemMusica` em
  `scripts/video/ffmpeg.ts`, chamado nos dois caminhos (tela cheia e dividida) de `app/video/gerador.server.ts`;
  falha não derruba o vídeo. A fila do TikTok manda a versão `-tiktok` quando existe; Instagram e YouTube seguem com o
  vídeo principal. Exclusão e limpeza de 30 dias apagam as duas. Vídeos prontos antes desta mudança não têm a versão
  sem música (a voz não fica guardada separada): para tê-la, "Editar e refazer" o vídeo.
- Teste local (voz falsa): mesmo MD5 da imagem nas duas versões; diferença de áudio = a trilha (−34 dB médio).

## 2026-11-29 — Hashtags sempre em minúsculas (Instagram, YouTube, TikTok)

- Pedido do dono. `hashtags()` (`app/social/core/legenda.ts`) e `hashtagsTikTok()` já geram em minúsculas; o título do
  YouTube usa `#shorts`. Legendas gravadas antes (fila do Instagram, `video_jobs.captions`, fila do TikTok) passam por
  `hashtagsMinusculas()` (`app/social/core/texto.ts`) na hora de mostrar no painel e de publicar, sem mexer no banco.
  O texto fora das hashtags não muda.

## 2026-11-29 — Painel admin: menu vertical à esquerda

- Pedido do dono: o menu horizontal do `/admin` estava com itens demais. Agora, a partir de `lg` (1024 px), o menu é uma
  barra lateral fixa à esquerda (marca no topo, itens um embaixo do outro, e-mail e SAIR no pé), em `AdminShell`
  (`app/components/admin-ui.tsx`). No celular e tablet continua a barra no topo com o menu rolando de lado.

## 2026-11-29 — TikTok automático: rascunho no app primeiro, direto depois da auditoria (`tiktok.md`)

- **Dono:** integrar o TikTok para postar automaticamente, como no Instagram.
- **Plano (recomendações, valem até o dono dizer outra coisa):** vão os **vídeos prontos** do módulo de vídeo (já revisados
  pelo dono); fotos só numa fase C, reaproveitando as artes 1080×1350 já publicadas no feed. Ordem pelas travas da API:
  **fase A = envio automático para a caixa de entrada do app** (`video.upload`; funciona sem auditoria e o dono publica
  público no celular com um som em alta) → **fase B = publicação direta** (`video.publish`; privada `SELF_ONLY` até a
  auditoria, que exige as diretrizes de UX no painel e um vídeo de demonstração) (sem fase C: o dono decidiu em 2026-11-29
  que no TikTok vão só os vídeos, não as matérias em imagem). Vídeo por `FILE_UPLOAD` (não depende de domínio nem de o TikTok baixar da CDN).
- **Banco:** fila em `social_posts` com `network = 'tiktok'` (`kind = 'reel'`, só vídeo), estado novo `inbox`,
  `publish_id` em `container_id`; conta na linha `tiktok` de `social_accounts` (criada na 015) com refresh token
  criptografado pela mesma `SOCIAL_KEY` e `options` JSON. Migration **023** (a 022 é do patrocinado v2).
- **Anti-duplicado** igual à lição de 2026-11-26: `publish_id` gravado antes do upload e conferido pelo `status/fetch` antes
  de qualquer nova tentativa; sem conseguir conferir, espera 30 min e nunca reenvia.
- **Código separado do Instagram** (`tiktok*.server.ts`), painel próprio `/admin/tiktok`; o Instagram só ganha o filtro de
  `network` onde faltava (`recuperarPresas`, `/links`). Padrões: desligado e em teste, 2 por dia, 4 h de intervalo,
  11h–22h, no máximo 4 rascunhos pendentes; legenda própria sem "Siga @" nem `#fyp`, até 5 hashtags; `is_aigc` ligado.

## 2026-11-29 — Editor visual do corpo das matérias com TipTap v3 (`editor-visual.md`)

- **Dono:** o corpo em Markdown no painel dificulta a manutenção (não dá para ver formatação e imagens, nem apagar ou
  mover clicando).
- **Plano (recomendações, valem até o dono dizer outra coisa):** **TipTap v3 (ProseMirror, MIT)** em vez de Lexical,
  BlockNote, Editor.js ou editor próprio, porque o esquema rígido descarta ao colar tudo que o `Block` não guarda e as
  exclusões de marca proíbem o que o site não mostra (negrito em link, negrito + itálico, formatação em intertítulo);
  carregado só no painel (lazy, nunca no SSR nem para o leitor). **Formato no banco não muda** (`Block[]`, sem
  migration, `BodyBlock` igual); conversão em TS puro com teste de ida e volta em todas as matérias reais antes de ligar.
  Modo texto mantido como reserva. Imagens coladas de sites são ignoradas (só arquivos sobem); apagar imagem do texto não
  apaga o arquivo. Execução **depois** do patrocinado v2; reuso no link do cliente (fase 2) só depois do v2 testado,
  guardando o mesmo texto com `[imagem:id]`.

## 2026-11-28 — Patrocinado v2: pedido pelo site, Vitrine e extras pagos (`patrocinado-v2.md`)

- **Dono (revisão de decisões antigas):** o cliente pode **começar o pedido pelo site** (revoga "não existe página
  pública de envio", de `patrocinado-decisoes.md`), porque criar cada pedido à mão dava trabalho; o caminho por e-mail
  continua. A patrocinada **pode aparecer no destaque da home** como extra pago (revoga "patrocinada não entra no destaque
  da home"), porque o destaque dá credibilidade ao anunciante. Extras baratos, configuráveis no painel, na mesma cobrança
  ou comprados depois, com período curto que vence sozinho.
- **Plano (recomendações, valem até o dono dizer outra coisa):** `/anuncie/pedir` (nome + e-mail; abrir o link pessoal
  confirma o e-mail; não aberto em 48 h = cancelado em silêncio); antispam sem chave externa (isca, carimbo assinado,
  limites por IP/e-mail/dia, chave no painel; Turnstile só se precisar); aviso ao dono quando o cliente abre o link.
  Editoria nova **Vitrine** (100% publicidade, por último no menu) com pacote "Vitrine do jogo" (ficha, botão da loja,
  trailer). Extras agora: destaque principal (1 vaga, intervalo de 24 h entre dois), Log (3ª posição, 1 vaga), lateral
  das matérias (até 4, sorteio, nunca em Reviews) e botão de ação; reserva na próxima vaga livre no pagamento; no máximo 2
  patrocinadas na home e nada editorial some. Vídeo do YouTube incluído em todos os pacotes. Instagram e Reel como extras
  só depois do IG0 e do 1º vídeo real. Matéria patrocinada sem o anúncio do meio do texto (mantém lateral e fim).

## 2026-11-28 — Anuncie e Conteúdo patrocinado numa página só; mídia kit agora (`anuncie-midia-kit.md`)

- **Dono:** "Anuncie" e "Conteúdo patrocinado" são a mesma coisa; mídia kit **agora** (revoga a decisão de 2026-11-15
  "só depois do AdSense"); preços das duas páginas vêm do painel (`settings.sponsored_prices`), não do código.
- **Plano (recomendações, valem até o dono dizer outra coisa):** fica `/anuncie` e `/conteudo-patrocinado` vira 301 sem
  `#` (os `id` dos termos são mantidos, então `#pagamento` etc. continuam funcionando); `ROTA_TERMOS = /anuncie#como-funciona`.
  Mídia kit em `/midia-kit`, `noindex, follow` e fora do sitemap (repete o `/anuncie` e os números mudam). PDF pela
  impressão do navegador (CSS de impressão + `window.print()`), sem Chromium na VPS nem serviço pago. Números de visita
  automáticos com período real (até 30 dias fechados; a coleta começou em 19/11), seguidores do Instagram e páginas no
  Google manuais no painel (somem depois de 90 dias). Sem venda de banner direto (os banners são do AdSense). O kit
  segue as regras do patrocinado (preço público, cliente envia o texto, sem relatório), não as do plano antigo do criasite.

## 2026-11-28 — Nome do negócio no Mercado Pago: "Rede Kest Mídia Digital"

O checkout mostra a foto e o nome do cadastro da conta (não dá para mudar pela API). Decisão do dono: nome do negócio
"Rede Kest Mídia Digital" (serve para os 4 sites; o campo do Mercado Pago não aceita "·" nem "-").
O nome na fatura do cartão segue "REDE KEST". A foto de perfil (era a do dono) deve virar uma logo da Rede Kest. O item da
cobrança leva o nome e a logo de cada site (`picture_url`).

## 2026-11-28 — Mercado Pago pela API de Orders (não Preferences)

O painel do Mercado Pago avisa que a API de Preferences "será descontinuada" (na documentação: legada, sem recursos novos).
Como ainda não havia cobrança nem credencial, o dono preferiu começar já na API de Orders (Checkout Pro). Consequências:
evento do webhook "Order (Mercado Pago)", sem endereço de aviso por cobrança (uma aplicação por site), sem tarifa no retorno.

## 2026-11-28 — Matérias patrocinadas: plano em etapas e Mercado Pago compartilhado (`patrocinado.md`)

- **Etapas por urgência** (o dono precisa faturar já): etapa 1 = MVP para cobrar (link pessoal, fila no `/admin`,
  pagamento só depois da aprovação, publicação e vencimento automáticos); e-mails automáticos e checagem com Gemini ficam
  na etapa 2 porque o respawnou ainda não envia e-mail. Na etapa 1, o painel dá o texto pronto para copiar e o cliente
  acompanha tudo pelo próprio link.
- **Vencimento na condição SQL de "publicada"** (`sponsored_until`), não só numa tarefa agendada: o link pago vencido sai do
  ar e do sitemap no instante em que vence, mesmo se a tarefa falhar (regra do dono).
- **Uma conta Mercado Pago (CPF) para os 4 sites:** cada cobrança leva `statement_descriptor` com a marca do site
  (RESPAWNOU, ANIMEPROFILE, VIBECOIN, CRIASITE; até 13 caracteres), `external_reference` com prefixo do site (`rsp-<id>`,
  `anp-`, `vbc-`, `crs-`) e `notification_url` do próprio site; cada site ignora pagamento de outro prefixo e a receita fica
  separada no banco de cada um. O aviso nunca é confiado: o pagamento é sempre conferido na API.
- **Nome neutro de reserva na fatura: REDE KEST** (decisão do dono, 2026-11-28), porque algumas bandeiras/emissores
  ignoram o nome enviado por cobrança. Termos, página de pagamento e recibo dizem "a cobrança pode aparecer na fatura como
  <SITE> ou REDE KEST". No Pix o recebedor é sempre o titular da conta, em qualquer site. Opcional (etapa 2): linha
  "<site> faz parte da Rede Kest" no rodapé dos 4 sites.
- **Imagens do cliente privadas até o pagamento** (`/media/_pedidos` bloqueado no servidor), porque o link não tem login.
- **Patrocinada fora de home, mais lidas, RSS, Instagram, vídeos e links automáticos** (destaque na home é extra pago,
  etapa 3); aparece na editoria Artigos, na busca e no sitemap, com selo "Publicidade" e links `rel="sponsored"`.

## 2026-11-28 — Google Analytics 4 com consentimento por categoria

- **Módulo do animeprofile copiado** (`app/analytics/`, plano em `animeprofile/docs/plano-google-analytics.md`): consentimento
  v2 por categoria (`{ v: 2, analytics, ads }` em `respawnou_consent`), Modo de Consentimento v2, GA4 no modo básico (sem
  permissão de Estatística o `gtag.js` nem é baixado), page_view manual por troca de rota, sem sinais do Google.
- **ID pelo ambiente:** `GA_MEASUREMENT_ID=G-SDG7DBP241` no Coolify (só execução), lido em `app/lib/ads.ts`
  (`gaMeasurementId()`) e repassado pelo loader da raiz, como o AdSense. Trocar não pede build.
- **Sem GA:** `/admin` e `/api`; navegador marcado com `?nao-medir=1`. Os jogos do Arcade **são** medidos (não têm anúncio,
  mas a medição é útil).
- **Escolhas antigas (v1):** "só os essenciais" vira tudo negado sem perguntar de novo; "aceitar todos" libera só os
  anúncios e mostra o banner uma vez (o texto antigo não falava de estatística).
- **Banner** em 2 camadas no visual do respawnou (resumo + personalizar com chaves). Textos de Cookies e Privacidade
  atualizados (2026-11-28). Teste: `npx tsx --tsconfig tsconfig.json app/analytics/analytics.teste.tsx`.

## 2026-11-29 — Instagram: limite da Meta no feed (matérias 92 e 93), diagnóstico

- **Visto de fora:** pela `/links` (só lista feed `published`), nenhum post do feed foi marcado como publicado desde 26/11.
  As linhas 92 e 93 ficaram "incerto" (erro de limite → conferência também barrada → espera 30 min) e, como notícia só sai
  sozinha até 48 h, saíram da janela automática sem resolver. O SSH à VPS foi negado nesta sessão, então o estado no
  banco e no perfil não foi conferido.
- **Por que estoura (hipóteses):** o código 4 é o limite **do app** (cerca de 200 chamadas/hora por usuário do app). O site
  faz ~10 chamadas por envio, longe disso. Suspeitas: (1) outro sistema usando o **mesmo app da Meta** (ex.: o
  animeprofile-old no Lovable, se estiver com o mesmo app); (2) o limite por conta (BUC), que numa conta nova com poucas
  impressões é baixo; (3) a falha conhecida da Meta de devolver erro no `media_publish` mesmo publicando (26/11).
- **Feito:** `chamar()` loga `[social] uso da API ...` com os cabeçalhos `x-app-usage` e `x-business-use-case-usage`
  quando dá erro ou passa de 50%; o código 80002 (limite da conta) também vira "limite". Na próxima vez, o `docker logs`
  mostra qual dos dois limites estourou.

## 2026-11-26 — Instagram: posts duplicados/triplicados (corrigido)

- **Causa:** a Meta às vezes publica o post e mesmo assim devolve erro no `media_publish` (no caso: "Application request
  limit reached", código 4). A fila marcava a linha como `failed` (erro de limite não conta tentativa) e, 1 h depois, criava
  um contêiner NOVO e publicava de novo, sem fim. Vistos nas matérias 88, 89 e 90 (feed). O botão de Reels tinha o mesmo
  risco ao clicar de novo depois de "falhou".
- **Correção (`app/social/server/fila.server.ts`, `conferirContainer`):** antes de cada nova tentativa, e logo depois de um
  erro, confere o status do contêiner da tentativa anterior; `PUBLISHED` = marca a linha como publicada e não envia de novo.
  Sem conseguir conferir (ex.: limite da API), espera 30 min. Linhas presas em `sending` usam a mesma regra (antes voltavam
  para `pending` se a legenda não fosse achada). Reels: a mesma conferência para `falhou` e depois de erro.
- **Não dá para apagar posts pela API:** os repetidos que já saíram o dono apaga à mão no app do Instagram.
- **Segunda trava (mesmo dia, depois de novas cópias):** antes de enviar um post do feed, confere também se já existe no
  perfil um post com a mesma legenda (60 primeiros caracteres); se existe, marca como publicado. Pega o caso em que o
  contêiner guardado é de outra tentativa ou não aparece como PUBLISHED. Logs `[social]` em cada envio, publicação e erro
  (`docker logs` do app) para diagnosticar se acontecer de novo. As linhas de feed das matérias 88 a 91 (apagadas pelo
  "Zerar fila") foram regravadas como publicadas, com o id real de cada post.

## 2026-11-26 — Vídeo vertical em tela dividida (plano `video-tela-dividida.md`; implementado no mesmo dia)

- **Respostas do dono (2026-11-26): "ok as recomendações"** para as 6 perguntas: (1) vídeo de terceiros na meia tela o
  tempo todo, sem o teto de 40%, só material oficial e crédito fixo; (2) sem título no vídeo, só na capa; (3) troca da
  imagem de baixo com fade de 0,35 s; (4) cortes de até 4,5 s; (5) um vídeo só por Reel (alternar vários fica para depois);
  (6) 50/50.
- **Ajuste na implementação:** no painel, a imagem de baixo de uma cena SEM imagem própria segue a padrão e é alinhada na
  caixa da capa (o alinhamento por cena só aparece quando a cena escolhe outra imagem); os enquadramentos `b:`/`t:` já
  salvos são preservados ao salvar (o formulário não precisa mandar todos). Na capa, o título centrado na divisa não leva o
  degradê de fundo (deixava uma borda reta).
- **Depois do 1º vídeo real (2026-11-26), a pedido do dono:** legenda da tela dividida maior (Anton 84 → 96) e centrada
  de verdade (margens 64/64; antes 64/164, que a deixava ~50 px à esquerda). A margem maior à direita era para os botões
  do app, mas no meio da tela eles não atrapalham.
- **2º ajuste do dono (2026-11-26):** legenda ainda maior (96 → 112; cartões de dados descem de y 1060 para 1100 para não
  encostar nela) e **capa do Reel NÃO dividida**: a imagem da capa em tela cheia (enquadramento 9:16 dela) com moldura e
  título, igual à capa da tela cheia. No painel, a caixa da capa mostra duas prévias (capa do Reel e 1ª tela do vídeo) e
  dois alinhamentos (capa 9:16 e embaixo 9:8). A 1ª tela dividida não tem título (só a capa tem).

- **Pedido do dono:** com vídeo enviado, o Reel fica dividido ao meio (vídeo em cima, capa ou imagens da matéria embaixo,
  legenda no meio) e começa já com as cenas rodando, para prender quem assiste no primeiro segundo.
- **Liga sozinho ao enviar um vídeo**, com chave "Formato da tela" no painel para voltar à tela cheia. Guardado no roteiro
  (`layout`, `topo`, `cenas[].baixo`); roteiro sem `layout` = tela cheia. Sem migration. Por quê: é o que o dono pediu
  ("ao adicionar um vídeo") e os roteiros antigos não mudam.
- **Sem cartão de título no vídeo dividido:** o gancho vira legenda desde o quadro 0; o título fica só na capa. Por quê:
  cartão estático no começo é o que o dono quer evitar.
- **Vídeo de cima "cobrindo" 1080×960** (crop central, opções Esquerda/Direita/Inteiro), cortes secos de até 4,5 s;
  **imagem de baixo** com alinhamento próprio na proporção 9:8 (por imagem, chave `b:<i>` no `focus`) e só uma
  respiração de zoom. Por quê: um movimento forte por vez; o de cima prende, o de baixo dá contexto.
- **Legenda centrada na divisa (y 960)** sobre uma faixa verde da marca com sombra; cartões de dados descem para a metade
  de baixo (y 1060); crédito do vídeo fixo no alto à esquerda.
- **Montagem:** cada corte de cima preparado sozinho em 1080×960 e juntado sem recodificar (`topo.mp4`); passada 1 com
  `vstack`; 2 passadas mantidas. Por quê: VPS com 1 vCPU; metade dos pixels no zoompan e um único vídeo aberto na montagem.
- **Proposto (a confirmar, pergunta 1):** sem o teto de 40% de vídeo de terceiros no modo dividido, com crédito na tela o
  tempo todo, só com material oficial.

## 2026-11-24 — Plano de melhorias dos vídeos curtos (`video-melhorias.md`; itens aprovados pelo dono)

- **Fora do escopo:** vídeo semanal horizontal de 5 min, programa no PC do dono, versão em inglês (decisão do dono).
- **Roteiro escrito para a tela, voz normalizada pelo código:** o Gemini passa a escrever números em algarismos e o código
  converte para a fala (com dicionário de pronúncia e pausas antes de números), guardando um mapa tela ↔ fala. Por quê:
  legenda com algarismos (mais legível e destacável), pronúncia determinística em qualquer modelo da ElevenLabs e
  dicionário que não muda o que aparece na tela.
- **Dicionário de pronúncia:** base no arquivo de marca + itens do dono em `settings.video_pronuncia`, editados no
  `/admin/videos`. Sem migration.
- **Cartões de dados** (preço, lançamento, nota, requisitos, grátis, plataformas; ranking e dia nas séries) renderizados
  no tamanho do cartão (não em 1080×1920), um por vez, entre y 600 e 1040; o roteiro indica o cartão por cena (campo
  opcional) e o código descarta o que não tem dado. Por quê: informar sem cobrir legenda/botões e sem pesar na montagem.
- **Montagem:** primeiro tirar decodificação repetida de JPEG/PNG e filtros tela cheia (estimativa de 35–45% menos tempo,
  mesma qualidade); depois dividir em partes com áudio separado, pasta de trabalho persistente e retomada. Por quê: com
  1 thread, dividir não reduz o trabalho, mas dá retomada sem gastar voz de novo, processos curtos, menos memória e a opção
  de 2 partes em paralelo.
- **Séries:** "Grátis da semana" (quinta) e "Lançamentos da semana" (segunda, a confirmar pelo dono) por calendário;
  "Review em 60 s" e "Top 5" como formatos automáticos das reviews e listas. Chave única de `video_jobs` passa a ser
  `(post_id, serie)`.
- **Métricas:** estatísticas dos Reels em marcos (24 h, 72 h, 7 d, 30 d) numa tabela própria (`video_metrics`, migration
  017); peso por formato na escolha automática só com ≥ 6 vídeos medidos.
- **Módulo copiável:** um único `app/marca.ts` por site; `app/social/config.ts` e `app/video/config.ts` derivam dele com os
  mesmos nomes exportados; checklist em `docs/modulo-video.md`.

## 2026-11-23 — Plano de Stories, imagens próprias e vídeos curtos (`instagram-stories-videos.md`; propostas, falta o dono responder as perguntas)

- **Stories pela API sem figurinha de link** (a API não permite): CTA "link na bio" e seta para o nome da conta; o
  painel permite baixar o JPEG e marcar como "postado à mão" para os dias em que o dono posta com figurinha.
- **Coluna `kind` (`feed|story|reel`) em `social_posts`**, índice único `(post_id, network, kind)`, limites próprios de
  Story em `social_accounts`. Por quê: mesma fila, ações e anti-duplicado; `network` continua sendo a rede.
- **Dois modelos de Story** (ST-N para notícia, ST-M "moldura" com o slide 1 do feed): poucos layouts bem resolvidos.
- **Imagens próprias** em `social_posts.overrides` (JSON) e `MEDIA_DIR/social/uploads`, com foco em 6 opções.
- **Vídeos renderizados no GitHub Actions** (repositório público, minutos grátis, ffmpeg via apt), nunca na Hostinger
  (sem ffmpeg e com CPU compartilhada). Voz ElevenLabs com alinhamento por caractere para a legenda palavra por palavra;
  roteiro com 1 pedido ao Gemini; sem música. Fases: baixar → Reels → YouTube → TikTok manual.

## 2026-11-22 — Anúncios: blocos manuais, locais fixos e modo "ver espaços" (plano em `anuncios.md`)

- **O quê:** só blocos manuais; anúncios automáticos desligados no painel (inclusive âncora e vinheta). 4 unidades
  (meio In-article, faixa display, lateral display, Multiplex), com tamanhos fixos por largura de tela onde possível.
  Mapa de locais por página (tabela D3); nada em `/arcade/<jogo>`, busca, institucionais, 404, prévias, páginas
  `noindex` e `/admin`; matérias de Promoções sem anúncio no meio do texto.
- **Por quê:** o site é SPA; com só blocos manuais, o script carregado não desenha nada sozinho, então um jogo aberto
  por clique continua protegido. Tamanho reservado evita CLS. Página que não queremos no Google também não recebe anúncio.
- **IDs dos blocos no `/admin/config`** (tabela `settings`, sem migration), com interruptor de desligar na hora;
  `ADSENSE_CLIENT` continua no hPanel. Por quê: o dono cola os números sem reiniciar o app e pode desligar tudo em 1 clique.
- **Modo "ver espaços"** pelo `localStorage` (botão no painel): caixas tracejadas sem chamar o Google, para aprovar o
  layout antes da aprovação. Por quê: o HTML não varia por usuário (sem risco de cache) e não há hidratação diferente.

## 2026-11-20 — Plano de crescimento orgânico (custo zero)

- **O quê:** o dono aprovou 4 frentes, nesta ordem: SEO do Arcade, fichas de jogos úteis, evergreen consistente,
  Google Discover (plano em `crescimento.md`). Orçamento zero: sem API paga, Gemini só no plano gratuito.
- **Fichas:** saem do `noindex` só com conteúdo próprio suficiente (descrição pt-BR + data + mídia + 3 de 5 blocos
  de dados: requisitos, idiomas, nota da crítica, datas por plataforma, jogos parecidos), com teto de 5 por semana
  e campo `index_from` que não volta; ficha indexada nunca é apagada pelo sync. Por quê: evitar páginas finas e
  "conteúdo em massa", e não gerar 404 em página que o Google já conhece.
- **JSON-LD:** sem `aggregateRating`/`Review` (a nota não é nossa) e sem `FAQPage` nas fichas (o Google não mostra
  esse resultado para sites comuns e o bloco repetido em dezenas de páginas parece modelo). As perguntas ficam visíveis na página.
- **Arcade:** textos de 150–300 palavras ficam abaixo do jogo e fora do bundle do cliente (`arcade-seo.server.ts`);
  imagem de compartilhamento por jogo em `/og/arcade/<slug>.png` (fora de `/arcade/`, a regra de anúncios não muda).
- **Evergreen:** ~9 a 11 peças por semana sem aumentar o volume diário; guias de requisitos limitados a 4/semana até
  sabermos se os atuais estão sendo indexados; 1 peça com assinatura humana por semana.




## 2026-11-14 — Arcade: divulgação, textos legais e anúncios fora dos jogos

- **Home:** módulo "Passe o tempo" com 3 jogos que trocam todo dia (mesmo card da lista).
- **Compartilhar:** botão na tela de fim de jogo. Menu nativo só em tela de toque; no PC vai direto ao WhatsApp.
- **Legal:** cookies e privacidade passam a dizer que recorde/partidas ficam só no `localStorage`;
  Sobre e FAQ citam o Arcade (datas de revisão atualizadas em `site.ts`).
- **Anúncios:** `/arcade/<jogo>` não carrega o script do AdSense (anúncio automático poderia cair em cima
  do jogo). Excluir também `/arcade/*` no painel do AdSense ao ser aprovado (ver arcade.md).

## 2026-11-14 — Coleta cobre o cron de publicação

- **O quê:** se "publicar" não roda há mais de 75 min, a coleta o chama.
- **Por quê:** o Cron Job da Hostinger pulou 5 execuções seguidas sem deixar rastro no site; a coleta
  (outro Cron Job) seguiu funcionando. Sem acesso aos logs do hPanel na hora, a saída foi tornar
  o robô independente de uma falha pontual de um dos jobs.

## 2026-11-14 — Robô não repete assunto já publicado

- **O quê:** a saída do Jensen Huang da Nvidia virou duas matérias (12/11 e 13/11). Agora a pauta é
  comparada com as fontes dos últimos 4 dias e o título gerado com os publicados nos últimos 5.
- **Por quê:** conteúdo duplicado pesa contra no Google e no AdSense ("baixo valor").
- Desdobramento real do mesmo fato dentro de 5 dias também é barrado; aceitamos a troca.

## 2026-11-13 — Site enviado ao Google

- **O quê:** Search Console como propriedade de Domínio (TXT no DNS, ao lado do SPF), sitemap enviado
  e indexação da home solicitada.
- **Por quê agora:** o combinado era esperar ~10 matérias; já são 12, mais os 10 jogos do Arcade.
- O 403 do CDN para "Googlebot" falso não afeta o Google real (teste ao vivo OK).

## 2026-11-13 — Arcade: horizontal no PC, vertical no celular

- **O quê:** todos os jogos ganharam dois formatos; a moldura escolhe pela tela (largura ≥ 768 px e
  maior que a altura = horizontal) e o jogo recebe o tamanho e monta o layout.
- **Por quê:** no PC os jogos em pé desperdiçavam a tela; no celular em pé, horizontal fica minúsculo.
- Trocar de formato no meio da partida reiniciaria o jogo, então a troca espera a partida acabar.

## 2026-11-12 — Arcade: jogos de passatempo próprios

- **O quê:** seção `/arcade` com jogos infinitos em canvas (Respawn, Torre, Quebra-Pixel), no menu.
- **Por quê:** faz o leitor voltar e ficar mais tempo no site, sem depender do robô nem do Gemini.
- **Como:** sem biblioteca de jogo (canvas puro, ~10 KB por jogo, carregado só na página dele);
  recorde no navegador, sem conta nem banco. `/jogos/...` já é das fichas, por isso `/arcade`.
- Jogos próprios: estilos clássicos, nunca cópia de nome, personagem ou visual de jogo existente.
- Jogos que por natureza terminam viraram infinitos: Campo Minado emenda campos com mais minas,
  Memória emenda fases maiores, Paciência emenda mãos e só fecha a pontuação em ENCERRAR.
- Menu: com o Arcade, a busca do cabeçalho vira só a lupa entre 1024 e 1279 px para tudo caber.

## 2026-11-12 — Selo "Mais aguardado" e compilação sob demanda

- **Selo:** os 10 jogos com mais `hypes` (IGDB, mínimo 5) entre todos os próximos lançamentos ganham
  "★ MAIS AGUARDADO" no calendário, na home e nas plataformas. O ranking é sempre o do calendário
  inteiro (filtrar por plataforma não muda quem é destaque); `getReleases` busca tudo (~150 jogos) e
  filtra em memória.
- **Compilação agora:** botão no painel para gerar/publicar uma compilação fora do dia dela. Falha
  manual não marca o período, para não cancelar a automática.

## 2026-11-12 — Prévia de rascunho na própria página pública

- **O quê:** `?previa=1` na página da matéria, aceito só com o admin logado.
- **Por quê:** reaproveita a página real (mesmo visual, sem duplicar componente); sem sessão nada muda,
  e a resposta nunca vai para cache nem para o Google.

## 2026-11-12 — Falha do Gemini tenta de novo em até 30 min

- **O quê:** quando a publicação falha por 503/travamento do Gemini, a coleta seguinte (a cada 30 min)
  tenta publicar de novo (`retryAfterGeminiOutage` em robot.server.ts).
- **Por quê:** o Gemini gratuito vive sobrecarregado e a publicação roda de hora em hora; cada falha
  custava 1 h sem matéria. Reaproveitar a coleta evita mais um Cron Job no hPanel.
- Só para instabilidade ("Gemini indisponível"); limite de cota não repete.

## 2026-11-12 — Escolha da pauta premia o assunto, não a fonte

Diagnóstico (`/api/cron/fontes`): só IGN e GameSpot viravam matéria. A pontuação da coleta era
peso × 10 + tipo de notícia, então IGN/GameSpot (peso 8) começavam 10 a 40 pontos à frente e a fila
só olhava as 60 primeiras (a IGN sozinha tinha 64). As outras expiravam em 48 h. Agora a publicação
reordena até 200 pautas: tipo de notícia + peso × 3 + 10 por outro veículo no mesmo assunto + 8 se
tem menos de 6 h − 12 por matéria que a fonte já rendeu em 24 h (`rankedQueue`).

## 2026-11-12 — Contador de visitas e exclusão de rascunhos

O campo `views` existia mas nada somava. Agora a página da matéria avisa `POST /api/view` depois de
abrir no navegador; não contam bots (isbot), repetição da mesma pessoa em 30 min nem o admin logado.
No painel, rascunhos e arquivadas podem ser excluídos de vez (lista e editor); matéria no ar, não.
## 2026-11-12 — Loaders ignoram o sufixo ".data" do endereço

Clicar em "Notícias" ou "Promoções" no menu dava 404 (abrir o endereço direto funcionava): na navegação
interna o React Router busca os dados em `/noticias.data`, e a página de editoria lia a editoria do
endereço ("noticias.data"). Agora os loaders usam `app/lib/route-path.ts` (`routePath`/`firstSegment`).
Teste de regressão: clicar em todos os links do menu e do rodapé, não só abrir cada endereço.
## 2026-11-12 — Capa escolhida também pela nitidez

A capa de "Marvel 1943" saiu com 1280×720 px mas borrada (quadro de vídeo ampliado): a regra só olhava
o tamanho. Agora `probeImage` mede a nitidez (desvio-padrão do laplaciano) e `chooseMedia` prefere a
imagem grande **e** nítida; borrada (< 6) não vira capa nem entra no corpo. A matéria foi refeita com a
imagem nítida que a própria pauta tinha (IGN, 9,7).
## 2026-11-11 — Repositório como portfólio, sem licença de uso

O repositório continua público para servir de portfólio, mas **todos os direitos são reservados**:
`LICENSE` própria (sem licença open source), `"license": "UNLICENSED"` no package.json e aviso no
README. Observação: o GitHub permite que qualquer pessoa faça fork de um repositório público pela
interface (faz parte dos termos do GitHub); a licença proíbe usar ou publicar a cópia, mas não impede
o botão. Para impedir de fato, só tornando o repositório privado.

## 2026-11-11 — Páginas vazias fora do índice e AdSense ligado por variável

Editoria, plataforma ou calendário sem conteúdo some de menu, home e sitemap e leva `noindex`
(`app/lib/availability.ts`, cache de 5 min). AdSense, `ads.txt` e banner de cookies ficam desligados
até existir `ADSENSE_CLIENT` no hPanel, para não pedir consentimento de algo que o site ainda não usa.

## 2026-11-10 · Robô respeita bloqueios de sites

- **Decisão:** quando um site bloqueia robôs na página da matéria (HTTP 403), usamos só o texto que
  ele mesmo oferece no RSS. Nada de se passar por navegador.
- **Por quê:** o bloqueio é uma escolha do site; contornar seria abusivo e arriscado para a reputação.

## 2026-11-10 · Robô publica de hora em hora, mas só dentro das regras

- **Decisão:** cron horário; a rota decide se publica (8h–22h de Brasília, até `posts_per_day`,
  intervalo mínimo entre posts). Mudar o volume é só mudar `posts_per_day`.

## 2026-11-10 · Site no ar com banco vazio (sem dados de exemplo)

- **Decisão:** produção usa o MySQL desde o início; a home mostra "aguardando a primeira transmissão"
  até o robô publicar.
- **Por quê:** os dados de exemplo são fictícios e não podem aparecer num domínio público
  (enganaria leitores e prejudicaria o AdSense).

## 2026-11-10 · Migrations rodam dentro do app

- **Decisão:** `server-app.js` aplica as migrations ao iniciar, conectando em 127.0.0.1.
- **Por quê:** liberar acesso remoto ao MySQL foi negado (abre o banco para fora). Rodar no próprio
  servidor mantém o banco fechado e dispensa passo manual a cada deploy.

## 2026-11-10 · Reviews viram "consenso da crítica"

- **Decisão:** a editoria Reviews não publica reviews próprias. Cada post é um resumo do que a
  crítica especializada disse: média das notas publicadas, pontos mais elogiados e mais criticados,
  e a lista de veículos com link para cada análise.
- **Por quê:** o site é 100% automático. Uma review exige alguém que jogou; publicar "review" escrita
  por IA sem ninguém ter jogado seria enganar o leitor e é exatamente o tipo de conteúdo que o Google
  e o AdSense punem. O consenso da crítica é verificável, útil e automatizável.
- **Consequências:** dados estruturados das reviews usam `NewsArticle` (sem `reviewRating`, porque a nota
  não é nossa); a página /como-avaliamos explica o cálculo da média; política editorial e FAQ atualizadas.

## 2026-11-10 · Robô de postagem roda na Hostinger, não no GitHub Actions

- **Decisão:** a automação é uma rota protegida do próprio site (`/api/cron/...`) chamada por um
  Cron Job da Hostinger. Grava direto no MySQL local.
- **Por quê:** tudo num lugar só; o banco não precisa ficar exposto para fora (MySQL da Hostinger só
  aceita conexão local); o painel admin mostra o histórico das execuções.
- **Cuidados:** cada execução publica 1 post (limites de CPU/tempo da hospedagem compartilhada).

## 2026-11-10 · Sem contas de usuário, só admin em /admin

- Admin acessa digitando /admin (fora dos menus, `Disallow` no robots.txt).
- Removidos: ícone de login, botões favoritar/avisar/comentar.

## 2026-11-10 · Site informativo, sem CNPJ e sem vendas

- Textos legais não citam CNPJ nem Código de Defesa do Consumidor.
- Controlador de dados (LGPD) = o site + e-mail contato@respawnou.com.br (canal com o titular).

## 2026-11 · Fundação

- **Nome:** Respawnou (respawnou.com.br). Só pt-BR.
- **Hospedagem:** Hostinger plano Business (Node.js + MySQL).
- **Stack:** React 19 + React Router 8 (modo framework, SSR) + Tailwind 4 + TypeScript.
- **Repositório público** (portfólio): nunca commitar segredos ou `.env`.
- **Estilo:** "Central de Comando" (escolhido entre 12 protótipos).
- **Volume:** ~4 posts/dia. Fontes iniciais: RSS de IGN, PC Gamer, Eurogamer + RAWG/IGDB.
- **IA:** Gemini no plano gratuito (sem APIs pagas).
- **Domínio canônico:** apex `https://respawnou.com.br` (www redireciona 301). Lição do animeprofile,
  onde o BASE_URL apontava para um subdomínio que redirecionava.
