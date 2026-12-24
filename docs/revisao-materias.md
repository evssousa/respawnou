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

## Proposta (espera o ok do dono)

**A. Arquivar 18, já vencidas:**
- Grátis que acabou: 4, 8, 58, 68, 123, 203.
- Listas antigas de promoção da Steam: 14, 64, 92, 127, 163 (fica a 190, a mais recente).
- Resumos e lançamentos de semanas passadas: 28, 72, 102, 137, 173, 106, 142 (fica o 202).

**B. Juntar 18 em 4 e arquivar 4 de antes do lançamento de GTA 6:**
- Guia de roubos, dinheiro e sobrevivência em GTA 6: 50, 52, 56, 66, 70, 87.
- Guia de veículos e segredos de GTA 6: 65, 83, 90, 93, 116.
- Recordes de GTA 6: 67, 73, 82, 96.
- Saída e volta de Jensen Huang à Nvidia: 12, 48, 79.
- Arquivar: 6, 35, 41, 44.

**C. Tirar da busca (`noindex`) os 24 guias "Requisitos de PC":** 10, 16, 21, 30, 36, 42, 49, 55, 85, 94, 101, 118, 122, 130, 138,
154, 160, 167, 175, 184, 189, 196, 205, 214. Seguem o mesmo molde e repetem a página da Steam. Continuam no site para o leitor.

**Antes de executar:** criar o redirecionamento 301 (o site não tem um para matéria arquivada) e o `noindex` por matéria, e trocar
os links internos: 24 matérias apontam para as do grupo A e 19 para as do B.

## Causa a corrigir no robô

`youtubeTrailer` (`app/lib/robot/enrich.server.ts`) aceita qualquer vídeo cujo título contenha o nome buscado: "Hunger" casou com
"The Hunger Games". Falta exigir correspondência mais exata e pular a busca quando o assunto é empresa ou pessoa.
O robô também deveria recusar texto sem acentos.
