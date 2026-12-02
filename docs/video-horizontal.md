# Vídeo horizontal (YouTube longo): "Resumo da semana", "Artigo-lista" e cortes verticais

Status: ⏳ **planejado (2026-11-30)**. Prioridade do dono: **VH0 primeiro** (protótipo local do "Resumo da semana", voz
grátis, sem gastar crédito) para ele assistir e aprovar a receita visual **antes** de qualquer painel, fila ou publicação.
Executor: seguir VH0 → VH1 e **parar** para o dono assistir; só depois VH2 em diante, na ordem, sem pular o "Pronto
quando" de cada etapa. Base obrigatória: `docs/modulo-video.md` (núcleo × do site), `docs/video-tela-dividida.md` (ramo
dividido, cortes do trailer, 2 passadas), `docs/video-melhorias.md` (cartões, legenda, efeitos) e `docs/tiktok.md`
(versão sem música). VH0 e VH1 rendem mais em `/model opus` (é visual); VH2 em diante pode ser Sonnet.

## Objetivo

Gerar no próprio servidor um vídeo **horizontal 1920×1080** de 5–6 min por semana ("Resumo da semana", contagem
regressiva #7→#1 das notícias mais lidas) e, a cada 2 semanas, um "Artigo-lista" de ~4 min, com receita de retenção
fixa (gancho, vinheta, blocos com troca visual a cada 5–8 s, prévias, tela final), e reaproveitar a mesma voz para
3–4 cortes verticais por vídeo (0 crédito extra). Tudo como módulo copiável (o animeprofile recebe depois).

## Contexto

### Por que muda (conversa com o dono, 2026-11-29)

1. **Problemas de hoje:** matérias demais para virar vídeo uma a uma; montar o vertical dá trabalho (o maior trabalho é
   baixar o trailer e alinhar o vídeo de cima da tela dividida); vídeo de Artigo não pega view no YouTube; notícia morre
   cedo (vídeo de notícia vale 1–2 dias).
2. **Tipos de vídeo que continuam:** Notícias, Artigos, Reviews. **Saem dos vídeos:** Guias, Promoções, Lançamentos
   (promoção e lançamentos seguem só no carrossel do Instagram).
3. **Formato novo (YouTube longo):** "Resumo da semana" 5–6 min (domingo) e "Artigo-lista" 4 min (quinta, semana sim,
   semana não). "Review em 3 min" fica **fora** enquanto o plano da ElevenLabs for o Starter.
4. **Cortes:** cada horizontal vira 3–4 verticais (um por bloco) para Shorts/Reels/TikTok, com a voz já gerada.
5. **Trailer automático:** a loja da Steam entrega trailers oficiais e screenshots pela API pública (`appdetails`),
   o que serve ao horizontal e **elimina o passo manual** do vertical (tela dividida automática).
6. **Notícia quente** vertical sem aprovação: no máximo 1–2 por semana, com trailer automático.

### O que já existe e será reaproveitado (conferido no código em 2026-11-30)

| Peça | Onde | Serve para |
|---|---|---|
| Voz por partes com cache (`vozPorPartes`, `juntarVozes`, `chaveDaVoz`), voz falsa (`alinhamentoFalso`) | `app/video/gerador.server.ts`, `scripts/video/elevenlabs.ts` | A voz do horizontal é gerada por parte; o corte vertical usa **as mesmas partes** (mesma chave = cache = 0 crédito) |
| Fala x tela (`montarFala`, `remapear`, pronúncia, pausa antes de número, **no máximo 4 pausas por vídeo**) | `scripts/video/falar.ts` | Mesma conversão; cuidado com o limite de pausas (ver Riscos) |
| Cortes de trailer (`comandoCortes`, `lerCortes`, `escolherTrechos`, `TRECHO_MAX_S` 4,5 s) | `scripts/video/videoclip.ts` | Escolher trechos do trailer por bloco |
| Corte preparado sozinho + juntar com `-c copy` (`comandoCorteTopo`, `comandoJuntarTopo`, plano B recodificando) | `scripts/video/dividido.ts` | Mesmo truque no horizontal (só muda o tamanho, 1920×1080) |
| Montagem em 2 passadas, sidechain (ducking), pulso no ritmo, barra, cartões que sobem | `scripts/video/ffmpeg.ts` (`montar`) | Fica para o vertical; o horizontal ganha montagem própria por partes (as constantes de tela 1080×1920 estão fixas em `montar`) |
| Trilha sintetizada (3 estilos: energia, tensao, aventura) + whoosh | `scripts/video/musica.ts` (`comandoTrilha`) | Um estilo por bloco (clima muda por bloco) |
| Efeitos (ding, impacto, pop) | `scripts/video/efeitos.ts` | Ganha "tique" e "subida" |
| Legenda ASS palavra por palavra, destaque, números em âmbar (`gerarAss`, `paginas`) | `scripts/video/ass.ts` (PlayRes 1080×1920 fixo) | Ganha `tela: "horizontal"` |
| Cartões de dados (preço, lançamento, nota, plataformas, ranking…; 932 px) | `app/video/render/cartoes.tsx`, `cartao.server.ts`, `app/video/cartoes.ts` | Reusados redimensionados; 2 tipos novos (status, citação) |
| Quadros (moldura, abertura, divisória, fechamento; 1080×1920) | `app/video/render/quadros.tsx` | Modelo de estilo; o horizontal tem quadros próprios |
| `enquadrarVertical(buf, w, h, foco)` | `gerador.server.ts` | Aceita qualquer `w,h`: serve para 2880×1620 |
| Versão sem música (`comandoSemMusica`, `SAIDA_SEM_MUSICA`) | `ffmpeg.ts`, `gerador.server.ts` | Cortes verticais para o TikTok |
| Steam `appdetails` (já usado: screenshots, preço, requisitos; `l=brazilian&cc=BR`) | `app/lib/robot/enrich.server.ts` (`steamApp`, `steamGame`) | Ganha `movies` (trailers) |
| `games.steam_appid` (migration 010) e `posts.game_id` (migration 001) | banco | Achar o trailer da matéria sem busca |
| Visitas por página e dia (`visit_pages`: `day`, `path`, `kind`, `views`) | migration 009 | "Mais lidas da semana" |
| Fila vertical `video_jobs` (`UNIQUE (post_id)`), TikTok lê `payload.videoJobId` | migration 015, `app/video/fila.server.ts`, `docs/tiktok.md` | Cortes viram linhas de `video_jobs` (ver VH7) |
| Teste local sem rede e sem crédito | `scripts/video/teste-local.ts`, `scripts/video/fixtures/` | Modelo do `teste-horizontal.ts` |

Não existe hoje: upload automático no YouTube (as colunas `youtube_id`/`youtube_status` de `video_jobs` nunca foram
usadas), fonte automática de trailer, nada em 16:9.

## Decisões deste plano (combinadas com o dono ou recomendações; valem até ele dizer outra coisa)

1. **Formatos e cadência:** Resumo da semana (dom, 5–6 min, 5–7 blocos #7→#1), Artigo-lista (qui da semana A, ~4 min,
   5–7 itens), sem Review longo. Notícia/Artigo/Review seguem como verticais; **Guias, Promoções e Lançamentos saem da
   escolha automática de vídeo** (VH2).
2. **Receita fixa do Resumo** (detalhe em "Direção visual"): gancho 0–8 s com o trecho mais forte do trailer do #1 +
   promessa falada (sem logo, sem "olá"); vinheta de 4 s (marca + edição + datas); blocos de 30–45 s com estrutura fixa;
   "prévia do que vem" de ~2,5 s a cada 2 blocos com flash do #1; fechamento com pergunta + tela final de 12 s.
   Troca visual a cada 3–6 s (nunca mais de 6 s no mesmo visual).
3. **Render por partes** (gancho, vinheta, cada bloco, cada prévia, fechamento): cada parte vira `parte_k.mp4` (só
   imagem, parâmetros idênticos) e as partes são juntadas com `-c copy`; o **áudio é um só** (mistura global feita no
   fim, barata). Parte que falhar é refeita sozinha; o servidor retoma de onde parou.
4. **Voz do horizontal = voz dos cortes.** Cada bloco é escrito no mesmo formato do roteiro vertical (`gancho` + `cenas`)
   e a voz é gerada por essas partes; o corte vertical monta um `PacoteVideo` com os mesmos textos e acha tudo no cache
   (0 crédito). O "Número três." é uma parte separada (o corte não fala o número). O fechamento do corte é uma frase
   fixa gerada **uma vez** e guardada sem prazo.
5. **Voz do protótipo:** a voz do Windows (SAPI, pt-BR "Maria", grátis) para o dono ouvir ritmo real; a senoide de
   hoje fica como reserva. ElevenLabs só com `--voz eleven` (gasta crédito; não usar sem o dono pedir).
6. **Fonte do vídeo configurável por site** (`MARCA.video.longo.fonteVideo`): `"steam"` no respawnou;
   `"nenhuma"` no animeprofile (Jikan/AniList só dão link do YouTube e baixar do YouTube fere os termos: lá o vídeo sai
   com imagens em Ken Burns ou com envio manual).
7. **Trailers só da Steam (oficiais), sem o áudio original**, com crédito na descrição e no canto. Exceção opcional: o
   "respiro" de 1–2 s do áudio do trailer entre falas (ver pergunta 2; padrão **desligado em produção**, ligado no
   protótipo para o dono ouvir).
8. **Publicação no YouTube manual no começo:** o site gera MP4 + 2 miniaturas + título + descrição com capítulos; o dono
   sobe no YouTube Studio e usa o "Testar e comparar" com as 2 miniaturas. Upload pela YouTube Data API é a etapa VH14
   (opcional; exige auditoria do Google para sair público).
9. **Orçamento ElevenLabs (Starter, 30 mil créditos/mês por site; `creditsMonth` em `app/video/config.ts`):** ~900
   caracteres por minuto de narração.

   | Peça | Por mês | Créditos |
   |---|---|---|
   | 4 Resumos de ~5,5 min (~5 mil cada) | 4 | ~20.000 |
   | 2 Artigos-lista de ~4 min (~3,6 mil cada) | 2 | ~7.200 |
   | 3–4 verticais de notícia quente (~800 cada) | 3–4 | ~3.000 |
   | Cortes verticais (voz do cache) | 12–16 | 0 |
   | **Total** | | **~30.000** (no limite: sobra quase nada para refazer) |

   Folga: "Atualizar o áudio" refaz só a parte mudada. Se apertar: modelo Flash (metade do custo; voz um pouco pior) ou
   plano Creator. Cada site tem sua conta Starter (o animeprofile terá a dele).
10. **Calendário semanal** (semana A com lista, B sem), horário de Brasília:

    | Dia | Semana A | Semana B |
    |---|---|---|
    | Dom | Resumo (YouTube) | Resumo (YouTube) |
    | Seg–Qua | cortes 1–3 do resumo | cortes 1–3 do resumo |
    | Qui | Artigo-lista (YouTube) + corte 1 da lista | notícia quente |
    | Sex | corte 2 da lista | corte 4 do resumo |
    | Sáb | corte 3 da lista | notícia quente |

    Instagram feed/Stories seguem automáticos como hoje. TikTok recebe os verticais como rascunho (versão sem música).
11. **Banco:** tabela nova `video_longos` (o horizontal junta várias matérias; `video_jobs` tem `UNIQUE (post_id)`).
    Cortes viram linhas de `video_jobs` com `longo_id` + `bloco`, para herdar painel, Reels e TikTok. Migration **024**
    (023 = TikTok; 022 reservada ao patrocinado v2).
12. **Módulo copiável:** tudo novo é NÚCLEO, exceto o bloco `MARCA.video.longo` (DO SITE) e a ponte de seleção das
    notícias (`app/video/longo/site.server.ts`, DO SITE). Respawnou é o piloto; o animeprofile copia; vibecoin e criasite
    **não** terão vídeos.

## Arquivos afetados

G = genérico (NÚCLEO, copiar igual), E = do site (adaptar). Marcar a 1ª linha de cada arquivo novo como os existentes.

| Arquivo | Tipo | O quê | Etapa |
|---|---|---|---|
| `app/video/longo/roteiro-longo.ts` (novo, puro) | G | Tipos `RoteiroLongo`, `BlocoLongo`, `CenaLonga`, `validarRoteiroLongo`, limites | VH0, VH5 |
| `scripts/video/horizontal.ts` (novo, puro) | G | Geometria H, `planoLongo()` (linha do tempo das partes), filtros de cada parte, comando de corte 1920×1080, concat, mistura de áudio global | VH0 |
| `app/video/longo/gerador-longo.server.ts` (novo) | G | `gerarLongo(pacote, dir, o)`: voz por partes, materiais, quadros, partes, junção, áudio, miniaturas, descrição | VH0 |
| `app/video/render/quadros-h.tsx` + `quadros-h.server.ts` (novos) | G | Vinheta, cartão do número, contador, logo, trilho dos capítulos, prévia, tela final, vinheta escura, painel do dividido, miniaturas A/B | VH0 |
| `app/video/render/cartoes.tsx`, `cartao.server.ts`, `app/video/cartoes.ts` | G | Tipos novos `status` e `citacao`; opção `escala` no `gerarCartao` | VH0 |
| `scripts/video/ass.ts` | G | `gerarAss(..., { tela: "horizontal" })` | VH0 |
| `scripts/video/efeitos.ts` | G | Sons `tique` e `subida` | VH0 |
| `app/video/longo/youtube-texto.ts` (novo, puro) | G | Título, descrição, capítulos (`0:00 …`), créditos, hashtags | VH0, VH9 |
| `scripts/video/teste-horizontal.ts` (novo) | G | Protótipo: `--exemplo`, `--voz falsa|windows|eleven`, `--rapido`, `--parte k`, `--steam` | VH0 |
| `scripts/video/voz-windows.ts` (novo) | G | Voz local pelo SAPI (PowerShell), só no teste | VH0 |
| `scripts/video/baixar-steam.ts` (novo) | G | Baixa trailer + screenshots + arte de N appids para `scripts/video/fixtures/steam/<appid>/` (só local) | VH0 |
| `scripts/video/fixtures/resumo-exemplo.json` (novo) | G | Roteiro de exemplo com 3 blocos | VH0 |
| `scripts/video/testes/horizontal.teste.ts` (novo) | G | Testes puros do plano e dos filtros | VH0 |
| `.gitignore` | E | `scripts/video/fixtures/steam/` e `scripts/video/saida/` | VH0 |
| `app/marca.ts` | E | Bloco `video.longo` (nomes, textos, fonte do vídeo, calendário, hashtags, utm do YouTube) | VH0, VH12 |
| `app/video/config.ts` | G | `VIDEO.longo` (limites, perfis resumo/lista, durações) e `ordemTipos` sem guia/promoção | VH0, VH2 |
| `app/video/series.server.ts`, `app/video/fila.server.ts` (`escolherDoDia`) | G/E | Tirar Guias, Promoções e Lançamentos da escolha automática | VH2 |
| `app/video/fontes/steam.server.ts` (novo) | G | `materiaisSteam(appid)`: trailers (mp4/webm/HLS), screenshots, arte, créditos; cache 7 dias | VH3 |
| `app/lib/robot/enrich.server.ts` | E | `SteamAppData.movies` e reuso no `steam.server.ts` | VH3 |
| `app/video/fila.server.ts` (`criarJob`) | G | Trailer automático na criação do job → tela dividida sem envio manual | VH4 |
| `app/video/longo/roteiro-longo.server.ts` (novo) | G | Prompt do Gemini para vídeo longo + validação + correção automática | VH5 |
| `app/video/longo/site.server.ts` (novo) | E | `noticiasDaSemana()`, `itensDaLista()` (ponte com `posts`, `games`, `visit_pages`) | VH6 |
| `db/migrations/024_video_longo.sql` (novo) | E | `video_longos`, colunas `longo_id`/`bloco` em `video_jobs`, chave única nova | VH7 |
| `app/video/longo/fila-longo.server.ts` (novo) | G | Criar, salvar, aprovar, gerar por partes (retomável), concluir, limpar | VH7 |
| `app/lib/robot/robot.server.ts` | E | Chamar `processarLongos()` e o calendário no fim da coleta (try/catch próprio) | VH7, VH12 |
| `app/routes/admin/videos-longos.tsx` (novo) + `app/routes.ts` + `admin-ui.tsx` (aba) | G/E | Painel do horizontal | VH8 |
| `app/video/longo/cortes.server.ts` (novo) | G | Cortes verticais a partir dos blocos (0 crédito) | VH10 |
| `app/social/server/youtube*.server.ts` (novo, opcional) | G | Upload pela YouTube Data API | VH14 |
| `docs/modulo-video.md`, `docs/README.md`, `docs/decisoes.md`, `docs/banco-de-dados.md`, `docs/admin.md` | — | Atualizados a cada etapa | todas |

---

## Direção visual (horizontal 1920×1080, 30 fps)

**Clima:** "telejornal de games" rápido e escuro, com a cara do Respawnou (Central de Comando): fundo quase preto, verde
ácido `#c8ff2e` como cor de ação, números em âmbar `#ffb020`, tipografia condensada Anton gigante. Referência: os
recaps semanais de canais grandes de games (contagem com número enorme, trailer sempre rodando, cartão de dado limpo),
**sem** o visual de "slideshow com voz". Evitar: tela parada mais de 6 s, logo grande no começo, texto pequeno,
gradiente colorido, bordas arredondadas (o site usa cantos retos), duas coisas se mexendo forte ao mesmo tempo.

**Hierarquia de cada momento:** (1) o movimento do trailer ou o número gigante entrando; (2) a legenda embaixo, com a
palavra da vez em verde; (3) o cartão de dado à direita; (4) contador, logo e trilho dos capítulos, discretos.

### Tokens (todos de `MARCA.cores` e `MARCA.fontes`; o vídeo só tem versão escura)

| Token | Valor | Uso |
|---|---|---|
| fundo | `#060807` | Vinheta, tela final, contornos da legenda, sombras `rgba(6,8,7,·)` |
| painel / painel2 | `#0c110c` / `#111611` | Painel direito do "dividido", caixa do contador |
| linha / linhaSuave | `#1c241a` / `#243022` | Grade da vinheta, molduras das zonas da tela final |
| texto | `#eef3ea` | Legenda, títulos |
| corpo / apagado | `#b4bfb0` / `#8a9787` | Linhas de apoio, "DE 7" |
| destaque | `#c8ff2e` | Número do bloco, palavra da vez, faixas, trilho percorrido, chip CONFIRMADO |
| alerta | `#ffb020` | Números na legenda, chip RUMOR |
| ruim | `#ff5a3c` | Só em cartão de nota baixa (já existe) |
| Fontes | Anton (títulos, números, legenda), Inter 600/800 (texto de cartão), JetBrains Mono 700 (chips, rótulos) | |
| Raios | **0** em tudo (cantos retos, como o site) | |
| Sombras | Só `text-shadow`/contorno: legenda com contorno 6 px na cor do fundo; títulos dos quadros com sombra `0 6px 0 #060807` | |
| Margens seguras | 64 px nas laterais, 40 px no topo; nada importante abaixo de y 1000 além da legenda e do trilho (controles do player) | |

### Geometria das camadas (constantes em `scripts/video/horizontal.ts`, objeto `H`)

| Elemento | x | y (topo) | Tamanho | Quando aparece |
|---|---|---|---|---|
| Visual da cena (trailer/screenshot) | 0 | 0 | 1920×1080 (crop "cobrindo") | sempre, menos vinheta e tela final |
| Vinheta escura (PNG) | 0 | 0 | 1920×1080, radial: centro transparente → cantos `rgba(6,8,7,0.45)`; faixa de baixo 820–1080 com gradiente até `rgba(6,8,7,0.55)` | blocos, gancho, prévias (dá leitura à legenda) |
| Contador `#3 DE 7` | 64 | 40 | altura 76, largura do texto + 48 | blocos, a partir de 1,6 s do bloco |
| Logo marca d'água | direita − 64 | 52 | "RESPAWNOU" Anton 34 + "." verde, opacidade 0,85 | blocos e prévias (não no gancho) |
| Cartão do número | 0 | 0 | PNG 1920×1080 (painel à esquerda) | 0–1,6 s de cada bloco |
| Cartão de dado | 1920 − 746 − 64 = **1110** | **176** | cartão existente × 0,8 (746 px de largura) | quando a cena pede |
| Dividido: trailer | 0 | 0 | 1200×1080 | cena "dividido" |
| Dividido: painel | 1200 | 0 | 720×1080, `#0c110c`, faixa vertical 6 px `#c8ff2e` em x 1200 | cena "dividido" |
| Dividido: cartão | centrado no painel | centrado | cartão × 0,68 (≈ 634 px) | cena "dividido" |
| Legenda | centro | base em y **970** | Anton 72, 1 linha (até 6 palavras / 42 caracteres) | tudo com voz |
| Trilho dos capítulos | 0 | **1072** | 1920×8 | vinheta até o fim do último bloco |

### Estrutura do Resumo, na ordem (o protótipo tem 3 blocos: #3, #2, #1)

1. **Gancho (0–8 s).** Trailer do #1 em tela cheia: os 2 trechos mais fortes (3–4 s cada, cortes secos) escolhidos por
   `escolherTrechos` entre os pontos de corte do trailer (ou `ss` manual do roteiro). No quadro 0, um flash branco de
   0,12 s (`fade` do branco). Voz: a promessa (≤ 22 palavras, sem revelar o #1; ex.: "Uma notícia desta semana mexeu
   com o lançamento mais esperado do ano. E não é a que você está pensando."). Só legenda + vinheta escura: **sem logo,
   sem contador, sem trilho**. Trilha entra com impacto no 0.
2. **Vinheta (4 s, sem voz).** Fundo `#060807` com grade de linhas `#1c241a` a cada 120 px (PNG). Centro:
   "RESPAWNOU" Anton 180 `#eef3ea` com "." `#c8ff2e`; abaixo, "RESUMO DA SEMANA" JetBrains Mono 700 40,
   espaçamento 6 px, `#c8ff2e`; abaixo, "EDIÇÃO 12 · 23 A 29 DE NOVEMBRO" Inter 600 32 `#b4bfb0`. Animação: faixa
   `#c8ff2e` 12 px em y 760 cresce da esquerda (largura 0 → 1920 em 0,5 s, `overlay x='-w+w*min(t/0.5,1)'`); o bloco de
   texto entra em 0,2 s com fade 0,3 s e sobe 24 px (desacelerando). Som: whoosh em 0, impacto em 0,2 s. Sai com corte
   seco no tempo da batida + whoosh.
3. **Bloco (30–45 s cada), estrutura fixa:**
   - **0–1,6 s: cartão do número** sobre o 1º trecho do trailer do bloco (já rodando). PNG 1920×1080: gradiente da
     esquerda `rgba(6,8,7,0.92)` em x 0 até transparente em x 1240; chip de status em (104, 150): "CONFIRMADO" fundo
     `#c8ff2e` texto `#060807` ou "RUMOR" fundo `#ffb020` texto `#060807`, JetBrains Mono 700 24, padding 8/14;
     número "#3" Anton **440** `#c8ff2e` em (96, 190); título curto do bloco Anton 96 caixa alta `#eef3ea`, até 2 linhas
     (largura máx. 1100, entrelinha 1,0) em (104, 660). Entrada: desliza de x −160 a 0 em 0,35 s (`pow(1-u,3)`) com fade
     de 0,2 s; sai com fade de 0,25 s em 1,35 s. Som: whoosh 0,2 s antes, **impacto** na entrada. Voz: a parte "Número
     três." começa em 0,15 s.
   - **1,6 s em diante:** contador e logo aparecem (fade 0,2 s, som **tique**). Narração do bloco = `gancho` do bloco +
     `cenas` (2–4). Visuais em sequência, cada um 3–5 s (screenshot até 6 s), padrão por bloco:
     trailer → screenshot (Ken Burns) → trailer → **dividido** (trailer + cartão; só se o bloco tem dado) → trailer →
     screenshot… Nunca 2 screenshots seguidos; nunca o mesmo screenshot 2 vezes no bloco.
   - **Ken Burns:** screenshot preparado em 2880×1620 (`enquadrarVertical(buf, 2880, 1620, foco)`), `zoompan` alternando
     zoom 1,00→1,08 centrado e deslize lateral de 6% (esquerda→direita, depois direita→esquerda), sempre lento.
   - **Cartões de dados** (nota da crítica, data, preço em reais, plataformas, status confirmado/rumor, citação da fonte):
     no máximo 2 por bloco, cada um 3,5–5 s, entrando na palavra que cita o dado (mesma lógica do `planoCartoes`), sobe
     48 px + fade 0,25 s, sai com fade 0,2 s. Som pelo `somDoCartao` (ding/impacto/pop) e **tique** nos novos (status,
     citação). Cartão nunca junto com o cartão do número.
   - **Respiro do trailer (opcional, pergunta 2):** depois do "Número três." a voz espera 1,2 s e o áudio original do
     trailer sobe (−8 dB, fade 0,15 s nas pontas) com a música abaixada a zero.
   - **Clima:** cada bloco tem seu estilo de trilha (`clima` do roteiro: `rumor` → tensao, `lancamento`/`anuncio` →
     aventura, demais → energia; dois blocos seguidos não repetem o estilo).
4. **Prévia do que vem (~2,5 s, a cada 2 blocos).** Regra: com N ≥ 5 blocos, depois do 2º e do 4º; com N ≤ 4, uma só,
   depois do 1º (no protótipo: depois do #3). 3 flashes de 0,5 s do trailer do #1 (trechos diferentes do gancho),
   tratados com `eq=saturation=0.25` + camada `#c8ff2e` a 18% (`blend=all_mode=screen`) e um deslocamento de 12 px no
   1º quadro de cada flash (efeito "falha"); por cima, centralizado: "AINDA VEM" JetBrains Mono 700 30 `#c8ff2e` e
   "O #1 DA SEMANA" Anton 120 `#eef3ea`. Som: **subida** (0,8 s) + impacto no fim. Voz: a fala da prévia
   (≤ 14 palavras; ex.: "Fica até o fim: o número um desta semana ninguém viu chegando.").
5. **Fechamento (voz) + tela final (12 s).** Voz: a pergunta + "Comenta aqui embaixo." sobre um mosaico 2×2 dos
   screenshots dos blocos (cada um com Ken Burns leve, divisórias de 6 px `#060807`) por ~5 s; depois a **tela final**
   (12 s, para os elementos finais do YouTube, que exigem 5–20 s): fundo `#060807` + grade; coluna esquerda (x 120,
   largura 820): "E VOCÊ?" JetBrains Mono 700 32 `#c8ff2e`; a pergunta Anton 84 `#eef3ea` até 3 linhas; "Comenta aqui
   embaixo" Inter 600 32 `#b4bfb0`; "respawnou.com.br" JetBrains Mono 700 28 `#8a9787` em y 960. Coluna direita: zona do
   vídeo sugerido em (1000, 240) 800×450, borda 2 px `#243022`, rótulo "PRÓXIMO VÍDEO" JetBrains Mono 24 `#8a9787`
   centrado; zona de "inscrever-se": círculo de 200 px em (1000, 760), borda 2 px `#243022`. A trilha sai com fade nos
   últimos 3 s.
6. **Trilho dos capítulos (y 1072, 8 px):** um segmento por capítulo (vinheta+gancho = "Abertura", cada bloco,
   "Fechamento"), largura proporcional à duração, separados por fendas de 6 px na cor do fundo. Camadas: trilho
   `rgba(238,243,234,0.18)` (PNG) → barra `#c8ff2e` avançando com o tempo global (`x='-w+w*(t+INI)/TOTAL'`, `INI` =
   início da parte) → PNG das fendas por cima. Some na tela final.

### Legenda horizontal (`gerarAss(..., { tela: "horizontal" })`)

`PlayResX 1920`, `PlayResY 1080`; `Style: Pal` Anton **72**, contorno **6** na cor do fundo, sombra 0, alinhamento 2,
`MarginL 160`, `MarginR 160`, `MarginV 110` (base em ~y 970); páginas de até 6 palavras / 42 caracteres
(`paginas(..., 6, 42)`); palavra da vez `#c8ff2e`, números `#ffb020` (regras de hoje). `Style: Cred` (crédito do
trailer; o libass só tem o TTF da Anton, então o crédito também é Anton): tamanho 26, alinhamento 9 (alto à direita),
`MarginR 64`, `MarginV 104` (logo abaixo da marca d'água), cor `#b4bfb0`. Sem `tela`, o arquivo sai idêntico ao de hoje.

### Miniaturas (1280×720 JPEG ≤ 2 MB, 2 variações para o "Testar e comparar")

- **A, "palavra forte":** arte do #1 (o screenshot mais chamativo ou a `library_hero` da Steam) em tela cheia, recorte
  pela parte mais chamativa; gradiente da esquerda `rgba(6,8,7,0.92)` → transparente em 62% da largura; até 3 palavras
  Anton **168** caixa alta, entrelinha 0,92, `#eef3ea` com a palavra-chave em `#c8ff2e`, sombra `0 6px 0 #060807`, em
  (64, centro vertical); chip "RESUMO #12" em (64, 48), fundo `#c8ff2e`, texto `#060807` JetBrains Mono 700 34,
  padding 10/18; faixa `#c8ff2e` de 14 px no pé.
- **B, "número":** a mesma arte escurecida 25%; "#1" Anton **360** `#c8ff2e` à direita (x final 1216), sombra; 2 palavras
  Anton 140 `#eef3ea` à esquerda; mesmo chip e faixa.
- Critério: reduzida a 320×180 (tamanho no celular), as palavras continuam legíveis e o "#1" se destaca.

### Título, descrição e capítulos (`youtube-texto.ts`)

- **Título** (≤ 70 caracteres): a notícia mais forte primeiro + " | Resumo da semana #12" (se não couber, só "#12").
  O roteiro traz 2 opções; o painel mostra as duas.
- **Descrição:** 2 linhas de resumo; linha em branco; capítulos (`0:00 Abertura`, `0:12 #7 …`, …, `m:ss Fechamento`;
  o YouTube exige o 1º em 0:00, no mínimo 3, cada um ≥ 10 s: a função junta capítulos curtos); "Matérias citadas:" com
  o link de cada uma (`?utm_source=youtube&utm_medium=video&utm_campaign=resumo-12`); "Trailers: material de divulgação
  de <publisher> (Steam)."; `MARCA.video.avisoVoz`; 3 hashtags em minúsculas (decisão de 2026-11-29).

---

## Passos

### VH0 (G) Protótipo local do "Resumo da semana" com 3 blocos — PRIMEIRA ENTREGA

✅ **FEITO (2026-11-30), esperando o dono assistir (VH1).** Gerado com a voz do Windows ("Microsoft Maria", pt-BR) e o
material da Steam de Lords of the Fallen II (4767480), Red Dead Redemption 2 (1174180) e Hollow Knight: Silksong
(1030300), com fatos das 3 matérias do site. Resultado: `scripts/video/saida/resumo-teste/resumo.mp4`, 2:39, 1920×1080/30,
AAC estéreo; capítulos 0:00 Abertura · 0:14 #3 · 1:02 #2 · 1:46 #1 · 2:20 Fechamento; na ElevenLabs custaria ~1.513 créditos.
**Achados:** (1) a API da Steam só entrega trailer em streaming (`hls_h264`, `dash_*`), sem MP4: o `baixar-steam.ts` baixa do
HLS com o ffmpeg (`-c copy`, até 90 s). (2) **Tempo: 1.722 s (29 min) no PC do dono com o preset `medium`** (blocos de ~45 s
levam 6–7 min cada: os cortes e o Ken Burns em 1080p pesam). Na VPS de 1 vCPU seria bem pior: medir com `--rapido`
(`veryfast`, 1 thread) e, se preciso, preparar os cortes em 720p e só a passada final em 1080p (VH1). (3) Trailers com
tarjas pretas embutidas (letterbox, ex.: Lords of the Fallen) aparecem com as tarjas: aplicar `cropdetect` antes do corte (VH1).
Simplificações do protótipo em relação ao texto acima: o `--rapido` só troca o preset (não reduz para 960×540); `--parte` e
`--voz eleven` ficaram para o VH7; o tom verde da prévia é uma camada a 18% por cima (sem o deslocamento de "falha").

Meta: o dono roda um comando (ou o executor roda e entrega o caminho) e assiste a um MP4 1920×1080 de ~2,5 min com a
receita inteira: gancho, vinheta, #3, prévia, #2, #1, fechamento, tela final; mais as 2 miniaturas e o texto do YouTube.
Sem banco, sem painel, sem crédito. Nada aqui muda o vertical.

**VH0.1 Tipos do roteiro longo** (`app/video/longo/roteiro-longo.ts`, puro):

```ts
export type ClimaBloco = "energia" | "tensao" | "aventura";
export type VisualCena = "trailer" | "imagem" | "dividido";
export interface CenaLonga { fala: string; visual?: VisualCena; cartao?: TipoCartao; imagem?: number; ss?: number }
export interface BlocoLongo {
  posicao: number;            // 7..1 (Resumo) ou 1..N (Lista)
  titulo_curto: string;       // ≤ 34 caracteres, vai no cartão do número e no capítulo
  status?: "confirmado" | "rumor" | null;
  clima?: ClimaBloco;
  rotulo: string;             // "Número três." (parte de voz separada; o corte não usa)
  gancho: string;             // 1ª frase forte do bloco (= gancho do corte vertical)
  cenas: CenaLonga[];         // 2 a 4 (= cenas do corte vertical)
  termos?: string[];
  fatos?: Partial<FatosVideo> & { status?: { valor: "confirmado" | "rumor"; fonte: string }; citacao?: { texto: string; fonte: string } };
  postId?: number; appid?: number; jogo?: string; url?: string;
  materiais?: { trailer?: string; imagens: string[]; arte?: string; credito?: string };
}
export interface RoteiroLongo {
  tipo: "resumo" | "lista"; edicao: number; periodo: { ini: string; fim: string };
  gancho: { fala: string; trechos?: number[] };   // ss manuais opcionais no trailer do #1
  blocos: BlocoLongo[];                            // na ordem de exibição (#3, #2, #1)
  previas: { depoisDoBloco: number; fala: string }[];
  pergunta: string; fechamento: string;            // fechamento falado curto ("Comenta aqui embaixo.")
  youtube: { titulos: string[]; resumo: string };
  miniatura: { a: string[]; destaqueA: number; b: string[] };
}
```

`VIDEO.longo` em `app/video/config.ts`: `{ blocoPalavras: [70, 115], ganchoPalavras: 22, previaPalavras: 14,
telaFinalS: 12, numeroS: 1.6, previaS: 2.5, vinhetaS: 4, visualMaxS: 6, trailerMaxS: 4.5, respiroS: 1.2 }`.

**Pronto quando:** `npm run typecheck` passa.

**VH0.2 Funções puras** (`scripts/video/horizontal.ts`, sem `node:*`):

1. `H` (tabela de geometria acima) e `FPS_H = 30`.
2. `ordemPartes(r)` → lista `[gancho, vinheta, bloco0, (previa)…, blocoN, fechamento, telaFinal]` aplicando a regra
   das prévias.
3. `planoLongo(r, dursVoz)` → para cada parte: `{ tipo, ini, dur, vozIni, visuais: { tipo, ini, dur, origem, ss? }[],
   cartoes, efeitos, palavras: [de, ate) }`, a partir das durações de cada parte de voz (+ pausa de 0,12 s entre
   partes, + respiro quando ligado). Distribui os visuais pela regra de troca (3–5 s trailer, até 6 s screenshot,
   `dividido` no visual que coincide com o cartão de número/nota/preço), com cortes do trailer pelos pontos de
   `escolherTrechos` (recebidos como parâmetro, para continuar puro).
4. `capitulos(plano)` → `[{ t, rotulo }]` com a regra do YouTube (1º em 0, ≥ 10 s, ≥ 3).
5. `comandoCorteH({ arquivo, ss, quadros, saida, leve, tratamento?: "previa" })` → como `comandoCorteTopo`, em
   1920×1080 (`scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080`), com `-g 60 -keyint_min 60
   -sc_threshold 0` e os mesmos parâmetros em todos (para juntar com `-c copy`).
6. `filtroParte(parte, arquivos)` → `filter_complex` da parte em **uma passada** (a parte tem ≤ 45 s; menos entradas que
   o vertical): visuais (`movie=` + `zoompan`/trailer pronto, `xfade` curto de 0,25 s só entre screenshot e trailer; entre
   trailers, corte seco) → vinheta escura → cartão do número → cartões de dado → contador/logo → trilho (com `INI`) →
   `subtitles` (ASS da parte, tempos relativos) → saída `[vout]`, sem áudio. Saída: `libx264 -preset veryfast -crf 20
   -profile:v high -pix_fmt yuv420p -r 30 -g 60 -keyint_min 60 -sc_threshold 0`, `-threads 1` quando `leve`.
7. `comandoJuntarPartes(lista, saida)` (concat `-c copy`) e `comandoAudioLongo(o)` → mistura global: voz completa
   (`loudnorm=I=-14:TP=-1.5:LRA=11` uma vez), trilhas por bloco concatenadas, sidechain (mesmos parâmetros de `montar`),
   efeitos, respiros do trailer (`atrim` + `adelay`); `comandoMux(video, audio, saida)` (`-c:v copy -c:a aac -b:a 192k
   -movflags +faststart`).

**Pronto quando:** `npx tsx --tsconfig tsconfig.json scripts/video/testes/horizontal.teste.ts` termina com "ok"
cobrindo: (a) soma das durações das partes = total (±1 quadro); (b) nenhum visual > `visualMaxS`; (c) todo bloco começa
com trailer e tem o cartão do número em [0, 1,6); (d) com 3 blocos há 1 prévia (depois do 1º), com 7 há 2 (depois do 2º
e do 4º); (e) `capitulos` começa em 0 e nenhum capítulo < 10 s; (f) `comandoCorteH` de 2 cortes tem os mesmos
argumentos fora `-ss`/`-frames:v`/saída.

**VH0.3 Legenda e efeitos:** `gerarAss` com `tela: "horizontal"` (seção "Legenda horizontal"); `efeitos.ts` ganha
`tique` (`0.45*sin(2*PI*2400*t)*exp(-60*t)`, 0,08 s) e `subida` (seno com frequência subindo 200→1400 Hz em 0,8 s +
ruído rosa leve, fade de entrada). Testes: `ass.teste.ts` (sem `tela` = arquivo idêntico; com `tela` = `PlayResX: 1920`
e a linha `Style: Pal` esperada) e `efeitos.teste.ts` (os 2 sons novos geram comando válido).

**VH0.4 Quadros** (`quadros-h.tsx` + `quadros-h.server.ts`, satori → PNG, como `quadros.server.ts`): `Vinheta`,
`CartaoNumero({ posicao, titulo, status })`, `Contador({ posicao, total })`, `Logo()`, `VinhetaEscura()`,
`Trilho({ capitulos, total })` + `Fendas(...)`, `Previa()`, `TelaFinal({ pergunta })`, `PainelDividido()`,
`MiniaturaA(...)`, `MiniaturaB(...)` com as medidas da "Direção visual". Cartões novos em `cartoes.tsx`:
`CartaoStatus` (chip grande CONFIRMADO/RUMOR + "Fonte: IGN" Inter 600 30) e `CartaoCitacao` (aspas Anton 120 `#c8ff2e`,
texto Inter 600 34 até 4 linhas, fonte JetBrains Mono 24 `#8a9787`); `gerarCartao(tipo, f, item, { escala })`
redimensiona com `sharp`.

**Pronto quando:** um script de quadros (`scripts/video/testes/quadros-h-render.ts [pasta]`, no molde de
`cartoes-render.ts`) grava todos os PNGs e eles batem com a tabela de geometria (conferir a olho).

**VH0.5 Voz grátis do Windows** (`scripts/video/voz-windows.ts`, só teste): para cada parte de voz, rodar
PowerShell com `Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer;`
escolher a 1ª voz instalada com `Culture` `pt-BR` (senão a padrão, com aviso), `Rate = 1`, `SetOutputToWaveFile(<parte>.wav)`,
`Speak(<texto falado>)`. Duração pelo cabeçalho WAV; alinhamento = `alinhamentoFalso` **escalado** para a duração real
(tempo de cada caractere proporcional). Texto passado por arquivo (não pela linha de comando, por causa de aspas e
acentos; ler com `Get-Content -Encoding UTF8`). Sem PowerShell/voz: cai na senoide de hoje, com aviso.

**VH0.6 Materiais** (`scripts/video/baixar-steam.ts`): `npx tsx --tsconfig tsconfig.json scripts/video/baixar-steam.ts
<appid> <appid> <appid>` chama `https://store.steampowered.com/api/appdetails?appids=<id>&l=brazilian&cc=BR`, pega o
1º `movies[]` com `highlight` (senão o 1º), baixa o vídeo (ordem: `mp4.max`, `webm.max`, `mp4["480"]`; se só houver
`hls_h264`/`dash_*` (`.m3u8`/`.mpd`), baixar com o próprio ffmpeg `-i <url> -c copy trailer.mp4`, até 90 s), 6
screenshots (`path_full`), a arte (`https://cdn.akamai.steamstatic.com/steam/apps/<id>/library_hero.jpg`, senão
`header_image`) e grava `scripts/video/fixtures/steam/<appid>/{trailer.mp4, img0..5.jpg, arte.jpg, info.json}`
(`info.json`: nome, publishers, data, preço, plataformas, metacritic se houver). Anotar no topo deste plano o formato
real que a API devolveu (a Steam mudou trailers para streaming adaptativo em 2025; conferir). Sem rede: o
`teste-horizontal.ts` usa as fixtures de hoje (`img0..7.jpg`, `video0.mp4`).

**VH0.7 Roteiro de exemplo** (`scripts/video/fixtures/resumo-exemplo.json`): 3 blocos (#3, #2, #1) com jogos que estão
na Steam, escritos pelo executor a partir de 3 matérias publicadas no site na última semana (de preferência as mais
lidas em `/admin/visitas`; senão as 3 notícias mais recentes com jogo na Steam), **fatos só das matérias** (é
protótipo, mas o dono vai assistir). Cada bloco com 80–110 palavras: `gancho` (fato principal em 1 frase), 2–3
`cenas` (detalhe, por que importa, opinião curta de 1 frase, sem "nesta matéria"), 1–2 cartões (nota/preço/data/
plataformas/status/citação), `clima`, `status`, `appid`. Gancho geral, 1 prévia, pergunta, 2 títulos, palavras das
miniaturas. Edição `0` e período da semana passada.

**VH0.8 Gerador** (`app/video/longo/gerador-longo.server.ts`), `gerarLongo(p: PacoteLongo, dir, o)`, na ordem:
1. Voz: partes = `[gancho geral, (por bloco: rotulo, gancho, ...cenas), (prévias), pergunta + fechamento]`. A fala de
   cada bloco passa por `montarFala([bloco.gancho, ...cenas, FECHAMENTO_CORTE])` **separadamente** (mesmas pausas que o
   corte vertical vai ter) e usa só as partes do gancho e das cenas. `vozFalsa` / `vozWindows` / ElevenLabs com
   `cacheVoz`. Junta tudo num `voz.mp3` e num alinhamento global (como `juntarVozes`), deixando os buracos do respiro e
   do cartão do número.
2. Materiais por bloco: copiar trailer e imagens; `comandoCortes` no trailer; `escolherTrechos` por bloco.
3. `planoLongo` → cortes do trailer preparados um a um (`comandoCorteH`), screenshots em 2880×1620, quadros PNG, cartões.
4. Uma parte por vez: ASS da parte (palavras com tempo − `parte.ini`), `filtroParte`, `rodar(...)` com progresso. Grava
   `partes.json` com o que já saiu (para `--parte k` e para o servidor retomar).
5. Trilhas por bloco (`comandoTrilha(estilo, dur, whooshes)`), efeitos globais, áudio global, junção das partes,
   `mux` → `resumo.mp4`; `comandoSemMusica` não é necessário no horizontal (YouTube recebe com música).
6. Miniaturas A/B (`miniatura-a.jpg`, `miniatura-b.jpg`) e `youtube.txt` (2 títulos, descrição com capítulos).
   Devolve `{ mp4, miniaturas, chars, duracao, capitulos }`.
7. Apagar `base`/cortes intermediários de cada parte assim que a parte sai (pico de disco baixo).

**VH0.9 Comando do protótipo** (`scripts/video/teste-horizontal.ts`): opções `--exemplo <json>` (padrão o de VH0.7),
`--voz falsa|windows|eleven` (padrão `windows`; `eleven` exige `ELEVENLABS_API_KEY` e uma voz em `--voz-id`, imprime
os caracteres antes e pede `--sim`), `--rapido` (960×540, preset ultrafast, para iterar), `--parte <k>` (refaz só a
parte k e junta de novo), `--sem-respiro`, `--saida <pasta>` (padrão `scripts/video/saida/resumo-teste/`), `--manter`.
Imprime o tempo de cada fase e de cada parte, a duração, os caracteres que **custariam** na ElevenLabs e o caminho.
Extrai `quadro_<parte>.png` no meio de cada parte e `quadro_numero_<k>.png` em 0,5 s de cada bloco.

Comando (PowerShell, da raiz, com `C:` maiúsculo):
```
$env:VIDEO_TESTE=1; npx tsx --tsconfig tsconfig.json scripts/video/baixar-steam.ts <appid1> <appid2> <appid3>
$env:VIDEO_TESTE=1; npx tsx --tsconfig tsconfig.json scripts/video/teste-horizontal.ts --voz windows --manter
```
Onde assistir: `scripts/video/saida/resumo-teste/resumo.mp4` (abrir no app Filmes e TV ou VLC, em tela cheia), mais
`miniatura-a.jpg`, `miniatura-b.jpg`, `youtube.txt` e os `quadro_*.png` na mesma pasta.

**Pronto quando (VH0 inteiro):** o comando gera `resumo.mp4` 1920×1080/30 fps de 2–3 min com áudio AAC; as checagens
de "Como verificar → Protótipo" passam; o executor anota na tabela "Tempos medidos" o tempo total e por parte (normal e
`--rapido`); manda ao dono o caminho do MP4 + miniaturas e **para** (VH1 depende do dono). Commit + push (os arquivos
de `fixtures/steam/` e `saida/` ficam fora do git).

### VH1 (P–M) Ajustes da receita depois que o dono assistir

✅ **FEITO (2026-12-01).** Animações aprovadas pelo dono ("ficou bom"). **Tempo de montagem: de 37 para 12 min** no PC do
dono (notebook Intel i3-1005G1, 4 threads a 1,2 GHz; não representa a VPS). Medições (`scripts/video/bench-horizontal.ts`):
(1) PNG com `-loop 1` era decodificado a cada quadro → lido uma vez (sem fade: o overlay repete o quadro; com fade: filtro
`loop`); (2) câmera por `zoompan` (d=1) em todos os quadros → tremida por `scale` 3% + `crop` com x/y por quadro (os socos
de zoom ficaram só no começo dos trechos de trailer); (3) soco de zoom só nos 9 primeiros quadros do trecho
(`split`/`trim`/`concat`); (4) screenshots preparados em 2304×1296; (5) trechos intermediários em `ultrafast` CRF 14
(temporários); (6) passada final em `superfast` CRF 19 (~2× o `veryfast`; arquivo ~180 MB para 2:51, o YouTube
recomprime); (7) threads do x264 por opção: 1 na VPS (padrão do gerador), todos os núcleos no teste (`--threads 0`, padrão
do `teste-horizontal.ts`). Ainda pesam: a análise dos trailers (cortes de cena + tarjas, ~140 s para 3 trailers; guardar em
cache por trailer no VH3) e a passada final de cada bloco (~2,5 min por bloco de 45 s no notebook). Medir na VPS no VH7. O
tom para o Gemini (gíria leve, piada no fim do bloco) entra no VH5.

Histórico: o dono assistiu e aprovou a receita. Pedidos: mais animação e dinamismo, tom mais
descontraído (gíria gamer leve, piada), e cuidado com o tempo de trailer na tela (YouTube). Respostas dadas: risco de
Content ID e de "conteúdo reutilizado" no YPP é real; controle com teto de trailer, mais gráfico próprio, narração por
cima o tempo todo e som original desligado em produção. Geração final será pelo painel (VH7/VH8, de madrugada).
**Feito (2026-12-01), 2ª rodada:** teto de trailer (35% por bloco, `tempoDeTrailer`; no exemplo, 32% do vídeo, testado ≤ 40%);
tarjas pretas cortadas sozinhas (`comandoTarjas`/`lerTarjas`, `cropdetect` em 12 s do meio do trailer); animações: soco de zoom
no começo de cada trecho de trailer, flash branco de 2 quadros nas trocas, câmera da parte (tremida no número, nos cartões de
nota/preço/status e nas palavras gigantes; soco quando a fala diz número ou palavra gigante), **palavra gigante**
(`destaques` no bloco, 1–2, `PalavraGigante` inclinada com fundo verde, som "pop"), cartões com mola, Ken Burns mais forte.
Gerado de novo: 2:51. **Problema: 2.208 s (37 min) no PC mesmo com `veryfast`** — a câmera por `zoompan` (d=1) em 1080p
custa ~12× a duração do bloco. Próximo: fazer a câmera só nas janelas que têm efeito (cortar a parte em pedaços e aplicar o
zoompan só nos trechos com tremida/soco, ou aplicar o soco já no corte do trailer, que é curto) e medir de novo; meta: < 10 min
no PC. **Anterior:** exemplo reescrito com gíria e uma piada por bloco (`resumo-exemplo.json`); trechos de trailer 3,5 s e imagem
4,5 s; o teste usa `veryfast` por padrão (`--qualidade` para o `medium`). **Falta, na ordem:** (1) animações: transição
"chicote" (whip pan) + flash de 2 quadros entre visuais, punch-in de zoom 4–6% nas batidas e quando a fala diz número,
tremida curta no impacto do número e dos cartões de nota/preço, **palavra gigante** 1–2× por bloco ("ADIADO", "105 MIL",
"GRÁTIS") com pop, cartões com mola (overshoot), Ken Burns mais rápido; (2) teto de trailer: ≤ 40% do tempo do vídeo e
≤ 4 s seguidos (contar no `planoLongo` e trocar trailer por imagem/dividido quando passar), `respiro` desligado por padrão
em produção; (3) `cropdetect` para tirar tarjas pretas embutidas nos trailers; (4) medir o tempo com `veryfast` (29 min
com `medium` no PC) e, se preciso, cortes em 720p; (5) instrução de tom para o Gemini no VH5 (gíria leve, piada no fim do
bloco, gancho em pergunta, sem palavrão) e testar o "estilo" mais animado da voz da ElevenLabs. Depois, gerar de novo e o
dono assistir.

1. Anotar aqui, numa seção "Retorno do dono (data)", tudo o que ele pedir (ritmo, tamanhos, cores, sons, prévias,
   respiro do trailer, tela final, miniaturas).
2. Ajustar só constantes e quadros (`H`, `VIDEO.longo`, `quadros-h.tsx`) sempre que possível; rodar `--parte k` para
   conferir rápido; gerar o vídeo inteiro de novo no fim.
3. Se o dono quiser ouvir com a voz real: 1 rodada `--voz eleven` (~2,3 mil créditos para 2,5 min), só com o OK dele.

**Pronto quando:** o dono escreve que aprovou a receita (registrar em `decisoes.md`).

### VH2 (P) Guias, Promoções e Lançamentos saem dos vídeos ✅ (2026-12-01)

Feito: `VIDEO.ordemTipos` = review, artigo, notícia; `VIDEO.secoesSemVideoAuto` (guias, promocoes) e `rankVideoAuto()` em
`app/video/config.ts`; `serieAtiva()` lê `MARCA.video.series[s].ativa` (grátis e lançamentos da semana com `false`:
não nascem e somem do painel). Teste: `scripts/video/testes/escolha-auto.teste.ts`.


`VIDEO.ordemTipos` fica `["C-review", "C-artigo", "N"]` (sem `P1`, `S`), `escolherDoDia` ignora as seções `guias` e
`promocoes`; séries `gratis-semana` e `lancamentos-semana` ficam desligadas e escondidas no painel (sem apagar código;
`MARCA.video.series` ganha `ativa: false`). O botão "Fazer vídeo desta matéria" continua funcionando para qualquer
matéria (decisão manual do dono).
**Pronto quando:** `typecheck`; teste de `escolherDoDia` com matérias de guia/promoção não as escolhe.

### VH3 (M) Fonte Steam (trailers, screenshots, arte) no servidor ✅ (2026-12-01)

Feito: `app/video/fontes/steam.ts` (puro: `escolherFilme`, `origemDoFilme`, `cacheValido`, `creditoTrailer`,
`comandoBaixarHls`) e `steam.server.ts` (`materiaisSteam`, `analisarTrailer`, `appidDoPost`, `limparFontes`);
`MARCA.video.longo.fonteVideo = "steam"`. Extra: a análise do trailer (cortes de cena + tarjas) fica em
`<trailer>.analise.json` e o `gerador-longo` reaproveita (mede ~40–65 s por trailer no PC; a 2ª vez é instantânea).
Teste `scripts/video/testes/steam-fonte.teste.ts` (3 appids reais: 12–51 s cada na 1ª vez, cache na 2ª; appid 1 → null).
Ainda não chamado por ninguém em produção: o VH4 liga no `criarJob` do vertical.


`app/video/fontes/steam.server.ts`: `materiaisSteam(appid)` com o mesmo parser do VH0.6, guardando em
`MEDIA_DIR/video/fontes/<appid>/` (cache 7 dias, limpeza no `limparArquivos`), no máximo 90 s e 120 MB por trailer,
`User-Agent` de `MARCA.video.userAgent`, 1 download por vez. `appidDoPost(postId)`: `posts.game_id → games.steam_appid`;
sem isso, `steamGame(nome do jogo)` (só aceita nome igual, como hoje). Crédito: `Trailer: <publisher> (Steam)`.
`MARCA.video.longo.fonteVideo === "nenhuma"` → devolve `null` sempre.
**Pronto quando:** teste com 3 appids reais grava trailer + imagens e um 2º chamado usa o cache; appid inexistente
devolve `null` sem erro.

### VH4 (M) Tela dividida automática no vertical (fim do passo manual) ✅ (2026-12-01)

Feito: `trailerAutomatico(id, outro?)` em `fila.server.ts`, chamado ao fim do **1º** roteiro (`gerarRoteiroDoJob` com
`job.script` vazio): `appidDoPost` → `trailerSteam(appid, n, destino)` copia o trailer para `video/uploads/` (some junto
com o job, não com a limpeza de 7 dias das fontes) e passa pelo mesmo `anexarVideo` do envio manual (liga
`layout: "dividido"`, análise dos trechos). Item da lista ganha `steam: { appid, filme, total }`. Painel: selo
"TRAILER AUTOMÁTICO (STEAM)", "Outro trailer" (próximo da lista do jogo, troca o arquivo) e, sem vídeo,
"Buscar trailer na Steam" (em segundo plano, `progress = 'trailer'`); falha aparece no próprio bloco (`error` "Trailer: …").
"Tirar o trailer" = escolher "Tela cheia" em Formato da tela (já existia). Desvio do plano: em vez de listar os trailers,
"Outro trailer" passa para o próximo (mais simples no celular). Sem jogo ligado à matéria (`posts.game_id`), sai em tela
cheia como antes. **Falta ver em produção** com uma matéria real.


Em `criarJob`/`gerarRoteiroDoJob`: se a matéria tem appid e o job não tem vídeo, `materiaisSteam` → acrescenta o
trailer como vídeo do job (mesmo caminho interno de `adicionarVideo`, com o crédito), o que já liga `layout:
"dividido"`; o `ss` de cada cena continua automático (`escolherTrechos`) e editável no painel. Painel: selo "Trailer
automático (Steam)" no bloco "Formato da tela", com "Trocar por outro trailer" (lista os `movies` do appid) e "Tirar o
trailer" (volta à tela cheia).
**Pronto quando:** criar o vídeo de uma notícia com jogo na Steam sai em tela dividida sem envio manual; sem jogo na
Steam, sai em tela cheia como hoje.

### VH5 (M) Roteiro longo pelo Gemini ✅ código (2026-12-01; falta rodar com a chave real)

Feito: `roteiro-longo.ts` ganhou `montarRoteiroLongo` (resposta do Gemini → RoteiroLongo: posição, rótulo, jogo, appid,
link e fatos vêm do código; cartão sem dado, destaque fora da fala, citação de fonte que a matéria não cita e "confirmado"
em rumor são descartados sem recusar), `LIMITES_LONGO`, `PROIBIDAS_LONGO` e o validador novo (palavras 60–130 por bloco,
frases proibidas, gancho/prévia sem o nome do #1, títulos ≤ 60). `roteiro-longo.server.ts`: `systemLongo` (tom aprovado:
gíria leve, piada curta no fim de cada bloco), `SCHEMA_LONGO`, `promptLongo`, `gerarRoteiroLongo` (1 correção automática),
`materiaLongaDoPost` (banco) e `materiaLongaDaUrl` (página pública, só teste). Teste puro
`scripts/video/testes/roteiro-longo.teste.ts`. Teste real: `teste-horizontal.ts --gemini [--so-roteiro]` com
`GEMINI_API_KEY` no terminal (a chave só existe no Coolify; o dono roda). Ainda não é chamado pelo site (VH6–VH8).


`roteiro-longo.server.ts`: prompt próprio (frases curtas, fato + por que importa + opinião curta por bloco; proibido
"nesta matéria", "neste vídeo vamos ver", saudação; gancho promete sem revelar o #1; cada bloco 70–115 palavras com
`gancho` + 2–4 `cenas`; `status` só "confirmado" se a matéria diz que é oficial; cartões só com dado presente nos
`fatos`; 2 títulos ≤ 60 caracteres; palavras das miniaturas). Entrada: título, linha fina e os 3 primeiros parágrafos de
cada matéria + `fatosDe`. `validarRoteiroLongo` (limites de `VIDEO.longo`, campos desconhecidos descartados, posições
coerentes) com 1 correção automática pelo Gemini se reprovar (mesmo padrão do vertical) e tentativas quando o Gemini
estiver sobrecarregado.
**Pronto quando:** `teste-horizontal.ts --gemini` (lê 3 matérias reais pela URL pública ou do banco local) gera um
roteiro que passa na validação; teste puro do validador.

### VH6 (M) Seleção das notícias da semana ✅ código (2026-12-01; falta o dono conferir a prévia no ar)

Feito: `app/video/longo/selecao.ts` (NÚCLEO, puro: `escolherDaSemana` com 1 por jogo pelo `game_id` ou pelo nome, peso
0,7 para quem não tem appid, mínimo de 2 imagens sem trailer, empate → mais recente; `periodoDaSemana` = 7 dias até
ontem; `itensDoCorpo`/`jogoDoIntertitulo` para o artigo-lista) e `app/video/longo/site.server.ts` (DO SITE:
`noticiasDaSemana` em `posts` + `games` + `visit_pages`, caminho `/<seção>/<slug>`, visitas do início do período até hoje;
`itensDaLista`). Painel: `/admin/videos?aba=config` → "RESUMO DA SEMANA · PRÉVIA DA SELEÇÃO" (só leitura). Teste
`scripts/video/testes/selecao.teste.ts`. A consulta SQL só foi testada no ar (sem banco no PC).


`site.server.ts` (DO SITE): `noticiasDaSemana(ini, fim, n = 7)`: matérias da seção `noticias` publicadas no período,
ordenadas pela soma de `visit_pages.views` do período (casando `path` com o endereço da matéria; conferir o formato do
`path` em `app/visitas`), **no máximo 1 por jogo**, sem patrocinadas, preferindo as que têm appid (trailer) e ≥ 2
imagens; empate → mais recente. `itensDaLista(postId)`: itens de um artigo-lista (os intertítulos do corpo + jogo de
cada um).
**Pronto quando:** consulta na VPS da semana passada devolve 7 matérias plausíveis (o dono confere a lista no painel).

### VH7 (G) Migration 024, fila e geração no servidor por partes ✅ código (2026-12-01; falta a 1ª montagem na VPS)

Feito:
- `db/migrations/024_video_longo.sql` (idempotente, aplica sozinha no próximo início do app). **Desvio do plano:** sem
  mexer na chave única de `video_jobs`; os cortes do VH10 usam `serie = 'corte-l<id>'` (a chave `(post_id, serie)` da
  017 continua valendo e o vertical normal tem `serie = ''`), então não há consulta por `post_id` a auditar. Só
  `longo_id`/`bloco` + índice, sem FK (o descarte apaga em código).
- `app/video/longo/fila-longo.server.ts`: `criarLongo` (seleção do VH6 + roteiro do VH5 em segundo plano), `gerarRoteiroDoLongo`,
  `salvarLongo`, `aprovarLongo`, `descartarLongo`, `processarLongos` (1 por vez), `recuperarPresosLongos` (15 min sem sinal
  → volta a `aprovado` e retoma; 3 tentativas), `materiaisDosBlocos` (Steam do VH3 ou imagens da matéria), `concluirLongo`
  (`/media/video/AAAA/MM/l{id}-{hash}.mp4` + miniaturas A/B + `captions` com títulos e descrição com capítulos),
  `limparLongos` (voz 14 dias; pastas de trabalho órfãs).
- `app/video/vez.server.ts`: a vez do ffmpeg (vertical e longo nunca montam juntos; quem termina chama o outro).
- `gerador-longo.server.ts`: voz `"eleven"` com cache por fala (`media/video/longos/voz/`, pronúncia do site, contexto
  antes/depois), `retomar` (pula `parteK.mp4` com `parteK.ok`), `progresso` (painel), miniatura sem arte usa o fundo,
  `conferencia: false` no servidor. Pasta de trabalho `media/video/longos/trabalho/l{id}/` (apagada se o roteiro mudar).
- Robô: `rodarVideoDoDia` chama `limparLongos` + `processarLongos`.
- Painel provisório: Vídeos → Configuração → "VÍDEO LONGO (YOUTUBE) · TESTE" (criar com 3/5/7 notícias, ver o roteiro,
  aprovar, barra de andamento, assistir/baixar, títulos e descrição). O editor completo é o VH8.
- Teste da retomada no PC: `teste-horizontal.ts --retomar --saida <pasta>`, matar no meio e rodar de novo.


`db/migrations/024_video_longo.sql`:
```sql
SET NAMES utf8mb4;
CREATE TABLE IF NOT EXISTS video_longos (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  tipo ENUM('resumo','lista') NOT NULL,
  edicao INT UNSIGNED NOT NULL,
  periodo_ini DATE NOT NULL, periodo_fim DATE NOT NULL,
  status ENUM('aguardando','aprovado','gerando','pronto','falhou','descartado') NOT NULL DEFAULT 'aguardando',
  origin ENUM('auto','manual') NOT NULL DEFAULT 'auto',
  itens JSON NULL,            -- [{"postId":1,"appid":123,"posicao":7}]
  script JSON NULL,           -- RoteiroLongo
  focus JSON NULL,
  voice_id VARCHAR(40) NULL, voice_model VARCHAR(40) NULL,
  partes JSON NULL,           -- [{"k":0,"tipo":"gancho","ok":true,"arquivo":"..."}] (retomar)
  chars INT UNSIGNED NULL, duration_s DECIMAL(6,1) NULL,
  video VARCHAR(300) NULL, covers JSON NULL, captions JSON NULL,
  youtube_id VARCHAR(20) NULL, youtube_status VARCHAR(20) NULL,
  error VARCHAR(1000) NULL, attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  locked_at DATETIME NULL, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  approved_at DATETIME NULL, rendered_at DATETIME NULL,
  UNIQUE KEY uq_video_longos (tipo, edicao),
  KEY ix_video_longos_status (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE video_jobs
  ADD COLUMN longo_id INT UNSIGNED NULL AFTER post_id,
  ADD COLUMN bloco TINYINT UNSIGNED NULL AFTER longo_id,
  ADD COLUMN corte_chave INT UNSIGNED AS (IFNULL(longo_id, 0)) STORED,
  ADD CONSTRAINT fk_video_jobs_longo FOREIGN KEY (longo_id) REFERENCES video_longos (id) ON DELETE CASCADE,
  DROP INDEX uq_video_jobs_post,
  ADD UNIQUE KEY uq_video_jobs_post (post_id, corte_chave);

INSERT INTO schema_migrations (version) VALUES ('024_video_longo');
```
(A FK `fk_video_jobs_post` usa o índice único de `post_id`: conferir no MySQL da VPS se o `DROP INDEX` exige criar
antes um `KEY ix_video_jobs_post_id (post_id)`; se exigir, acrescentar essa linha antes do `DROP`. Atualizar
`banco-de-dados.md`.) O executor aplica e confere como as outras (deploy + log do Coolify).

`fila-longo.server.ts`: `criarLongo(tipo, periodo)`, `gerarRoteiroLongo(id)`, `salvarLongo`, `aprovarLongo`,
`processarLongos()` (um por vez, `GET_LOCK('video')` compartilhado com o vertical para nunca rodarem 2 ffmpeg juntos),
retomando pelas `partes` já prontas; `concluirLongo` grava em `MEDIA_DIR/video/AAAA/MM/l{id}-{hash}.mp4` +
miniaturas + `captions` (título, descrição, capítulos). Auditar todas as consultas `FROM video_jobs WHERE post_id = ?`
(agora pode haver o vertical normal + cortes do mesmo post): as do vertical passam a filtrar `longo_id IS NULL`.
Cache de voz dos longos guardado **14 dias** (os cortes saem até 6 dias depois; hoje é 3 dias) e o fechamento do corte
sem prazo.
**Pronto quando:** na VPS, um Resumo criado à mão (3 blocos) passa de `aprovado` a `pronto`; matar o processo no meio e
rodar de novo retoma da parte seguinte; o vertical normal continua funcionando.

### VH8 (G) Painel do horizontal ✅ (2026-12-01; **substituído em 2026-12-01 pela página nova `/admin/videos/youtube`, ver `video-horizontal-pagina.md`; `/admin/videos/longos` agora só redireciona**; falta o dono usar no ar)

Feito: rota `app/routes/admin/videos-longos.tsx` (lista + `:id`), aba "Longos (YouTube)" em `/admin/videos` (o bloco
provisório do VH7 na Configuração saiu). Lista com "+ Novo resumo" (3/5/7 notícias) e "+ Nova lista" (artigos dos últimos
120 dias; `criarLista` checa 3 a 7 intertítulos e acha o appid de cada item pela Steam). Editor: cabeçalho com gasto
estimado × sobra do mês (âmbar se passar), aviso do validador, abertura, um cartão por bloco (número grande, ↑/↓ que
renumeram, título curto, status, clima, gancho, cenas com visual e cartão, destaques, contador de palavras ao vivo, selo
"SEM TRAILER: SÓ IMAGENS"), prévias, pergunta, fechamento, títulos/resumo do YouTube e palavras das miniaturas; barra fixa
"Salvar" / "Aprovar e montar". Montando: barra + partes com ✓ + "Cancelar" (para no fim da parte; as prontas ficam).
Pronto: player 16:9, "Baixar MP4", miniaturas A/B na lateral, títulos e descrição com "Copiar" (vira "COPIADO" 2 s).
Puro: `app/video/longo/editor-longo.ts` (`aplicarFormulario`, `moverBloco`, `numerarBlocos`, `caracteresDoLongo`) com teste
`scripts/video/testes/editor-longo.teste.ts`; `BlocoLongo.postId` guarda a matéria de cada bloco (os materiais seguem o
bloco ao reordenar). Prévia visual sem banco: `scripts/video/previa-longos.tsx` (conferido em 1440 e 375 px).
**Ficou para depois** (não bloqueia o uso): trocar a notícia de um bloco e refazer só ele pelo Gemini; "Ouvir este bloco"
/ "Gerar o áudio"; escolher os trechos do trailer (`ss`) à mão (hoje automáticos); lista dos cortes (VH10).


Reusar `Card`, `Field`, `Button`, `Pill`, `Notice`, `inputCls`, `EscolherImagem`, o bloco de quadros de `ss` do
`CenaLinha` e o player de prévia de voz por parte. Nada importa `*.server.ts` (tipos puros em `roteiro-longo.ts`).

- **Lista** (topo): uma linha por edição: tipo (chip `RESUMO`/`LISTA`), "#12 · 23 a 29/11", `Pill` de status,
  duração, créditos, botão "Abrir". Vazio: "Nenhum vídeo longo ainda. O Resumo é criado sozinho no sábado às 3h, ou
  clique em + Novo resumo." + botões "+ Novo resumo" e "+ Nova lista".
- **Editor da edição** (coluna principal; em ≥ 1024 px uma coluna lateral de 320 px com prévia/miniaturas):
  1. Cabeçalho: título da edição, status, "Gasto estimado: 4.980 créditos (sobram 12.300 no mês)" (âmbar se passar).
  2. **Gancho geral**: textarea + quadros do trailer do #1 para escolher os 2 trechos.
  3. **Blocos** em cartões numerados na ordem da contagem (número grande `#3` Anton 48 `text-acc` à esquerda): título
     curto, status (Confirmado/Rumor/—), clima (select), notícia (select das 7 da semana, troca a matéria e refaz só
     esse bloco pelo Gemini), gancho e cenas (textarea por cena, contador de palavras `70–115` em verde/âmbar),
     visual de cada cena (Trailer/Imagem/Dividido + quadros de `ss` ou `EscolherImagem`), cartão da cena; botões
     "Subir"/"Descer" (reordenar muda as posições), "Ouvir este bloco". Estados: carregando (opacity 50 + "Gerando
     roteiro…"), erro do Gemini (`Notice tone="warn"` com "Tentar de novo"), bloco sem trailer (selo âmbar "Sem trailer:
     só imagens").
  4. Prévias e fechamento (pergunta).
  5. Barra de ações fixa no pé: "Salvar", "Gerar o áudio (gasta ~N)", "Aprovar e gerar o vídeo".
- **Gerando:** barra de progresso por parte ("Parte 4 de 9: bloco #5 · 62%"), lista das partes com ✓, botão
  "Cancelar".
- **Pronto:** player do MP4 (16:9, largura total), miniaturas A e B lado a lado com "Baixar", 2 títulos e a descrição
  com capítulos em `<pre>` com "Copiar" (vira "COPIADO" por 2 s), "Baixar MP4", e a lista dos cortes (VH10) com status.
- **Celular (375 px):** tudo em 1 coluna, quadros de `ss` rolam na horizontal; **1440 px:** lateral com prévia fixa.
**Pronto quando:** o dono cria, edita, aprova e baixa um Resumo só pelo painel, em 1440 e 375 px.

### VH9 (M) Pacote do YouTube completo ✅ (2026-12-01; falta o dono conferir os capítulos no 1º envio)

Feito: `app/video/longo/youtube-texto.ts` reescrito: `capitulosYoutube` (segundos inteiros, 1º em 0:00, curto entra no
anterior, abertura curta engole o 2º, menos de 3 = sem capítulos e o painel avisa), `tituloYoutube` (acrescenta
" | Resumo da semana #N" se couber em 70, senão " #N"), `comUtm`, `creditosTrailers` (uma entrada por trailer com a
editora; `materiais.publishers` novo), `tagsYoutube` (jogos + `MARCA.video.longo.tags`, até 500 caracteres); hashtags em
`MARCA.video.longo.hashtags`; na Lista, um link só. `captions` ganhou `tags` e `capitulos`; `youtube.txt` traz as tags.
Miniaturas: arte do bloco nº 1 (`indiceNumeroUm`) escolhida no painel entre até 4 candidatas (`opcoesArte`: arte grande +
3 screenshots; sem Steam, as imagens da matéria) com prévia aproximada da A; `miniatura.arte` no roteiro; recorte 16:9 pela
parte mais chamativa (`sharp.strategy.attention`). Vídeo pronto: "Refazer miniaturas" troca arte/palavras e refaz só as 2
imagens (nome novo, 0 crédito). Teste: `scripts/video/testes/youtube-texto.teste.ts`.

Plano original:

`youtube-texto.ts` com a regra dos capítulos, créditos de cada trailer, links com UTM; miniaturas com a arte do #1
(escolha no painel entre 4 candidatas: `library_hero` e 3 screenshots) e edição do texto A/B.
**Pronto quando:** colar a descrição no YouTube Studio mostra os capítulos (o dono confere no 1º envio).

### VH10 (G) Cortes verticais (0 crédito) ✅ código (2026-12-01; falta o 1º longo real na VPS)

Feito: `app/video/longo/cortes.ts` (puro: `blocosDoCorte` = os `MARCA.video.longo.cortes` (3) primeiros do ranking,
`roteiroDoCorte` = gancho e cenas iguais aos do bloco, imagens em rodízio, cartões que o vertical tem dados para mostrar,
destaques, `fechamento` fixo `MARCA.video.longo.fechamentoCorte`; `chipDoCorte` "#3 DA SEMANA"/"#3 DA LISTA";
`serieDoCorte` = `corte-l<id>-<bloco>` (a Lista tem vários cortes da mesma matéria); `falasComId` e `faladosPorGrupo`).
**Voz 0 crédito:** o longo agora monta o texto falado POR BLOCO (gancho + cenas juntos, como o corte; antes o teto de 4
pausas era do vídeo inteiro e os blocos do fim falariam diferente) e grava o alinhamento (`<chave>.json`) ao lado do mp3
em `media/video/longos/voz/`; o job do corte usa esse cache (`PacoteWorker.cacheVoz`) e a voz/modelo gravados no longo
(`video_longos.voice_id/voice_model`). Teste: `scripts/video/testes/cortes.teste.ts` (texto falado e chave iguais).
`cortes.server.ts`: `criarCortes` no fim do `concluirLongo` (imagens da matéria + screenshots da Steam copiadas para
`video/uploads`; trailer do bloco via `trailerAutomatico(id, false, appid)` liga a tela dividida; `aprovar`), sem repetir;
`cortesDoLongo` para o painel. `Roteiro.fechamento` (opcional) vale em `fechamentoFinal` e sobrevive ao `validarRoteiro`.
Pacote do corte: chip no lugar da seção, trilha = clima do bloco. **Migration 025** (`social_posts.variante`, chave única
`(post_id, network, kind, variante)`): o TikTok enfileira cada corte com `variante = id do vídeo`; "Editar e refazer" tira
da fila só a linha daquele vídeo. Painel do longo pronto: card "Cortes verticais" (status, MP4, link) e "Criar os cortes"
(para longo feito antes ou se a criação falhou). Calendário de saída: VH12.

Plano original:

`cortes.server.ts`: ao concluir um longo, cria 3–4 `video_jobs` (`origin='auto'`, `longo_id`, `bloco`, `post_id` do
bloco) com roteiro vertical = `{ gancho: bloco.gancho, cenas: bloco.cenas (imagem = índice nas imagens do job),
layout: "dividido" se houver trailer }`, `fechamento = MARCA.video.longo.fechamentoCorte` ("Essa saiu no resumo da
semana. Vídeo completo no canal.") e chip de seção "#3 DA SEMANA". Os jobs nascem **aprovados** (o texto já foi
aprovado no longo) e geram em sequência à noite; a voz sai toda do cache (conferir `chars` = só o do fechamento na 1ª
vez, depois 0). Ordem de saída pelo calendário (VH12). Escolha dos blocos: #1, #2, #3 e, na semana B, o 4º.
**Pronto quando:** um Resumo pronto gera 3 cortes verticais com `chars = 0` (ou só o fechamento na 1ª vez) e eles
aparecem no `/admin/videos` e na fila do TikTok.

### VH11 (M) Artigo-lista horizontal ✅ código (2026-12-01; falta uma lista real na VPS)

Feito: `RoteiroLongo.lista` (`FormatoLista`: título do artigo, `ranking`, `ordem`, `maisForte`) e `BlocoLongo.materia` (o
item do artigo; não muda ao reordenar). Formato lido do artigo (`selecao.ts`): `formatoDaLista` (todos os intertítulos
numerados e em sequência = ranking; caindo = contagem regressiva), `itensParaOVideo` (na regressiva de 10 a 1 entram os
ÚLTIMOS 7, o nº 1 nunca sai). Regras em `roteiro-longo.ts`: `contagemRegressiva`, `mostraRanking` (capítulo com "#N",
cartão, chip do corte), `indiceDoAlvo` (o nº 1 ou o item mais forte: trailer do gancho/prévias, arte da miniatura, 1º corte),
`previaValida` (só antes do alvo), `textoDaPrevia` ("O #1 da semana" / "O #1 da lista" / "AINDA VEM: <item>"),
`limitesDoBloco` (Lista 60–90 palavras, aceita 50–100: ~4 min com 5–7 itens). Prompt do Gemini por formato (ranking 1..N
não tem prévia; lista comum devolve `mais_forte`). Vinheta "LISTA" + título do artigo; miniaturas: chip "TOP N" (ranking)
ou "LISTA" e, na B, o número de itens no lugar do "#1". Painel: formato no cabeçalho, "Item mais forte" (lista comum),
contador de palavras pela faixa da Lista e "★ sugestão" = `listaMaisLida()` (artigo-lista mais lido das 2 semanas, que o
VH12 usa no automático). Teste: `scripts/video/testes/lista.teste.ts`. Exemplo local: `fixtures/lista-exemplo.json`
(`teste-horizontal.ts --exemplo scripts/video/fixtures/lista-exemplo.json`).

Plano original:

Mesmo gerador com `tipo: "lista"`: contagem crescente ou decrescente conforme o artigo, vinheta "LISTA" + título do
artigo, ~4 min (5–7 itens de 30–35 s), sem prévia do #1 se a lista não for ranking (prévia vira "AINDA VEM: <item mais
forte>"). Fonte: um artigo de lista publicado (escolha do dono no painel na semana A, ou o artigo de lista mais lido
das 2 semanas).
**Pronto quando:** uma lista real gera o MP4 e 3 cortes.

### VH12 (M) Calendário automático ✅ código (2026-12-01; 1º sábado real: 05/12)

Feito: `MARCA.video.longo.calendario` (DO SITE: `ligado`, `semanasA` "pares", dias/horas do Resumo e da Lista, `cortes`:
dias depois da publicação `resumoA [1,2,3]`, `resumoB [1,2,3,5]`, `lista [0,1,2]`, hora 12). `app/video/longo/calendario.ts`
(puro, relógio injetado): `tarefasDoCalendario` (criar_resumo sáb ≥ 3h, criar_lista qua ≥ 3h quando a quinta seguinte é
semana A, prazo_resumo dom ≥ 9h), `ehSemanaA` (paridade da semana pelo domingo), `diaDePublicacao` (próximo domingo/quinta),
`quantosCortes` (3, ou 4 no Resumo da semana B), `agendaDosCortes` (dia que já passou vira hoje, um por dia),
`semanaPlanejada`. `calendario.server.ts` `rodarCalendarioLongo` no `rodarVideoDoDia` (a cada coleta; repetição barrada no
banco: Resumo do mesmo período, Lista nos últimos 6 dias, artigo já usado em Lista nos últimos 90 dias). Pergunta 3 com a
recomendação: sem aprovação até domingo 9h o rascunho ganha o aviso "Passou do prazo" e nada sai (ainda dá para aprovar à
mão). **Desvio:** o longo aprovado monta logo (não espera a madrugada): a VPS fica livre quase o dia todo e o vertical espera
a vez. **Migration 026** (`video_jobs.publish_at`): cada corte nasce com a data do calendário; no TikTok entra com
`next_try_at` = "não antes de" (o `tickTikTok` agora respeita isso em linha pendente), prioridade 50 e validade de 3 dias a
partir da data (a validade do modelo N mataria o corte de notícia de 8 dias). Painel: aviso do próximo rascunho automático,
selos AUTOMÁTICO/PRAZO e "TikTok a partir de seg 07/12 12h" em cada corte. Teste: `scripts/video/testes/calendario.teste.ts`
(semana A e B iguais à tabela da Decisão 10).

Plano original:

`MARCA.video.longo.calendario` (DO SITE): `{ resumo: { criarDia: 6, criarHora: 3, publicarDia: 0, publicarHora: 11 },
lista: { semanas: "pares", criarDia: 3, criarHora: 3, publicarDia: 4, publicarHora: 11 }, cortes: [...tabela da
Decisão 10] }`. No fim da coleta: sábado 3h cria o Resumo (seleção + Gemini) e avisa no painel; o dono revisa até
sábado 22h; ao aprovar, gera de madrugada; sem aprovação até domingo 9h, ver pergunta 3. Cortes entram nas filas
(Reels e TikTok) com data prevista do calendário; o YouTube Shorts segue manual até o VH14.
**Pronto quando:** simulação com relógio falso (`agora` injetável, teste puro) monta a semana A e a B iguais à tabela.

### VH13 (M) Notícia quente sem aprovação ✅ código (2026-12-01; falta o teste com matéria real)

Feito: `MARCA.video.quente` (DO SITE: `ligado`, `visitas` 150, `horas` 3, `maxSemana` 2, `dias` [qui, sáb], `soSemanaB`,
janela 8h–22h) e a série `quente` (chip "NOTÍCIA QUENTE", trilha tensão). `app/video/longo/quente.ts` (puro):
`podeSairQuente` e `validarQuente` (todo número fora de 0–12 precisa estar no texto/dados da matéria; matéria rumor precisa
dizer que é rumor e não pode dizer "confirmou/é oficial" sem um "não" antes). `quente.server.ts`: `rodarNoticiaQuente` no
`rodarVideoDoDia` (notícias com 150+ visitas publicadas há até 3 h, sem vídeo, com appid; 1 por vez; limite da semana
domingo–sábado), `marcarNoticiaQuente` (botão "Notícia quente (sai sem revisão)" na edição da matéria: vale fora dos dias,
conta no limite), `aprovarQuente` (depois do 1º roteiro e do trailer: sem trailer ou reprovado na conferência fica `falhou`
com o motivo; senão aprova sozinho e, pronto, entra no TikTok na hora) e `tirarQuenteDoAr` (exclui, tira da fila do TikTok
o que não saiu e avisa se já saiu no TikTok/Instagram, que só o app apaga). Painel dos verticais: faixa "SAIU SEM REVISÃO"
com "Tirar do ar". Corrigido junto: os cortes (VH10) e as quentes não contam mais no "vídeos por dia" da escolha automática.
Teste: `scripts/video/testes/quente.teste.ts`.

Plano original:

Critério: notícia com ≥ X visitas nas primeiras 3 h (padrão 150, configurável) **ou** escolhida pelo dono com o botão
"Notícia quente"; precisa ter trailer (appid). Roteiro pelo Gemini, sem revisão: validação mais rígida (sem número que
não esteja nos fatos, sem "rumor" virando "confirmado") e aprovação automática; no máximo 2 por semana, só nos dias do
calendário (qui/sáb da semana B). Painel mostra "Saiu sem revisão" com botão "Tirar do ar" (descarta da fila se ainda
não saiu).
**Pronto quando:** teste com matéria real gera o vertical dividido sem clicar em aprovar e respeita o limite semanal.

### VH14 (G, opcional) Publicação no YouTube pela Data API ⏸ adiado pelo dono (2026-12-01)

Esforço G (OAuth do Google, cliente de upload retomável, painel de conta, textos legais), custo R$ 0. Limites: cota
padrão 10.000 unidades/dia; `videos.insert` custa ~1.600 (≈ 6 envios/dia, sobra), `thumbnails.set` 50. **Trava:** app
não verificado/auditado sobe vídeo **só como privado** (restrição do YouTube para projetos novos) até passar na
auditoria de conformidade da API (formulário + vídeo de demonstração, semanas). O "Testar e comparar" de miniaturas não
existe na API (continua manual no Studio). Recomendação: só depois de 4 Resumos subidos à mão (pergunta 8).
**Pronto quando:** (se feito) upload privado de teste com título, descrição, capítulos e miniatura.

### VH15 (M) Cópia para o animeprofile ⏸ adiado pelo dono (2026-12-01)

Ver "Como copiar para outro site". Pré-requisitos: conta ElevenLabs Starter própria, módulo de vídeo vertical já no
animeprofile, `fonteVideo: "nenhuma"` (visuais só com imagens em Ken Burns + cartões, ou vídeo enviado à mão), editorias
e calendário próprios.
**Pronto quando:** protótipo local do animeprofile (`teste-horizontal.ts` com as fixtures dele) gera o MP4 sem trailer.

---

## Tempo de geração e disco (estimativa; medir no VH0 e no 1º real)

- **Base medida (vertical, PC, 1 thread, 2026-11-26):** ~4,7 s de montagem por segundo de vídeo em 1080×1920 (mesma
  quantidade de pixels que 1920×1080).
- **Resumo de 5,5 min (330 s) na VPS (KVM 1, 1 vCPU, dividida com o criasite):** ~25–40 min no total (cortes de
  trailer ~5 min, partes ~20–30 min, áudio e junção ~1 min). Por isso: gerar de madrugada (domingo 3h, ou logo depois
  da aprovação no sábado à noite), uma parte por vez, retomável. `--rapido` (960×540) no PC: ~4× mais rápido, só para
  ajustar.
- **Protótipo de ~2,5 min no PC:** ~10–14 min (normal), ~3–4 min (`--rapido`).
- **Disco:** MP4 final 1080p30 (crf 20) ≈ 5–7 Mbps → **200–300 MB por Resumo**, ~150–200 MB por Lista; cortes
  verticais 20–40 MB cada. Por mês: ~1,5–2 GB (com 30 dias de retenção, como os verticais). Pico durante a geração:
  trailers da semana (7 × 30–120 MB) + 1 parte intermediária (~150 MB) ≈ **1 GB**; o cache de trailers dura 7 dias.
  Conferir o espaço livre na VPS (`df -h`) antes do VH7 e anotar aqui.

| Medição | Duração do vídeo | Tempo total | Por parte (média) | Observação |
|---|---|---|---|---|
| Protótipo PC, normal | | | | |
| Protótipo PC, `--rapido` | | | | |
| 1º Resumo real na VPS | | | | |

## Riscos e cuidados

- **Limite de 4 pausas antes de número por vídeo** (`montarFala`, `maxPausas = 4`): se a fala do horizontal for montada
  no conjunto, as pausas mudam de lugar e o texto falado do bloco fica diferente do corte → cache não bate → gasta
  crédito. Por isso cada bloco passa por `montarFala` sozinho, no formato do corte (VH0.8 passo 1). Teste: a chave
  (`chaveDaVoz`) das partes do bloco no horizontal é igual à do corte (acrescentar ao `horizontal.teste.ts` no VH10).
- **Contexto da ElevenLabs** (`antes`/`depois`) não entra na chave do cache: o corte reaproveita mesmo com vizinhos
  diferentes (é o comportamento desejado; a entonação já veio boa no horizontal).
- **Cache de voz** hoje dura 3 dias em `media/video/previa/`: os cortes saem até 6 dias depois. Guardar as partes dos
  longos por 14 dias (VH7), senão os cortes gastam crédito.
- **Content ID e direitos:** trailers oficiais costumam ser liberados para divulgação, mas o YouTube pode reivindicar
  (imagem ou música do trailer): a monetização daquele vídeo vai para o dono do trailer; raramente derruba. Sem áudio
  original por padrão; respiro só se o dono aceitar (pergunta 2). Créditos na descrição e no canto.
- **Política do YouTube de "conteúdo não autêntico" (produção em massa):** compilação de trailers com voz sintética
  pode não ser monetizada. Mitigar com opinião própria em cada bloco, dados próprios (cartões), estrutura editorial
  (ranking pelas visitas do site) e revisão humana do roteiro (o Resumo **não** sai sem aprovação).
- **API da Steam** não é documentada oficialmente e mudou o formato dos trailers em 2025 (streaming adaptativo): o
  parser aceita mp4/webm/HLS/DASH e falha para "sem trailer" (bloco só com imagens) em vez de derrubar o vídeo.
  Respeitar 1 pedido por vez e o cache (há limite de ~200 pedidos a cada 5 min).
- **Concat com `-c copy`** só funciona com parâmetros idênticos em todas as partes (um único construtor de argumentos;
  `-g 60 -keyint_min 60 -sc_threshold 0`). Plano B: juntar recodificando (como `comandoJuntarTopoRecodificando`).
- **Áudio por partes daria estalo na emenda:** por isso o áudio é global (uma mistura só no fim).
- **Um ffmpeg por vez** no servidor: o longo e o vertical usam o mesmo `GET_LOCK('video')`; o longo pode ocupar a VPS
  por 30–40 min (rodar de madrugada; o vertical espera).
- **`UNIQUE (post_id)` de `video_jobs`** muda na 024: auditar consultas por `post_id` (VH7) e o `DELETE` do TikTok em
  `reabrir()`.
- **`validarRoteiro`/formulários descartam campos desconhecidos** (lição do `video-tela-dividida.md`): o
  `validarRoteiroLongo` e o painel precisam conhecer todos os campos do `RoteiroLongo`.
- **React Router:** o painel só importa módulos puros; loaders/actions usam `routePath` (cliques internos pedem
  `.data`). `npm run build` antes de todo push.
- **Windows:** rodar os scripts a partir de `C:\` maiúsculo (lição do vitest); texto da voz do Windows por arquivo UTF-8.
- `scripts/video/fixtures/steam/` e `scripts/video/saida/` **fora do git** (o repositório é público; trailers de
  terceiros não podem ir para lá).

## Como verificar

**Protótipo (VH0):**
1. Testes puros: `horizontal.teste.ts`, `ass.teste.ts`, `efeitos.teste.ts`, `roteiro.teste.ts` terminam com "ok";
   `npm run typecheck`.
2. Vertical sem regressão: `teste-local.ts --perfil curto` e `--perfil curto --dividido` geram como antes (quadros de 1 s
   e 5 s iguais a olho).
3. `teste-horizontal.ts --voz windows --manter` gera `resumo.mp4`: `ffprobe` mostra 1920×1080, 30 fps, H.264 + AAC,
   duração = soma das partes (±1 quadro).
4. Conferir nos quadros e assistindo em tela cheia (1920 px de largura) e no celular (mandar o MP4 para o celular):
   - 0–8 s: trailer do #1 já rodando no quadro 0, flash, legenda embaixo, **sem logo e sem contador**;
   - vinheta com faixa verde crescendo, edição e datas legíveis;
   - cada bloco: número gigante entra com impacto, chip CONFIRMADO/RUMOR, título em até 2 linhas; contador `#3 DE 3`
     e logo depois de 1,6 s;
   - nenhum visual parado mais de 6 s (cronometrar 2 blocos); pelo menos 1 "dividido" com cartão; Ken Burns lento;
   - cartões não cobrem a legenda nem o contador; legenda sempre visível com a palavra da vez em verde e números em
     âmbar;
   - prévia depois do #3 com flashes tratados e "AINDA VEM / O #1 DA SEMANA";
   - trilha muda de clima entre blocos, whoosh nas trocas, tique nos cartões; a voz está sempre acima da música;
   - trilho dos capítulos avança e as fendas batem com as trocas de bloco;
   - tela final de 12 s com as zonas livres à direita;
   - `miniatura-a.jpg`/`-b.jpg` legíveis reduzidas a 320 px; `youtube.txt` com capítulos começando em 0:00.
5. `--parte 3` refaz só o bloco #2 e o MP4 final continua com a mesma duração.

**Depois:** VH7 na VPS (retomar no meio), VH8 em 1440 e 375 px, VH10 (`chars = 0` nos cortes), VH12 (teste do
calendário), 1º Resumo real subido no YouTube (capítulos aparecem, miniaturas no "Testar e comparar").

## Como copiar para outro site (animeprofile; vibecoin e criasite não terão vídeos)

1. Copiar o NÚCLEO novo: `app/video/longo/` (menos `site.server.ts`), `scripts/video/horizontal.ts`,
   `teste-horizontal.ts`, `voz-windows.ts`, `baixar-steam.ts` (só se a fonte for Steam), `quadros-h.*`,
   `app/video/fontes/`, as mudanças em `ass.ts`, `efeitos.ts`, `cartoes.tsx`, `config.ts`, testes.
2. Em `app/marca.ts` do site: bloco `video.longo` — `fonteVideo` (`"nenhuma"` no animeprofile), nomes ("RESUMO DA
   SEMANA" ou outro), `fechamentoCorte`, textos da tela final, hashtags, UTM, calendário, editorias que entram.
3. Escrever `app/video/longo/site.server.ts` (seleção das matérias pelas tabelas do site).
4. Migration equivalente à 024 com a numeração do site.
5. Rodar o protótipo local com fixtures do site, depois o painel e o calendário.
6. Conta ElevenLabs própria (Starter) e voz própria.

## Perguntas ao dono (cada uma com recomendação; sem resposta, a execução segue a recomendação)

1. **Voz do protótipo:** voz do Windows (grátis, mais robótica, serve para julgar ritmo e visual) ou ElevenLabs de
   verdade (~2,3 mil créditos para 2,5 min)? **Recomendo** Windows primeiro e, se a receita for aprovada, 1 rodada com
   a ElevenLabs antes do 1º Resumo real.
2. **Respiro do áudio original do trailer (1–2 s entre falas):** aumenta a energia, mas aumenta a chance de
   reivindicação de Content ID (a monetização daquele vídeo vai para o dono do trailer). **Recomendo** ligado no
   protótipo para você ouvir e **desligado** em produção até termos 2–3 Resumos sem reivindicação.
3. **Aprovação do Resumo:** você revisa no sábado (roteiro pronto às 3h). Se não aprovar até domingo 9h: **recomendo**
   não publicar nada (o Resumo da semana não sai) em vez de sair sem revisão.
4. **Número da edição:** começar em #1 no primeiro Resumo publicado? **Recomendo** sim.
5. **Tela final:** 12 s (recomendado; o YouTube aceita 5–20 s) ou 20 s (mais tempo para o clique, vídeo mais longo)?
6. **Voz do horizontal:** a mesma voz de Notícias (recomendado; o canal fica com uma "cara" só) ou uma voz própria de
   apresentador?
7. **Horário de publicação no YouTube:** domingo 11h (recomendado) e quinta 11h para a Lista?
8. **YouTube automático (VH14):** **recomendo** deixar para depois de 4 Resumos subidos à mão, porque o upload pela API
   fica privado até a auditoria do Google.
9. **Cortes:** o corte abre com o chip "#3 DA SEMANA" na tela, sem falar o número (recomendado), ou prefere a fala
   "Número três" também no corte?
10. **Prévias:** 2 por Resumo (depois do 2º e do 4º bloco, recomendado) ou só 1?
11. **Notícia quente sem revisão (VH13):** limite de 2 por semana e critério de 150 visitas em 3 h. **Recomendo**
    começar com 1 por semana nas 2 primeiras semanas e só então subir para 2.


## Trailer em todos os blocos (2026-12-01)

O Resumo escolhe só matérias com trailer da Steam; as sem trailer entram apenas para completar `SELECAO.minBlocos` (4) blocos, para o vídeo ficar sempre parecido com o exemplo. O editor do longo mostra um aviso (não bloqueia) quando algum bloco está sem trailer, mais forte se forem mais da metade. Lista: os itens vêm do artigo, então o aviso é o recurso (ligar o jogo/appid). Teste: `scripts/video/testes/selecao.teste.ts`.

## Vídeo da própria matéria como trailer (2026-12-01)

Pedido do dono: item sem trailer na Steam usa o vídeo do YouTube que a **própria matéria** tem incorporado (bloco `video` do
corpo), em vez de ficar só com imagens. Decisão do dono: não precisa avisar o canal no editor, só informar que o vídeo vem da
matéria (selo **VÍDEO DA MATÉRIA**); a maioria é trailer.

Feito: `app/video/fontes/video-materia.ts` (puro: `youtubeIdDoCorpo`, `argsYtDlp`) e `video-materia.server.ts`
(`videoDaMateria(postId)`: yt-dlp do servidor, só os 90 s iniciais, até 720p e 120 MB, cache de 7 dias em
`MEDIA_DIR/video/fontes/yt-<id>/`, falha lembrada por 6 h, nunca lança erro; canal e título pelo oEmbed, sem chave).
`materiaisDoBloco` (fila-longo): sem trailer da Steam e no **Resumo**, tenta o vídeo da matéria (`materiais.origem = "materia"`,
crédito "Trailer: <canal>"). A seleção (`selecao.ts`) conta `temVideo` como trailer (mesma prioridade das com appid); o selo
aparece no Passo 1, na Ordem do vídeo e no card do item; a descrição do YouTube cita "Vídeos de divulgação incorporados nas
matérias (YouTube): jogo (canal)" separado dos da Steam. `MARCA.video.longo.videoDaMateria` (padrão ligado) desliga tudo.
Dockerfile instala o `yt-dlp` (se a instalação falhar o build segue e o recurso fica inerte).

Limites: (1) **Lista** não usa (o vídeo é do artigo inteiro, não de cada item); (2) os **vídeos curtos (cortes)** desses itens
continuam em tela cheia, sem o trailer em cima; (3) o YouTube pode bloquear o IP do servidor ("confirme que não é um robô"): se
acontecer, o item segue só com as imagens (log `[video] yt-dlp: ...`); o remédio é um `cookies.txt` do dono em `YTDLP_COOKIES`
(caminho no servidor); (4) **não testado com o yt-dlp real** (o ambiente de desenvolvimento não pôde baixar o binário): o 1º
teste é na VPS. Teste: `scripts/video/testes/video-materia.teste.ts`.

## Capa do YouTube redesenhada (2026-12-01)

Pedido do dono: mostrar a logo do site e o título só em 2 linhas, para uma capa mais bonita. Feito em `quadros-h.tsx`
(`MiniaturaA`/`MiniaturaB`): **logo do site** (ícone + "RESPAWNOU.") num selo escuro no alto à esquerda, o **tipo do vídeo**
(RESUMO #N, TOP N, LISTA) no alto à direita, o título em **no máximo 2 linhas** (`miniatura-linhas.ts`: quebra equilibrando o
comprimento; a palavra em verde segue a posição original; tamanho da letra pelo comprimento da linha mais longa), gradiente
mais largo e sombra embaixo para a leitura. A prévia da miniatura no editor segue a mesma quebra. Teste:
`scripts/video/testes/miniatura-linhas.teste.ts`. Quem já tem vídeo pronto refaz a capa em "Refazer as miniaturas" (0 crédito).

## Áudio do vídeo longo: estouro e música inaudível (2026-12-01)

Problema relatado pelo dono: o áudio "estourou do nada" e a música de fundo não dava para ouvir. Causa (medida com o áudio do teste
local): em `comandoAudioLongo` o `sidechaincompress` usava o ganho de compensação padrão do ffmpeg (2×) e limiar muito baixo, então
sob a voz a música ficava ~30 dB abaixo (inaudível) e, quando a voz parava (vinheta, pausas, trechos só de trailer), ela voltava ao
volume cheio (~−24 LUFS, 24 dB de salto), o "estouro"; os efeitos (impacto) entravam sem ajuste de volume.
Corrigido: voz −16 LUFS, música normalizada a **−24 LUFS** (baixa −30, alta −20,5) com abaixamento leve (limiar 0,1, razão 2, sem
ganho extra: ~5 dB sob a voz, salto de 9 dB), efeitos −6 dB, limitador −1 dB no fim. Medido no mesmo áudio: mistura −15 LUFS,
pico −4 dBFS. O vertical (`ffmpeg.ts`) não foi alterado.
**Música real (opcional):** `app/video/longo/faixas-musica.server.ts` usa arquivos de `assets/musica/` (repositório, ver o
`LEIAME.md` de lá) ou `MEDIA_DIR/video/musica/`, uma faixa por edição em rodízio e em loop; sem arquivos, continua a trilha
sintetizada. Só use músicas com licença de uso comercial no YouTube. Testes: `horizontal.teste.ts`.

## Excluir vídeo pronto (2026-12-01)

Pedido do dono: poder excluir um vídeo longo já pronto (ex.: o que saiu só com imagens). `excluirLongo(id)` (fila-longo): some da lista,
apaga a pasta de trabalho, o MP4 e as miniaturas e **exclui os vídeos curtos (cortes) que saíram dele**, tirando da fila do TikTok o que
ainda não saiu. O que já foi para o TikTok/Instagram ou estava marcado como publicado no YouTube só o dono apaga nos aplicativos: a tela
avisa depois de excluir. Botão "Excluir este vídeo" em "Outras ações" no Publicar (vídeo pronto), na fila e na falha da montagem; em
montagem em andamento é preciso cancelar antes.
