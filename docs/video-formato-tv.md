# Vídeo do YouTube no formato "programa de TV" (estilo TV)

Status: 🚧 **TV0–TV6 feitos (2026-12-10); parado no protótipo local para o dono assistir** (`scripts/video/saida/resumo-tv/resumo.mp4` e `resumo-tv-alto/resumo.mp4`). Decisões do dono: aceitou todas as recomendações das 9 perguntas. TV7 em diante só depois do retorno dele. Executar **TV0 → TV6 e parar**: o TV6 é um protótipo local (voz do Windows, 0 crédito)
para o dono assistir e ouvir **antes** de qualquer mudança no painel (mesma lógica do VH0). TV7 em diante só depois da
aprovação dele. Base obrigatória: `docs/referencies-video-format/ANALISE.md` (a referência), `docs/video-horizontal.md`
(o que existe: receita "clássica", VH0–VH13), `docs/modulo-video.md` (núcleo × do site). TV4 e TV5 rendem mais em
`/model opus` (visual e áudio); o resto pode ser Sonnet.

## Objetivo

Criar um 2º estilo para o vídeo horizontal do YouTube, o **estilo TV** ("programa de TV sobre games"): trailer em tela
cheia **com o som original**, que fica baixinho sob a voz do locutor e sobe para o volume cheio quando ele se cala, sem
música de fundo; abertura com o destaque, depois **todos os jogos de uma vez**, cartão-título e os jogos um por um com faixa
do nome e selos de data/plataforma. O estilo atual continua disponível como **"Clássico"**.

## Contexto

**Hoje (conferido no código em 2026-12-10):**
- `scripts/video/horizontal.ts`: `planoLongo` monta gancho (6 s+) → vinheta (4 s) → blocos (cartão "#N" 1,6 s + voz quase
  contínua, pausas de 0,15 s, visuais alternando trecho de trailer de 3,5 s e imagem Ken Burns de 4,5 s, teto de trailer de
  35% por bloco) → prévias → fechamento (mosaico) → tela final 12 s. `comandoCorteH` corta **sem áudio** (`-an`).
  `comandoAudioLongo` mistura voz (−16 LUFS), música (−24 LUFS, `sidechaincompress` leve), efeitos e o "respiro" opcional
  (1,2 s de áudio do trailer depois do número, `comandoRespiros`; **desligado em produção**, `fila-longo.server.ts` linha ~723).
- `app/video/longo/gerador-longo.server.ts` (`gerarLongo`): voz por fala com cache → plano → análise dos trailers
  (`analisarTrailer`, cache `<trailer>.analise.json`) → quadros → partes (ASS palavra por palavra, cartão do número, HUD com
  contador, trilho, cartões, palavras gigantes, tremida/soco/flash) → junção `-c copy` → áudio global → miniaturas → texto.
- Música: faixa real de `assets/musica` ou `MEDIA_DIR/video/musica` (`faixas-musica.server.ts`), senão trilha sintetizada por
  bloco. **O volume "baixa/média/alta" do painel (`cfg.musica`, `/admin/videos` → Configuração) só vale para o vertical**: o
  longo usa fixo `VIDEO.musica.media` (`gerador-longo.server.ts` linha ~361).
- Roteiro (`roteiro-longo.ts` + `roteiro-longo.server.ts`): tom "apresentador MUITO animado", piada por bloco, gancho que
  **não revela** o nº 1, prévias "AINDA VEM", rótulo falado "Número três.".
- Cortes verticais (`cortes.ts`): reaproveitam as falas `b{i}-gancho` e `b{i}-c{k}` do cache (0 crédito); o rótulo não entra.
- Trailers: Steam (HLS, `-map 0:a:0?`, já vêm **com áudio** quando o trailer tem) ou vídeo da matéria (yt-dlp), ambos
  cortados em **90 s** (`STEAM_FONTE.maxSegundos`, `VIDEO_MATERIA.segundos`).
- O site já tem o calendário do IGDB: tabela `games` com `release_date`, `platforms`, `hypes`, `steam_appid`, `trailer`
  (usada por `monthReleases` em `app/lib/robot/compilations.server.ts`).

**Por que muda:** o dono quer o clima da referência: o jogo "falando por si" (trailer com som), locutor calmo que conduz, sem
legenda gigante, contador, trilho, palavras gigantes e efeitos. Diferenças medidas na referência: ver a tabela
"Comparação direta" de `ANALISE.md`.

## Decisões deste plano (recomendações; valem até o dono dizer outra coisa)

1. **Estilo é uma escolha, não substituição.** `RoteiroLongo.estilo: "classico" | "tv"` (ausente = clássico). O código do
   clássico não muda. Novo ajuste `VideoConfig.estiloYoutube` (padrão **"classico" até o dono aprovar o TV6**; depois
   "tv"). O estilo é fixado no rascunho (o prompt do Gemini é diferente); trocar o estilo de um rascunho = "Gerar roteiro de novo".
2. **Áudio do estilo TV sem música de fundo e sem sidechain.** O ganho do trailer é uma **curva calculada** a partir dos
   tempos de voz que o plano já conhece (envelope), não um compressor adivinhando. Únicos sons extras: sting de abertura
   (impacto + whoosh já existentes), whoosh no cartão-título e "tique" baixo na entrada da faixa/selos.
3. **O volume de música do painel continua só para o vertical.** No estilo TV entra um ajuste novo do YouTube:
   **"Som do trailer sob a voz": mais baixo (−22 dB) / normal (−18 dB, padrão) / mais alto (−14 dB)** (`VideoConfig.trailerSobVoz`).
   No clássico nada muda (faixa real ou sintetizada, nível fixo "média").
4. **Ordem do Resumo no TV:** a mesma do clássico (menos lida → mais lida, o destaque por último, como a referência), mas
   **sem número na tela e sem "Número três." falado**. O gancho **fala do destaque abertamente** (como a referência; o
   "desfile" mostra todos os jogos logo depois, então segredo não faz sentido). Ver pergunta 2.
5. **Visual TV:** só trailer em tela cheia (corte seco), faixa do nome (4 s), selos de data e plataformas, marca discreta no
   canto (o "logo do canal" de TV). **Sem**: legenda queimada, contador, trilho, cartão "#N", cartões de dado, tela dividida,
   palavras gigantes, flash, tremida, soco de zoom, prévias "AINDA VEM". Imagens com Ken Burns só como plano B (bloco sem trailer).
6. **Legenda vira arquivo `.srt`** para subir no YouTube Studio (legenda fechada, o espectador liga se quiser), gerada do
   alinhamento que já existe. Sem legenda na imagem.
7. **Tipo novo "Lançamentos do mês"** (`tipo: "mes"`) é a **fase 2** (TV11), depois do estilo TV aprovado no Resumo: é o
   formato literal da referência e o site já tem o calendário do IGDB. Lista também ganha o estilo TV (mesmos blocos).
8. **Teto de trailer no TV** é por **proporção de voz**, configurável (`MARCA.video.longo.tv.fracaoVozMin`, padrão 0,6) e
   pausa máxima por trecho (`pausaMaxS`, padrão 10 s). Ver pergunta 1 (decisão do dono).

## Arquivos afetados

G = núcleo (copiar igual), E = do site.

| Arquivo | Tipo | O quê | Passo |
|---|---|---|---|
| `app/video/longo/roteiro-longo.ts` | G | `estilo`, `desfile`, `fechamentoFala`, `CenaLonga.pausa`, `BlocoLongo.somTrailer`, limites TV, `montarRoteiroLongo`/`validarRoteiroLongo` cientes do estilo | TV0, TV8 |
| `app/video/longo/cortes.ts` | G | `falasComId`: sem rótulo no TV, fala `desfile` e `fechamento` TV | TV0 |
| `app/video/longo/editor-longo.ts` | G | `aplicarFormulario` preserva e edita os campos novos; `falasDoLongo` | TV0, TV9 |
| `app/video/config.ts`, `config.server.ts` | G | `estiloYoutube`, `trailerSobVoz` (sem migration: JSON em `settings`) | TV0 |
| `app/marca.ts` | E | `video.longo.tv` (nomes do programa, despedida, tetos, níveis) | TV0 |
| `app/video/fontes/steam.ts`, `steam.server.ts` | G | Análise do trailer ganha `temAudio` e `lufs`; teto de 90 → 150 s | TV1 |
| `app/video/fontes/video-materia.ts` | G | `segundos` 90 → 150 | TV1 |
| `scripts/video/horizontal-tv.ts` (novo, puro) | G | `TV` (constantes), `planoTV`, `envelopeTrailer`, `expressaoGanho`, `comandoAudioTrecho`, `comandoTrilhaTrailer`, `comandoAudioTV`, `capitulosTV` | TV2, TV3 |
| `scripts/video/horizontal.ts` | G | `TipoParte` + `"sting" \| "desfile"`; `VisualPlano.ss?`; `CamadaPng` inalterada | TV2 |
| `app/video/render/quadros-h.tsx`, `quadros-h.server.ts` | G | `Sting`, `FaixaNome`, `SelosLancamento`, `TelaFinal` com `transparente`, `CartaoDia` (fase 2) | TV4, TV11 |
| `app/video/longo/gerador-longo.server.ts` | G | Ramo `estilo === "tv"` (`gerarLongoTV` no mesmo arquivo ou `gerador-tv.server.ts`) | TV5 |
| `app/video/longo/legenda-srt.ts` (novo, puro) | G | `.srt` a partir das palavras com tempo | TV5 |
| `scripts/video/fixtures/resumo-tv-exemplo.json` (novo) | G | Roteiro TV de exemplo (3 blocos) | TV6 |
| `scripts/video/teste-horizontal.ts` | G | `--estilo tv`, `--trailer-db <n>` | TV6 |
| `scripts/video/testes/horizontal-tv.teste.ts` (novo) | G | Testes puros do plano e do áudio | TV2, TV3 |
| `scripts/video/testes/roteiro-longo.teste.ts`, `cortes.teste.ts` | G | Casos TV | TV0, TV8 |
| `app/video/longo/roteiro-longo.server.ts` | G | `systemLongoTV`, esquema TV | TV8 |
| `app/video/longo/fila-longo.server.ts` | G | Passa `estilo`/`trailerSobVoz`; cria rascunho com o estilo da config | TV9 |
| `app/routes/admin/videos-youtube-video.tsx`, `videos-youtube-novo.tsx`, `videos.tsx` (Configuração) | G/E | Ajustes e campos novos | TV9 |
| `app/video/longo/site.server.ts`, `calendario.ts`, `calendario.server.ts` | E/G | Seleção e agenda do "Lançamentos do mês" | TV11 |
| `docs/video-horizontal.md`, `docs/modulo-video.md`, `docs/README.md`, `docs/decisoes.md` | — | Atualizados a cada passo | todos |

---

## Direção visual (estilo TV)

**Clima:** programa de TV sobre games, não telejornal acelerado. O trailer é o protagonista e ocupa a tela inteira; os
elementos da marca aparecem pouco, pequenos e **sólidos**, com a cara do Respawnou (verde ácido `#c8ff2e`, quase preto
`#060807`, Anton caixa alta, cantos retos). **Não copiar** nada da marca do canal de referência (hexágono, fita vermelha
inclinada, fundo vinho). Evitar: qualquer coisa piscando, texto grande sobre o trailer, dois elementos entrando juntos.

**Hierarquia:** (1) o trailer em movimento; (2) a faixa do nome nos primeiros 4 s de cada jogo e os selos quando o locutor
diz a data; (3) a marca no canto, discreta.

### Tokens (de `MARCA.cores`/`COR`, versão escura só)

| Token | Valor | Uso no TV |
|---|---|---|
| fundo | `#060807` | Sting, cartão-título, caixa do selo de data, sombra de texto |
| destaque | `#c8ff2e` | Barra da faixa do nome, chips de plataforma, borda do ícone, rótulo "LANÇAMENTO" |
| texto | `#eef3ea` | Data, crédito |
| sobreDestaque | `#060807` | Texto sobre o verde |
| apagado | `#8a9787` | — |
| Fontes | Anton (nome, data), JetBrains Mono 700 (rótulos, plataformas, crédito) | |
| Raios | **0** | |
| Sombras | Só `text-shadow: 0 2px 0 #060807` no crédito | |
| Margens | 64 px nas laterais; nada abaixo de y **1000** (controles do player) | |

### Geometria (constantes em `TV.geo`, `scripts/video/horizontal-tv.ts`)

| Elemento | Posição | Tamanho / estilo | Quando |
|---|---|---|---|
| Trailer | 0,0 | 1920×1080 cobrindo, tarjas cortadas (`tarjas` já existe) | sempre, menos sting/título |
| **Faixa do nome**: ícone | x 64, y 872 | 112×112, fundo `#060807`, borda 4 px `#c8ff2e`, ícone da marca 72 px centrado (`logoDataUri(96)`) | 0,3 s → 4,3 s de cada bloco |
| Faixa: barra | x 176, y 884 | altura 88, padding 0 32 0 28, fundo `#c8ff2e`, nome Anton **56** caixa alta `#060807` (46 se > 28 caracteres; corta em 40 com "…"); largura máx. 1100 | junto |
| Faixa: crédito | x 176, y 982 (topo) | JetBrains Mono 700 **20**, `#eef3ea`, sombra `0 2px 0 #060807`: "TRAILER: <PUBLISHER>" ou "VÍDEO: <CANAL>" | junto |
| **Selo de data** | direita x 1856, topo y 846 | altura 88, fundo `rgba(6,8,7,0.88)`, borda esquerda 8 px `#c8ff2e`, padding 0 24; dentro, em coluna: "LANÇAMENTO" Mono 700 18 `#c8ff2e` (espaçamento 3) sobre a data Anton **52** `#eef3ea` ("12 DEZ"; com o ano se ≠ ano corrente: "12 DEZ 2027") | da última cena ao fim do bloco − 0,3 s (mín. 4 s) |
| **Chips de plataforma** | alinhados à direita x 1856, topo y 944 | altura 56, padding 0 18, fundo `#c8ff2e`, texto Mono 700 **26** `#060807`, espaço 8 px; até 5 chips, o resto vira "+N" | junto com a data |
| Marca no canto | a de hoje (`pngHud(0,0,false)` = `hud-logo.png`) | sem mudança | gancho, desfile, blocos, fechamento |
| Sting | tela cheia | `FundoGrade` + "RESPAWNOU." Anton 200 centrado (`Marca`) | 0–1,0 s do vídeo |
| Cartão-título | a vinheta de hoje (`VinhetaTexto` + faixa verde crescendo) | Resumo: "RESUMO DA SEMANA" / "EDIÇÃO 12 · 6 A 12 DE DEZEMBRO"; Lista: "LISTA" / título; Mês: "LANÇAMENTOS DO MÊS" / "DEZEMBRO DE 2026" | 3,5 s depois do desfile |
| Tela final | `TelaFinal` com `transparente`: fundo `rgba(6,8,7,0.84)` no lugar do fundo opaco + grade | sobre o trailer do 1º bloco | 12 s |

Sem dado de data: só os chips. Sem data e sem plataforma: nenhum selo. Plataformas como vêm em `fatos.plataformas`.

### Animações (todas com `CamadaPng` existente: `x`/`y` por expressão, `fadeIn`/`fadeOut`, `ini`/`fim`)

- Faixa do nome: `ini 0.3, fim 4.3`, `x = '-80*pow(1-min(max((t-0.3)/0.35,0),1),3)'`, `fadeIn 0.2`, `fadeOut 0.3`. Som: tique (−12 dB).
- Selos: `x = '60*pow(1-min(max((t-INI)/0.35,0),1),3)'` (entra da direita), `fadeIn 0.2`, `fadeOut 0.3`. Som: tique.
- Sting: faixa verde crescendo (`faixaVinheta` do `comandoParte`) em 0,5 s; corte seco para o trailer em 1,0 s.
- Nada mais se mexe: sem câmera, sem flash (`camera`/`flashes` vazios no `comandoParte`).

---

## Linha do tempo do estilo TV (Resumo e Lista)

| # | Parte | Duração | Imagem | Voz | Áudio do trailer |
|---|---|---|---|---|---|
| 1 | `sting` | 1,0 s | Sting | gancho começa em **0,6 s** (continua na parte 2) | — (impacto em 0, whoosh em 0,85) |
| 2 | `gancho` | voz + 1,5 s | trailer do destaque, a partir de 45% do trailer, cortes secos naturais dele | `gancho` (fala sobre o destaque, termina numa pergunta) | sob a voz; sobe nos 1,5 s finais |
| 3 | `desfile` | voz + 0,8 s | **um trecho de cada jogo na ordem em que a fala os cita**; a troca acontece 0,2 s antes de a voz dizer o nome; cada trecho entre 1,2 e 4 s (se o nome não for achado no alinhamento, divide igual) | `desfile` (cita todos os jogos e fecha com uma frase curta) | sob a voz, corte seco em cada troca |
| 4 | `vinheta` (cartão-título) | 3,5 s | cartão-título | — | — (whoosh + impacto) |
| 5 | `bloco` ×N | ver abaixo | trailer contínuo | gancho + cenas | envelope |
| 6 | `fechamento` | voz + 1,0 s | trailers de todos os blocos, 3 s cada, na ordem | `fechamentoFala` + pergunta + "Comenta aqui embaixo." + despedida | sob a voz |
| 7 | `telaFinal` | 12 s | trailer do bloco 0 (a partir de 30%) + tela final transparente | — | cheio −6 dB, fade de 4 s no fim |

**Bloco (receita fixa):**
1. `abre`: só trailer, volume cheio, **2,0 s** (bloco do destaque: 3,0 s). Faixa do nome entra em 0,3 s.
2. Voz: `gancho` do bloco, depois cada cena; entre falas **0,35 s** (`TV.pausaFraseS`; o trailer continua baixo).
   Cena com `pausa: "curta"` → **2,0 s** de silêncio do locutor depois dela; `"longa"` → **4,5 s**.
3. Selos de data/plataforma a partir do início da **última cena** (a que diz data e plataformas).
4. `fecha`: só trailer, cheio, **5,0 s** (destaque: 9,0 s).
5. Teto: se `vozDoBloco / durBloco < TV.fracaoVozMin` (0,6), encolher na ordem `fecha` (até 2,5 s), pausas longas→curtas,
   `abre` (até 1,2 s). Nenhum trecho só de trailer passa de `TV.pausaMaxS` (10 s).
6. Imagem: **um** corte contínuo do trailer a partir de `ss0` = 1º ponto de corte ≥ 4 s (pula logos/classificação); se
   `trailerDur − ss0 < durBloco`, `ss0 = max(0, trailerDur − durBloco − 0,5)`; se ainda faltar, 2º corte a partir do 1º ponto
   ≥ 4 s (corte seco) até completar. Cada corte = um `VisualPlano` **com `ss` explícito** (o áudio usa o mesmo `ss`).
7. Bloco sem trailer: imagens Ken Burns como hoje (`comandoImagemH`), áudio = plano B (ver Áudio), `abre` 1,0 s, `fecha` 2,0 s,
   pausas → 0,6 s.

Capítulos (`capitulosTV`): "Abertura" em 0 (sting+gancho+desfile+título), um por bloco com `titulo_curto` **sem "#N"**,
"Fechamento"; mesma regra do YouTube (≥ 10 s, ≥ 3).

Duração esperada: Resumo de 7 blocos de ~75 palavras ≈ 6 min (o mesmo crédito de hoje + ~250 caracteres do desfile).

## Áudio do estilo TV (detalhe)

1. **Análise do trailer (uma vez, em cache):** `temAudio` (ffprobe/stderr tem `Audio:`) e `lufs` integrados
   (`-af ebur128=framelog=quiet` ou `loudnorm=print_format=json`, ler "I:"/`input_i`). Guardar em `<trailer>.analise.json`;
   análise antiga sem `lufs` mede só o áudio de novo.
2. **Ganho fixo por trailer:** `g = clamp(TV.cheioLufs − lufs, −12, +12)` dB, com `TV.cheioLufs = −18`. Trailer "sem som"
   = `!temAudio || lufs < −45`.
3. **Trechos:** para cada visual de trailer (gancho, desfile, blocos, fechamento, tela final), `comandoAudioTrecho({ arquivo,
   ss, dur, ganhoDb, iniGlobal })` → `-ss <ss> -t <dur> -i <arquivo> -vn`, `aresample=48000`, estéreo, `volume=<g>dB`,
   `afade` de **15 ms** nas duas pontas (sem estalo no corte seco), `adelay`. Todos somados num `trailer.wav` global (mesmo
   padrão `apad` + `amix` + `volume=n` do `comandoVozGlobal`). **Mesmo `-ss` antes do `-i` que o `comandoCorteH`** para a imagem
   e o som ficarem sincronizados (conferir no TV6 com um trailer que tenha batida visível).
4. **Envelope (puro, `envelopeTrailer`)**: a partir dos intervalos de voz globais do plano:
   - junta intervalos separados por menos de `TV.juntarS` = 1,2 s (o trailer não "bombeia" entre frases);
   - em cada intervalo [a, b]: desce de 1,0 para `baixo` entre `a − 0,55` e `a − 0,05`; sobe de `baixo` para 1,0 entre
     `b + 0,1` e `b + 0,7` (rampas de ~0,5–0,6 s, como a referência);
   - `baixo = 10^(trailerSobVoz/20)` (−18 dB → 0,126); fora das janelas, 1,0;
   - saída: pontos `{ t, g }` ordenados, sem dois pontos no mesmo t.
   `expressaoGanho(pontos)` → soma de pedaços lineares `between(t,t0,t1)*(g0+(g1-g0)*(t-t0)/(t1-t0))` (o último segmento com
   `gte`); aplicado com `volume='<expr>':eval=frame` no `trailer.wav`. **A expressão vai num arquivo de script**
   (`-filter_complex_script audio-tv.txt`) para não estourar o limite de linha de comando do Windows (32 K).
5. **Mistura final (`comandoAudioTV`)**: voz `loudnorm=I=-16:TP=-2:LRA=11` (como hoje) + `trailer.wav` com o envelope +
   efeitos a −6 dB (sting, whoosh, tique) → `amix` com compensação constante → `alimiter=limit=0.89:level=false` (−1 dBTP).
   **Sem `loudnorm` na mistura** (achataria a subida do trailer). Meta medida: mistura entre −17 e −14 LUFS, pico ≤ −1 dBTP.
6. **Plano B (trailer sem som ou com som ruim):** o "trailer.wav" daquele bloco vira a trilha sintetizada do clima do bloco
   (`comandoTrilhaParte`), normalizada em −24 LUFS, com o **mesmo envelope**. Override no editor, por bloco:
   `somTrailer: "normal" | "baixo" | "mudo"` (`baixo` = cheio −24 LUFS e sob a voz −26 dB, para trailer com diálogo que
   briga com o locutor; `mudo` = plano B).
7. Tela final: trailer a −6 dB do cheio, `afade=out` nos últimos 4 s.

---

## Passos

### TV0 (P) Tipos, config e marca (sem mudar comportamento)

- `roteiro-longo.ts`: `RoteiroLongo.estilo?: "classico" | "tv"`, `desfile?: { fala: string }`, `fechamentoFala?: string`;
  `CenaLonga.pausa?: "curta" | "longa"`; `BlocoLongo.somTrailer?: "normal" | "baixo" | "mudo"`.
  `ehTV = (r) => r.estilo === "tv"`.
- `cortes.ts` `falasComId`: no TV, **sem** `b{i}-rotulo`; depois do gancho, `{ id: "desfile" }`; fechamento =
  `${fechamentoFala} ${pergunta} ${fechamento} ${MARCA.video.longo.tv.despedida}` (passar a despedida por parâmetro para o
  arquivo continuar puro). Ids dos blocos (`b{i}-gancho`, `b{i}-c{k}`) **iguais** (cache dos cortes).
- `editor-longo.ts`: `aplicarFormulario` copia `estilo`, `desfile`, `fechamentoFala`, `pausa`, `somTrailer` (lição: campo
  desconhecido some); `falasDoLongo`/`caracteresDoLongo` contam o desfile e ignoram o rótulo no TV.
- `config.ts`/`config.server.ts`: `estiloYoutube: "classico" | "tv"` (padrão "classico"), `trailerSobVoz: -22 | -18 | -14`
  (padrão −18), lidos com validação como os outros campos.
- `marca.ts` `video.longo.tv`: `{ nomes: { resumo: "Resumo da semana", lista: "Lista", mes: "Lançamentos do mês" },
  despedida: "Obrigado por assistir e até o próximo vídeo.", fracaoVozMin: 0.6, pausaMaxS: 10 }`.

**Pronto quando:** `npm run typecheck` passa; `roteiro-longo.teste.ts`, `cortes.teste.ts`, `editor-longo.teste.ts` passam
sem mudança de resultado para roteiros sem `estilo`; caso novo em `cortes.teste.ts`: roteiro TV dá as **mesmas chaves** de voz
dos blocos que o mesmo roteiro clássico.

### TV1 (P) Áudio dos trailers: análise e fontes mais longas

- `steam.server.ts` `analisarTrailer`: acrescenta `temAudio` e `lufs` (`comandoLoudness(arquivo)` + `lerLoudness(stderr)`
  puros em `steam.ts`); análise sem `lufs` mede só isso de novo e regrava.
- `STEAM_FONTE.maxSegundos` 90 → **150**; `VIDEO_MATERIA.segundos` 90 → **150** (blocos do TV passam de 45 s; o cache de
  7 dias segue). `baixar-steam.ts`: `-t 150`.

**Pronto quando:** teste puro de `lerLoudness` com 2 saídas reais do ffmpeg coladas (com e sem áudio) em
`steam-fonte.teste.ts`; rodar `analisarTrailer` num trailer de `fixtures/steam/` imprime `lufs` plausível (−30 a −10).

### TV2 (M) Plano da linha do tempo TV (puro)

`scripts/video/horizontal-tv.ts`: `TV = { stingS: 1.0, vozNoStingS: 0.6, ganchoSobraS: 1.5, desfileSobraS: 0.8,
desfileMinS: 1.2, desfileMaxS: 4, tituloS: 3.5, abreS: 2, abreDestaqueS: 3, fechaS: 5, fechaDestaqueS: 9, pausaFraseS: 0.35,
pausaCurtaS: 2, pausaLongaS: 4.5, pularInicioS: 4, faixaIni: 0.3, faixaS: 4, fechamentoClipeS: 3, telaFinalS: 12,
juntarS: 1.2, cheioLufs: -18, planoBLufs: -24, geo: {...tabela} }`.
`planoTV(r, d: DuracoesVoz & { desfile: number; nomesDesfile: number[] }, trailers: { dur: number; pts: number[]; temAudio:
boolean; lufs: number | null }[], o: { fracaoVozMin, pausaMaxS })` → `PlanoLongo` com as partes da tabela, `ss` em todo visual
de trailer, e um campo novo por parte `janelas?: { faixa?: [ini, fim]; selos?: [ini, fim] }`. `nomesDesfile` = instante (relativo
à fala do desfile) em que cada nome é dito (o gerador acha no alinhamento; −1 = não achou). Destaque = `indiceDoAlvo(r)`.
`capitulosTV(r, plano)`.

**Pronto quando:** `scripts/video/testes/horizontal-tv.teste.ts` termina com "ok" cobrindo: (a) soma das partes = total
(±1 quadro); (b) ordem sting → gancho → desfile → vinheta → blocos → fechamento → telaFinal, **sem prévia**; (c) desfile com
um visual por bloco, na ordem, cada um entre 1,2 e 4 s; (d) todo bloco começa com ≥ 1,2 s sem voz e termina com ≥ 2,5 s sem
voz; (e) nenhum trecho sem voz > `pausaMaxS`; (f) voz/bloco ≥ `fracaoVozMin` quando o encolhimento basta; (g) todo visual
de trailer tem `ss + dur ≤ trailerDur`; (h) bloco sem trailer vira imagens; (i) `capitulosTV` sem "#".

### TV3 (M) Envelope e comandos de áudio (puro)

Em `horizontal-tv.ts`: `intervalosDeVoz(plano)`, `envelopeTrailer(intervalos, total, baixoDb)`, `expressaoGanho(pontos)`,
`comandoAudioTrecho`, `comandoTrilhaTrailer` (plano B), `comandoAudioTV({ voz, trailer, efeitos, scriptPath, total, saida })`
(devolve args + o texto do script do filtro). Detalhes na seção "Áudio".

**Pronto quando:** testes: (a) intervalos a 0,8 s de distância viram um só; (b) ganho = 1 longe da voz, = `baixo` no meio da
fala, rampas de 0,5–0,6 s; (c) avaliar a expressão em JS (substituir `between`/`t`) nos instantes de (b) bate com os pontos
(±0,01); (d) `comandoAudioTrecho` e `comandoCorteH` do mesmo visual têm o mesmo `-ss`; (e) `comandoAudioTV` não contém
`loudnorm` depois do `amix` nem `sidechaincompress`.

### TV4 (M, visual) Quadros novos

`quadros-h.tsx`: `Sting()`, `FaixaNome({ nome, credito, icone })`, `SelosLancamento({ data, ano?, plataformas })` (data "12/12"
→ "12 DEZ"; função pura `dataCurta` exportada e testada), `TelaFinal` com prop `transparente`. `quadros-h.server.ts`:
`pngSting`, `pngFaixaNome`, `pngSelos` (null sem dado), `pngTelaFinal(..., { transparente })`. Medidas e cores **exatamente**
da "Geometria". Script `scripts/video/testes/quadros-tv-render.ts [pasta]` grava os PNGs com 3 casos: nome curto
("HADES II"), nome longo ("WORLD OF WARCRAFT: FOREVER EDITION"), selos com 1 e com 5 plataformas, sem data.

**Pronto quando:** os PNGs batem com a tabela (conferir sobre um quadro de trailer: compor com `sharp` em
`quadros-tv-composto.png`); a 640 px de largura (celular) o nome e a data continuam legíveis; nada abaixo de y 1000.

### TV5 (G) Gerador do estilo TV

Em `gerador-longo.server.ts`, logo depois da voz: `if (r.estilo === "tv") return gerarLongoTV(...)` (função nova no mesmo
arquivo ou em `gerador-tv.server.ts`, reaproveitando voz, `analisarTrailer`, `comandoCorteH` com `soco: false`,
`comandoImagemH`, `comandoParte`, `comandoJuntarH`, `comandoMux`, miniaturas e `textoYoutube` com `capitulosTV`):
1. Voz (igual; o desfile é mais uma fala). Instantes dos nomes no desfile pelo alinhamento (ElevenLabs) ou
   `alinhamentoEscalado` (Windows/falsa), procurando a 1ª palavra ≥ 4 letras do `jogo` (sem acento).
2. `planoTV`; quadros (`pngSting`, `vinheta-texto.png` com os nomes de `MARCA.video.longo.tv.nomes`, `pngFaixaNome` por bloco,
   `pngSelos` por bloco, `hud-logo.png`, tela final transparente).
3. Partes: `comandoParte` **sem** `ass`, `camera`, `flashes`, `trilho`, `previa`; camadas: marca (gancho, desfile, blocos,
   fechamento), faixa e selos nas janelas do plano; `faixaVinheta` no sting e na vinheta. Retomar por `parteK.ok` (igual).
4. Áudio: trechos → `trailer.wav`; plano B por bloco; efeitos (impacto 0 e whoosh 0,85 do sting; whoosh+impacto do
   título; tique da faixa e dos selos a −12 dB); `comandoAudioTV` com `trailerSobVoz` do pacote (`PacoteLongo.trailerSobVoz`,
   padrão −18); `comandoMux`.
5. `legenda-srt.ts` (puro): `srtDasPalavras(palavras, { maxCaracteres: 42, maxS: 4 })` → `legendas.srt` na pasta (no
   servidor, copiado junto com o MP4 em `concluirLongo`, TV9).
6. Log: `% de trailer na tela`, `% do tempo com voz`, LUFS de cada trailer, blocos em plano B.

**Pronto quando:** typecheck; o clássico gera **igual** (rodar `teste-horizontal.ts` sem `--estilo` e comparar duração e
quadros de conferência com a versão anterior).

### TV6 (M) Protótipo local para o dono — PRIMEIRA ENTREGA (parar aqui)

- `scripts/video/fixtures/resumo-tv-exemplo.json`: os 3 jogos do `resumo-exemplo.json` (appids 4767480, 1174180, 1030300),
  reescritos no tom TV (ver TV8): gancho sobre o destaque terminando em pergunta, desfile citando os 3, blocos de 60–90
  palavras com a última cena dizendo data + plataformas, 1 `pausa: "curta"` e no máximo 1 `"longa"` por bloco,
  `fechamentoFala`, `estilo: "tv"`. Fatos só das matérias.
- `teste-horizontal.ts`: `--estilo tv` (usa o fixture acima por padrão), `--trailer-db -22|-18|-14`; imprime % de trailer,
  % com voz, LUFS da mistura (rodar `ebur128` no `audio.wav` e mostrar I e pico).
- Rodar (PowerShell, da raiz, `C:` maiúsculo):
  ```
  $env:VIDEO_TESTE=1; npx tsx --tsconfig tsconfig.json scripts/video/baixar-steam.ts 4767480 1174180 1030300
  $env:VIDEO_TESTE=1; npx tsx --tsconfig tsconfig.json scripts/video/teste-horizontal.ts --estilo tv --saida scripts/video/saida/resumo-tv
  ```
  (baixar de novo: os trailers antigos foram cortados em 90 s e podem não ter áudio guardado.)
- Gerar também `--trailer-db -14` em `scripts/video/saida/resumo-tv-alto` para o dono comparar o nível.

**Pronto quando:** `resumo.mp4` 1920×1080/30 com AAC; as checagens de "Como verificar → Protótipo" passam; o executor anota
tempo de montagem, LUFS e % de trailer na tabela "Medições" abaixo, manda ao dono os 2 caminhos e **para**. Commit + push
(fixtures/steam e saida fora do git).

### TV7 (P–M) Ajustes depois que o dono ouvir

Anotar o retorno numa seção "Retorno do dono (data)" aqui. Ajustar só constantes (`TV`, `trailerSobVoz`) e quadros sempre que
possível; regenerar. Se ele quiser ouvir com a voz real: 1 rodada `--voz eleven` só com o OK dele (~2 mil créditos).
**Pronto quando:** o dono aprova (registrar em `decisoes.md`); trocar o padrão de `estiloYoutube` para "tv".

### TV8 (M) Roteiro do Gemini no estilo TV

`roteiro-longo.server.ts`: `systemLongoTV(tipo, lista)` (o clássico fica intacto) e `SCHEMA_LONGO_TV` (= o atual + `desfile`
STRING, `fechamento_fala` STRING, `cenas[].pausa` enum `["nenhuma","curta","longa"]`; sem `previas`, `destaques`, `visual`,
`cartao`, `clima` obrigatório). `gerarRoteiroLongo(p, { estilo })`. Regras do prompt TV:
- **Tom:** apresentador de programa de TV sobre games: calmo, seguro, simpático, sem pressa. Frases de 8 a 16 palavras
  (2 a 4 s faladas), **no máximo 1 exclamação por bloco**, sem piada obrigatória (no máximo um comentário leve por bloco), sem
  gíria. Mantém as PROIBIDAS de hoje (saudação, "neste vídeo", etc.).
- **gancho:** até 50 palavras, fala do destaque pelo nome (o que é e por que todo mundo espera) e termina numa pergunta
  que leva aos outros jogos (ex.: "Mas será que alguém teve coragem de lançar na mesma semana?").
- **desfile:** até 45 palavras, cita **todos** os jogos dos blocos **na ordem de exibição**, com o nome exatamente como em
  "JOGO", e fecha com uma frase curta de transição.
- **bloco:** `gancho` = frase de contexto que abre ("Para quem gosta de estratégia, a novidade da semana é…"); cenas = o fato
  / sinopse, o que muda ou por que importa, detalhe opcional; **a última cena fecha com data e plataformas numa frase só**
  ("…chega em 12 de dezembro para PS5, Xbox Series e PC.") quando DADOS tiver; sem data, diz o que se sabe ("ainda sem data
  marcada"). Soma de palavras 60–100 (aceito 40–120).
- **pausa:** "curta" depois de uma frase que pede o trailer respirar (novidade visual, revelação); "longa" no máximo 1 por
  bloco; nunca na última cena (o fim do bloco já tem pausa); na dúvida, "nenhuma".
- **fechamento_fala:** 1 ou 2 frases de resumo (até 30 palavras); `pergunta` igual a hoje; o resto é fixo.
`montarRoteiroLongo`: no TV ignora prévias/destaques/visual/cartões, grava `estilo`, `desfile`, `fechamentoFala`, `pausa`
("nenhuma" = ausente), `rotulo` continua gerado (não é falado). `validarRoteiroLongo` no TV: sem a regra "não revelar o nº 1";
desfile obrigatório e com todos os nomes na ordem (pedaço ≥ 4 letras do `jogo` ou do `titulo_curto`); no máximo 1 pausa longa
por bloco; nenhuma frase com mais de 24 palavras. Aviso **não bloqueante** (`avisosTV`, aparece no "Falta corrigir"): última
cena sem a data quando `fatos.lancamento` existe.
`teste-horizontal.ts --gemini --estilo tv --so-roteiro` imprime o roteiro.

**Pronto quando:** `roteiro-longo.teste.ts` com casos TV (resposta boa passa; desfile fora de ordem reprova; pausa longa dupla
reprova; o clássico continua igual); 1 rodada real com a chave do dono (opcional, pendência dele).

### TV9 (M) Painel e fila

- Configuração (`/admin/videos` → Configuração, seção do YouTube): "Estilo do vídeo do YouTube" (Programa de TV / Clássico) e
  "Som do trailer sob a voz" (Mais baixo / Normal / Mais alto) com uma linha de ajuda: "Só no estilo TV. O volume da música
  acima vale para os vídeos curtos."
- `fila-longo.server.ts`: o rascunho nasce com `estilo` da config (Resumo, Lista e calendário automático); montagem passa
  `trailerSobVoz` e `respiro: false`; o hash da montagem já inclui o roteiro (estilo e pausas entram sozinhos); trocar o nível
  do trailer refaz só o áudio (incluir `trailerSobVoz` no hash do áudio, não no das partes, se o código permitir; senão no hash geral).
- `concluirLongo`: copia `legendas.srt` para `/media` e mostra "Baixar legendas (.srt)" no passo Publicar, com a instrução
  "YouTube Studio → Legendas → Enviar arquivo → Com tempo".
- Editor (`videos-youtube-video.tsx`): selo do estilo no cabeçalho; no TV, campo "Todos os jogos de uma vez" (desfile),
  "Resumo do fim" (fechamentoFala), por cena um select "Depois desta fala: sem pausa / pausa curta (2 s) / pausa longa (4,5 s)",
  por bloco "Som do trailer: normal / baixo / mudo"; esconde prévias, destaques e cartões. "Gerar roteiro de novo" em outro estilo.
- Agenda/checklist do Publicar: item "Enviar as legendas (.srt)".

**Pronto quando:** typecheck, `painel-longo.teste.ts`/`editor-longo.teste.ts` passam, `npm run build` passa; no navegador
(1440 e 375 px) o editor de um rascunho TV mostra os campos novos e salva sem perder nada.

### TV10 (dono) Primeiro Resumo TV real na VPS

Deploy → rascunho do sábado no estilo TV → revisar → montar → subir como **não listado** → esperar a etapa "Verificações"
do YouTube Studio (direitos autorais) → só então público. Anotar aqui: tempo de montagem, reivindicações (quais trailers,
se é imagem ou música), retenção do 1º dia. Se houver reivindicação de música num trailer: "Som do trailer: baixo" ou "mudo"
naquele bloco e montar de novo (o áudio é refeito; as partes de imagem ficam).
**Pronto quando:** 1 Resumo TV público ou o motivo de não ter ido anotado.

### TV11 (G, fase 2) Tipo "Lançamentos do mês"

Só depois do TV10. `RoteiroLongo.tipo` + `"mes"`; `BlocoLongo.dia?: string` (AAAA-MM-DD), `mencao?: boolean`.
- Seleção (`site.server.ts`, `lancamentosDoMes(ano, mes)`): `games` com `release_date` no mês, `steam_appid` (trailer) e
  `hypes` desc; **5 destaques** (os de mais `hypes` com trailer) + **até 8 menções** (próximos com trailer); ordem por data, e o
  maior `hypes` por último entre os destaques do mesmo dia; fatos = data + plataformas + gênero + estúdio.
- Linha do tempo: destaques como bloco TV; menções = bloco curto (1–2 frases, 15–30 palavras; `abre` 1,5 s, `fecha` até 10 s);
  cartão **"DIA N"** (1,5 s, `CartaoDia`: `FundoGrade`, "DEZEMBRO" Mono 700 30 `#c8ff2e`, "DIA 12" Anton 260 `#eef3ea`
  centrado, faixa verde crescendo; som whoosh) quando o dia muda; selo de data já existe (sem selo "DIA" pequeno).
- Roteiro: prompt com os jogos e as datas; gancho sobre o mais esperado; desfile só com os 5 destaques.
- Agenda: rascunho no dia 26 às 3h, publicação no dia 1º (ver pergunta 4); orçamento ~4–4,5 mil créditos.
**Pronto quando:** teste puro da seleção (relógio injetado) e um protótipo local com 3 destaques + 3 menções.

### TV12 (P) Docs e módulo

`docs/video-horizontal.md` (seção "Estilo TV" apontando para este arquivo), `docs/modulo-video.md` (arquivos novos no núcleo,
`MARCA.video.longo.tv` no site), `decisoes.md`, `README.md`.

---

## Impacto nos cortes verticais e no que já existe

- **Cortes verticais:** continuam iguais e com **0 crédito**: as falas dos blocos têm os mesmos ids e o mesmo texto falado
  (o desfile e o fechamento não vão para o corte; o rótulo nunca foi). O texto TV é mais calmo e termina com data +
  plataformas, o que funciona no vertical. O vertical segue com música e legenda (é outro produto).
- **Clássico:** intacto e selecionável (config + "Gerar roteiro de novo"). As faixas de `assets/musica` só valem nele.
- **Respiro (`comandoRespiros`)**: fica só no clássico.
- **Notícia quente / verticais diários:** nada muda.

## Riscos e cuidados

- **Direitos (o maior):** com som do trailer, o vídeo passa de ~40% para ~80–85% de trailer e o **áudio** (música licenciada
  dos trailers) é o que mais gera reivindicação de Content ID. Reivindicação ≠ strike: a monetização daquele vídeo vai para o
  dono do conteúdo. "Conteúdo reutilizado" (YPP) é por canal: mitigar com narração cobrindo ≥ 60% de cada bloco, estrutura
  editorial própria, faixa/selos/marca próprios, créditos e revisão humana. Pergunta 1.
- **Sincronia imagem × som:** o corte da imagem e o trecho de áudio usam o mesmo `-ss` antes do `-i`; conferir de ouvido
  num trailer com batida/explosão visível (TV6). Se escorregar, cortar o áudio com `-ss` depois do `-i` (busca exata).
- **Clique no corte seco:** `afade` de 15 ms em cada trecho.
- **`loudnorm` na mistura achata a subida do trailer:** não usar; só no trilho da voz. `alimiter` no fim.
- **Linha de comando no Windows:** expressão de ganho longa → `-filter_complex_script`.
- **Trailer com narração/diálogo** briga com o locutor mesmo a −18 dB: override `somTrailer: "baixo"` no bloco.
- **Trailer curto (< bloco):** 2º corte; se o trailer inteiro for menor que 20 s, o bloco completa com imagens (plano B de imagem).
- **Disco/tempo:** trailers de 150 s ocupam ~1,7× mais (cache de 7 dias); a montagem TV deve ser **mais rápida** que a
  clássica (menos camadas, sem ASS, sem câmera), mas o vídeo fica ~10% mais longo: medir no TV6 e no TV10.
- **Campos novos somem** se `aplicarFormulario`/validação não os conhecerem (lição do `video-tela-dividida.md`).
- **React Router:** o painel importa só módulos puros; loaders/actions com `routePath`. `npm run build` antes do push.
- **Windows:** rodar da raiz com `C:\` maiúsculo; testes com `npx tsx --tsconfig tsconfig.json scripts/video/testes/<x>.teste.ts`.
- `scripts/video/fixtures/steam/` e `scripts/video/saida/` fora do git (repositório público).
- Sem migration (config em `settings` JSON; roteiro em `video_longos.script` JSON).

## Como verificar

**Testes puros:** `horizontal-tv.teste.ts`, `horizontal.teste.ts`, `roteiro-longo.teste.ts`, `cortes.teste.ts`,
`editor-longo.teste.ts`, `steam-fonte.teste.ts` (parte pura), `lista.teste.ts` terminam com "ok"; `npm run typecheck`.

**Protótipo (TV6), assistindo em tela cheia e com fone:**
1. `ffprobe`: 1920×1080, 30 fps, H.264 + AAC estéreo; duração = soma das partes.
2. Abertura: sting de 1 s com a voz já começando; trailer do destaque com o som baixo sob a voz; ao fim da fala o som sobe.
3. Desfile: um trecho de cada jogo trocando **quando o nome é dito**, com corte seco também no som.
4. Cartão-título com faixa verde; sem voz.
5. Cada bloco: **1–3 s de trailer com som cheio antes de o locutor falar**; faixa do nome nos primeiros 4 s (verde,
   cantos retos, crédito embaixo); selos quando ele diz a data; **pausa curta audível** (o som sobe e desce sem "bombear");
   **4–10 s de trailer cheio no fim**; troca de jogo com corte seco de imagem e som.
6. Sem legenda na tela, sem contador, sem trilho, sem "#N", sem palavras gigantes, sem flash/tremida.
7. Medidas: mistura entre −17 e −14 LUFS, pico ≤ −1 dBTP; voz sempre inteligível sobre o trailer baixo; nenhum estalo nas trocas.
8. Comparar `resumo-tv` (−18) com `resumo-tv-alto` (−14).
9. `legendas.srt` abre no VLC junto do vídeo e acompanha a fala.
10. Quadros: extrair em 1,5 s de cada bloco (faixa) e 1 s depois do início da última cena (selos); conferir com a "Geometria"
    a 1920 px e reduzido a 640 px.

**Medições (preencher):**

| Medição | Duração | Montagem | % trailer | % com voz | LUFS / pico |
|---|---|---|---|---|---|
| Protótipo PC, −18 dB | 3:27,8 (207,8 s) | 456 s (7 min 36 s) com a análise dos trailers; ~6 min 40 s sem ela | 98% (203 s) | 73% | −17,1 LUFS / pico −4,0 dBFS |
| Protótipo PC, −14 dB | 3:27,8 | 47 s (só voz e áudio; partes reaproveitadas) | 98% | 73% | −17,0 LUFS / pico −3,8 dBFS |
| 1º Resumo TV na VPS | | | | | |

## Perguntas ao dono (cada uma com recomendação; sem resposta, segue a recomendação)

1. **Quanto trailer (direitos):** (a) como a referência, sem teto (~85% de trailer, pausas de até 60 s); (b) teto por voz:
   narração em ≥ 60% de cada bloco e nenhum trecho só de trailer acima de 10 s (~80% de trailer na tela, mas com voz por cima
   na maior parte); (c) conservador: ≥ 75% com voz e trechos sem voz ≤ 5 s. **Recomendo (b)** com os 2 primeiros vídeos
   **não listados** até a "Verificação" de direitos do Studio passar, créditos na faixa e na descrição, e só trailers oficiais
   (Steam/vídeo da matéria). Se vierem reivindicações de música, cair para (c) ou "som baixo" no bloco.
2. **Gancho revela o destaque** (como a referência) em vez de "o nº 1 você só vê no fim"? **Recomendo revelar** (o desfile
   mostra todos logo em seguida; o "segura até o fim" vira o trailer mais longo do destaque no fim).
3. **Clássico continua selecionável** e o TV vira o padrão do Resumo e da Lista depois da sua aprovação? **Recomendo sim.**
4. **"Lançamentos do mês" (fase 2):** rascunho no dia 26 e publicação no dia 1º, com ~4 mil créditos; para caber no Starter,
   **recomendo** que ele substitua a Lista da 1ª semana A de cada mês.
5. **Marca no canto durante o trailer** (como logo de canal de TV): **recomendo manter** (identidade e argumento de conteúdo
   próprio); a referência não usa.
6. **Legenda:** só o arquivo `.srt` para o YouTube (recomendado, como a referência) ou uma legenda discreta queimada (Inter 40,
   2 linhas, sem destaque palavra por palavra)?
7. **Energia da voz no TV:** a referência é calma. **Recomendo** usar "Normal" (estabilidade 0,45, estilo 0,25) só no estilo TV,
   mantendo "Animada" no clássico e nos verticais. Os cortes reaproveitam a voz do longo: eles também ficariam mais calmos (é o
   custo do 0 crédito).
8. **Duração das pausas:** abre 2 s (destaque 3 s), fecha 5 s (destaque 9 s), pausa curta 2 s, longa 4,5 s. Ajustamos de
   ouvido no TV7.
9. **Tela final:** trailer do 1º jogo escurecido com o som baixando (recomendado) ou o fundo escuro parado de hoje, em silêncio?

## Protótipo local feito (2026-12-10): o que foi construído e o que mudou em relação ao plano

**Código:** `scripts/video/horizontal-tv.ts` (plano, envelope, comandos de áudio, pretos, `dataCurta`), `app/video/longo/gerador-tv.server.ts`
(`gerarLongoTV`, chamado por `gerarLongo` quando `estilo === "tv"`; a voz virou `vozesDoLongo`, exportada de `gerador-longo.server.ts`),
`app/video/longo/legenda-srt.ts`, quadros `Sting`, `FaixaNome`, `SelosLancamento` e `TelaFinal transparente` em `quadros-h.tsx`,
fixture `scripts/video/fixtures/resumo-tv-exemplo.json` (3 jogos; só a data do RDR2 e as plataformas "PC" foram acrescentadas para
exercitar os selos), `teste-horizontal.ts --estilo tv [--trailer-db -22|-18|-14]`, testes `horizontal-tv.teste.ts` e
`quadros-tv-render.ts`. Config `estiloYoutube` (padrão "classico") e `trailerSobVoz` existem, **sem tela no painel ainda** (TV9);
`MARCA.video.longo.tv` na marca. O clássico não foi alterado (a única mudança no arquivo dele foi mover a voz para
`vozesDoLongo`; **não foi re-renderizado um vídeo clássico completo** depois disso, só typecheck e testes puros).

**Diferenças em relação ao plano:**
- `TV.juntarS` = **1,3 s** (não 1,2): com as rampas de 0,55 s e 0,7 s, 1,2 s faria as duas rampas se sobreporem.
- **Telas pretas dos trailers** (não estava no plano): `analisarTrailer` agora guarda `pretos` (blackdetect a 5 quadros/s, ~15 s por
  trailer, uma vez só); o corte não começa dentro de uma tela preta e termina antes do cartão final preto do trailer. Sem isso o
  bloco abria em preto e acabava em preto.
- Desfile: cada jogo tem pelo menos 1,2 s, mas **não há teto de 4 s** (a troca segue o instante em que a voz diz o nome).
- Fade-out do som da tela final por multiplicação da curva (`comFadeFinal`), em vez de `afade` por trecho.
- `somTrailer: "baixo"` só baixa 6 dB o nível "cheio" do bloco; o ducking sob a voz continua o do ajuste global.
- Trailers de 90 → 150 s e a análise com `temAudio`/`lufs`/`pretos` (TV1 feito).

**O que observar ao assistir (resultado das medições):**
- Pausa curta (2 s) dá só ~0,8 s de trailer em volume cheio (rampa de subida 0,6 s + de descida 0,55 s); a longa (4,5 s) dá ~3,3 s. Se a
  sensação for de pouco "respiro" como na referência, aumentar `pausaCurtaS`/`pausaLongaS` ou as aberturas/fechos (TV7; só constantes).
- Trailer na tela: 98% do tempo (a narração cobre 73%); é o que a referência faz, mas é o ponto de direitos da pergunta 1.
- O 3º trailer mede −8,7 LUFS (muito alto) e recebe −9,3 dB de ganho; o 1º, −12,1 LUFS.
- Voz do Windows: o tom do locutor, a pronúncia e o ritmo reais só aparecem com a ElevenLabs (TV7 prevê 1 rodada com o OK do dono).
- Não conferido: sincronia fina imagem × som do corte (mesmo `-ss` antes do `-i`, como planejado, mas só dá para confirmar de ouvido).

## Retorno do dono sobre o protótipo (2026-12-10)

- **Nível do trailer:** o `resumo-tv` (−18 dB sob a voz, o padrão) ficou bom; o `resumo-tv-alto` (−14 dB) ficou alto demais. Padrão continua −18.
- **Corte de áudio no fim:** no fechamento os trailers trocavam a cada 3 s enquanto o som já subia (1 s de sobra depois da fala), o que gerava cortes de
  áudio audíveis. Como na referência, **o locutor vai até o fim do fechamento**: `intervalosDeVoz` estende a fala do fechamento até o fim da parte (o
  trailer só sobe depois da troca para a tela final) e `TV.fechamentoSobraS` caiu de 1,0 para 0,3 s. Teste novo em `horizontal-tv.teste.ts`.
- **Legenda:** o dono prefere a legenda **queimada no vídeo** (resposta à pergunta 6; muda a decisão 6 e a direção visual acima: não é mais "sem legenda
  queimada"). Fica palavra por palavra (o gerador `gerarAss`), menor que a do clássico (60 px, `TV.legenda`) e com a base em y 840, acima da faixa do
  nome e dos selos. O `.srt` continua sendo gerado (opcional).
- **Tela dividida de volta:** como nos vídeos clássicos, **um momento por bloco** (cena que não seja a última) mostra o trailer à esquerda (1200×1080) e um
  cartão de informação à direita (`pngCartaoH`, escala 0,68) enquanto o locutor fala; o resto segue com o trailer em tela cheia. O cartão sai de
  `cartaoAutomatico` (ordem: nota, preço, lançamento, status, citação, requisitos) via `divididoDoBloco`/`aplicarDivididos`. Liga/desliga em
  `MARCA.video.longo.tv.dividido`. Ajuda a descaracterizar o trailer (direitos), mas o ponto da pergunta 1 continua valendo.
- **Sem trecho repetido:** cada bloco tem um registro de trechos usados (`trechosLivres`/`ssLivre`); o fechamento usa no máximo um clipe por jogo e a
  tela final não reaproveita trechos já usados.
- **Render para conferir:** `scripts/video/saida/resumo-tv3/resumo.mp4` (207,1 s; trailer 95% da tela; voz 73%; −17,0 LUFS, pico −4,0 dBFS).
- **Legenda queimada desligada (2026-12-10, depois de ver o `resumo-tv3`):** o dono achou que "não ficou legal". `MARCA.video.longo.tv.legenda = false`
  (o código da legenda continua, é só ligar de novo); o `.srt` segue sendo gerado.
- **Selos no alto (2026-12-10):** o canto inferior direito é ocupado pela logo do YouTube (configuração do canal), então a caixa da data e os chips das
  plataformas passaram para o canto superior direito, logo abaixo da marca do Respawnou (`SelosLancamento`: data em y 96, chips em y 196).
- **Zonas da tela final (2026-12-10):** as guias do "próximo vídeo" e do "inscreva-se" estavam em lugares onde o editor de tela final do YouTube não as
  aceitava direito. Seguem agora o print do dono: vídeo 616×346 em (1086, 251), círculo de 290 px em (906, 627), rótulo ao lado, sem sobreposição
  (`TelaFinal` em `quadros-h.tsx`). Vale para o clássico também (mesmo componente).

## TV8 e TV9 feitos (2026-12-10)

- **TV8:** `systemLongoTV` + `SCHEMA_LONGO_TV` em `roteiro-longo.server.ts` (tom de apresentador, desfile, `fechamento_fala`, `pausa` por cena, sem prévias,
  destaques e cartões); `PedidoLongo.estilo`; `montarRoteiroLongo` grava `estilo`/`desfile`/`fechamentoFala`/`pausa` (nunca na última cena);
  `validarRoteiroLongo` no TV (`LIMITES_TV`): desfile com todos os jogos na ordem (`conferirDesfile`), no máximo 1 pausa longa por bloco, frase de até
  24 palavras, sem a regra de esconder o nº 1; `avisosTV` (não bloqueante: última cena sem a data). Testes TV em `roteiro-longo.teste.ts`.
  **Nenhuma rodada real com o Gemini ainda** (precisa da chave do dono; é o TV10).
- **TV9:** Configuração tem "Estilo do vídeo do YouTube" e "Som do trailer sob a voz"; `gerarRoteiroDoLongo` usa o estilo da config (rascunho já escrito
  mantém o dele); `montarLongo` passa `trailerSobVoz` (entra no hash só no TV); previsão de voz usa a mesma despedida da montagem (mesmo cache) e o grupo
  "desfile" é gravado junto com o gancho; editor mostra desfile, resumo antes da pergunta, pausas por trecho e som do trailer por item (sem
  "Ainda vem", música e palavras gigantes); `problemasDoRoteiro` no TV usa as mensagens da validação; passo Publicar mostra "Baixar legendas (.srt)"
  (`captions.srt`, copiado em `concluirLongo`).

## TV10, primeira rodada real (2026-12-10)

- Estilo TV ligado em produção (`settings.video_config`: `estiloYoutube = "tv"`, `trailerSobVoz = -18`) e rascunho **#14** criado (Resumo #6, 7 itens)
  rodando `criarLongo`/`gerarRoteiroDoLongo` dentro do contêiner do site (carregador de `.ts` provisório em `/tmp`, sem `tsx`).
- A 1ª rodada real do Gemini falhou nas validações, que estavam rígidas demais: desfile com nome abreviado ou notícia sem jogo ("Guia do Xbox"),
  desfile em ordem numérica das matérias (o Resumo aparece de trás para frente: agora o pedido traz a "ORDEM DE EXIBIÇÃO"), desfile de 85 palavras com 7
  jogos (limite agora ≈ 6 palavras por jogo + 10; aceito 10 por jogo + 15) e frase de 25 palavras (aceito até 28; o prompt pede até 24).
  `conferirDesfile` aceita o nome do jogo, o título curto ou metade das palavras-chave. Passou na 3ª tentativa.
- Pontos a observar no roteiro: tom de apresentador ok; poucas pausas (só "curta"); fechamento termina com "Continue acompanhando o portal…" (quase um pedido
  de acompanhar; ajustar se não agradar); #1 da semana é um guia de acessórios do Xbox (a escolha das matérias é a de sempre).
- **Troca do último item (2026-12-10):** a pedido do dono o guia de acessórios do Xbox (nº 1) saiu e entrou "Onimusha: Way of the Sword supera 2 milhões de
  cópias"; o rascunho #14 virou o **#15** (mesmo nº 6) com a Onimusha como nº 1 (`criarLongo` com `substitui`, depois a ordem dos `itens` foi ajustada
  para ela ser a matéria 0 e o roteiro foi escrito de novo). Novos ajustes: blocos aceitos de 30 a 125 palavras, e o **gancho precisa citar o destaque
  (nº 1) pelo nome** (o Gemini tinha aberto com o Witcher 4).
- **Troca do penúltimo item (2026-12-10):** o Day of the Devs saiu e entrou a atualização do GTA 6 (nº 2); o rascunho virou o **#16**. O prompt TV passou a pedir que o `titulo_curto` comece pelo nome do jogo/assunto como o desfile o cita (a validação do desfile falhava quando o título era só o tema).

## Regra das imagens (2026-12-10)

Achado ao ver o vídeo #13 (Lista, estilo clássico): o item "God of War Laufey" (sem Steam e sem imagens próprias) mostrava fotos da Lara Croft e do Silver Palace, e o
Silver Palace mostrava a Lara. Causa: na Lista, `materiaisDoBloco` completava as imagens do item com as da matéria, que é o **artigo inteiro** (mistura os jogos).
Regra agora (`fila-longo.server.ts`, `materiaisDoBloco`): imagem na tela só se for do próprio jogo: página da Steam (appid) ou matéria que fala só dele (Resumo).
Na Lista, as fotos do artigo não viram imagem de vídeo (continuam só como arte candidata da miniatura). Sem trailer e sem imagem do jogo, o item cai no fundo
de grade. Vale para o clássico e para o TV (mesma função). O estilo TV já usava só o trailer do próprio bloco.

## Elementos do clássico trazidos para o TV (2026-12-10, pedido do dono)
Depois de ver `video-do-painel.mp4`: **legenda queimada de volta** (`tv.legenda: true`), **cartão do número** (#N + nome, 1,6 s) e **contador "#N DE T"** no alto à esquerda, **flash** em cada troca de visual, **tremida** na entrada do bloco, **palavra gigante** quando a fala diz um ano, **vinheta escura** nas bordas, **barra de progresso** com capítulos no rodapé, sons de entrada, e **CTAs de retenção** na tela (começo: "Fique até o final / O #1 da semana" no gancho; meio: "Ainda vem" no fim do bloco anterior ao do meio, com 3+ itens). A faixa do nome passou a entrar em 1,7 s (depois do cartão). Despedida falada: "...até o próximo vídeo." CTA falado (locutor) ainda não existe: exigiria mudar o prompt do Gemini.
