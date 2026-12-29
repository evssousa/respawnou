# Histórico

O que já foi feito, mais recente no topo. **Só consulta:** o que falta está no [README.md](README.md). Procure por palavra em vez de ler inteiro.

- 2026-12-29: promoção de ano novo **preparada, não aplicada**: cartão em Anúncios → Preços e textos (tabela a partir de R$ 4,90, preço novo para o pedido aprovado e não pago, e-mail a quem não enviou a matéria), travado no servidor até 02/01/2027 e some sozinho em 01/02/2027. Sem migration.
- 2026-12-29: painel do pedido ganhou "Estender o prazo" (link ou pagamento, também reabre expirado) e "Pagamento por fora": sem cobrança no Mercado Pago, o dono confirma o recebimento e a matéria é publicada. Sem migration.
- 2026-12-27: `/ads.txt` volta a ser servido pelo site; o redirecionamento para a WeForAds dava 404 e o AdSense não achava a nossa linha. WeForAds encerrada pelo dono e tirada do código.
- 2026-12-27: robô: a checagem de números inventados passou a reconhecer "23rd", "16GB" e "15,000" = "15 mil" (`inventedNumbers` em `text.ts`; teste em `scripts/test-numeros.ts`). Corrigido no criasite, respawnou e vibecoin.
- 2026-12-24: menu Anúncios em seis abas (Pedidos, Agenda, Receita, Preços e textos, Ajustes, AdSense); a página Patrocinado virou só a lista de pedidos. Sem migration, endereços antigos intactos. Corrigida a rolagem lateral do painel no celular. Da proposta de 03/12 sobrou a tela do pedido (situação no topo e abas internas), não pedida.
- 2026-12-24: textos 194, 195 e 199 conferidos nas páginas oficiais: 2 preços atualizados (Hela R$ 119,99, Guns of Eschaton R$ 149,99) e prazo de 24 horas das ofertas de fim de ano da Epic. Os preços do 195 envelhecem; rever de tempos em tempos.
- 2026-12-24: imagem abaixo do subtítulo agora é do jogo de que a seção fala: robô corrigido (`image-place.server.ts`) e 21 matérias acertadas no ar.
- 2026-12-24: `/redacao` definida sem nome do responsável; meta das matérias fracas concluída (5 de 8).
- 2026-12-24: 172 capas conferidas, 7 trocadas; o robô passou a preferir a capa da página original à do RSS.
- 2026-12-24: triagem aprovada e no ar: 37 matérias arquivadas com redirecionamento, 18 notas viraram 4 matérias, 24 guias de requisitos fora da busca e 63 imagens erradas ou repetidas tiradas de 45 matérias. Robô corrigido (vídeo, acentos e imagens).
- 2026-12-24: revisão das matérias fracas começada: 28 corrigidas no ar (14 com vídeo de outro assunto) e triagem proposta em [revisao-materias.md](revisao-materias.md).
- 2026-12-24: capas dos guias 193, 194 e 199 a 201 refeitas com a mesma margem segura e conferidas no computador e no celular. Com isso, os 8 guias próprios com capa em cartão estão corrigidos (o 195 usa captura de jogo).
- 2026-12-24: capas dos guias 217 a 219 refeitas. No computador a página corta a capa em cerca de 21:9: numa arte de 1600×900, deixar textos entre 150 e 770 px de altura.
- 2026-12-24: AdSense, 3ª leva **publicada** às 16:09 UTC com o ok do dono (9 textos próprios no ar): 217 (assinaturas em reais, Loot), 218 (jogos e crianças, Atlas) e 219 (golpes e recuperação de conta, Atlas), com capa e quadro. Preços e regras conferidos nas páginas oficiais em 24/12; os preços do 217 envelhecem, rever de tempos em tempos. Temas que sobraram: Família Steam, acesso antecipado, edições e passes, dublados por preço, espaço em disco.
- 2026-12-24: documentação reorganizada. O README passou a ter só metas, próximos passos e pendências; o texto anterior está abaixo.

---

# README até 2026-12-24 (cópia fiel)

Pendências e "próximos passos" daqui para baixo **não valem mais**.

# Documentação e plano do Respawnou

Esta pasta (`docs/`) é a memória do projeto. Tudo o que for decidido ou construído entra aqui,
para que qualquer pessoa (ou o Claude, depois de perder o contexto) saiba onde estamos
e o que vem a seguir.

**Regra:** toda tarefa concluída atualiza o status abaixo e o documento da área.

## Documentos

| Arquivo | Conteúdo |
|---|---|
| [decisoes.md](decisoes.md) | Registro de decisões (o quê, quando e por quê) |
| [arquitetura.md](arquitetura.md) | Stack, pastas, camada de dados, variáveis de ambiente |
| [banco-de-dados.md](banco-de-dados.md) | Tabelas, migrations e como rodar |
| [automacao.md](automacao.md) | Robô de postagem: cron da Hostinger, RSS, Gemini |
| [adsense.md](adsense.md) | Estratégia para o site automatizado ser aprovado no AdSense |
| [anuncios.md](anuncios.md) | Anúncios: locais e formatos por página, componente `<AdSlot>`, modo "ver espaços", passo a passo do painel do AdSense, medição |
| [admin.md](admin.md) | Painel administrativo em /admin |
| [admin-menus.md](admin-menus.md) | **Plano (2026-12-02):** juntar os 12 menus do /admin em 5 (Painel, Matérias, Redes Sociais, Anúncios, Configuração) com abas no topo por caminho (endereços antigos intactos, sem redirects obrigatórios), faixa "Precisa de você" e selos no menu, visão geral `/admin/redes`; módulo copiável `app/admin-menus/` para vibecoin, criasite e sites futuros; passos AM0–AM14 |
| [arcade.md](arcade.md) | Arcade: jogos de passatempo próprios em /arcade |
| [crescimento.md](crescimento.md) | Plano de crescimento orgânico (custo zero): SEO do Arcade, fichas de jogos, evergreen, Discover, divulgação |
| [crescimento-rapido.md](crescimento-rapido.md) | Estratégia de crescimento rápido (seguidores, visitas, receita, rotina, equipe) e modelo para criar sites novos; vale para todos os sites |
| [patrocinado-decisoes.md](patrocinado-decisoes.md) | Matérias patrocinadas: decisões do dono (2026-11-27), entrada do plano dos 4 sites (respawnou piloto) |
| [patrocinado.md](patrocinado.md) | **Plano (2026-11-28), etapa 1 feita no código** das matérias patrocinadas: etapa 1 MVP para faturar (PT1–PT15: link do cliente, fila no /admin, Mercado Pago Checkout Pro, selo, vencimento), etapa 2 (e-mails, Gemini, prorrogação, pacote de 3, preços, Receita), etapa 3 (extras, mídia kit), como copiar para os outros sites, pendências do dono no Mercado Pago |
| [patrocinado-v2.md](patrocinado-v2.md) | **Plano (2026-11-28):** patrocinado v2: pedido pelo próprio site em `/anuncie/pedir` (nome + e-mail → link pessoal, antispam sem chave externa), editoria **Vitrine** com pacote "Vitrine do jogo" (ficha, botão da loja, trailer), **extras pagos** com agenda (destaque principal e Log da home, card na lateral das matérias, botão de ação), migration 022, passos P2-1–P2-20 |
| [anuncie-midia-kit.md](anuncie-midia-kit.md) | **Plano (2026-11-28):** `/anuncie` vira a página única (formatos, preços do painel, termos do patrocinado; `/conteudo-patrocinado` → 301) e o **Mídia kit** em `/midia-kit` (números reais das visitas, editorias, preços, regras, Rede Kest, PDF A4 pela impressão do navegador), passos AK1–AK14, módulo copiável `app/midia-kit/` |
| [editor-visual.md](editor-visual.md) | **Plano (2026-11-29):** editor visual (WYSIWYG) do corpo das matérias no `/admin` com TipTap v3 (lazy, só no painel), mesmo formato `Block[]` no banco (sem migration), imagens/vídeo/links/"Leia também" visíveis e editáveis, modo texto de reserva; fase 1 ED0–ED12 (painel), fase 2 EDC1–EDC6 (link do cliente do patrocinado, depois do v2); módulo copiável `app/editor/` |
| [deploy-hostinger.md](deploy-hostinger.md) | Domínio, site Node.js, SSL, e-mail, variáveis (Hostinger Cloud Startup, de onde o site está saindo) |
| [deploy-vps.md](deploy-vps.md) | **Onde o site roda hoje:** VPS com Coolify (app, banco, mídia, tarefas, rótulos do proxy, comandos) |
| [migracao-vps.md](migracao-vps.md) | Migração para a VPS (Coolify), 2026-11-26: específico do site, ensaio, virada, volta e andamento |
| [instagram.md](instagram.md) | Instagram automático: módulo `app/social`, artes, legenda, fila, painel `/admin/instagram`, Meta |
| [instagram-stories-videos.md](instagram-stories-videos.md) | Plano (2026-11-23): Stories 9:16, imagens próprias nos slides e vídeos curtos (Reels, Shorts, TikTok) com voz ElevenLabs |
| [tiktok.md](tiktok.md) | **Plano (2026-11-29):** TikTok automático pela Content Posting API: vídeos prontos de `/admin/videos` para a caixa de entrada do app (fase A, sem auditoria), publicação direta privada → pública depois da auditoria (fase B); só vídeos (matérias em imagem não vão, decisão do dono 2026-11-29); fila em `social_posts` `network='tiktok'`, OAuth com renovação automática, painel `/admin/tiktok`, migration 023, passos TT0–TT20 |
| [tiktok-chaves.md](tiktok-chaves.md) | **Tutorial (2026-11-29):** passo a passo do dono para criar a conta, o app no developers.tiktok.com (verificação do domínio, Login Kit, Content Posting API, Sandbox) e pôr as chaves no Coolify (TT0) |
| [modulo-video.md](modulo-video.md) | Guia permanente do módulo de vídeos e checklist para copiar para outro site (núcleo × do site, campos de `app/marca.ts`) |
| [video-melhorias.md](video-melhorias.md) | Plano (2026-11-24): melhorias dos vídeos curtos em 13 etapas: cartões de dados animados, legenda com destaque, 3 ganchos + pergunta, pronúncia e pausas, efeitos sonoros, séries fixas, métricas dos Reels, montagem em partes, arquivo de marca único (módulo copiável) |
| [video-horizontal.md](video-horizontal.md) | **Plano (2026-11-30):** vídeo horizontal 1920×1080 para o YouTube: "Resumo da semana" (dom, 5–6 min, #7→#1 das mais lidas) e "Artigo-lista" (qui, semana sim semana não), receita de retenção fixa, render por partes, trailers automáticos da Steam (também no vertical dividido), cortes verticais com a mesma voz (0 crédito), calendário, notícia quente sem revisão, orçamento ElevenLabs, migration 024; **VH0 = protótipo local primeiro** (voz do Windows), VH0–VH15 |
| [video-formato-tv.md](video-formato-tv.md) | **Plano (2026-12-10):** estilo "programa de TV" para o vídeo do YouTube, a partir da referência em `referencies-video-format/ANALISE.md`: trailer em tela cheia com o som original baixo sob a voz e cheio nas pausas (envelope calculado pelos tempos da voz, sem música), abertura com o destaque → todos os jogos de uma vez → cartão-título → jogos um por um com faixa do nome e selos de data/plataforma; sem legenda queimada, contador, trilho, "#N" e efeitos; `.srt` para o YouTube; "Clássico" continua selecionável; fase 2 "Lançamentos do mês"; passos TV0–TV12, **TV6 = protótipo local primeiro** |
| [video-horizontal-pagina.md](video-horizontal-pagina.md) | **Plano (2026-12-01):** página nova e guiada do gerador de vídeos do YouTube (Resumo e Lista) em `/admin/videos/youtube`: 4 passos (Escolher → Conferir → Montar → Publicar), situação do vídeo em uma frase, prévia das notícias com selo TRAILER/SÓ IMAGENS antes de criar, roteiro simplificado com "Ajustes avançados" e "Falta corrigir" ao vivo, montagem com etapas nomeadas, checklist "Publicar"; sem migration; passos YP0–YP13 |
| [agenda-videos.md](agenda-videos.md) | **Plano (2026-12-03):** agenda de vídeos no `/admin`: cartão "Hoje nos vídeos" no Painel (sua parte com "Como fazer" e botão direto, o que sai sozinho, próxima tarefa) e aba "Agenda" em `/admin/videos/agenda` com a semana dom→sáb; derivada de `marca.ts` + banco, sem migration; núcleo puro `app/video/agenda/`; passos AV1–AV9 |
| [agenda-videos-v2.md](agenda-videos-v2.md) | **Implementada (2026-12-19, aprovada pelo dono):** agenda v2 "Minha semana": checklist por dia com faixa dos 7 dias, tarefas específicas (nº da edição, dado real, prazo, botão direto), criar/editar/mover/concluir/apagar, tarefas do calendário com ajustes por chave estável, fim dos cortes "fantasmas", "Sai sozinho" à parte; migration 027 (`video_agenda_tarefas`); núcleo `tarefas.ts`; passos V2-1–V2-13 |
| [video-tela-dividida.md](video-tela-dividida.md) | Plano (2026-11-26): vídeo vertical em tela dividida quando há vídeo enviado (vídeo em cima desde o quadro 0, capa ou imagem por cena embaixo com alinhamento 9:8, legenda na divisa), passos DV1–DV11 |

## Status

Legenda: ✅ feito · 🔄 em andamento · ⏳ próximo · 💤 depois

| Fase | Item | Status |
|---|---|---|
| 0 | Nome, stack, estilo "Central de Comando" | ✅ |
| 0 | Frontend completo com dados de exemplo (home, editorias, post, jogo, plataforma, lançamentos, busca) | ✅ |
| 0 | Auditoria de UX/UI (375 / 768 / 1024 / 1440) | ✅ |
| 0 | Páginas institucionais e legais (11 páginas) | ✅ |
| 0 | Sem contas de usuário; só admin em /admin | ✅ |
| 1 | Reviews viram "consenso da crítica" (automatizável) | ✅ |
| 1 | Schema MySQL + migration 001 | ✅ |
| 1 | Camada de dados MySQL com fallback para os dados de exemplo | ✅ |
| 2 | Domínio respawnou.com.br ativo | ✅ |
| 2 | Site Node.js na Hostinger + auto-deploy pelo GitHub + SSL + www→apex | ✅ |
| 2 | Banco MySQL criado na Hostinger e migration 001 aplicada | ✅ |
| 2 | E-mail contato@respawnou.com.br | ✅ |
| 3 | Robô de postagem: código, fontes RSS e rotas /api/cron (migration 002) | ✅ |
| 3 | CRON_TOKEN no painel + teste em produção + Cron Jobs da Hostinger (1ª matéria no ar) | ✅ |
| 3 | Dados de jogos: IGDB (ver etapa 2 da fase 5) | ✅ |
| 3 | Matérias com SEO completo: capa e imagens próprias (WebP), vídeo, links internos/externos, checagem com refação (regras do Anime Profile, migration 003) | ✅ |
| 3 | Imagens extras da Steam + trailer pelo YouTube (`YOUTUBE_API_KEY` cadastrada) | ✅ |
| 3 | Polygon bloqueia o servidor → desativado; 5 fontes novas (migration 004) | ✅ |
| 3 | Painel admin (login, matérias, fila, fontes, robô, configurações) — ver admin.md | ✅ |
| 3 | Variáveis do painel no hPanel + primeiro login do dono (2026-11-11) | ✅ |
| 4 | Imagem OG padrão (páginas sem capa), logo PNG no JSON-LD, ícone da Apple | ✅ |
| 4 | Páginas vazias fora do menu/home/sitemap + `noindex` (availability.ts) | ✅ |
| 4 | AdSense preparado: `ADSENSE_CLIENT` liga script + Modo de Consentimento v2 + `ads.txt` + banner (adsense.md) | ✅ |
| 4 | Políticas de privacidade, cookies e termos citando o AdSense | ✅ |
| — | README de apresentação (todos os direitos reservados, LICENSE própria, capturas em docs/screenshots). Sem "projeto pessoal", sem estrutura de código nem instruções de execução | ✅ |
| — | Capturas do README refeitas da produção (home, matéria, celular) + Arcade e calendário (2026-11-14); as do painel seguem com dados de teste | ✅ |
| 4 | Google Search Console: domínio verificado por TXT, sitemap enviado, teste ao vivo OK ("disponível para o Google") e indexação solicitada (2026-11-13) | ✅ |
| 4 | Bing Webmaster Tools importado do Search Console (2026-11-14) | ✅ |
| 4 | Search Console, relatório de Páginas (2026-11-16, dado de 12/11): 33 indexadas, 33 não indexadas (26 noindex de propósito, 1 redirecionamento, 6 "rastreada, mas não indexada") | ✅ |
| 4 | Acompanhar o Bing (Sitemaps) e o crescimento das indexadas | ⏳ |
| 4 | Anúncios preparados no código: locais/formatos, `<AdSlot>`, IDs no `/admin/config`, modo "ver espaços" (anuncios.md, fase A) | ✅ 2026-11-22 |
| 4 | Pedido do AdSense (checklist em adsense.md): pedido de revisão feito em 2026-11-22; `ads.txt` e sitemap conferidos no ar em 2026-11-24 (136 endereços, 15 fichas liberadas) | ❌ recusado em 03/12 à noite: "conteúdo de baixo valor" (ver Próximos passos). Antes (03/12: status "Preparando", sem avisos; `ads.txt` e script conferidos no ar; se seguir assim em 20/12, rever) |
| 4 | Ao aprovar: painel do AdSense (automáticos desligados, 4 blocos, exclusão `/arcade/*`, categorias, CMP Europa) — anuncios.md fase C | 💤 dono |
| 4 | Cadastrar `ADSENSE_CLIENT` no hPanel ao se inscrever no AdSense | 💤 dono |
| 4 | **Google Analytics 4** com consentimento por categoria (módulo `app/analytics/` copiado do animeprofile; `GA_MEASUREMENT_ID=G-SDG7DBP241` no Coolify; banner em 2 camadas; textos de Cookies e Privacidade) | ✅ 2026-11-28 |
| 4 | Ao aprovar o AdSense: e-mail para partner@igdb.com (parceria comercial do IGDB; Claude redige, dono envia) — ver adsense.md | 💤 dono |
| 5 | Editorias novas, etapa 1: Promoções — jogos grátis da Epic e GamerPower, matéria do grátis da Epic, página /promocoes (migration 006) | ✅ |
| 5 | Etapa 2: IGDB — calendário, fichas (noindex sem matéria), descrições em pt-BR, "Lançamentos do mês" (migration 008) | ✅ |
| 5 | Etapa 3: consenso da crítica — notas do JSON-LD das análises, mínimo de 3 veículos (4 até 2026-11-20), quadro calculado pelo código (migration 007) | ✅ |
| 5 | Etapa 4: compilações — ofertas da Steam (sexta), resumo da semana (domingo), grátis do mês (dia 1º); "lançamentos do mês" espera o IGDB | ✅ |
| 5 | Etapa 5: guias de requisitos de PC (1/dia, Steam) + "Nova matéria" e envio de imagens no painel | ✅ |
| 6 | Arcade (/arcade): 1ª leva com Respawn, Torre e Quebra-Pixel (arcade.md) | ✅ |
| 6 | Arcade, 2ª leva: Chuva de Meteoros, Cabo de Força e Trinca (nova categoria Quebra-cabeça) | ✅ |
| 6 | Arcade, 3ª leva: Mira, Memória, Campo Minado e Paciência + filtro por categoria (10 jogos) | ✅ |
| 6 | Arcade: formato horizontal no PC e vertical no celular (todos os jogos) | ✅ |
| 6 | Arcade na home (módulo "Passe o tempo"), compartilhar resultado, textos legais/Sobre/FAQ citando o Arcade, sem script de anúncios nas páginas dos jogos (2026-11-14) | ✅ |
| 6 | Arcade: Sudoku infinito, 11º jogo (fácil/médio/difícil, anotações, 3 vidas) (2026-11-15) | ✅ |
| 3 | Painel de visitas em /admin/visitas: contagem própria sem cookie, cartões, gráfico de 30 dias, páginas, origem e aparelho (módulo `app/visitas`, migration 009) (2026-11-19) | ✅ |
| 6 | Arcade: Caça-Palavras de games, 12º jogo (rodadas com mais palavras e direções, tempo por rodada) (2026-11-17) | ✅ |
| 6 | Arcade: Pinball, 13º jogo (3 bolas, bumpers, alvos com multiplicador) (2026-11-19) | ✅ |
| 7 | Evergreen semanal (segunda lançamentos da semana, quarta lista de dados, quinta peça para revisar em rascunho) e atualização de guias no sábado, sem Gemini — `crescimento.md` C2 a C7 (2026-11-22) | ✅ |
| 7 | Páginas dos autores `/autores/<slug>` (avatar em pixel art, descrição, assuntos, matérias) e fim do rótulo "autor de IA" nas matérias; `/redacao` explica o uso de IA e a conferência humana depois de publicar (2026-11-22) | ✅ |
| 7 | Instagram automático (módulo `app/social/`: arte por tipo de matéria, legenda, fila, painel `/admin/instagram`, `/links`; migration 012) — `instagram.md` (2026-11-22) | ✅ código pronto e testado; falta o dono conectar a conta (IG0) |
| 8 | Anúncios: espaços prontos e inertes (`<AdSlot>`, modo "ver espaços", card em `/admin/config`, locais por página, banner x aviso europeu do Google) — `anuncios.md` fase A (2026-11-22) | ✅ pedido de revisão feito no AdSense em 2026-11-22; falta, depois da aprovação, criar os 4 blocos e colar os IDs (`anuncios.md`, Fase C) |
| 7 | Crescimento orgânico, frente 1: SEO das páginas do Arcade (A1–A9: títulos/H1 de busca, textos, JSON-LD, imagem de compartilhamento, jogos parecidos, card nas matérias) | ✅ 2026-11-20 (falta você revisar os textos, A10) |
| 7 | Frente 2: fichas de jogos úteis + critério de indexação (migration 010, passos B1–B7; docs em `automacao.md` e `banco-de-dados.md`) | ✅ 2026-11-24 (15 fichas liberadas no sitemap, todas `index, follow`) |
| 7 | Frente 3: cardápio evergreen e cadência do robô (passos C1–C7) | ✅ 2026-11-22 (falta ver o texto do Gemini em produção e você revisar a peça da quinta) |
| 7 | Frente 4: Google Discover (D1–D4, D6–D9 feitos) | 🔄 faltam D5 (robô prefere capa grande e única) e D10 (Publisher Center, opcional, seu) |
| 7 | Instagram: **Stories** 1080×1920 junto de cada matéria (ST1–ST11, migration 013) — `instagram-stories-videos.md`, frente A | 🔄 ST1–ST9 feitos e testados (2026-11-23); falta ST10 (testar em produção) e ST11 (1º Story real) |
| 7 | Instagram: **imagens próprias** nos slides da fila (UP1–UP8, migration 014) — frente C | ✅ código pronto (2026-11-24); falta usar em produção |
| 7 | **Vídeos curtos** fase 1 (gerar no próprio servidor com ffmpeg, voz ElevenLabs, baixar MP4 e legendas; botão "Publicar no Instagram (Reels)"; migrations 015 e 016) — frente B | ✅ no ar: o 1º vídeo foi gerado na Hostinger em 2026-11-24. YouTube e TikTok automáticos ficam para depois (fases 3 e 4) |
| 7 | **Vídeos: melhorias** (etapas 0–12, `video-melhorias.md`; migration 017) | 🔄 etapas 0 a 10 e 12 feitas; a etapa 11 (peso por métricas) foi CANCELADA com a retirada das estatísticas (2026-11-25); falta conferir com serviços reais (voz, Gemini, série, botão de Reels) |
| 7 | **Vídeos: tela dividida** (vídeo enviado em cima, imagem da matéria embaixo, legenda no meio; DV1–DV11, `video-tela-dividida.md`) | ✅ código pronto e testado localmente (2026-11-26, DV1–DV10); falta o 1º vídeo real em tela dividida na VPS |
| 7 | Vídeos, estabilidade na Hostinger (2026-11-24): roteiro em segundo plano com tentativas automáticas quando o Gemini está sobrecarregado, correção automática de roteiro reprovado, montagem em 2 passadas com imagens pelo filtro `movie` (~5 threads em vez de ~25), nova tentativa automática quando a conta fica sem processos (`pthread_create`), prévia da capa sem cache e com "Mover e alinhar", cartões liberados na hora | ✅ no ar; vigiar o limite de processos da conta |
| 9 | **Matérias patrocinadas, etapa 1** (`patrocinado.md`, PT1–PT15; migration 018): link do cliente, painel `/admin/patrocinado`, Mercado Pago, selo, vencimento, termos | ✅ no ar e testado com pagamento real (2026-11-28); guia para copiar em `app/patrocinado/README.md` |
| 9 | **Anuncie unificada + Mídia kit com PDF** (`anuncie-midia-kit.md`, AK1–AK14) | ⏳ planejado (2026-11-28); depende dos preços no painel (`settings.sponsored_prices`, em andamento) |
| 9 | **Patrocinado v2:** pedido pelo site, editoria Vitrine, extras pagos (`patrocinado-v2.md`, P2-1–P2-20; migration 022) | ✅ código pronto e no `main` (2026-12-02): P2-1 a P2-20, `tsc`, testes e `npm run build` ok; falta a conferência em produção (ver Pendências suas) |
| 9 | **Anuncie única + Mídia kit** (`anuncie-midia-kit.md`): `/conteudo-patrocinado` → 301 `/anuncie`; `/midia-kit` com números reais e PDF pela impressão; números manuais no painel; migration 021 | ✅ 2026-11-28 |
| 3 | **Editor visual do corpo** no painel (`editor-visual.md`, ED0–ED12; fase 2 no link do cliente EDC1–EDC6) | ✅ fase 1 no painel (2026-11-29): TipTap, 97 matérias reais sem diferença; fase 2 (link do cliente) depois do v2 |
| 7 | **TikTok automático** (`tiktok.md`, TT0–TT20; migration 023): fase A rascunho no app, fase B direto (auditoria); só vídeos, sem fotos | ✅ fase A no ar (2026-11-29): TT0 a TT15; vídeos vão para a caixa de entrada do app e o dono publica público (funciona sem auditoria). Fase B (publicar direto, TT16–TT18) é opcional; TT0 (conta + app no TikTok for Developers) é do dono e pode correr junto com TT1–TT10 |
| 7 | **Vídeo horizontal (YouTube longo)** + cortes verticais + trailer automático da Steam (`video-horizontal.md`, VH0–VH15; migration 024) | 🚧 VH0 feito (2026-11-30): protótipo `scripts/video/saida/resumo-teste/resumo.mp4` (2:39); **VH0 e VH1 feitos** (animações aprovadas; montagem de 37 → 12 min no PC); **VH2 feito** (2026-12-01: Guias, Promoções e Lançamentos fora da escolha automática; séries grátis/lançamentos escondidas); **VH3 feito** (2026-12-01: `app/video/fontes/steam.server.ts`, trailer + imagens + arte com cache de 7 dias e análise do trailer guardada); **VH4 feito** (2026-12-01: o 1º roteiro de um vídeo vertical busca sozinho o trailer da Steam e liga a tela dividida; painel com "Outro trailer" e "Buscar trailer na Steam"); **VH5 feito no código** (2026-12-01: roteiro longo pelo Gemini com montagem, validação e 1 correção; falta 1 rodada com a chave real); **VH6 feito no código** (2026-12-01: seleção das mais lidas, prévia em Vídeos → Configuração); **VH7 feito no código** (2026-12-01: migration 024, fila do longo com retomada, voz da ElevenLabs com cache, painel provisório em Vídeos → Configuração); **VH8 feito** (2026-12-01: painel `/admin/videos/longos` com lista, editor por bloco, montagem com cancelar e pronto com copiar); **VH9 feito** (2026-12-01: capítulos na regra do YouTube, créditos por trailer, links com UTM, tags, escolha da arte da miniatura entre 4 e "Refazer miniaturas" sem montar de novo); **VH10 feito no código** (2026-12-01: longo pronto cria 3 cortes verticais já aprovados com a voz do cache do longo, chip "#N DA SEMANA", trailer do bloco na tela dividida, fila do TikTok aceita vários cortes da mesma matéria pela migration 025; lista dos cortes no painel); **VH11 feito no código** (2026-12-01: Lista lê o formato do artigo (ranking 7..1, 1..N ou lista comum), vinheta "LISTA" + título, blocos de 60–90 palavras, prévia "AINDA VEM: <item mais forte>" na lista comum, sugestão do artigo-lista mais lido das 2 semanas no painel); **VH12 feito no código** (2026-12-01: rascunho automático do Resumo no sábado 3h e da Lista na quarta 3h da semana A; sem aprovação até domingo 9h o Resumo não sai; cada corte com data de saída no TikTok pela tabela da Decisão 10; migration 026); **VH13 feito no código** (2026-12-01: notícia quente vertical sem revisão: automática com 150+ visitas nas 3 primeiras horas na qui/sáb da semana B ou pelo botão na matéria; precisa de trailer; confere números e rumor e aprova sozinha; no máximo 2 por semana; "Tirar do ar" no painel); **VH14 e VH15 adiados** (decisão do dono, 2026-12-01: primeiro usar o que existe; YouTube pela API e animeprofile ficam para depois) |
| 7 | **Página nova do gerador do YouTube** (`video-horizontal-pagina.md`, YP0–YP13): fluxo guiado em 4 passos em `/admin/videos/youtube`, aprovada pelo dono; a antiga só redireciona | ✅ código pronto YP0–YP13 (2026-12-01); a tela antiga só redireciona; falta o teste do dono no ar |
| 7 | **Vídeo do YouTube, estilo "programa de TV"** (`video-formato-tv.md`, TV0–TV12): som do trailer com ducking pela voz, sem música, desfile de todos os jogos, faixa do nome e selos; clássico mantido; fase 2 "Lançamentos do mês" | 🚧 TV0–TV6 feitos (2026-12-10): protótipo local de 3:27 em `scripts/video/saida/resumo-tv4/resumo.mp4` (já com o retorno do dono: tela dividida, sem legenda queimada, selos no alto, tela final alinhada ao YouTube, fim sem repetição); parado esperando o dono assistir; TV8 (roteiro do Gemini no tom de TV) e TV9 (painel, fila, `.srt`) feitos em 2026-12-10, sem rodada real ainda |
| 3 | **Menus do /admin juntados** (`admin-menus.md`, AM0–AM14): 5 menus com abas, "Precisa de você", módulo `app/admin-menus/` | ✅ código pronto (2026-12-02): AM1–AM9; Resumo e Visitas numa página só em `/admin` (`/admin/visitas` redireciona); AdSense virou aba de Anúncios (AM10) e "Geral" de Configuração virou "Ajustes"; `tsc`, `test:menus` e `npm run build` ok; faltam AM11/AM12 (teclado, Lighthouse, capturas) e a conferência do dono no ar |
| 9 | **Patrocinado, melhorias** (2026-11-28): preços no painel, modelos de resposta, antecipar fim/varredura, prorrogação pelo link + aviso 15 dias, tela `/admin/receita` com CSV (migration 020) | ✅ |

## Próximos passos

- **Capa em alta para o Instagram (2026-12-20):** robô e painel guardam cópia até 2400 px só para as artes; notícia com capa pequena não vai sozinha para o Instagram. Detalhes em [instagram.md](instagram.md).
- **Botão "Fazer carrossel do Instagram" (2026-12-20):** no editor de artigo, guia ou review publicado; cria o carrossel na hora (ou uma variante nova, se já foi postado) e abre o item em `/admin/instagram` para revisar e postar. Detalhes em [instagram.md](instagram.md).
- **Despublicar / Republicar matéria patrocinada (2026-12-16):** no pedido, quadro "Publicação". Esconde sem encerrar (o prazo segue contando). O antigo "Tirar do ar agora" agora é "Encerrar de vez" (definitivo).
- **Texto pronto com assinatura (2026-12-17):** ao criar o pedido e na tela do pedido, "Copiar texto" leva a assinatura com a logo, como no animeprofile.

- **Editor do cliente da matéria patrocinada:** no ar desde 2026-12-16 (`app/patrocinado/editor/`, plano em `animeprofile/docs/plano-editor-patrocinado.md`). Guarda cópia do texto no navegador de quem escreve.
- **Editor visual do cliente da matéria patrocinada (planejado em 2026-12-16, no animeprofile):** plano único para os dois sites em
  `../animeprofile/docs/plano-editor-patrocinado.md`. Primeiro o animeprofile (fatias 1 a 5); a **fatia 6** traz para cá (núcleo
  `app/patrocinado/editor/` + `tema.ts` do respawnou, seção "A matéria" com o editor, seção de links sai). Substitui a fase 2 (EDC1–EDC6) do
  [editor-visual.md](editor-visual.md). Sem migration.
- **Vídeo do YouTube no formato "programa de TV" (`video-formato-tv.md`): aprovado pelo dono em 2026-12-13** ("os vídeos ficaram bons"):
  TV0–TV10 concluídos, sem ajustes pendentes. Falta, quando entrar no plano: TV11 ("Lançamentos do mês"), TV12 (docs do módulo) e
  conferir que o vídeo clássico ainda gera igual (renderizar 1 de ponta a ponta).

- **Locutor do YouTube (05/12):** `voiceYoutube` em Vídeos → Configuração (lista da ElevenLabs com amostra; sem a lista, campo voice_id). Vazio = voz de Notícias ou padrão.

- **Vídeo do YouTube, miniatura e voz (05/12):** tamanho da letra (70% a 140%) por miniatura, "Ver como fica de verdade", "Gerar título chamativo" (Gemini, 6 opções). Voz engasgando: pausas `<break>` desligadas (`VIDEO.voz.pausaAntesNumero = 0`), "Animada" recuada para estabilidade 0,4 / estilo 0,4 / 1,06, e botão "Gravar de novo" por fala. Falta o dono ouvir; se persistir, testar outra voz ou modelo.

- **Numeração do vídeo do YouTube (05/12):** excluir ou substituir um rascunho libera o número (excluídos vão para 1000000+id; publicados excluídos mantêm o número); o número de um rascunho pode ser corrigido em "Número deste vídeo". O dono corrige o #8 atual à mão.

- **Vídeo do YouTube, 8 ajustes pedidos pelo dono em 05/12: no código e no ar (falta ver num vídeo real):** volume estável (o `amix` aumentava a voz a cada fala que terminava); frase de abertura do item sem repetir no 1º trecho (roteiros salvos são limpos ao ler); miniatura A até 8 palavras e B até 4; voz "Animada" mais solta (estabilidade 0,28, estilo 0,65) e roteiro pedido com mais empolgação; logo + nome no vídeo inteiro; "Enviar todos os vídeos" em Seus vídeos; ouvir a voz antes de montar (por trecho ou tudo, mesmo cache da montagem) com "Corrigir pronúncia" na própria página; imagem da miniatura escolhida entre todos os itens, com prévia de A e B. Os mínimos de palavras por item baixaram (45 no Resumo, 38 na Lista).

- **Notícia quente desligada pelo dono em 2026-12-05** (`MARCA.video.quente.ligado = false`: some o botão na matéria, o robô não cria e a agenda não mostra). Motivo: quer ver o roteiro e enviar o vídeo antes de sair, e o site ainda tem poucas visitas. O código fica; não religar sem ele pedir.

- **Vertical sem enviar material (incluído pelo dono em 03/12 para domingo 06/12; ele só faz vídeo com movimento, imagem parada engaja pouco):**
  0. Medir primeiro: quantas notícias recentes têm jogo na Steam com trailer (e quantas têm YouTube incorporado); conferir no ar se o vídeo do YouTube da matéria funciona (yt-dlp). Se a fatia for pequena, o foco vira achar mais trailers.
  1. Selo "Tem trailer" na lista de matérias. 2. Escolha automática (vertical diário e Resumo) só/primeiro entre matérias com trailer. 3. Ligar o jogo da Steam à matéria quando o robô publica. 4. Reels dos cortes saindo sozinhos no dia marcado (hoje só pelo botão).
  Limites: créditos da ElevenLabs não comportam um vertical diário além de Resumos, Listas e quentes; jogos fora da Steam dependem do YouTube da matéria; não baixar vídeo de outros canais (direitos).
- **AdSense recusado em 2026-12-03: "Requer atenção, conteúdo de baixo valor". Não pedir nova revisão antes do plano abaixo (meta: fim de dezembro).** Medido no dia: 118 matérias publicadas em 22 dias, todas do robô (84 notícias), mediana ~470 palavras, nenhuma abaixo de 350; `/plataforma/*` ~135 palavras, `/autores` ~22; fichas ~340–400; sitemap com 190 endereços.
  1. **Feito em 2026-12-13:** noindex e fora do sitemap: `/plataforma/*`, `/autores/*` e fichas sem matéria (a liberação por dados, `games.index_from`, fica suspensa até a aprovação; para voltar: `routes/game.tsx` e `allGames` no `mysql.server.ts`).
  2. **Feito em 2026-12-13:** robô com teto próprio de matérias reescritas da fila de fontes (`news_per_day`, padrão 2, em Configuração). Guias, consenso, promoções e compilações não contam e o robô já os tenta antes. "Publicar agora" ignora o teto.
  3. **Primeiros 3 rascunhos escritos em 2026-12-18 (ver Pendências suas).** **Combinado em 03/12 (o dono não tem tempo de escrever):** o Claude pesquisa e escreve, deixa como **rascunho** em Matérias e o dono lê (~5 min cada) e publica. 3 por semana (~9 em 3 semanas), **começando domingo 06/12**. Tipos: guia prático, comparação com dados, lista com critério (ex.: coop barato com PT-BR), explicação de serviço/assinatura em reais, "tudo o que se sabe" separando rumor. Fontes conferidas; nunca escrever "joguei/testei" nem inventar opinião.
  4. (domingo, M) planejar: revisar as matérias mais fracas (ampliar, juntar ou arquivar) e mostrar na `/redacao` quem é o responsável real.
  5. Depois de 3 a 4 semanas, conferir indexação no Search Console e só então pedir a revisão.
  - Depois (a confirmar com o dono): conteúdo próprio automático, começando por "Jogos em português" (legenda/dublagem PT-BR por plataforma), depois preço em reais com histórico, "roda no meu PC?" e fichas completas.
- **Agenda de vídeos v2 (domingo 06/12 depois das 15h; M/G, visual novo: planejar antes, em `/model opus`):** o dono conferiu a v1 (`agenda-videos.md`) em 05/12 e achou **bagunçada**: (1) não diz especificamente o que fazer em cada dia; (2) quer **montar a própria agenda** (criar, mover e editar tarefas). Mostrar a proposta antes de implementar. **Feito em 2026-12-19: [agenda-videos-v2.md](agenda-videos-v2.md)** (V2-1–V2-13 com tarefas que se repetem e lembrete opcional dos vídeos curtos; migration 027 `video_agenda_tarefas`; `npm run test:agenda` com 2 arquivos de teste; build ok). Dono conferiu no ar (celular e computador) e aprovou em 19/12; migration 027 aplicada e conferida.
- **Vídeo vertical, roteiro curto: corrigido em 2026-12-03:** até 2 correções que devolvem ao Gemini o próprio texto com quantas palavras faltam; se ainda não couber, o texto fica salvo no job para o dono completar ou aprovar; Review em 60 s passou a aceitar 100 a 150 palavras (antes 125) com falas de até 260 caracteres. Falta ver num vídeo real.
- **Vídeo, "aprovar sozinho": corrigido em 2026-12-05:** a aprovação saiu de `escolherDoDia` (rodava antes de o roteiro existir) e foi para o fim de `gerarRoteiroDoJob`: vale só no 1º roteiro de vídeo da escolha automática; Lançamentos da semana, manuais e notícia quente (que tem a própria conferência) ficam de fora. A opção segue desligada por padrão; falta ver num vídeo real, se o dono ligar.
- **Reorganizar o menu Anúncios (domingo 06/12 depois das 15h, em `/model opus`; M/G):** o dono está se perdendo (a aba Patrocinado empilha avisos, pedido pelo site, novo pedido, lista, agenda, preços, modelos e mídia kit). Proposta mostrada em 03/12, ele só pediu para deixar para domingo (confirmar a divisão antes de montar):
  - Abas de Anúncios: **Pedidos** (abre primeiro; lista, filtros, "+ Novo pedido") · **Agenda** (extras por data) · **Receita** · **Preços e textos** (preços, modelos de resposta, assinatura do Zoho) · **Ajustes** (pedido pelo site, mídia kit) · **AdSense**.
  - Tela do pedido (`patrocinado-pedido.tsx`): situação e próximo passo no topo, checagem resumida junto da decisão; abas Conteúdo · Pagamento e extras · Histórico e e-mails (no celular a decisão hoje fica depois de todo o conteúdo). "Texto pronto" recolhido quando o e-mail automático está ligado.
  - Nenhuma função some, sem migration, endereços atuais continuam; usar `app/admin-menus/`.
- **Onde paramos (2026-12-03):** menus do /admin juntados e no ar (5 grupos: Painel numa página só com Resumo + Visitas; Redes Sociais com Visão geral/Instagram/TikTok/Vídeos; Anúncios com Patrocinado/Receita/AdSense; Configuração com Robô/Fila/Fontes/Ajustes; nome do grupo em `h1` e título da aba em `h2`). Falta: conferir no ar com o painel aberto (o dono viu "// Título" em versão antiga; era deploy atrasado), AM11 (teclado e Lighthouse) e AM12 (capturas 375/768/1440). Depois repetir no vibecoin e no criasite (item já nos docs deles). O dono quer **reorganizar os docs e o planejamento** (feito muito; `PLANEJAMENTO.md` ainda está no plano de 2026-11-29): fazer no chat de planejamento com `/hoje`.
- **Instagram, fila: conferida em produção (2026-12-03):** voltou a andar depois da correção de `fila.server.ts` (matérias 116, 119, 120 e 121 saíram no feed e nos stories em 02 e 03/12; nenhuma pausa deixando a fila parada). Só a linha 347 (feed da matéria 114) parou em 3 tentativas pedindo conferência manual, como previsto (ver Pendências suas). Os `pending` restantes são manuais (só saem por "Postar agora"). Os logs anteriores ao último deploy se perderam, então o `[social] uso da API` não pôde ser lido.
- **VPS, disco (2026-12-02):** lotou e derrubou os 4 sites; limpeza semanal agendada (`deploy-vps.md`). Alerta por e-mail acima de 80% instalado em 2026-12-03 (`deploy-vps.md`).
- **Juntar menus do /admin: FEITO NO CÓDIGO (2026-12-02; falta AM10–AM12)** em [admin-menus.md](admin-menus.md). Executar AM0–AM14 na ordem
  (AM3, AM6 e AM8 são a parte visual; seguir os tokens e classes do plano). Nenhum endereço muda; sem migration. As 6
  perguntas do fim do plano seguem as recomendações até o dono dizer outra coisa. Depois de aprovado no ar, levar para
  vibecoin e criasite (seção "Como levar para outro site").
- **Página nova do gerador do YouTube (`video-horizontal-pagina.md`, feita 2026-12-01, YP0–YP13):** está em
  `/admin/videos/youtube` e a tela antiga só redireciona. Falta: o dono testar um ciclo completo no ar (ver Pendências suas),
  a auditoria de acessibilidade do YP11 (Lighthouse e teclado) e, uma semana depois, apagar `videos-longos.tsx` e as 2 rotas
  antigas de `app/routes.ts`.
- **Vídeo horizontal:** VH0 a VH13 feitos (2026-12-01); falta a 1ª montagem na VPS (ver Pendências suas). Conferir no próximo vídeo vertical de matéria com jogo ligado
  se o trailer entrou sozinho (selo "TRAILER AUTOMÁTICO (STEAM)"). Agora: usar e testar na VPS (ver Pendências suas). **Adiados pelo dono (2026-12-01):** VH14 (YouTube pela API; recomendado só
  depois de 4 Resumos subidos à mão) e VH15 (levar ao animeprofile). Plano em [video-horizontal.md](video-horizontal.md).
- **Instagram, limite da Meta (2026-11-29):** desde 26/11 nenhum feed aparece como publicado na `/links`. Conferir no banco
  as linhas das matérias 92 e 93 (`status`, `container_id`, `error`) e o perfil; se não saíram, "Postar agora" no painel.
  Ler `docker logs` procurando `[social] uso da API` para ver se estoura o limite do app (`app=`) ou da conta (`conta=`).
  Diagnóstico em `decisoes.md` (2026-11-29).
- **Google Analytics (2026-11-28): FEITO.** GA4 ligado com consentimento (só mede quem aceita "Estatística"; painel e API fora). Painel do GA ajustado pelo dono em 2026-11-28 (medição otimizada sem eventos do histórico, retenção 14 meses, sinais do Google desligados, navegador dele com `?nao-medir=1`). Próximos sites do mesmo módulo: vibecoin e criasite (`animeprofile/docs/plano-google-analytics.md`, "Como levar...").
- **Vídeos em tela dividida (`video-tela-dividida.md`, 2026-11-26): FEITO no código** (DV1–DV10, perguntas respondidas com as recomendações). Ao enviar um vídeo, o Reel passa para tela dividida (vídeo em cima desde o quadro 0, capa ou imagem por cena embaixo, legenda na divisa, sem cartão de título); chave "Formato da tela" no painel. Testado localmente (curto e longo). Falta: o 1º vídeo real na VPS com o dono olhando no celular (primeiro segundo, legenda, crédito) e anotar o tempo na tabela do DV8. Depois, se quiser: alternar vários vídeos por cena (pergunta 5).
- **Migração para a VPS (2026-11-26): FEITA** (virada às 13:06–13:30). O site roda na VPS (`deploy-vps.md`). Site antigo apagado do Cloud Startup (e-mail intacto). 24 h conferidas em 2026-11-27 (backup das 06:30 UTC com o banco, visitas contando, 4 matérias em 24 h; Instagram: "Application request limit reached" da Meta no feed das matérias 92 e 93, stories saíram). Em 2026-12-03: endereço temporário removido e dumps apagados. TTL de `@` e `www` em 3600 (feito em 2026-12-03). 1º vídeo real na VPS feito pelo dono (confirmado em 2026-12-03).
- **Estado em 2026-11-24 (resumo):** FEITO: AdSense pedido e conferido no ar, crescimento orgânico (Arcade, fichas B1–B7, evergreen C1–C7, Discover quase todo), Instagram (feed, Stories, imagens próprias), vídeos fase 1 no ar com melhorias 0–10 e 12. EM ANDAMENTO: vídeos em produção (primeiro vídeo gerado; ajustar voz, séries e o limite de processos da hospedagem) e Stories em teste (ST10/ST11). PRÓXIMO: aguardar o AdSense e, ao aprovar, criar os 4 blocos (`anuncios.md`, fase C) e escrever ao IGDB; D5 (capa grande no robô); conferir os vídeos reais; ligar o Instagram (IG0). DEPOIS: etapa 11 dos vídeos (peso por métricas, 6+ Reels), vídeo semanal horizontal de ~5 min e programa no PC (na Caixa de entrada do `PLANEJAMENTO.md`), copiar o módulo de vídeos para animeprofile/vibecoin/criasite (`modulo-video.md`), mídia kit (só depois do AdSense), YouTube e TikTok automáticos.
- **Vídeos, melhorias (plano `video-melhorias.md`), 2026-11-24: FEITAS as etapas 0 a 10 e 12** (teste local, métricas dos Reels, marca única `app/marca.ts`, montagem ≈ 5× mais rápida, pronúncia e pausas, roteiro v2, escolha do gancho + pergunta no fechamento, legenda com destaque, cartões de dados, efeitos sonoros, séries, módulo copiável: `docs/modulo-video.md`). ADIADAS: etapa 3 S1/O5 (montagem em partes; só se a Hostinger ficar lenta) e etapa 11 (peso por métricas; só com 6+ vídeos medidos). FALTA CONFERIR COM VÍDEO REAL (não testado com a voz/Gemini/Instagram/Hostinger reais): voz animada, pausa antes de números, pronúncias, roteiro v2 do Gemini, volume dos efeitos, tempo de montagem, cada série, e o botão de Reels.
- **Vídeos curtos, fase 1 pronta no código (2026-11-24):** `/admin/videos` (roteiro pelo Gemini → você revisa e aprova → o próprio servidor gera voz + vídeo → você baixa o MP4 e copia as legendas de Instagram, YouTube e TikTok). Escolha automática de 1 matéria por dia (desligada até você ligar), voz por editoria, migration 015. Falta só o que é seu (veja "Pendências suas"). Reels automático, YouTube e TikTok são as fases 2 a 4.
- **Imagens próprias nos slides (2026-11-24, frente C do plano `instagram-stories-videos.md`):** em `/admin/instagram`, cada item da fila do feed tem o bloco "Imagens dos slides": trocar a imagem de um slide (com foco do recorte), acrescentar slides de foto (até 10 no total) e "Gerar de novo com as minhas imagens". Migration 014 (`overrides`). Itens já publicados não aceitam troca.
- **Regras da fila do Instagram (2026-11-23):** só sai sozinho o que entrou sozinho (matéria nova): notícia (vale 48 h desde a publicação), promoções e lançamentos. Carrossel (artigo, review, guia) e tudo que vem do botão "Colocar as 30 últimas" ficam na fila só para "Postar agora" (revisão manual). Stories seguem as mesmas regras (os de carrossel também são manuais).
- **Robô só de games (2026-11-23):** filtro de cinema/TV/quadrinhos no título, no endereço da fonte e no redator. Matérias de filme já publicadas precisam ser despublicadas à mão em `/admin/posts`.
- **Stories no ar em modo de teste:** em `/admin/instagram` → card Stories, ligar "Stories" (o modo de teste do feed vale para eles); conferir as artes na aba Stories, depois "Postar agora" em 1 (ST10/ST11). A conta precisa ser **Empresa**.
- Instagram, plano em `instagram-stories-videos.md` (2026-11-23), na ordem: (1) **Stories** ST1–ST11 (combinado para
  2026-11-24; migration 013, colar o SQL no chat); (2) **imagens próprias nos slides** UP1–UP8 (migration 014);
  (3) **vídeos, fase 1** V1–V12 só depois das respostas do dono (perguntas 1 a 4 do plano); depois fases 2 a 4.

Em ordem (atualizado em 2026-11-22):

00. **Anúncios (`anuncios.md`, 2026-11-22) — antes de qualquer outra demanda:** executar a fase A (AN1 a AN13) na ordem: linha de base do PageSpeed, `ads.ts`/`ads.server.ts`, card "Anúncios" no `/admin/config`, componente `<AdSlot>` + CSS, selo do modo espaços, regra do "meio", matéria, home, listas, ficha/calendário/Arcade, banner x CMP Europa, revisão no modo espaços com capturas. Tudo fica inerte até haver IDs. Depois: fase B (pedido) e fase C (painel, dono) + AN14/AN15.
0. **Plano de crescimento (`crescimento.md`, 2026-11-20):** executar na ordem da seção "Ordem de execução": Arcade (A1–A10), Discover rápidos (D1, D3, D8), fichas (B1–B7), evergreen (C1–C6), resto do Discover. Antes do pedido do AdSense: frente 1 inteira + D1/D3/D8 + C1.
1. Acompanhar a indexação: Search Console (Páginas, Sitemaps) e Bing Webmaster Tools. O robô segue publicando 7 a 8 matérias por dia.
2. Se o "publicar" pular horas de novo, ler os logs do aplicativo (linhas `[cron] publicar recebido`) e o arquivo de log do cron (ver `automacao.md`, "Diagnóstico do cron"). Deploy conferido em 2026-11-14 (commit 23356f4).
3. Pedir o AdSense quando: ≥ 35 a 40 matérias (em 2026-11-19 eram cerca de 55 no sitemap: ~40 notícias, 7 guias, 3 artigos, 3 promoções; o critério de quantidade já está cumprido, falta variedade de peças escritas por você e a idade do site), ≥ 15 a 20 páginas indexadas no Search Console, site com 2 a 3 semanas de vida (domínio de 10/11) e algumas peças de outro tipo (consenso de reviews, artigos ou listas escritas por você pelo painel). Previsão: entre 24/11 e 1/12. Checklist em `adsense.md`.
4. Ao ser aprovado: excluir `/arcade/*` dos anúncios automáticos no painel do AdSense (`arcade.md`) e abrir o console do navegador para checar avisos de hidratação (`adsense.md`).
5. Painel de visitas no ar (2026-11-19); busca por relevância, capa do Arquivo especial e grade de módulos ajustada (2026-11-20). Depois de 2 semanas de dados, trocar o critério de "mais lidas" da home/laterais para visitas dos últimos 7 dias (`visit_pages`). Depois: Arcade com novos jogos (ideias em `arcade.md`), ranking com apelido (precisa de banco) e capturas novas do painel no README.
6. **Anuncie unificada + Mídia kit: PLANEJADO (2026-11-28)** em [anuncie-midia-kit.md](anuncie-midia-kit.md). A decisão
   "só depois do AdSense" foi revogada pelo dono em 2026-11-28; o piloto passou a ser o respawnou. Executar AK1–AK14 depois
   que os preços no painel (`settings.sponsored_prices`) estiverem no código (AK1 é bloqueante). Cuidado: não misturar com
   as regras do AdSense (`adsense.md`).

7. **Matérias patrocinadas: ETAPA 1 FEITA NO CÓDIGO (2026-11-28), URGENTE (faturar já).** Plano em [patrocinado.md](patrocinado.md).
   No ar: painel `/admin/patrocinado` (criar link + texto pronto, fila, aprovar/ajuste/recusar), link do cliente
   `/pedido-patrocinado/:token`, rascunho automático, Mercado Pago Checkout Pro (preferência, aviso `/api/patrocinado/mp`,
   conciliação na varredura do `coletar`), publicação na hora ou agendada com selo "Publicidade" e `rel="sponsored"`,
   vencimento pela condição `PUBLISHED`, termos em `/conteudo-patrocinado` (migration 018).
   Próximo: (1) dono cadastra `MERCADO_PAGO_ACCESS_TOKEN` e o webhook; (2) PT14 em produção: pedido de teste para o e-mail do
   dono → enviar → aprovar com valor combinado R$ 1,00 → pagar Pix → conferir publicação, selo, `rel` e o nome no Pix/fatura →
   "Tirar do ar"; (3) começar a responder os e-mails de quem pede publicação com o link; (4) etapa 2 (e-mails automáticos
   copiando o `mail.server.ts` do animeprofile, Gemini, prorrogação, pacote de 3, preços no painel, Receita, rodapé Rede Kest),
   etapa 3 e cópia para animeprofile → vibecoin → criasite.

8. **Patrocinado v2: FEITO NO CÓDIGO (2026-12-02)** em [patrocinado-v2.md](patrocinado-v2.md) (P2-1 a P2-20): pedido pelo
   site em `/anuncie/pedir`, editoria Vitrine, extras pagos com agenda (destaque principal, Log, lateral, botão), migration 022.
   Falta só o teste real em produção (P2-19, item 3: Vitrine com Log 24 h + Lateral 7 dias, valor combinado R$ 1,00, Pix). Migration 022 conferida no banco (aplicada em 02/12 às 13:23 de Brasília).
   Depois: levar para animeprofile → vibecoin → criasite
   (`app/patrocinado/README.md`) e, quando o Instagram (IG0) e o 1º vídeo real existirem, os extras de Instagram e Reel.

9. **Editor visual do corpo: PLANEJADO (2026-11-29)** em [editor-visual.md](editor-visual.md). Executar **depois** do
   patrocinado v2 (não em paralelo): ED0–ED12 na ordem (TipTap v3 → regexes compartilhadas → conversor + testes → ida e
   volta em todas as matérias reais na VPS, meta 0 diferenças → esquema → tela no `post-edit.tsx` → imagens → vídeo →
   links/busca/"Leia também" → colar → modo texto → peso e entrega). Se sobrar tempo antes das 15h, só ED1–ED4 (sem tela).
   Fase 2 (link do cliente, EDC1–EDC6) só depois do v2 testado. ED6–ED7 rendem mais em `/model opus`.

10. **TikTok automático: PLANEJADO (2026-11-29)** em [tiktok.md](tiktok.md). Executar **depois** do patrocinado v2 e do
    editor visual (a migration é a 023 porque a 022 é do v2). Ordem: TT1 (isolar o Instagram) → TT2 migration 023 → TT3–TT10
    (núcleo, cliente, API simulada, conta, OAuth, fila, ganchos) → TT11–TT12 painel (rende mais em `/model opus`) → TT13 textos
    legais → TT14–TT15 produção em rascunho. Fase B (TT16–TT18) só com a auditoria pedida; fase C (TT19) só com o domínio
    verificado.

## Pendências suas

- **AdSense, 3 primeiros textos próprios (2026-12-18, rascunhos em Matérias, ids 193 a 195):** o dono já leu e aprovou os textos (18/12); capas e imagens já postas por mim (cartões originais nos 2 guias, capturas do IGDB no artigo; arquivos em `/media/2026/12/`). **Publicados em 2026-12-18 às 21:20 UTC** (no sitemap, indexáveis; publicados direto no banco, sem entrar na fila do Instagram, que para guia e artigo é só manual).
  (193, guia) "Jogos em português: como saber se tem dublagem ou só legenda"; (194, guia) "Como comprar na Steam em reais: Pix, cartão e
  reembolso"; (195, artigo) "Jogos cooperativos com português na Steam, do mais barato ao mais caro". Fontes: páginas oficiais da Steam (reembolso,
  formas de pagamento, país da loja, Carteira) e a nossa base (idiomas e preços sincronizados em 14 a 16/12). Conferir no 194 o checkout da sua
  conta (Pix e boleto aparecem?) e no 195 que o preço ainda é o da lista. Os 3 textos se linkam entre si pelo endereço: se mudar um título antes de
  publicar, o endereço muda e o link nos outros dois precisa ser ajustado. Depois, escolher os próximos temas (lista no chat de 18/12: ler nota,
  jogos grátis, assinaturas em reais, como ler requisitos). Combinado: 3 por semana.
- **AdSense, 2ª leva de textos (2026-12-19, rascunhos em Matérias, ids 199 a 201, **publicados em 2026-12-19 às 16:19 UTC** com o ok do dono):** temas escolhidos pelo dono (assinaturas em reais ficam para a próxima leva). (199, guia, Loot) "Jogos grátis para PC: onde resgatar e como não perder" (Epic, Prime Gaming via Amazon Luna, Steam; fontes: central de ajuda da Epic, Amazon, Steamworks); (200, guia, Atlas) "Como ler os requisitos de PC: mínimo, recomendado e o que importa" (dxdiag da Microsoft, Windows 10 x 11, tabela com 3 jogos da nossa base); (201, guia, Vero) "Como ler a nota da crítica: Metacritic, OpenCritic e Respawnou" (médias do consenso conferidas no banco em 19/12). Capas e cartões já postos (`/media/2026/12/`). Próxima leva: assinaturas em reais e outros temas. Conferir no 199 se as regras da Epic/Prime ainda valem na data da publicação (mudam) e no 201 se as médias ainda são as citadas.
- **Editor do cliente:** abrir o link de um pedido de teste (`/admin/patrocinado`) e experimentar o texto com imagem, link e vídeo, no computador e no celular.
- **Alerta de disco (2026-12-03):** confirmar que o e-mail de teste "[VPS] Disco em 54% (limite 1%)" chegou em contato@respawnou.com.br (olhar o spam também).
- **Instagram, Kirby (matéria 114), até 03/12 às 17:05 de Brasília:** ver no perfil se o post do feed existe; se não existir, "Postar agora" em `/admin/instagram` (o story saiu).
- **Menus do /admin (2026-12-02, `admin-menus.md`):** responder, se quiser, as 6 perguntas do fim do plano (ordem do menu,
  AdSense dentro de Anúncios, YouTube como aba própria, 1ª aba de Configuração, visão geral em outros menus, rascunhos no
  selo). Sem resposta, seguem as recomendações. Depois da execução: abrir o painel no celular e no computador e aprovar.
- **Vídeo da própria matéria como trailer (2026-12-01):** depois do deploy, montar um Resumo em que alguma notícia **não** tenha
  jogo na Steam mas tenha vídeo do YouTube incorporado: o item deve sair com o selo VÍDEO DA MATÉRIA e com o trailer na tela. Se
  aparecer `[video] yt-dlp: ...` no log do Coolify (ex.: "confirm you're not a bot"), me mande a linha: o YouTube pode bloquear o IP
  do servidor e aí eu configuro o `cookies.txt` (`YTDLP_COOKIES`). Sem o download, o item segue só com as imagens.
- **Testar a página nova do YouTube (2026-12-01):** abrir `/admin/videos/youtube` e fazer um ciclo completo com um Resumo de 3 a 5
  notícias: Escolher → Conferir (estragar um item de propósito e ver o "Falta corrigir") → Aprovar → Montar (cancelar uma vez e
  aprovar de novo) → Publicar (marcar o checklist e "Marcar como publicado" com um link). Dizer o que ficou confuso. A tela antiga já
  só redireciona para a nova (YP13 feito); uma semana depois de você confirmar que está tudo certo, apago o arquivo e as rotas antigas.
- **Página nova do YouTube (2026-12-01, `video-horizontal-pagina.md`):** responder, se quiser, as 6 decisões do fim do
  plano (rota nova em paralelo, marcas do checklist no navegador, trocar notícias antes de criar, salvar rascunho com
  pendências, "fato ou rumor" à vista, nome "YouTube" no menu); sem resposta, seguem as recomendações. Depois do YP12:
  olhar as capturas (celular e computador) e aprovar a tela nova para a antiga sair.

- **Vídeo horizontal, calendário (VH12, 2026-12-01):** a partir deste sábado (05/12, 3h) o Resumo aparece sozinho como
  rascunho na aba "YouTube" (em "Para você agora"): revisar e aprovar até domingo 9h (sem aprovação ele não sai; segui a recomendação da pergunta 3
  do plano; se preferir outra regra, me diga). Na quarta 09/12, 3h, a 1ª Lista automática (artigo-lista mais lido). Para
  desligar o automático: `MARCA.video.longo.calendario.ligado = false`.

- **Vídeo horizontal, 1º vídeo longo no servidor (VH7/VH8, 2026-12-01):** depois do deploy, em Vídeos → aba
  "YouTube": "Escolher as notícias" com 3 notícias, esperar o roteiro, conferir e "Aprovar e montar o vídeo"
  (~2.300 créditos da ElevenLabs). Me dizer quanto tempo levou (aparece no log do Coolify como `[longo] #N: pronto em X min`)
  e o que achou do vídeo. É também a 1ª prova real do roteiro do Gemini (VH5) e da seleção (VH6). Antes de aprovar, escolher
  a imagem de fundo da miniatura na seção "Miniatura e título" (VH9). Ao subir no YouTube Studio: colar a descrição e conferir se os capítulos aparecem na
  barra do vídeo; colar as tags; usar as miniaturas A e B no "Testar e comparar". Quando o longo ficar pronto, os cortes verticais NÃO são mais criados sozinhos (botão "Criar os vídeos curtos" se quiser); dá para enviar o seu vídeo de cada item na tela do roteiro
  (seção "Vídeos curtos" no passo Publicar): conferir no log do Coolify se o fechamento foi o único texto que gastou crédito
  (o corte mostra "chars" no painel dos verticais; o esperado é ~55 no 1º e 0 nos outros).
- **Vídeo horizontal, seleção da semana (VH6, 2026-12-01):** depois do deploy, abrir `/admin/videos?aba=config`, clicar em
  "RESUMO DA SEMANA · PRÉVIA DA SELEÇÃO" e dizer se as 7 notícias fazem sentido (ou se aparecer erro, mandar o texto).
- **Vídeo horizontal, roteiro pelo Gemini (VH5, 2026-12-01, opcional):** para ver um roteiro de verdade antes do painel,
  no PowerShell na pasta do respawnou: `$env:GEMINI_API_KEY="<a chave do Coolify>"; npx tsx --tsconfig tsconfig.json
  scripts/video/teste-horizontal.ts --gemini --so-roteiro` (sem `--so-roteiro` também monta o vídeo, ~12 min). Não cole a
  chave no chat. Se não rodar, o primeiro teste real fica para o VH8 (painel).

- **Vídeo horizontal (2026-11-30, `video-horizontal.md`):** assistir ao protótipo `scripts/video/saida/resumo-teste/resumo.mp4` (e `miniatura-a.jpg`, `miniatura-b.jpg`, `youtube.txt` na mesma pasta) e dizer o que mudar (VH1). Responder, se quiser, as 11 perguntas do fim do plano.

- **TikTok (2026-11-29):** no ar. A cada vídeo na caixa de entrada do app: pôr um som, colar a legenda ("Copiar legenda" no painel), publicar e clicar em "Já postei" no `/admin/tiktok`. Decidir se quer a fase B (publicar direto com legenda automática, sem som em alta; exige gravar o vídeo de demonstração e pedir a auditoria).

- **TikTok (2026-11-29, `tiktok.md`):** TT0 feito. Fase B (publicar direto) deixada para depois por decisão do dono; as demais perguntas do plano seguem as recomendações.

- **Instagram (2026-11-29):** olhar no app do Instagram se as matérias 92 e 93 saíram no feed; abrir `/admin/instagram` e ver
  se o feed está ligado e o que diz o erro das linhas paradas; dizer se o app da Meta do respawnou é o mesmo usado pelo
  animeprofile-old (Lovable). Se sim, essa é a causa mais provável do limite.

- **Editor visual (2026-11-29):** perguntas respondidas (seguir as recomendações). Nada pendente seu até a execução.

- **Patrocinado v2, teste real (2026-12-02, `patrocinado-v2.md` P2-19):** depois do deploy: (1) abrir `/anuncie/pedir` com o seu
  e-mail e ver o link chegar (rodapé "Você pediu este link..."); (2) abrir o link, montar uma **Vitrine** com trailer e os extras Log 24 h
  e Lateral 7 dias, enviar; (3) no painel aprovar com valor combinado **1,00** e pagar o Pix; (4) conferir `/vitrine` (ficha e botão da
  loja), o Log da home (3ª linha "PUBLI"), o card na lateral de outra matéria (não em review) e o recibo por e-mail; (5) trocar o preço
  do "Destaque principal 24 h" para 1,00 no painel, comprar pelo link e ver o hero "TRANSMISSÃO PATROCINADA" (voltar o preço depois);
  (6) "Cancelar extra" e "Tirar do ar agora". Dizer o que ficou estranho. As 11 perguntas do plano seguiram as recomendações
  (se quiser mudar preço ou desligar o destaque principal, é no painel, card Preços).

- **Anuncie + Mídia kit (2026-11-28, `anuncie-midia-kit.md`):** responder, se quiser, as 8 perguntas do fim do plano (cada
  uma tem recomendação). Depois da execução: preencher no `/admin/patrocinado` (card "Mídia kit") os seguidores do
  Instagram e as páginas indexadas do Search Console, com a data, e repetir todo mês.
- **Patrocinado: 1º pagamento real feito e matéria publicada (2026-11-28).** Se a matéria do teste não deve ficar no ar,
  clicar em "Tirar do ar agora" no pedido. Trocar a foto de perfil do Mercado Pago por uma logo e o nome do negócio para
  "Rede Kest Mídia Digital". Começar a responder os e-mails de quem pede publicação com "+ Novo pedido".
- **Matérias patrocinadas / Mercado Pago (2026-11-28, `patrocinado.md`, seção "Pendências do dono"):** a conta (CPF) já
  existe e o nome do comércio/fatura **REDE KEST** e a atividade já foram configurados pelo dono (2026-11-28). Falta:
  (1) Pix de teste de R$ 1 pago de outro banco, para ver o que aparece de recebedor (o Pix sempre mostra o titular da conta,
  em qualquer site); (3) criar a aplicação "Respawnou" (Checkout Pro) em Suas integrações; (4) ativar as credenciais de produção;
  (5) cadastrar `MERCADO_PAGO_ACCESS_TOKEN` no Coolify (só Runtime); (6) depois que o código estiver no ar, configurar o
  webhook `https://respawnou.com.br/api/patrocinado/mp` (evento **Order (Mercado Pago)**; a aplicação usa a **API de Orders**) e cadastrar `MERCADO_PAGO_WEBHOOK_SECRET`;
  (7) avisar no chat só os nomes das variáveis, nunca os valores; (8) fazer o pagamento real de R$ 1 pelo site junto com o
  Claude. Responder, se quiser, as 10 perguntas do fim do plano (cada uma tem recomendação).

- **Instagram, posts repetidos (2026-11-26):** apagar à mão no app do Instagram as cópias repetidas (vistas nas matérias 88, 89 e 90; deixar só uma de cada). A causa foi corrigida (ver `decisoes.md`): a fila agora confere se a tentativa anterior já publicou antes de postar de novo.

- **Vídeos em tela dividida:** gerar o 1º vídeo real com um trailer oficial (abrir o vídeo em rascunho → enviar o vídeo com o crédito → conferir "Formato da tela", a imagem de baixo e a prévia → aprovar) e assistir no celular: o primeiro segundo prende? a legenda lê bem na faixa? o crédito aparece? Só use material oficial (trailer, imprensa), porque o vídeo fica na tela o tempo todo.
- **Vídeos:** Vídeos agora montam em segundos: o aviso sobre `pthread_create` e o gráfico de processos da Hostinger não valem mais.
- **Vídeos em produção (2026-11-24):** gerar vídeos reais e conferir voz (animada, pausas, pronúncias), tempo de montagem, cada série (Grátis, Lançamentos, Review, Top 5) e o botão "Publicar no Instagram (Reels)". Se aparecer erro, copiar a mensagem inteira. Se `pthread_create` voltar, olhar no hPanel o gráfico de processos da conta.
- **AdSense:** acompanhar a resposta; conferir no Search Console o sitemap e as páginas indexadas; revisar e publicar a peça da quinta (`pauta-semana`).
- **Vídeos, melhorias (`video-melhorias.md`):** (1) decidir a série "Lançamentos da semana": roteiro criado na segunda e você aprova no mesmo dia (recomendado; exceção à regra qui/sáb/dom) ou série desligada por padrão; (2) depois da etapa 1, se o painel avisar que o token não tem permissão de estatísticas, gerar o token de novo marcando a permissão de insights e colar em `/admin/instagram`.
- **Vídeos (fase 1):** a chave `ELEVENLABS_API_KEY` já está no hPanel. Falta: (1) escolher uma voz por editoria na ElevenLabs e colar os códigos (`voice_id`) em `/admin/videos` → Configuração; (2) gerar o primeiro vídeo (abrir uma matéria → "Fazer vídeo desta matéria" → aprovar) e ver se a montagem funciona na Hostinger (se não funcionar, tentamos outro dia; **sem GitHub Actions**, decisão do dono); (3) ligar "Ligado" quando quiser que o site escolha 1 matéria por dia.

- **Stories e vídeos (2026-11-23, `instagram-stories-videos.md`):** responder as 9 perguntas do fim do plano. Para os
  vídeos começarem: assinar o ElevenLabs **Starter (US$ 5/mês)** e escolher a voz (perguntas 1 a 4). Para os Stories:
  conferir que a conta do Instagram é do tipo **Empresa** (a API pode recusar Story em conta de Criador).
- **Instagram (IG0):** (1) no app do Instagram, mudar `@respawnou.com.br` para conta **profissional**; (2) em developers.facebook.com criar o app e gerar o token (passo a passo em `instagram.md`, seção "Passo a passo na Meta"); (3) no hPanel cadastrar a variável **`SOCIAL_KEY`** (64 caracteres hexadecimais: rode `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` no seu computador e cole só o resultado no hPanel; não mande no chat); (4) em `/admin/instagram` colar o token e clicar em Conectar; (5) deixar o **modo de teste** ligado por uns dias, olhar as artes e legendas na fila e, se gostar, desligar o modo de teste e ligar a automação. Nunca cole o token no chat.
- **Autores de IA (2026-11-22):** o robô passa a assinar cada matéria com o autor da editoria (Nox, Lume, Vero, Atlas, Loot), listados em `/redacao`. A migration 011 roda sozinha no deploy e muda só as matérias do robô que estavam como "Redação Respawnou". Se quiser outros nomes, é só dizer (`AUTHORS` em `app/lib/site.ts` + uma migration nova). Conferir `/redacao` e uma matéria depois do deploy.
- **Peça da semana (C7):** toda quinta o robô cria um **rascunho** em `/admin/materias` ("o que jogar agora" ou "jogos com legendas em português"). Revisar o texto, ajustar e publicar; não sai sozinha. Para testar antes: `/admin/robo` → "Compilação agora" → "Peça da semana" → "Testar (sem gravar)".
- **Anúncios (2026-11-22, `anuncios.md`):** responder as 5 perguntas em aberto do fim do arquivo (âncora no celular, categorias sensíveis além de apostas, 2º anúncio no meio de matérias longas, faixa na lista do Arcade, billboard 970×250 na home). Depois da fase A: abrir `/admin/config` → "Ver espaços no site" e aprovar o layout (capturas em `docs/screenshots/anuncios-*.png`). No pedido: checklist da fase B. Ao aprovar: passo a passo da fase C no painel do AdSense (colar os 4 IDs no `/admin/config`). Nunca clicar nos anúncios do próprio site.
- **Plano de crescimento (2026-11-20):** respondido em parte (ver "Decisões do dono" em `crescimento.md`). **Ajustar "posts por dia" para 6 em `/admin/config`.** Faltam: canal/newsletter e `MIN_CRITICS`. **Revisar os 13 textos do Arcade** (em `app/lib/arcade-seo.server.ts`; pode abrir cada `/arcade/<jogo>` depois do deploy) e dizer o que mudar.
- **Reviews (2026-11-20):** mínimo do consenso baixado de 4 para 3 veículos (`MIN_CRITICS`, texto da página "Como avaliamos" atualizado). Abrir `/admin/robo` em 1 ou 2 dias e olhar o quadro "Consenso da crítica" para ver se algum jogo já chegou a 3 e foi publicado; o botão "Reviews" entra sozinho na home quando houver a primeira.
- **Migration 009 (visitas):** roda sozinha no deploy (o `server.js` aplica as pendentes ao iniciar). Depois do deploy, abrir `/admin/visitas`, navegar em 2 ou 3 páginas do site numa janela anônima e ver em até 10 s se "Hoje" sobe. Se "Agora" ou os visitantes ficarem sempre em 1, o IP atrás da CDN não está chegando (avisar o Claude). O número será menor que o antigo `views` (sem contagem de recarregamento em 30 s).
- Search Console, relatório de 2026-11-20 (dados até 15/11): **52 indexadas** (eram 33 em 12/11) e 50 não indexadas = 31 `noindex` (fichas de jogos/plataformas sem matéria, de propósito), 1 redirecionamento (é o `www` → apex, 301 correto), **14 "detectada, mas não indexada"** (URLs novas ainda na fila de rastreio, normal em site de 10 dias com robô publicando 7 a 8 por dia) e 4 "rastreada, mas não indexada" (validação iniciada). Impressões: 50 → 138 → 245 → 289 por dia. Nenhuma correção de código necessária. Falta: exportar a lista de URLs dos 4 "rastreada" e dos 14 "detectada" (clicar no motivo → exportar) para ver se há um padrão (suspeita: guias "Requisitos de PC", que são parecidos entre si). Reexportar por volta de 27/11. Ver em Sitemaps do Bing se o sitemap foi lido.
- ✅ Cron Job de diagnóstico do "publicar": tinha sido criado no hPanel com o texto `SEU_TOKEN` no lugar do token (a cada 10 min, só gravava erro em `cron-publicar.log`). Apagado pelo Claude via API da Hostinger em 2026-11-25, a pedido do dono. Se o diagnóstico ainda for útil, recriar seguindo `automacao.md` com o token real; o arquivo `/home/<usuario>/cron-publicar.log` pode ser apagado.
- `ADSENSE_CLIENT` cadastrado no hPanel em 2026-11-22 (precisa ser `ca-pub-` + dígitos; com só `pub-` o site ignora). Conferido: `ads.txt` responde, script nas páginas e fora de /arcade/<jogo>.
- Ao aprovar o AdSense: enviar o e-mail ao partner@igdb.com (o Claude redige, você envia).

## Histórico de commits relevantes

- `7fa3e2b` frontend inicial · `8f4b64a` tema Central de Comando · `c82e4d9` auditoria UX
- `c8a719c` páginas institucionais · `a8d6776` textos legais sem CNPJ · `9f484d9` remove login, busca na navbar
- `b1abafc` fase 1: reviews como consenso da crítica, migration 001, camada MySQL com fallback
- `9d16ea6`…`e872c12` deploy na Hostinger (servidor Express, correções de build e do LiteSpeed)
