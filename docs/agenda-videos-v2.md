# Agenda de vídeos v2: "Minha semana" (implementada em 2026-12-19)

> Status: **aprovada pelo dono em 19/12 com as 3 recomendações (tarefas que se repetem: sim; arrastar com o mouse: não agora; lembrete opcional dos vídeos curtos: sim) e implementada (V2-1 a V2-13).** Substitui a tela e o cartão da v1
> ([agenda-videos.md](agenda-videos.md), AV1–AV9). Diferenças do plano: a migration 027 já traz `repete`/`repete_ate` (tarefa que se repete toda semana; cada ocorrência concluída/movida/escondida grava um ajuste `rep:<id>:<dia>`); `rascunho_resumo`/`rascunho_lista` entram em "Sai sozinho"; o mover/esconder de tarefa do calendário não muda o prazo do robô.

## Objetivo
Transformar a agenda em uma **lista de tarefas da semana que o dono monta**: cada tarefa diz exatamente o que fazer, em qual
vídeo, com um botão para a tela certa; ele pode **criar, editar, mover, concluir e apagar** tarefas, e as tarefas do
calendário automático entram na mesma lista (também editáveis e móveis).

## Contexto

### O que existe (v1, 2026-12-03)
- Núcleo puro `app/video/agenda/agenda.ts` (deriva itens de `MARCA.video.longo.calendario` + `MARCA.video.quente` + banco),
  textos em `textos.ts`, leitura em `agenda.server.ts`, UI em `ui/AgendaItem.tsx` e `ui/HojeNosVideos.tsx`, página
  `app/routes/admin/videos-agenda.tsx`, cartão no Painel (`app/routes/admin/home.tsx`, linha 37), testes em `agenda.teste.ts`.
- Nada é gravado: "feito" vem só do banco (`video_longos`, `video_jobs`, `social_posts`).

### Diagnóstico: por que a v1 parece bagunçada
1. **Tarefas genéricas.** "Aprovar o Resumo da semana", "Corte 2 do Resumo (vertical)": não dizem *qual* vídeo (nº da edição,
   quantas notícias, de que período) nem o prazo na mesma linha. O "Como fazer" é o mesmo texto toda semana, escondido num
   `<details>`.
2. **O que é do dono e o que é do sistema têm o mesmo peso.** Numa semana A aparecem até 7 cortes "AUTO" contra 4 tarefas
   dele; a tela vira um log do robô.
3. **Itens fantasmas.** A v1 lista "Corte 1..4 do Resumo" como automáticos, mas desde 01/12 os cortes **não** são mais
   criados sozinhos (só pelo botão "Criar os vídeos curtos" em `videos-youtube-video.tsx`, linha 1222). Resultado: toda semana
   aparecem 4–7 linhas "Não saiu (o vídeo longo não ficou pronto)" que não pedem nada e confundem.
4. **Texto de estado em vez de ação.** "Nasce quando o vídeo longo ficar pronto", "Liberado para as redes": descrevem o sistema,
   não dizem o que fazer. O corte marcado "AUTO" ainda manda o dono publicar no TikTok (é tarefa dele, mas aparece como automática).
5. **Leitura fora de ordem.** A semana em grade de 2 colunas (dom | seg, ter | qua...) quebra a leitura cronológica, e o cartão
   "Hoje" é repetido no topo da página com itens de outros dias misturados sem dizer de que dia são.
6. **Sem controle.** Não dá para acrescentar "gravar gameplay", mudar o horário, adiar ou tirar uma tarefa que ele não vai fazer.

## A proposta em uma frase
**Uma tela de checklist por dia** (faixa com os 7 dias em cima, a lista do dia escolhido embaixo), só com o que é do dono;
o que é do robô vira uma coluna lateral discreta "Sai sozinho". Tarefas do calendário e tarefas criadas por ele convivem
na mesma lista e se editam do mesmo jeito.

## Direção visual
Mesmo tema "Central de Comando" do painel (preto tático + verde-limão, cantos retos, sem sombra), com cara de **checklist de
missão**: poucas linhas, cada uma com caixa de marcar, hora, verbo + objeto e um botão. Nada de grade de calendário, nada de
cores novas, nada de biblioteca de ícones ou de arrastar e soltar nesta versão.

Hierarquia (o olho vê nesta ordem):
1. **A lista do dia** (título do dia em Anton grande, tarefas com o botão verde da ação).
2. **A faixa da semana** (onde há tarefa pendente ou atrasada).
3. **"Ficou para trás" e "Sai sozinho"** na coluna lateral, menores e em `text-muted`.

### Rascunho (computador, ≥ lg)
```
AGENDA DE VÍDEOS                                    ‹  13–19/12  ›   [HOJE]
┌─────┬─────┬─────┬─────┬─────┬─────┬─────┐
│ DOM │ SEG │ TER │ QUA │ QUI │ SEX │ SÁB │   ← faixa: nº grande + contador
│ 13  │ 14  │ 15  │ 16  │ 17  │ 18  │ 19▔ │      (selecionado: fundo ink-3 + filete limão no topo)
│ ✓   │ —   │ 1   │ 2 ■ │ 1   │ —   │ 2   │      (■ laranja = atrasada)
└─────┴─────┴─────┴─────┴─────┴─────┴─────┘
┌──────────────────────────────────────────────┐ ┌───────────────────────┐
│ SÁBADO 19/12               2 TAREFAS · 0 FEITAS│ │ > FICOU PARA TRÁS (1) │
│                                              │ │ ■ Qua 16 · Aprovar a  │
│ ☐ 10:00 Aprovar o Resumo #12      CALENDÁRIO ⋯│ │   Lista #4  [ABRIR →] │
│        7 notícias de 13 a 19/12. Prazo:      │ │                       │
│        domingo 09:00 (sem aprovação não sai).│ │ > SAI SOZINHO         │
│        [ABRIR O RESUMO #12 →]  ▸ Como fazer  │ │ Sáb 03:00 Rascunho do │
│ ──────────────────────────────────────────── │ │   Resumo #12  ✓       │
│ ☐ 15:00 Gravar gameplay do Indiana  SUA     ⋯│ │ Qua 03:00 Rascunho da │
│        Nota: 2 min de exploração, sem HUD.   │ │   Lista (semana A)    │
│ ──────────────────────────────────────────── │ │                       │
│ [+ NOVA TAREFA NESTE DIA]                    │ │ Horários de Brasília. │
└──────────────────────────────────────────────┘ └───────────────────────┘
```

### Rascunho (celular, 390 px)
```
AGENDA DE VÍDEOS          ‹ 13–19/12 ›
[DOM 13 ✓][SEG 14 —][TER 15 1][QUA 16 2■]…  ← rola de lado; abre no dia de hoje
SÁBADO 19/12
2 TAREFAS · 0 FEITAS
┌───────────────────────────────┐
│ ☐ 10:00               ⋯       │
│ Aprovar o Resumo #12          │
│ 7 notícias de 13 a 19/12.     │
│ Prazo: domingo 09:00.         │
│ [   ABRIR O RESUMO #12 →    ] │ ← largura toda, 44 px
│ ▸ Como fazer                  │
└───────────────────────────────┘
[ + NOVA TAREFA NESTE DIA       ]
> FICOU PARA TRÁS (1)
> SAI SOZINHO
```

## Estrutura da página `/admin/videos/agenda`
Endereço com estado na URL (funciona sem JS, dá para voltar): `?dia=AAAA-MM-DD` (padrão: hoje). A semana é a do `dia`
(domingo a sábado, igual ao calendário). Mensagens: `?ok=` e `?erro=` como em `tiktok.tsx`.

1. **`PageTitle`** "Agenda de vídeos" com `aside` = navegação da semana: `‹` (link para `?dia=` 7 dias antes), texto mono
   12 px `13–19/12`, `›` (7 dias depois) e, se a semana não for a atual, chip `HOJE` (`tema.chip` + `tema.chipAcc`) que volta
   para hoje. Os `‹ ›` são links de 44×44 px, `font-mono text-sm text-body hover:text-acc`, `aria-label="Semana anterior/seguinte"`.
2. **Faixa da semana** (`FaixaSemana`): `<nav aria-label="Dias da semana">` com 7 links.
   - Grade `grid grid-cols-7 gap-px bg-line border border-line` a partir de `sm`; no celular `flex overflow-x-auto` com cada
     dia `min-w-[72px]` e o dia selecionado rolado para a vista (`scrollIntoView({inline:"center"})` num `useEffect`).
   - Cada dia: `bg-ink-2 px-2 py-2 text-center min-h-16`; linha 1 `SÁB` mono 11 px `text-muted`; linha 2 `19` em
     `font-display text-2xl text-paper`; linha 3 o contador mono 11 px: nº de tarefas pendentes do dono (`text-body`), `✓` em
     `text-acc` se todas feitas, `—` em `text-muted` se não há tarefa; quadrado 6×6 `bg-warn` ao lado se houver atrasada.
   - Selecionado: `bg-ink-3 text-paper shadow-[inset_0_2px_0_var(--color-acc)]` (mesmo filete da aba ativa em `tema.abaAtiva`),
     `aria-current="date"`. Hoje: número em `text-acc` e rótulo `HOJE` no lugar do nome do dia. Dias passados: `opacity-70`
     (exceto se tiver atrasada). Hover: `bg-ink-3`. Foco: `tema.foco`.
3. **Corpo**: `grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]`.
   - Esquerda: **`Card` do dia** (sem `title`; o cabeçalho é próprio): `h3` `font-display text-3xl uppercase` "SÁBADO 19/12"
     (`text-acc` se for hoje) e à direita mono 11 px `text-muted` "2 TAREFAS · 0 FEITAS". Depois a lista `<ul>` de
     `TarefaLinha` (divisórias `divide-y divide-line`), e no fim `FormNovaTarefa`.
   - Direita (no celular vai para baixo do card): dois `Card` pequenos:
     - `Card title="Ficou para trás"` (só aparece se houver): tarefas não feitas de dias anteriores (desta semana e da
       anterior), cada uma em 1 linha: quadrado `bg-warn`, "Qua 16 ·" mono, título, link `ABRIR →` mono `text-acc`.
     - `Card title="Sai sozinho"`: o que o robô faz na semana, 1 linha cada, `text-sm text-muted`, hora mono; feito com `✓`
       `text-acc`. Rodapé `text-xs text-muted` "Horários de Brasília. O calendário vem de app/marca.ts."
4. Calendário desligado (`!cal.ligado`): a página continua funcionando só com as tarefas do dono e um `Notice tone="warn"`
   "Calendário automático desligado em marca.ts: só aparecem as suas tarefas."

## Componentes

### `TarefaLinha` (`app/video/agenda/ui/TarefaLinha.tsx`)
Props: `tarefa: Tarefa`, `compacta?: boolean` (no Painel), `diasDaSemana: string[]` (para o "Mover").
Anatomia (`li`, `flex flex-col gap-2 py-3 pl-3 pr-1 border-l-2`, hover `bg-ink-3/50`):
- **Linha 1**: caixa de marcar · hora · título · selo de origem · menu `⋯`.
  - Caixa: `button` 24×24 (`h-6 w-6 border border-line-soft`; feita: `bg-acc text-ink` com `✓`), alvo de toque 44×44
    (padding em volta), `aria-pressed`, `aria-label="Marcar como feita: <título>"`. Envia `intent=concluir|reabrir` por
    `useFetcher` com atualização otimista (marca na hora; se a resposta vier com erro, desmarca e mostra o erro no topo).
  - Hora: mono 12 px `w-12 text-muted` ("10:00"; sem hora = "DIA" ). Atrasada: a hora vira `ERA QUA` em `text-warn`.
  - Título: `text-[15px] font-semibold text-paper`, `min-w-0 flex-1`. Feita: `text-muted line-through decoration-muted`.
  - Selo: mono 10 px `px-1.5 border`: `CALENDÁRIO` (`border-line-soft text-muted`) para tarefas do calendário, `SUA`
    (`border-acc text-acc`) para criadas por ele; se a do calendário foi editada/movida, acrescenta `EDITADA` no mesmo estilo
    do `CALENDÁRIO`. Opcional: `OPCIONAL` (mesmo estilo) para "Criar os vídeos curtos".
  - Menu `⋯`: `details` com `summary` 44×44 (`font-mono text-lg text-muted hover:text-acc`, `aria-label="Opções da tarefa"`);
    painel `absolute right-0 z-10 w-60 border border-line bg-ink-2 p-1` (no celular `left-0 right-0` largura toda) com
    botões em lista (`min-h-10 px-3 text-left font-mono text-xs font-bold uppercase text-body hover:bg-ink-3 hover:text-acc`):
    **Editar**, **Mover para…**, e **Apagar** (tarefa sua, `text-warn`) ou **Não mostrar esta semana** + **Voltar ao
    original** (tarefa do calendário, o 2º só se editada). Fecha com `Esc` e ao clicar fora (pequeno `useEffect`).
- **Linha 2** (recuada para alinhar com o título, `pl-[calc(24px+48px+0.5rem)]` no ≥ sm; no celular sem recuo):
  `detalhe` em `text-sm text-body` (frase específica, ver "Textos"). Nota do dono abaixo, `text-sm text-muted`, prefixo "Nota:".
- **Linha 3**: botão direto (só se não feita e houver link): `Link` com as classes do `Button tone="primary"` +
  `min-h-11 w-full sm:w-auto`, texto específico ("ABRIR O RESUMO #12 →"); se o link for externo (`https://`), `target="_blank"`
  e `↗`. Ao lado, `details` "Como fazer" (mesmo `summary` da v1: mono 11 px `text-acc`, `▸` que gira) com os passos, fechado
  por padrão. Tarefas suas sem link não têm botão.
- Estados (cor da borda esquerda): pendente `border-line`; **agora** (hoje, liberada) `border-acc`; **atrasada** `border-warn`;
  **espera** (depende do robô: rascunho ainda não chegou, vídeo montando) `border-line` + caixa desabilitada
  (`opacity-40`, `title="Marca sozinha quando ..."`) e detalhe começando por "Espera:"; **falhou** `border-warn` + botão
  `Button tone="danger"`-like; **feita** `border-line opacity-70`, sem botão e sem "Como fazer".
- Transições: `transition-colors duration-150` na linha e na caixa; o `▸` gira com `transition-transform`. Nada além disso.
- Edição inline: "Editar" troca a linha pelo `FormTarefa` preenchido (mesma posição), com `SALVAR` (primary) e `CANCELAR`
  (default). Foco vai para o campo título ao abrir.
- "Mover para…": abre, no lugar do menu, uma fileira de chips (`tema.chip` + `tema.chipAcc`; o dia atual da tarefa desligado)
  com os 7 dias da semana ("DOM 13" … "SÁB 19") + "PRÓX. SEMANA" (mesmo dia da semana + 7) + campo `type="time"` opcional.
  Cada chip é um `button name="dia" value="AAAA-MM-DD"` num `Form` com `intent=mover`: um toque move.
- `compacta` (Painel): só linha 1 (sem selo e sem menu) + botão direto pequeno à direita (`min-h-9`), sem "Como fazer".

### `FormTarefa` (`ui/FormTarefa.tsx`, usado para criar e editar)
- Linha principal: `Field` "Tarefa" com `input` (`inputCls`, placeholder "Ex.: Gravar gameplay do Indiana Jones", `required`,
  3–160 caracteres) · `Field` "Hora" `type="time"` `w-32` (opcional) · `Button tone="primary"` "ADICIONAR"/"SALVAR".
  No celular empilha; no ≥ sm fica em `grid sm:grid-cols-[1fr_8rem_auto] items-end gap-2`.
- `details` "Mais opções" (mono 11 px `text-acc`): `Field` "Dia" (`type="date"`, padrão o dia aberto), `Field` "Nota"
  (`textarea` 3 linhas, até 2000), `Field` "Botão leva para" (`select`: nenhum · Vídeos `/admin/videos` · YouTube
  `/admin/videos/youtube` · TikTok `/admin/tiktok` · Instagram `/admin/instagram` · Outro endereço… → `input` que aceita
  `/admin/...` ou `https://...`). Para tarefa do calendário o campo "Botão leva para" não aparece (o link é do sistema).
- Fechado: botão `+ NOVA TAREFA NESTE DIA` (`w-full border border-dashed border-line-soft min-h-11 font-mono text-xs
  font-bold uppercase text-body hover:border-acc hover:text-acc`) que abre o formulário (`details` para funcionar sem JS).
- Erro de validação: mensagem `text-sm text-warn` embaixo do campo (vinda do `action`), valores preservados.

### Cartão do Painel `HojeNosVideos` (reescrito, mesmo arquivo)
- `Card title="Hoje nos vídeos"`; 1ª linha: mono 11 px `text-muted` "SÁBADO, 19/12" + à direita link mono `text-acc`
  "ABRIR A AGENDA →".
- Lista das tarefas de hoje com `TarefaLinha compacta` (caixa de marcar funciona aqui também, via `useFetcher` para a action
  de `/admin/videos/agenda`).
- Se houver atrasadas: uma linha `text-sm text-warn` "■ 1 tarefa ficou para trás →" (link para a agenda no dia dela).
- Vazio: "✓ Nada para você hoje nos vídeos." `text-acc` + "Amanhã: Aprovar a Lista #4" `text-sm text-muted` (próxima tarefa).
- Sem "Sai sozinho" no Painel (é ruído ali).

## Textos das tarefas do calendário (específicos)
Cada tarefa do calendário tem: título com verbo + objeto + número, detalhe com dado real e prazo, botão com o nome do objeto.
`{e}` = `video_longos.edicao`; `{n}` = `JSON_LENGTH(itens)`; `{ini}`/`{fim}` = `periodo_ini/fim` em DD/MM; `{prog}` = texto de
`progress` ("Parte 5 de 14"); `{min}` = `duration_s` em minutos. Hora sugerida = hora inicial da tarefa (o dono muda).

| Tarefa (chave) | Dia (do calendário) | Hora sugerida | Título | Detalhe por situação | Botão → link |
|---|---|---|---|---|---|
| `aprovar_resumo` | sáb (`resumo.criarDia`) | 10:00 | Aprovar o Resumo #{e} | espera: "Espera: o rascunho chega sábado às 03:00." · agora: "{n} notícias de {ini} a {fim}. Prazo: domingo 09:00 (sem aprovação não sai)." · atrasada: "Passou do prazo de domingo 09:00. Ainda dá para aprovar e subir à mão." · falhou (sem rascunho às 04:00): "O rascunho não foi criado." · feita: "Aprovado." | "Abrir o Resumo #{e}" → `/admin/videos/youtube/{id}`; falhou: "Criar o Resumo à mão" → `/admin/videos/youtube/novo?tipo=resumo` |
| `subir_resumo` | dom (`resumo.publicarDia`) | 11:00 | Subir o Resumo #{e} no YouTube | espera: "Espera: montando ({prog})." ou "Espera: falta aprovar." · agora: "Pronto ({min} min). Baixe o MP4 e as 2 miniaturas, publique e clique em Marcar como publicado." · falhou: "A montagem falhou." · feita: quando `youtube_status='publicado'` | "Abrir o passo Publicar" → `/admin/videos/youtube/{id}` |
| `cortes_resumo` (nova) | dom, depois de subir | 12:00 | Criar os vídeos curtos do Resumo #{e} | agora: "Opcional: gera {k} verticais com a mesma voz (0 crédito) para o TikTok." · feita: quando existir corte com esse `longo_id` | "Abrir o passo Publicar" → `/admin/videos/youtube/{id}` (selo OPCIONAL) |
| `aprovar_lista` | qua (`lista.criarDia`), só semana A | 10:00 | Aprovar a Lista #{e} | espera/agora/atrasada/falhou/feita como o Resumo; agora: "{n} itens. Aprove hoje para ficar pronta até quinta 11:00." | "Abrir a Lista #{e}" → `/admin/videos/youtube/{id}` (falhou: `/admin/videos/youtube/novo?tipo=lista`) |
| `subir_lista` | qui (`lista.publicarDia`) | 11:00 | Subir a Lista #{e} no YouTube | igual ao `subir_resumo` | "Abrir o passo Publicar" |
| `cortes_lista` (nova) | qui | 12:00 | Criar os vídeos curtos da Lista #{e} | igual ao `cortes_resumo` | idem |
| `aprovar_corte` | dia do `publish_at` do corte (ou hoje) | 12:00 | Aprovar o corte {bloco+1} do Resumo #{e} | "Esperando sua aprovação em Vídeos." | "Abrir Vídeos" → `/admin/videos` |
| `tiktok_inbox` | só hoje | sem hora | Publicar {n} vídeo(s) no app do TikTok | "Estão na caixa de entrada do app. Publique como público e marque Já postei." | "Abrir TikTok" → `/admin/tiktok` |

"Sai sozinho" (coluna lateral, não são tarefas): rascunho do Resumo (sáb 03:00), rascunho da Lista (qua 03:00, semana A),
cada corte que **existe** no banco com `publish_at` ("Corte 2 do Resumo #12 vai para o TikTok às 12:00"), e notícia quente
**só se `MARCA.video.quente.ligado`** (hoje está desligada, então some). Cortes que não existem **não aparecem** (fim dos
fantasmas).

Passos do "Como fazer": reaproveitar os de `textos.ts` da v1 (já citam os botões reais), trocando "o Resumo" por "o Resumo #{e}".

## Como as tarefas automáticas convivem com as do dono
- Toda tarefa do calendário tem uma **chave estável**: `<tipo>:<dia do calendário>` (ex.: `aprovar_resumo:2026-12-19`;
  cortes: `aprovar_corte:<longoId>:<bloco>`; `tiktok_inbox` não tem chave e não é editável).
- Quando o dono edita, move, esconde ou marca à mão uma tarefa do calendário, grava-se **uma linha de ajuste** com essa chave
  (o calendário continua derivado; o ajuste só se sobrepõe). "Voltar ao original" apaga a linha de ajuste.
- **"Feita"** de uma tarefa do calendário = o banco diz que está feita **ou** o dono marcou à mão (`feito_em`). Desmarcar só
  desfaz a marca manual (se o banco diz que está feita, a caixa fica marcada e desabilitada, `title="O painel já registrou"`).
- **Mover não muda o robô**: adiar "Aprovar o Resumo" para segunda não adia o prazo de domingo 09:00. Quando a tarefa movida
  passa do prazo do robô, o detalhe avisa: "Atenção: o prazo do robô é domingo 09:00; depois disso ele não sai sozinho."
- Ao mover para outra semana, a tarefa aparece lá (o núcleo monta 3 semanas: anterior, atual e seguinte, aplica os ajustes e só
  então filtra pela semana pedida). Mover no máximo 14 dias para frente ou para trás do dia do calendário (validação).
- Tarefa do calendário escondida não aparece nem em "Ficou para trás".

## Modelo de dados: migration **027** (necessária)
Precisa gravar: o dono quer montar a agenda no celular e no computador (navegador não serve). Arquivo
`db/migrations/027_agenda_tarefas.sql`, idempotente (`CREATE TABLE IF NOT EXISTS`), terminando com
`INSERT IGNORE INTO schema_migrations (version) VALUES ('027_agenda_tarefas')`, no mesmo formato da 026. Roda sozinha no deploy
(o `server.js` aplica as pendentes); o Claude confere no log do Coolify (memória: migrations aplicadas por nós).

Tabela `video_agenda_tarefas` (InnoDB, utf8mb4_unicode_ci):

| Campo | Tipo | Uso |
|---|---|---|
| `id` | INT UNSIGNED AI PK | |
| `origem` | ENUM('manual','auto') NOT NULL DEFAULT 'manual' | `manual` = criada pelo dono; `auto` = ajuste de uma tarefa do calendário |
| `chave` | VARCHAR(80) NULL, UNIQUE | só `auto` (ex.: `aprovar_resumo:2026-12-19`); `NULL` em `manual` |
| `dia_original` | DATE NULL | só `auto`: o dia do calendário (para buscar por período) |
| `titulo` | VARCHAR(160) NULL | `manual`: obrigatório; `auto`: título trocado (NULL = o do calendário) |
| `nota` | TEXT NULL | anotação do dono (as duas origens) |
| `link` | VARCHAR(300) NULL | só `manual`: `/admin/...` ou `https://...` |
| `dia` | DATE NULL | `manual`: obrigatório; `auto`: dia para onde foi movida (NULL = o do calendário) |
| `minuto` | SMALLINT UNSIGNED NULL | hora em minutos desde 00:00 (0–1439); NULL = sem hora (manual) ou a sugerida (auto) |
| `ordem` | SMALLINT NOT NULL DEFAULT 0 | desempate dentro do mesmo horário |
| `feito_em` | DATETIME NULL | UTC; marcada à mão |
| `escondida` | TINYINT(1) NOT NULL DEFAULT 0 | só `auto`: "Não mostrar esta semana" |
| `created_at` / `updated_at` | DATETIME (default / on update) | |

Índices: `UNIQUE (chave)`, `KEY (dia)`, `KEY (dia_original)`. Apagar tarefa `manual` = `DELETE` de verdade (sem lixeira; o
formulário pede confirmação com `confirm()` no clique).

## Núcleo puro e testes
- **`app/video/agenda/agenda.ts`** (ajustar, continua NÚCLEO): (a) cortes **só a partir do banco** (apagar o uso de
  `agendaDosCortes` para criar itens sem corte; manter o import só se ainda servir para "Sai sozinho"); (b) tipos novos
  `cortes_resumo`, `cortes_lista`, `aprovar_corte`; (c) cada `ItemAgenda` ganha `chave`, `minutoSugerido` e `info`
  (`{ edicao?, itens?, periodo?: [ini, fim], progresso?, minutos?, bloco? }`); (d) `EstadoLongo` ganha `edicao`, `itens`,
  `periodoIni`, `periodoFim`, `progresso`, `duracaoS`, `temCortes`; (e) situação nova `espera` (substitui o `agendado` das
  tarefas do dono; `agendado` fica só para "Sai sozinho"); (f) `quente` só entra se `ligado`.
- **`app/video/agenda/tarefas.ts`** (novo, NÚCLEO):
  - `export interface TarefaSalva { id; origem; chave; diaOriginal; titulo; nota; link; dia; minuto; ordem; feitoEm; escondida }`
  - `export interface Tarefa { id?; chave?; origem: "manual" | "auto"; tipo?: Tipo; titulo; detalhe; nota?; dia; minuto: number | null;
    situacao: "pendente" | "agora" | "atrasada" | "espera" | "falhou" | "feita"; feitaPeloBanco: boolean; feitaAMao: boolean;
    editada: boolean; movidaDe?: string; botao?: { rotulo; link }; passos: string[]; opcional?: boolean; avisoPrazo?: string }`
  - `montarSemana(domingo, agora, itensAuto /* 3 semanas */, salvas, textos) → { dias: Record<dia, Tarefa[]>; sozinho:
    ItemAgenda[]; atrasadas: Tarefa[] }`. Ordem dentro do dia: com hora antes (por minuto), sem hora no fim, depois `ordem`, `id`.
  - `validarTarefa(entrada, { origem, diaOriginal? }) → { ok: true; valor } | { ok: false; campo; erro }` (título 3–160,
    minuto 0–1439, link `/admin/` ou `https://`, nota ≤ 2000, dia válido, auto: |dia − diaOriginal| ≤ 14).
  - `chaveDe(item)`; `contagemDoDia(tarefas) → { pendentes, feitas, atrasada: boolean }` (para a faixa).
  - Os textos entram por parâmetro (`textos.ts` é DO SITE), como na v1.
- **Testes** (`agenda.teste.ts` atualizado + `tarefas.teste.ts` novo; script `test:agenda` roda os dois; rodar de `C:\`
  maiúsculo):
  1. Semana B 29/11 sem cortes no banco: **nenhum** item de corte (fim dos fantasmas); semana A 06/12 com Lista.
  2. Resumo `pronto` sem cortes → aparece `cortes_resumo` opcional no domingo; com 1 corte → feita.
  3. Tarefa manual no dia 19/12 às 15:00 aparece depois da `aprovar_resumo` das 10:00; sem hora vai para o fim.
  4. Ajuste `auto` movendo `aprovar_resumo:2026-12-19` para 2026-12-21 (semana seguinte) aparece na semana de 20/12 e some da de 13/12; traz `avisoPrazo`.
  5. Ajuste `escondida` some da lista e de `atrasadas`.
  6. `feitoEm` numa tarefa do calendário → `feita` com `feitaAMao`; banco feito + sem `feitoEm` → `feitaPeloBanco`.
  7. Atrasadas: tarefa manual de quarta não feita, vista no sábado → em `atrasadas` com o dia.
  8. `validarTarefa`: título curto, minuto 1500, link `javascript:`, mover 20 dias → erros com o `campo` certo.
  9. Títulos específicos: `aprovar_resumo` com `edicao=12`, `itens=7` → "Aprovar o Resumo #12" e detalhe com "7 notícias".

## Servidor, rota e actions
- **`app/video/agenda/tarefas.server.ts`** (novo): `listarSalvas(de, ate)` (`WHERE (origem='manual' AND dia BETWEEN ? AND ?) OR
  (origem='auto' AND (dia_original BETWEEN ? AND ? OR dia BETWEEN ? AND ?))`), `criar`, `editar`, `mover`, `concluir`,
  `reabrir`, `apagar`, `esconder`, `restaurar`. Para `auto`, a primeira alteração faz `INSERT ... ON DUPLICATE KEY UPDATE` pela
  `chave`. Toda consulta com `.catch` na leitura (tabela ausente = agenda sem ajustes, nunca derruba o Painel).
- **`agenda.server.ts`**: `carregarAgenda(dia?, agora = new Date())` lê os longos de (domingo − 11) a (domingo + 13) com as
  colunas novas (`edicao, periodo_ini, periodo_fim, JSON_LENGTH(itens) AS n_itens, progress, duration_s`), os cortes (com
  `longo_id`, `bloco`, `status`, `publish_at`), o inbox do TikTok e `listarSalvas`; monta as 3 semanas e chama `montarSemana`.
  Continua com 4 consultas fixas em `Promise.all`, sem N+1. Devolve `{ hojeDia, diaAberto, dias: string[7], semana, sozinho,
  atrasadas, calendarioLigado }`.
- **`app/routes/admin/videos-agenda.tsx`**: loader lê `?dia=` (validar formato; inválido = hoje); `action` com `intent`
  (`criar`, `editar`, `mover`, `concluir`, `reabrir`, `apagar`, `esconder`, `restaurar`), `requireAdmin`, validação pelo núcleo.
  Resposta: se o formulário tiver `fetcher=1` (caixa de marcar), devolve `{ ok: true }` ou `{ erro }` (sem redirect); senão
  `redirect('/admin/videos/agenda?dia=<dia>&ok=...')`, igual ao padrão de `tiktok.tsx`. Sem rota nova: mesma
  `admin-videos-agenda` em `app/routes.ts`.
- **`home.tsx`**: continua chamando `carregarAgenda().catch(() => null)`; o cartão usa só `hoje`/`atrasadas`.

## Arquivos afetados
Criar: `db/migrations/027_agenda_tarefas.sql`, `app/video/agenda/tarefas.ts`, `app/video/agenda/tarefas.teste.ts`,
`app/video/agenda/tarefas.server.ts`, `app/video/agenda/ui/TarefaLinha.tsx`, `ui/FormTarefa.tsx`, `ui/FaixaSemana.tsx`.
Alterar: `app/video/agenda/agenda.ts`, `agenda.teste.ts`, `textos.ts`, `agenda.server.ts`, `ui/HojeNosVideos.tsx`,
`app/routes/admin/videos-agenda.tsx`, `app/routes/admin/home.tsx` (só se a forma do dado mudar), `package.json` (`test:agenda`
roda os 2 testes), `docs/banco-de-dados.md` (tabela nova), `docs/agenda-videos.md` (aviso "substituído pela v2"), `docs/README.md`.
Apagar: `app/video/agenda/ui/AgendaItem.tsx` (substituído por `TarefaLinha`), depois de confirmar que nada mais o importa.
Não mexer: `app/video/longo/calendario.ts`, robô, `MARCA`.

## Passos (V2-1 a V2-12)
1. **V2-1 (P)** Migration 027 + seção em `docs/banco-de-dados.md`. Verificar: rodar o SQL duas vezes num MySQL local/ensaio sem erro.
2. **V2-2 (M)** `agenda.ts`: cortes só do banco, tipos novos, `chave`, `info`, situação `espera`. Atualizar `agenda.teste.ts`
   (casos 1, 2, 9). Verificar: `npm run test:agenda`.
3. **V2-3 (M)** `tarefas.ts` (`montarSemana`, `validarTarefa`, `chaveDe`, `contagemDoDia`) + `tarefas.teste.ts` (casos 3–8).
4. **V2-4 (P)** `textos.ts` v2: títulos, detalhes, botões e horas sugeridas da tabela "Textos"; passos da v1 reaproveitados.
5. **V2-5 (M)** `tarefas.server.ts` + `agenda.server.ts` (3 semanas, colunas novas, salvas). Verificar: `npx tsc --noEmit`.
6. **V2-6 (M)** `action` e loader de `videos-agenda.tsx` (intents, `?dia=`, resposta de fetcher x redirect).
7. **V2-7 (M)** `FaixaSemana` + `TarefaLinha` (estados, caixa com `useFetcher` otimista, menu `⋯`, Mover com chips).
8. **V2-8 (M)** `FormTarefa` (criar/editar, "Mais opções", erros por campo).
9. **V2-9 (M)** Montar a página (título com navegação de semana, faixa, card do dia, coluna "Ficou para trás"/"Sai sozinho").
10. **V2-10 (P)** Cartão `HojeNosVideos` v2 no Painel; apagar `AgendaItem.tsx`.
11. **V2-11 (P)** Verificação completa (abaixo), `npm run build`, commit + push; conferir a migration 027 no log do Coolify.
12. **V2-12 (P)** Docs: status em `docs/README.md`, aviso em `agenda-videos.md`, decisão em `decisoes.md`.
- **V2-13 (M, só se o dono disser sim na pergunta 1)** Repetir toda semana: campo `repete` (ENUM 'nao','semanal') + `repete_ate`
  na mesma tabela (entra já na 027 se a resposta vier antes); o núcleo projeta a tarefa nas semanas seguintes; concluir/mover uma
  ocorrência grava um ajuste com chave `rep:<id>:<dia>`.

Estimativa total: **M/G** (uma sessão de ~3–4 h para V2-1 a V2-12). V2-7 a V2-9 rendem mais em Opus; V2-1 a V2-6 e V2-10 a
V2-12 podem ir em Sonnet seguindo este plano.

## Riscos e cuidados
- **Datas**: `created_at`, `publish_at`, `feito_em` são UTC; converter com `horaBR` (nunca `toISOString().slice(0,10)`). Coluna
  `dia`/`dia_original` é `DATE` em horário de Brasília (não converter). O driver pode devolver `DATE` como `Date` à meia-noite
  UTC: ler com `String(v).slice(0,10)` ou formatar em UTC, nunca em fuso local.
- **Mover não muda o robô** (prazo de domingo 9h, criação no sábado 3h). Deixar isso escrito na tela (aviso do detalhe).
- **Chave estável**: depende do dia **do calendário**; se o dono mudar `MARCA.video.longo.calendario` (ex.: Resumo na sexta), os
  ajustes antigos ficam órfãos (inofensivo: só não se aplicam). Não usar `longoId` na chave das tarefas de aprovar/subir.
- **Semana com ajuste para outra semana**: o núcleo tem que montar anterior + atual + seguinte antes de filtrar (teste 4).
- React Router: loader e action na mesma rota; `useFetcher` com `action="/admin/videos/agenda"` no Painel; navegação por clique
  pede `.data` (routePath). Rodar `npm run build` antes do push.
- Painel não pode quebrar: tabela ausente ou consulta com erro = agenda sem ajustes (`.catch`).
- Acessibilidade: caixa de marcar com `aria-pressed` e rótulo; menu `⋯` fecha com `Esc`; alvos de 44 px no celular; foco
  visível `tema.foco` em tudo que é clicável.
- Não perder a v1 no meio: fazer V2-2 a V2-9 sem publicar a página pela metade (commits locais; push só no V2-11).

## Como verificar
- `npm run test:agenda`, `npm run test:menus`, `npx tsc --noEmit` e `npm run build` sem erro.
- **390 px** (`/admin/videos/agenda`): faixa rola de lado e abre no dia de hoje; o título do dia em Anton grande; cada tarefa do
  calendário com número da edição e dado real ("Aprovar o Resumo #N", "7 notícias de ..."); botão verde de largura total;
  "+ NOVA TAREFA" cria uma tarefa e ela aparece na hora certa da lista; "⋯ → Mover para…" move com 1 toque; a caixa marca sem
  recarregar a página; "Ficou para trás" e "Sai sozinho" ficam embaixo.
- **1440 px**: faixa de 7 dias em grade; card do dia à esquerda e coluna de 300 px à direita; nenhum item de corte que não
  exista no banco; notícia quente não aparece (está desligada).
- Mover "Aprovar o Resumo" de sábado para segunda: aparece na semana seguinte com o aviso do prazo; "Voltar ao original" devolve.
- `/admin` (Painel): cartão "Hoje nos vídeos" só com as tarefas de hoje, caixa de marcar funcionando, linha "ficou para trás"
  quando houver.
- Teclado: Tab percorre faixa → caixa → botão → "Como fazer" → `⋯`; `Esc` fecha o menu.

## Perguntas em aberto (para o dono)
1. **Tarefas que se repetem**: quer marcar uma tarefa sua como "toda semana" (ex.: "Gravar gameplay, toda terça 15h")?
   *Recomendação: sim* (V2-13, pouco a mais se decidido antes da migration).
2. **Arrastar com o mouse** no computador além do "Mover para…" (1 toque)? *Recomendação: não agora*; o "Mover" funciona no
   celular e no computador igual. Dá para acrescentar depois sem mudar o banco.
3. **Vídeos curtos dos longos**: mostrar a tarefa opcional "Criar os vídeos curtos do Resumo #N" no domingo (e da Lista na
   quinta), ou não lembrar disso? *Recomendação: mostrar como OPCIONAL* (dá para esconder por semana pelo `⋯`).
