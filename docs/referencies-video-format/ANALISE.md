# Análise do vídeo de referência (`video-legal-youtube.mp4`, 2026-12-10)

Vídeo de outro canal ("Voxel"), 13 min 11 s, 1280×720, 30 fps: **"Os jogos mais esperados de novembro"**. Feito por análise de quadros
(`analise/quadros-*.jpg`, `detalhe-*.jpg`), do áudio (nível por segundo) e da fala (`analise/transcricao-whisper.txt`, Whisper local,
com erros de reconhecimento nos trechos de áudio do trailer). Só o formato é referência: nada do conteúdo, da marca nem dos textos é copiado.

## Estrutura (tempos aproximados)

| Tempo | Parte | O que acontece |
|---|---|---|
| 0:00–0:01 | Vinheta | Logo do canal com glitch (1 s), fundo vermelho geométrico. **Já com a voz começando** |
| 0:01–0:35 | **Gancho** | O locutor fala do jogo mais esperado do mês (GTA) com cenas dele ("Rockstar presents", logo do jogo), depois a pergunta "tem estúdio corajoso lançando jogo nesse mês pra bater de frente?" |
| 0:35–0:56 | **Todos os jogos de uma vez** | O locutor lista os 5 jogos principais em ~10 s, e a tela corta rápido (1–2 s cada) por **um trecho de cada jogo**, na ordem em que a fala os cita. Fecha com "já prepara a carteira" |
| 0:56–1:02 | Título | Cartão do programa: logo + "OS JOGOS MAIS ESPERADOS / NOVEMBRO" animado (fundo vinho com hexágonos) |
| 1:02–5:11 | **Destaques, um por um** (5 jogos, 40–110 s cada) | Ver "Bloco de destaque" abaixo |
| 5:11–6:28 | **O grande destaque (GTA)** por último, com o maior bloco | Mesma receita; a fala termina e o trailer segue sozinho por ~15 s |
| 6:28–12:00 | **Menções honrosas** (~16 jogos, 10–40 s cada) | Locutor só apresenta (1–2 frases); o resto é o trailer com o próprio áudio. Cartão "DIA N" quando o dia muda |
| 12:00–13:11 | Fechamento | Fala de resumo, pergunta ao público, "comenta aqui", chamada para as redes, despedida. Última imagem: trailer do primeiro jogo |

## Bloco de destaque (a receita que se repete)

1. **Cartão separador "DIA 5"** (hexágono, fundo vinho com padrão de hexágonos, número grande), ~1,5 s, quando o dia muda.
2. **Trailer em tela cheia (16:9, sem corte lateral, sem painel, sem legenda de fala na tela).**
3. **Faixa do nome do jogo** no canto inferior esquerdo: hexágono da marca + fita vermelha inclinada com o nome em branco. Aparece
   nos primeiros ~4 s do jogo e **some**.
4. **Selo "DIA N"** pequeno (hexágono) no canto inferior esquerdo durante as menções.
5. **Selos de plataforma** (hexágonos: PC, PS5, Series X/S, Switch, Switch 2) no canto inferior direito, quando o locutor diz onde sai.
6. Cortes de câmera do próprio trailer, sem efeito de transição (corte seco). Sem contador, sem barra de capítulos, sem logo fixa
   durante o jogo, sem palavras gigantes, sem cartão de dado.
7. Sem imagens paradas (Ken Burns): **só vídeo**. Quando o jogo é pequeno e o trailer é fraco, usa-se a tela do jogo ou o texto do próprio trailer.

## O áudio (o ponto mais importante, pedido do dono)

- **Não existe música de fundo contínua.** Só o som que vem do trailer + a voz do locutor.
- **Locutor falando:** o áudio original do trailer continua tocando **baixinho** por baixo (música e efeitos do trailer; descrição do dono, a diferença em dB não foi medida porque voz e trailer vêm misturados: começar com ~−18 dB e ajustar de ouvido).
- **Locutor calado:** o áudio do trailer **sobe para o volume cheio**, em subida suave (~0,4–0,8 s), e fica assim até o locutor voltar. Isso acontece
  em vários pontos do vídeo: depois do último fato de cada jogo (0:09 a 0:18 de pausa antes do próximo), logo no começo de cada jogo
  (o locutor espera o trailer "respirar" 1–3 s), nas menções honrosas (20 a 60 s seguidos só de trailer, ex.: 7:41–8:39) e no fim.
- O locutor entra **quase sempre depois** de o trailer já estar rodando e sai **antes** de o trailer acabar: o trailer abre e fecha cada jogo.
- A fala é calma, de apresentador de TV: frases de 2–4 s, sem pressa, ~1 pausa curta a cada frase; abertura de cada jogo é uma frase de
  contexto ("Para começar, a gente tem uma novidade para quem gosta de…"), depois sinopse, depois o que muda, e **fecha sempre com a data e as plataformas**
  numa frase só ("…chega em 12 de novembro para PS5, Xbox, Switch e PC.").
- Mudança de jogo = **corte seco do áudio também** (o áudio do trailer anterior termina junto com a imagem; entra o do próximo).

## O que o formato transmite

"Programa de TV sobre games": apresentador que conduz, o jogo falando por si (trailer com som), o espectador ouvindo o jogo de verdade.
Contraste com o nosso: hoje o vídeo é "telejornal rápido": música sintetizada sempre tocando, legenda palavra por palavra grande na tela,
contador, trilho de capítulos, número gigante, cartões de dado, palavras gigantes, imagens paradas alternando com trechos de 3,5 s de trailer.

## Comparação direta com o que o Respawnou faz hoje (vídeo longo horizontal)

| Aspecto | Referência | Respawnou hoje |
|---|---|---|
| Música | Nenhuma; só áudio do trailer | Trilha sintetizada/faixa sempre ao fundo (−24 LUFS) |
| Áudio do trailer | Baixo sob a voz, cheio nas pausas | Cortes saem **sem áudio** (`-an`); só 1,2 s de "respiro" depois do número |
| Pausas do locutor | Longas e propositais (5–60 s de só trailer) | Voz quase contínua (pausa de 0,15 s) |
| Trechos de trailer | 20–60 s seguidos por jogo | 3,5 s e depois imagem; trailer limitado a 35% do bloco |
| Gancho | Fala + cenas do jogo principal → **trecho de todos os jogos citados** → título | Só o trailer do #1 (2 trechos), sem revelar os outros |
| Legenda de fala | Não tem | Palavra por palavra, 72 px, na parte de baixo |
| Identificação do jogo | Faixa do nome (4 s) + selo do dia + selos de plataforma | Cartão gigante "#3" de 1,6 s + contador fixo + trilho |
| Ritmo visual | Cortes do trailer, sem efeitos | Flash, tremida, soco de zoom, palavras gigantes |
| Ordem | Cronológica (por dia de lançamento), maior jogo por último | Contagem regressiva #7→#1 |
| Duração | 13 min | 5–6 min |

## Riscos a considerar (já registrados em `docs/video-horizontal.md`, VH1)

O vídeo de referência usa trailer em ~90% do tempo. O plano atual do Respawnou limita o trailer a ~40% por causa de Content ID/"conteúdo
reutilizado" do YouTube. Um formato "trailer com som" sobe muito esse número. Decisão do dono necessária (ver o plano).
