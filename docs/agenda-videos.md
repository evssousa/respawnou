# Agenda de vídeos no /admin (plano, 2026-12-03)

> **Substituída pela v2 em 2026-12-19 ([agenda-videos-v2.md](agenda-videos-v2.md)).** Este arquivo fica só como histórico (a v2 tem migration 027 e checklist manual).

## Objetivo
Mostrar no painel, sem o dono precisar lembrar do calendário: **o que fazer HOJE nos vídeos, como fazer (passos curtos +
botão para a tela certa), o que sai sozinho e os próximos dias**. Tudo derivado do calendário (`app/marca.ts`) e do banco,
**sem migration e sem checklist manual**.

## Contexto
- O calendário existe só no código: `MARCA.video.longo.calendario` e `MARCA.video.quente` (`app/marca.ts`), regras puras
  em `app/video/longo/calendario.ts` e `quente.ts`, Decisão 10 em `video-horizontal.md`. O dono se perde entre
  `/admin/videos`, `/admin/videos/youtube`, `/admin/tiktok` e o "Precisa de você" (que só conta pendências, sem dizer quando
  nem como).
- Estado já existe no banco: `video_longos` (`tipo` resumo/lista, `status` aguardando/aprovado/gerando/pronto/falhou/descartado,
  `error` = `AVISO_PRAZO` quando passou do prazo, `youtube_status = 'publicado'` quando o dono marcou que subiu,
  `created_at` em UTC), `video_jobs` (cortes com `longo_id`, `bloco`, `publish_at` UTC, `status`; notícia quente com
  `serie = 'quente'`), `social_posts` (`network='tiktok' AND status='inbox'`).
- Semana de 29/11/2026 = B; 06/12/2026 = A (`semanasA: "pares"`).

## Onde aparece
1. **Painel (`/admin`)**: cartão **"Hoje nos vídeos"** logo abaixo dos 4 `Stat`, largura total, antes da grade "Últimas
   execuções / Precisa de você".
2. **Página nova `/admin/videos/agenda`**: aba **"Agenda"** no grupo Redes Sociais (antes de "Vídeos"), com a semana
   inteira (domingo a sábado) e o guia "Como fazer" de cada item.

## Arquivos afetados
Criar:
- `app/video/agenda/agenda.ts` — NÚCLEO puro (sem banco, sem `MARCA`; relógio e calendário injetados).
- `app/video/agenda/textos.ts` — DO SITE: títulos, passos e links (pt-BR).
- `app/video/agenda/agenda.server.ts` — lê o banco e monta a entrada do núcleo.
- `app/video/agenda/agenda.teste.ts` — testes (padrão `node:assert/strict` + `tsx`, igual a `app/admin-menus/menus.teste.ts`).
- `app/video/agenda/ui/AgendaItem.tsx`, `app/video/agenda/ui/HojeNosVideos.tsx` — componentes.
- `app/routes/admin/videos-agenda.tsx` — página da semana.
Alterar:
- `app/routes.ts` (rota nova no layout `admin-grupo-redes`, ANTES de `videos/longos`):
  `route("videos/agenda", "routes/admin/videos-agenda.tsx", { id: "admin-videos-agenda" })`.
- `app/admin-menus/menus.ts` (aba nova) e `app/admin-menus/menus.teste.ts` (1 assert).
- `app/routes/admin/home.tsx` (loader + cartão).
- `package.json` (script `test:agenda`).
- `docs/README.md` (status), `docs/modulo-video.md` (1 linha citando o módulo novo como copiável).

## Modelo de dados do núcleo (`agenda.ts`)
```ts
export type Quem = "voce" | "auto";
export type Situacao = "feito" | "agora" | "atrasado" | "agendado" | "falhou" | "sem";
export type Tipo =
  | "aprovar_resumo" | "subir_resumo" | "aprovar_lista" | "subir_lista"
  | "corte_resumo" | "corte_lista" | "quente" | "tiktok_inbox";
export interface ItemAgenda {
  tipo: Tipo; dia: string /* AAAA-MM-DD */; hora: number; quem: Quem; situacao: Situacao;
  detalhe: string;            // frase curta da situação (ver tabela)
  longoId?: number; n?: number; // n = número do corte ou qtde no TikTok
}
export interface EstadoLongo { id: number; status: string; prazoPassou: boolean; publicadoYT: boolean; criadoDia: string }
export interface EstadoCorte { longoId: number; bloco: number; status: string; publicaDia: string | null; saiu: boolean }
export interface EstadoAgenda {
  longos: EstadoLongo[];   // resumos e listas criados de (domingo-1) a (domingo+6), dia BR
  cortes: EstadoCorte[];   // video_jobs com longo_id dos longos acima
  quentes: string[];       // dias BR em que saiu notícia quente nesta semana
  tiktokInbox: number;
}
export function agendaDaSemana(domingo: string, agora: { dia: string; hora: number },
  cal: CalendarioLongo, quente: { dias: number[]; soSemanaB: boolean; ligado: boolean },
  e: EstadoAgenda): Record<string, ItemAgenda[]>; // chave = dia, 7 chaves, itens ordenados por hora
export function agendaDeHoje(...mesmos argumentos sem domingo): { voce: ItemAgenda[]; auto: ItemAgenda[]; proximo: ItemAgenda | null };
```
Importar de `../longo/calendario`: `somarDias`, `diaDaSemana`, `domingoDe`, `ehSemanaA`, `proximoDia`, `quantosCortes`, `agendaDosCortes`.

### Regras (D = domingo da semana, A = `ehSemanaA(D)`)
O Resumo **publicado** no domingo D é o criado em D-1 (sábado anterior); o Resumo criado no sábado D+6 é o da semana seguinte.
A Lista da semana A é a criada em D+3 (quarta).

| Dia | Item | Quem | Hora | Longo/estado usado |
|---|---|---|---|---|
| D (dom) | `subir_resumo` | você | 11 | Resumo com `criadoDia = D-1` |
| D+1, D+2, D+3 (+ D+5 se B) | `corte_resumo` n=1..k | auto | `cal.cortes.hora` | slots de `agendaDosCortes("resumo", D, quantosCortes(...), D, cal)`; se existir corte no banco com `publicaDia`, usar esse dia |
| D+3 (só A) | `aprovar_lista` | você | `cal.lista.criarHora` | Lista com `criadoDia = D+3` |
| D+4 (só A) | `subir_lista` | você | 11 | a mesma Lista |
| D+4, D+5, D+6 (só A) | `corte_lista` n=1..3 | auto | 12 | slots de `agendaDosCortes("lista", D+4, ...)` |
| dias de `quente.dias` (só B se `soSemanaB`) | `quente` | auto | `inicioHora` | `quentes` inclui o dia? |
| D+6 (sáb) | `aprovar_resumo` | você | `cal.resumo.criarHora` | Resumo com `criadoDia = D+6` |
| hoje (só no "hoje") | `tiktok_inbox` | você | 0 | se `tiktokInbox > 0` |

Não usar números fixos de dia: tudo vem de `cal` (dias/horas) e `quente`, para servir a outros sites.

### Situação (primeira regra que bater vence)
- **aprovar_resumo / aprovar_lista**: sem longo e (dia futuro ou hora < criarHora) → `agendado` "O rascunho chega às 3h".
  Sem longo e já passou → `falhou` "O rascunho não foi criado. Crie à mão." Longo `aguardando` + `prazoPassou` → `atrasado`
  "Passou do prazo (domingo 9h). Ainda dá para aprovar à mão." Longo `aguardando` → `agora` "Rascunho pronto: revise e aprove
  até domingo 9h" (Lista: "revise e aprove hoje"). `aprovado`/`gerando` → `feito` "Aprovado. Montando o vídeo." `pronto` →
  `feito` "Aprovado e montado." `falhou` → `falhou` "A montagem falhou. Abra para tentar de novo."
- **subir_resumo / subir_lista**: sem longo → `sem` "Não houve vídeo nesta semana." `publicadoYT` → `feito` "No YouTube ✓".
  `pronto` e (dia < hoje, ou dia = hoje e hora >= 11) → `agora` (se dia < hoje: `atrasado`) "Pronto para subir no YouTube".
  `pronto` antes das 11h → `agendado` "Pronto. Suba às 11h." `aguardando` → `atrasado` "Ainda não foi aprovado." `aprovado`/
  `gerando` → `agendado` "Montando…". `falhou` → `falhou`.
- **corte_***: `saiu` → `feito` "Saiu". Corte `aguardando` → `agora` "Esperando sua aprovação". `pronto`/`aprovado`/`gerando` →
  `agendado` "Sai às 12h". `falhou` → `falhou`. Sem corte: dia passou → `sem` "Não saiu (o vídeo longo não ficou pronto)";
  senão `agendado` "Nasce quando o vídeo longo ficar pronto".
- **quente**: dia em `quentes` → `feito` "Saiu uma notícia quente". Dia passado → `sem` "Nenhuma notícia passou de 150 visitas"
  (usar `quente.visitas` no texto). Senão `agendado` "Sai sozinha se uma notícia bombar (sem revisão)".
- **tiktok_inbox**: `agora` com `n`.
- `agendaDeHoje`: `voce` = itens de hoje com quem=você + itens de QUALQUER dia da semana em `agora`/`atrasado` (não deixar
  esquecido) sem repetir; `auto` = itens auto de hoje; `proximo` = primeiro item com quem=você de dia > hoje (para "Próxima
  tarefa sua: sábado, aprovar o Resumo").

## `textos.ts` (DO SITE, textos prontos)
```ts
export const TEXTOS: Record<Tipo, { titulo: (n?: number) => string; passos: string[]; botao?: string; link: (longoId?: number) => string }> = {
  aprovar_resumo: { titulo: () => "Aprovar o Resumo da semana", botao: "Abrir o Resumo",
    link: (id) => id ? `/admin/videos/youtube/${id}` : "/admin/videos/youtube/novo",
    passos: ["Abra o Resumo e confira as 7 notícias e o roteiro.", "Corrija o que aparecer em \"Falta corrigir\".",
      "Clique em Aprovar até domingo 9h. Sem aprovação, ele não sai."] },
  subir_resumo: { titulo: () => "Subir o Resumo no YouTube", botao: "Abrir o passo Publicar",
    link: (id) => id ? `/admin/videos/youtube/${id}` : "/admin/videos/youtube",
    passos: ["No passo 4 (Publicar), baixe o MP4 e a miniatura.", "No YouTube Studio: Criar → Enviar vídeo; cole título e descrição do painel.",
      "Publique às 11h e volte para marcar \"Já publiquei\" com o link."] },
  aprovar_lista: { titulo: () => "Aprovar a Lista da semana", botao: "Abrir a Lista", link: (id) => id ? `/admin/videos/youtube/${id}` : "/admin/videos/youtube/novo",
    passos: ["Abra a Lista e confira os itens e o roteiro.", "Corrija o que aparecer em \"Falta corrigir\".", "Clique em Aprovar hoje, para ela ficar pronta até quinta 11h."] },
  subir_lista: { titulo: () => "Subir a Lista no YouTube", botao: "Abrir o passo Publicar", link: (id) => id ? `/admin/videos/youtube/${id}` : "/admin/videos/youtube",
    passos: ["No passo 4 (Publicar), baixe o MP4 e a miniatura.", "No YouTube Studio, envie e cole título e descrição.", "Publique às 11h e marque \"Já publiquei\"."] },
  corte_resumo: { titulo: (n) => `Corte ${n} do Resumo (vertical)`, botao: "Ver vídeos", link: () => "/admin/videos",
    passos: ["Sai sozinho às 12h no Instagram.", "No TikTok ele chega como rascunho: abra o app, publique e marque \"Já postei\" em TikTok."] },
  corte_lista: { /* igual ao corte_resumo, título `Corte ${n} da Lista (vertical)` */ },
  quente: { titulo: () => "Notícia quente (se houver)", link: () => "/admin/videos",
    passos: ["Automática: sai sem revisão se uma notícia passar de 150 visitas em 3 h.", "Se sair algo errado, use \"Tirar do ar\" em Vídeos."] },
  tiktok_inbox: { titulo: (n) => `${n} vídeo(s) esperando no app do TikTok`, botao: "Abrir TikTok", link: () => "/admin/tiktok",
    passos: ["Abra o app do TikTok → caixa de entrada (rascunhos).", "Publique como público.", "Volte aqui e clique em \"Já postei\"."] },
};
export const NOMES_DIA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
```
(Os números 150/3 h podem vir de `MARCA.video.quente`; os horários "domingo 9h"/"11h" de `MARCA.video.longo.calendario`. Montar as
frases com eles se for simples; texto fixo é aceitável.)

## `agenda.server.ts`
- `carregarAgenda(agora = new Date())`: `br = horaBR(agora)` (de `~/social/core/agenda`), `D = domingoDe(br.dia)`.
- 3 consultas em `Promise.all`, cada uma com `.catch(() => [])` (falha nunca derruba o Painel):
  1. `SELECT id, tipo, status, error, youtube_status, created_at FROM video_longos WHERE status <> 'descartado' AND created_at >= ? AND created_at < ?`
     com `instanteBR(D-1, 0)` e `instanteBR(D+7, 0)`; `criadoDia = horaBR(created_at).dia`; `prazoPassou = error === AVISO_PRAZO`;
     `publicadoYT = youtube_status === 'publicado'`. Se houver 2 do mesmo tipo no mesmo dia, ficar com o de maior id.
  2. `SELECT longo_id, bloco, status, publish_at, serie, created_at FROM video_jobs WHERE (longo_id IN (...) ) OR (serie = 'quente' AND created_at >= ?)`.
     Corte `saiu` = status `pronto` e `publish_at <= agora` (conferir no código de `/admin/videos` qual status significa "publicado"
     e usar o mesmo critério; se existir status de publicado, usar ele). `publicaDia = horaBR(publish_at).dia`. Quentes: dia BR do `created_at` com status `pronto`.
  3. TikTok inbox: mesma consulta de `pendencias.server.ts`.
- Devolve `{ semana: agendaDaSemana(...), hoje: agendaDeHoje(...), dias: [D..D+6], hojeDia: br.dia, semanaA: boolean }` já
  serializável. Se `!cal.ligado`, devolve `null` e o cartão mostra "Calendário de vídeos desligado em marca.ts".

## Direção visual
Mesmo tema "Central de Comando" do painel (preto + verde-limão), cara de **ordem do dia de missão**: uma lista curta e
decidida, não um calendário de grade. O olho vê primeiro **o que é seu hoje** (com botão), depois **o que sai sozinho**,
por último **a próxima tarefa**. Evitar: grade 7×N de calendário no celular, cores novas, ícones de biblioteca nova.

Tokens (já em `app/app.css`): fundo `bg-ink`/`bg-ink-2`, cartão `Card` de `app/components/admin-ui.tsx`, texto `text-paper`
(títulos) e `text-body` (passos), secundário `text-muted`, bordas `border-line`/`border-line-soft`, destaque `text-acc`
/`bg-acc` (#c8ff2e), alerta `text-warn` (#ffb020). Fonte de rótulos e horas: `font-mono` (JetBrains Mono) 11–12 px,
maiúsculas, `tracking-wider`; títulos de item `font-sans` 15 px `font-semibold`; títulos de seção pelo `Card`. Cantos retos
(o painel não usa raio), sem sombra. Espaço: `gap-3` entre itens, `p-3` em cada item.

Marcadores de situação (quadrado 8×8 px antes do título + rótulo mono à direita):
- `agora` → quadrado `bg-acc`, rótulo `HOJE` em `text-acc`, borda esquerda 2 px `border-acc` no item.
- `atrasado` → `bg-warn`, rótulo `ATRASADO` `text-warn`, borda esquerda 2 px `border-warn`.
- `falhou` → `bg-warn`, rótulo `FALHOU`.
- `agendado` → quadrado vazado `border border-muted`, rótulo com a hora `12:00` `text-muted`.
- `feito` → `✓` em `text-acc`, título em `text-muted` (sem riscar), rótulo `FEITO`.
- `sem` → `—` `text-muted`, item com `opacity-60`.
Selo de quem faz, mono 10 px: `VOCÊ` (`border border-acc text-acc px-1.5`) ou `AUTO` (`border border-line-soft text-muted px-1.5`).

## Componentes
**`AgendaItem`** (props: `item`, `expandido?: boolean`):
- Linha 1: marcador · título (`TEXTOS[tipo].titulo(n)`) · à direita selo `VOCÊ/AUTO` + hora mono `11:00`.
- Linha 2: `detalhe` em `text-sm text-body`.
- "Como fazer": `<details>` nativo (funciona sem JS e no celular), `summary` "Como fazer" mono 11 px `text-acc` com `▸` que
  gira 90° (`transition-transform`); dentro, `<ol>` numerado `text-sm text-body` com os `passos`. Aberto por padrão quando
  `situacao` é `agora` ou `atrasado` e `quem === "voce"`.
- Botão: só para quem=você e situação `agora`/`atrasado`/`falhou`: `Button` de `admin-ui.tsx` como `Link` (ou `<Link>` com as
  mesmas classes do `Button` primário), texto `TEXTOS[tipo].botao` + " →", alvo `link(longoId)`. No celular ocupa a largura
  toda (`w-full sm:w-auto`), altura mínima 44 px.
- Foco: `focus-visible:outline focus-visible:outline-2 focus-visible:outline-acc` no `summary` e no botão.

**`HojeNosVideos`** (cartão do Painel; props = `hoje` do loader):
- `Card title="Hoje nos vídeos"`, com `aside`/link à direita no topo "Ver a semana →" para `/admin/videos/agenda`
  (se `Card` não aceitar aside, colocar o link na primeira linha do conteúdo, alinhado à direita, mono 12 px `text-acc`).
- Subtítulo mono 11 px `text-muted`: `QUINTA, 03/12 · SEMANA B` (B/A com uma dica `title="Semana A tem Lista na quinta"`).
- Bloco "Sua parte": itens `voce` com `AgendaItem`. Vazio → linha `✓ Nada para você hoje nos vídeos.` em `text-acc`.
- Bloco "Sai sozinho": itens `auto` compactos (só linha 1 + detalhe, sem "Como fazer"). Vazio → "Nada automático hoje."
- Rodapé: `proximo` → "Próxima tarefa sua: **Sábado** às 03:00 · Aprovar o Resumo da semana" (`text-sm text-muted`, dia em `text-paper`).
- Carregando: não há (dados vêm do loader). Erro/consulta falhou: itens simplesmente faltam; se `null` → aviso "Calendário de
  vídeos desligado" em `Notice tone="warn"`.
- Celular: blocos empilhados. Tela larga (≥ md): "Sua parte" e "Sai sozinho" em 2 colunas `md:grid-cols-[3fr_2fr] gap-4`.

**Página `/admin/videos/agenda`** (`videos-agenda.tsx`):
- `PageTitle` "Agenda de vídeos", `aside` mono `SEMANA A — COM LISTA` ou `SEMANA B — SEM LISTA`.
- Topo: o mesmo `HojeNosVideos` (reuso).
- Depois: 7 blocos de dia, domingo a sábado. Cabeçalho de cada dia: `font-display` (Anton) 20 px maiúsculo "QUINTA 03/12";
  o dia de hoje com `text-acc` e etiqueta `HOJE`; dias passados `opacity-70`. Itens com `AgendaItem` (todos com "Como fazer").
  Dia sem itens: "Dia livre." `text-muted`.
- Celular: lista vertical. ≥ lg: grade `lg:grid-cols-2` dos blocos de dia (hoje primeiro não; manter ordem dom→sáb).
- Rodapé `text-xs text-muted`: "Horários de Brasília. O calendário vem de app/marca.ts (Decisão 10, video-horizontal.md)."
- Loader: `requireAdmin` + `carregarAgenda()`; `meta = adminMeta("Agenda de vídeos")`.

## Passos
1. **AV1** Criar `app/video/agenda/agenda.ts` com os tipos e `agendaDaSemana`/`agendaDeHoje` (regras acima). Cabeçalho
   `// NÚCLEO (copiar igual para outro site)`. Sem import de `~/marca` nem do banco.
2. **AV2** Criar `app/video/agenda/agenda.teste.ts` e o script `"test:agenda": "npx tsx --tsconfig tsconfig.json app/video/agenda/agenda.teste.ts"`.
   Casos (com `cal`/`quente` copiados de `MARCA`, importando `MARCA` só no teste):
   a) semana de 2026-11-29 (B): itens em dom (subir_resumo), seg/ter/qua/sex (corte_resumo 1–4), qui e sáb (quente), sáb (aprovar_resumo); nada de Lista.
   b) semana de 2026-12-06 (A): qua `aprovar_lista`, qui `subir_lista` + `corte_lista 1`, sex/sáb cortes 2–3, cortes do Resumo só seg–qua, sem quente.
   c) Resumo `aguardando` + `prazoPassou` → `atrasado`; aparece em `agendaDeHoje(...).voce` mesmo vendo da segunda.
   d) Resumo `pronto` sem `publicadoYT`, domingo 10h → `agendado`; 11h → `agora`; com `publicadoYT` → `feito`.
   e) Sábado 02h sem longo → `aprovar_resumo` `agendado`; sábado 05h sem longo → `falhou`.
   f) `proximo` na quinta 2026-12-03 (B, nada pendente) = `aprovar_resumo` de sábado 05/12.
   g) Corte com `publicaDia` diferente do slot fica no dia do banco.
   Rodar com `C:\` maiúsculo (memória: Vitest/letra do disco; vale por precaução).
3. **AV3** Criar `app/video/agenda/textos.ts` (textos acima).
4. **AV4** Criar `app/video/agenda/agenda.server.ts` (`carregarAgenda`). Antes, conferir em `app/routes/admin/videos.tsx` /
   `app/video` qual status de `video_jobs` significa "já publicado" e ajustar o critério `saiu`.
5. **AV5** Criar `ui/AgendaItem.tsx` e `ui/HojeNosVideos.tsx`.
6. **AV6** Página `app/routes/admin/videos-agenda.tsx` + rota em `app/routes.ts`.
7. **AV7** Aba: em `menus.ts`, grupo `redes`, inserir **antes** de `videos`:
   `{ id: "agenda", rotulo: "Agenda", to: "/admin/videos/agenda", prefixos: ["/admin/videos/agenda"] }` (a primeira aba que
   casa vence, ver `ativo.ts`). Em `menus.teste.ts`: `assert.equal(t("/admin/videos/agenda"), "redes/agenda");` e conferir que
   `t("/admin/videos")` continua `"redes/videos"`. Se `tipos.ts` tiver união fechada de ids de aba, acrescentar `"agenda"`.
8. **AV8** Painel: em `home.tsx`, `carregarAgenda().catch(() => null)` no `Promise.all` do loader e `<HojeNosVideos>` logo
   após a grade de `Stat`.
9. **AV9** `npx tsc --noEmit`, `npm run test:agenda`, `npm run test:menus`, `npm run build`; conferir no navegador (abaixo);
   atualizar `docs/README.md` (status ✅ e Próximos passos), commit e push.

## Riscos e cuidados
- Datas: todo `created_at`/`publish_at` é UTC; converter com `horaBR`, nunca `toISOString().slice(0,10)` direto (erra das 21h às 24h).
- Rota nova precisa ficar no layout `admin-grupo-redes` e ANTES de `videos/longos`/`videos/youtube/:id` (não colide, mas mantém a ordem lógica).
- React Router: loaders usam o `routePath` (navegação por clique pede `.data`); rodar `npm run build` antes do push.
- Painel não pode ficar lento nem quebrar: consultas com `.catch`, nada de N+1 (as 3 consultas são fixas).
- Não persistir nada: se o dono quiser marcar "feito" algo que o banco não sabe (ex.: publicou no TikTok), o caminho é o
  botão "Já postei" que já existe em `/admin/tiktok` e "Já publiquei" no passo Publicar.
- Não mexer no robô nem em `calendario.ts` (só importar).

## Como verificar
- `npm run test:agenda` e `npm run test:menus` passam; `npx tsc --noEmit` e `npm run build` sem erro.
- `/admin` em 390 px: cartão "Hoje nos vídeos" logo abaixo dos números; hoje (qui 03/12, semana B) mostra "Sai sozinho:
  Notícia quente (se houver)" e "Próxima tarefa sua: Sábado às 03:00 · Aprovar o Resumo da semana"; botão de largura total
  quando houver item seu; "Como fazer" abre e fecha com toque.
- `/admin/videos/agenda` em 390 px e 1440 px: aba "Agenda" acesa; 7 dias dom→sáb, hoje destacado em verde-limão; semana B
  sem Lista. Em 1440 px os dias ficam em 2 colunas e o cartão de hoje em 2 colunas.
- `/admin/videos` continua com a aba "Vídeos" acesa.

## Perguntas em aberto
Nenhuma que bloqueie. Opcional para o dono depois: mostrar também o vertical diário e os carrosséis manuais do Instagram
quando forem religados (hoje estão desligados, por isso ficam fora).
