# Revisão das matérias mais fracas

Começada em 2026-12-24. Objetivo: tirar do site o que o AdSense chama de "conteúdo de baixo valor" antes de pedir a nova revisão.

## Retrato

- 207 matérias publicadas: 198 do robô e 9 textos próprios. Quase todas as do robô têm de 360 a 600 palavras.
- Lidas inteiras: cerca de 40 (as mais curtas, as de GTA 6, Nvidia e amostras dos guias). As demais passaram só por varredura
  automática (vídeo trocado, palavras quebradas, falta de acento, repetição entre textos).

## Feito: correções no ar (28 matérias, 2026-12-24)

- **Vídeo de outro assunto removido (14):** 12, 17, 25, 31, 32, 37, 53, 59, 68, 90, 104, 122, 144, 156.
- **Sem acentos:** 58, 168 e 184 inteiras; título do 66; resumo do 110.
- **Erro de fato ou texto quebrado:** 2, 12, 26, 48, 51, 101, 106, 145, 175, 202.
- Endereços e datas não mudaram.

## Feito: triagem no ar (aprovada pelo dono em 2026-12-24)

Matéria arquivada leva o leitor (301) para `posts.redirect_to`. Links internos de 37 matérias foram trocados.

- **A. Arquivadas, já vencidas (18):** 4, 8, 58, 68, 123, 203 → guia 199; 14, 64, 92, 127, 163 → 190; 28, 72, 102, 137, 173 → 202;
  106, 142 → `/lancamentos`.
- **B. 18 notas viraram 4 matérias:** 87 (roubos, cofres, máscaras e cura em GTA 6; recebeu 50, 52, 56, 66, 70), **220, nova** (tanque,
  helicóptero, nitro e segredos; recebeu 65, 83, 90, 93, 116), 82 (GTA 6 em números; recebeu 67, 73, 96), 79 (Jensen Huang; recebeu 12, 48).
  As 4 de antes do lançamento (6, 35, 41, 44) → review 63.
- **C. Fora da busca (`posts.noindex`):** os 24 guias "Requisitos de PC". Continuam no site; os próximos já nascem assim.
- Ressalva: na 220, o trecho do carro com pintura de anime está atribuído à GameSpot, mas a página recusou o acesso e não foi reconferida.

## Feito: imagens do corpo (2026-12-24)

As 403 imagens internas das matérias no ar foram olhadas uma a uma. Saíram 63, de 45 matérias: retratos de jornalistas e um anúncio
repetido do PC Gamer (28), outros anúncios (4), imagens de outro jogo ou assunto (20) e fotos repetidas na mesma página (11).

**Capas:** as 172 foram olhadas no mesmo dia e 7 foram trocadas: 24, 37, 111 e 120 (mostravam outro jogo), 144 e 156 (arte com a marca da
GamesRadar+) e 168 (igual à da 89). Saíram mais 2 imagens internas erradas (144 e 168), e a fonte da 24 foi corrigida. Capas repetidas
que ficaram: 55/181 e 179/202 (lista e resumo usam a foto de um dos jogos citados).

**Imagem na seção certa:** as imagens foram conferidas de novo contra o subtítulo acima delas (menos nos guias de requisitos, que são de
um jogo só) e 21 matérias mudaram. Imagens movidas: 31, 86, 155, 169, 185, 190, 202, 216 e o mapa de roubos da 220, que foi para a 87.
Capturas novas da Steam: 190, 197 e 204. Só retirada: 11, 32, 43, 45, 57, 114, 136, 164 e 176. A causa era o robô distribuir as
imagens em ordem: quando a primeira virava capa, as outras desciam um jogo.

## Robô corrigido

- Vídeo: só entra se o título combinar com o jogo (`video-match.ts`); empresa e pessoa não puxam trailer.
- Texto sem acentos é recusado (`quality.ts`).
- Imagem: fora bloco de oferta, imagem que se repete em 3 ou mais matérias do mesmo feed e a mesma foto em outro arquivo (`media.ts`).
- Capa: a da página original vem antes da imagem do RSS, que às vezes é a chamada de outra matéria (`writer.server.ts`).
- Imagem na seção certa (`image-place.server.ts`, `image-match.ts`): em listas, pelo jogo ou link do item; em notícias, o Gemini olha as
  imagens e escolhe a seção, ou descarta. Seção sem imagem que combine fica sem imagem.
- Testes: `npm run test:robo`.

## Encerrada em 2026-12-24

A `/redacao` fica sem nome do responsável, por decisão do dono (ver [decisoes.md](decisoes.md)).
