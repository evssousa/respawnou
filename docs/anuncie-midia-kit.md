# Anuncie (página única) + Mídia kit (página e PDF)

> **2026-11-28 (dono):** mídia kit **desativado** enquanto os números são baixos. Liga/desliga em `/admin/anuncios/ajustes → Mídia kit`
> (`settings.media_kit_ativo`, padrão desligado). Desligado: `/midia-kit` manda o público para `/anuncie` (302) e o card some do
> `/anuncie`; o admin logado vê a página com um aviso, sem cache público.

Plano de 2026-11-28, escrito pelo `planejador`. Executor: Sonnet, na ordem dos passos AK1 a AK14. Piloto no Respawnou;
módulo copiável `app/midia-kit/` (mesmo padrão de `app/visitas/` e `app/patrocinado/`) para animeprofile, vibecoin e criasite.

Marcadores: **[COMUM]** = igual nos 4 sites (copiar sem mexer) · **[SITE]** = muda em cada site.

## Objetivo

1. Juntar `/anuncie` e `/conteudo-patrocinado` numa página só, **`/anuncie`**, que vende os formatos (matéria patrocinada
   com pacotes e preços do painel, parcerias sob consulta, aviso sobre os banners do AdSense) e contém os termos do patrocinado.
2. Criar o **Mídia kit** em **`/midia-kit`**: uma página do site com público, números reais (com fonte e data), editorias,
   formatos e preços, regras, Rede Kest e contato, que também sai em **PDF A4 de 2 páginas** pelo botão "Baixar PDF".

## Contexto

- `/anuncie` (`app/routes/advertise.tsx`) é uma `StaticPage` antiga: 4 formatos genéricos (Display, Patrocinado, Módulo da
  home, Lançamento), "mídia kit enviado sob pedido" e um botão de e-mail. `/conteudo-patrocinado`
  (`app/routes/sponsored-terms.tsx`) tem os termos das matérias patrocinadas, no ar e com pagamento real desde 2026-11-28
  (`docs/patrocinado.md`). O dono decidiu (2026-11-28) que **são a mesma coisa**: uma página só.
- A decisão antiga "mídia kit só depois do AdSense" (2026-11-15) foi **revogada pelo dono em 2026-11-28**: fazer agora.
- O plano piloto do criasite (`criasite/docs/midia-kit.md`) serve de base para as regras de honestidade (todo número com
  fonte e data, nada de "milhares de leitores"), para o CSS de impressão e para a ideia de módulo copiável. Diferenças
  aqui: o mídia kit é **uma página própria** (não fica dentro do `/anuncie`), os preços **são públicos** (vêm do painel), o
  cliente **envia o próprio texto** e **não há relatório de visitas** (decisões do patrocinado, que valem acima do plano do
  criasite; isso resolve a pergunta 10 de `patrocinado.md`).
- **Preços:** o dono está implementando em paralelo `settings.sponsored_prices`, lido por `app/patrocinado/precos.ts`
  (com o `config.ts` como reserva). As duas telas leem **dessa fonte**, nunca de `PACOTES`/`DURACOES` direto.
- **Números reais** vêm do módulo `app/visitas/` (tabelas `visit_daily` e `visit_dims`, sem robôs, sem a visita do dono,
  sem cookie). A coleta começou em **2026-11-19**: em 28/11 há só 9 dias fechados. Por isso o período é dinâmico (até 30 dias)
  e a página diz o período real (AK3).
- O Respawnou é **só tema escuro** ("Central de Comando", `app/app.css`). A impressão é a única versão clara (papel branco).
- Não misturar com o AdSense (`adsense.md`, `anuncios.md`): o site **não vende banner direto**; as duas páginas ficam sem
  `<AdSlot>` e entram na lista `NO_ADS` (`app/lib/ads.ts`).

## Decisões deste plano (com o porquê)

| Assunto | Decisão | Por quê |
|---|---|---|
| Endereço da página única | **`/anuncie`** fica; **`/conteudo-patrocinado` → 301 para `/anuncie`** | `/anuncie` é curto, já está no rodapé desde o início, é o termo que as marcas procuram e cobre todos os formatos. "Conteúdo patrocinado" nasceu hoje e tem pouca força no Google. |
| Âncoras antigas | O 301 vai **sem `#`** e a página nova **reaproveita os mesmos `id`** dos termos (`como-funciona`, `pacotes`, `regras`, `nao-aceitamos`, `independencia`, `pagamento`, `tempo-no-ar`, `reembolso`, `relatorio`, `contato`) | Quando o `Location` do redirecionamento não tem `#`, o navegador mantém o `#` do link original: `/conteudo-patrocinado#pagamento` cai em `/anuncie#pagamento`. |
| `ROTA_TERMOS` | passa a ser **`/anuncie#como-funciona`** | Selo da matéria, rodapé dos e-mails e checkbox do link do cliente levam direto ao começo dos termos. |
| Mídia kit indexado? | **`noindex, follow`**, fora do sitemap e do rodapé; linkado a partir do `/anuncie` | O texto repete o `/anuncie` (conteúdo duplicado), os números mudam todo dia e o público é o anunciante que recebeu o link. Quem procura no Google acha o `/anuncie`, que é a página de SEO. |
| PDF | **CSS de impressão + botão que chama `window.print()`** ("Salvar como PDF" do navegador) | Zero dependência, zero custo, sem Chromium na VPS (Puppeteer/Playwright pesam ~300 MB e travam o build do Coolify), e o PDF sai com os números do momento. `sharp`/ffmpeg não geram PDF. Gerar PDF por código (pdfkit) duplicaria o layout. |
| Números na página `/anuncie` | **Não**: os números ficam só no mídia kit | A página pública não precisa expor números ainda pequenos; o anunciante interessado clica no kit. |
| Venda de banner direto | **Não**: card informativo "os banners são do Google AdSense" | Mesma regra do piloto do criasite; evita misturar com a política do AdSense. |

---

## Arquivos afetados

Criar:
- `app/midia-kit/tipos.ts` **[COMUM]**: tipos (`Numero`, `EstadoNumero`, `ManualKit`, `DadosKit`).
- `app/midia-kit/regras.ts` **[COMUM]**: funções puras (período, estado de número manual, formatação, mailto, checagem de frases).
- `app/midia-kit/rede.ts` **[COMUM]**: os 4 sites da Rede Kest.
- `app/midia-kit/config.ts` **[SITE]**: textos do kit do Respawnou, assunto do e-mail, nome do arquivo, chaves manuais.
- `app/midia-kit/dados.server.ts` **[SITE]** (adaptador): junta números automáticos (visitas, matérias, Arcade) e manuais (`settings.media_kit`), com cache.
- `app/midia-kit/manual.server.ts` **[COMUM]**: ler/gravar `settings.media_kit`.
- `app/midia-kit/ui/MidiaKit.tsx` **[COMUM na estrutura, SITE no objeto `SKIN`]**: a tela.
- `app/midia-kit/ui/midia-kit.css` **[SITE nas cores]**: impressão A4.
- `app/midia-kit/midia-kit.teste.ts` **[COMUM]**: testes (rodar com `npx tsx --tsconfig tsconfig.json`).
- `app/midia-kit/README.md` **[COMUM]**: o que é e "Instalar em outro site".
- `app/components/PacotesPatrocinado.tsx` **[SITE]**: cartões de pacote + tempo no ar (usados nas duas páginas).
- `app/routes/midia-kit.tsx`: a rota `/midia-kit`.

Alterar:
- `app/routes/advertise.tsx` (reescrever: página única).
- `app/routes/sponsored-terms.tsx` (vira só o redirecionamento 301).
- `app/routes.ts` (rota `midia-kit`; comentário da rota antiga).
- `app/components/StaticPage.tsx` (prop opcional `toc`).
- `app/lib/site.ts` (`DOC_PAGES`: tirar `/conteudo-patrocinado`, data de `/anuncie`; `mailto` com corpo opcional).
- `app/lib/ads.ts` (`NO_ADS`: incluir `midia-kit` e `conteudo-patrocinado`).
- `app/visitas/config.ts` (`fixos`: `"/midia-kit": "Mídia kit"`).
- `app/visitas/server/consultas.server.ts` **[COMUM]** (nova função `resumoKit`).
- `app/patrocinado/config.ts` (`ROTA_TERMOS`).
- `app/routes/post.tsx` (2 links fixos `/conteudo-patrocinado` → `ROTA_TERMOS`).
- `app/routes/editorial.tsx` (`#patrocinio`: um link só).
- `app/routes/admin/patrocinado.tsx` (card "Mídia kit": números manuais).
- `db/migrations/0NN_links_termos.sql` (próximo número livre; troca o link "Saiba como funciona" nas matérias já gravadas).
- Docs: `docs/README.md`, `docs/decisoes.md`, `docs/patrocinado.md` (PT28 feito), `docs/admin.md`, `docs/arquitetura.md`, `app/patrocinado/README.md`.

---

## Parte A — Dados e regras do mídia kit

### A1. Números: quais são automáticos e quais o dono preenche

| id | Rótulo na tela | Valor | Período e fonte (texto da linha de apoio) | Origem |
|---|---|---|---|---|
| `visitantes` | Visitantes | soma de `visitors` em `visit_daily` | "Últimos N dias · contagem própria" | **automático** |
| `paginas` | Páginas vistas | soma de `pageviews` | idem | **automático** |
| `media` | Visitantes por dia | `round(visitantes / N)` | "Média dos últimos N dias" | **automático** |
| `celular` | Leem no celular | `% aparelho=celular` em `visit_dims` | "Últimos N dias · contagem própria" | **automático** |
| `busca` | Chegam pela busca | `% origem=busca` sobre as entradas de fora (`origem` ≠ `interno`) | idem | **automático** |
| `materias` | Matérias publicadas | soma de `sectionStats()` (só publicadas, sem patrocinadas) | "Hoje · contagem do site" | **automático** |
| `arcade` | Jogos no Arcade | `ARCADE_GAMES.length` | "Jogos próprios, grátis" | **automático** |
| `instagram` | Seguidores no Instagram | campo do painel | "@respawnou.com.br · informado em DD/MM/AAAA" | **manual** (painel) |
| `indexadas` | Páginas no Google | campo do painel | "Google Search Console · informado em DD/MM/AAAA" | **manual** (painel) |

Regras dos números (todas em `regras.ts`, testadas):
- **N (período das visitas)** = número de dias **fechados** com coleta, até 30: de `max(desde, ontem − 29)` a **ontem** (hoje
  fica de fora porque está pela metade). `desde` = primeiro dia em `visit_daily`. Se N < 7, os 5 números de visitas
  **não aparecem** e o bloco mostra a frase "Contagem de visitas começou em DD/MM/AAAA; os números aparecem a partir de
  DD/MM/AAAA." (desde + 7 dias). Em 28/11/2026: N = 9 (19/11 a 27/11).
- Sem banco (dados de exemplo) ou consulta com erro: **nenhum** número automático aparece (nunca ler o `mock-data.ts`).
- Porcentagens: inteiro, arredondado para baixo (`Math.floor`), só se o denominador ≥ 100; senão o número não aparece.
- Valores com separador de milhar pt-BR ("1.234"), **sem arredondar para cima e sem "k"/"mil"**.
- Número manual: aparece se `valor > 0` e a data tem **até 90 dias**; passado disso some do kit e o painel avisa "vencido".
  Data no futuro é recusada no painel.
- Número com valor 0 não aparece.
- Frases do `config.ts` não podem conter número de audiência (mesma checagem `validarTextos` do criasite, A2.7: regex de
  "milhares", "mil visitas", "N leitores/seguidores/acessos", "líder", "o maior"). Números de audiência só existem nos tiles.

### A2. Tipos (`app/midia-kit/tipos.ts`) [COMUM]

```ts
export type IsoDate = string; // AAAA-MM-DD
export type EstadoNumero = "ok" | "sem-dados" | "vencido";
export interface Numero {
  id: string;
  rotulo: string;        // "Visitantes"
  valor: number | null;  // null = não mostra
  sufixo?: string;       // "%"
  apoio: string;         // "Últimos 9 dias · contagem própria"
  auto: boolean;
  destaque?: boolean;    // o 1º tile usa a cor de destaque
}
export interface ManualItem { valor: number | null; data: IsoDate | null }
export interface ManualKit { instagram: ManualItem; indexadas: ManualItem }
export interface Aparelhos { celular: number; computador: number; tablet: number } // porcentagens inteiras
export interface DadosKit {
  hoje: IsoDate;
  visitas: { de: IsoDate; ate: IsoDate; dias: number; desde: IsoDate } | null; // null = sem banco ou N < 7
  coletaDesde: IsoDate | null;
  numeros: Numero[];          // já filtrados (só os que aparecem), na ordem da tabela A1
  aparelhos: Aparelhos | null;
  porEditoria: Record<string, number>; // slug → matérias publicadas
}
```

### A3. Regras puras (`app/midia-kit/regras.ts`) [COMUM]

Funções sem banco e sem `Intl` com fuso (para o teste rodar igual em qualquer máquina), datas `AAAA-MM-DD` em UTC:
`addDays`, `daysBetween`, `formatDateBR` ("28/11/2026"), `mesAnoBR` ("NOV/2026"), `todayInBrazil(now)` (com
`Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" })`, como no criasite), `periodoVisitas(desde, hoje)` →
`{ de, ate, dias } | null` (regra de N acima), `estadoManual(item, hoje, maxDias = 90)`, `pct(parte, total)` (null se
`total < 100`), `numeroBR(n)` (`toLocaleString("pt-BR")`), `mailtoKit(email, assunto, linhas)` (assunto `[Publicidade] `,
corpo unido por `\r\n`, tudo com `encodeURIComponent`), `validarTextos(obj)` → lista de frases proibidas encontradas.

### A4. Configuração do site (`app/midia-kit/config.ts`) [SITE]

Textos exatos (copiar sem reescrever):
- `ROTA_KIT = "/midia-kit"`, `ASSUNTO = "Publicidade"` (o mesmo assunto que a caixa já usa), `ARQUIVO = "Respawnou - Midia kit"`
  (vira o nome sugerido do PDF: `${ARQUIVO} - ${AAAA-MM}`).
- `titulo`: `Fale com quem` + destaque `joga` + `em português` (o JSX monta o `<span>` do destaque).
- `lead`: **O Respawnou é um portal de games brasileiro: notícias todo dia, guias, promoções, lançamentos e um Arcade de
  jogos próprios. Publicidade aqui é sempre marcada e nunca muda a cobertura.**
- `publico.intro`: **Quem lê o Respawnou joga no PC, no console ou no celular e quer saber, em português e sem enrolação, o
  que saiu, o que vale a pena e o que está de graça.**
- `publico.procura` (4 itens): **o que foi anunciado e o que muda para quem joga no Brasil** · **se o PC roda o jogo e quanto
  custa em reais** · **jogos grátis e promoções com prazo** · **o que a crítica achou antes de comprar**.
- `publico.nota`: **Perfil descrito pelo que o site publica e pela contagem de visitas. Não é uma pesquisa com leitores.**
- `notaNumeros`: **Visitas contadas pelo próprio site, sem cookies, sem robôs e sem as visitas da equipe. Seguidores e
  páginas no Google são informados pela equipe na data indicada.**
- `parcerias` (formato 02, `preco: null` = "Sob consulta"):
  1. `Semana de lançamento` — **Divulgação na semana de estreia de um jogo: matéria patrocinada, trailer na matéria e
     destaque combinado. Tudo marcado como publicidade.**
  2. `Módulo da home` — **Patrocínio de um módulo da página inicial, como o calendário de lançamentos ou o de promoções,
     com o nome da marca e a marca "Publicidade".**
- `bannerNota`: **Quando estão ligados, os banners do site são do Google AdSense: o Google escolhe e vende esses anúncios.
  Não vendemos espaço de banner direto nem mudamos onde eles aparecem.**
- `sempre` (regras, 4): **selo "Publicidade" no topo, nos cards e no fim do texto, com o nome de quem pagou** · **links pagos
  com rel="sponsored", como o Google pede** · **revisão da redação antes de publicar** · **sai do site e do Google quando o
  prazo vence**.
- `nunca` (4): **nota, review ou consenso da crítica** · **lugar em listas, "Top 5" ou no destaque da home** · **entrar nas
  "mais lidas", no RSS ou nas redes sociais do site** · **apostas, cripto com promessa de ganho, remédios, conteúdo adulto,
  pirataria ou golpe**.
- `passos` (contato, 3): **Você escreve para contato@respawnou.com.br** · **Mandamos um link pessoal para enviar o texto e
  as imagens** · **Aprovado, você paga por Pix ou cartão e a matéria entra no ar**.
- `corpoEmail` (linhas do mailto): `Olá, equipe Respawnou.`, `""`, `Marca ou produto:`, `Site:`, `Formato (matéria pequena,
  matéria maior ou parceria):`, `Assunto da matéria:`, `Quando gostaria de publicar:`.
- `rodape`: **Mídia kit do Respawnou gerado em {data}. Preços desta data; o valor é confirmado na resposta do e-mail. A
  versão atual fica em respawnou.com.br/midia-kit.**

### A5. Rede Kest (`app/midia-kit/rede.ts`) [COMUM: igual nos 4 sites]

```ts
export const REDE_KEST = [
  { id: "respawnou",    nome: "Respawnou",    dominio: "respawnou.com.br",    assunto: "Games: notícias, guias, promoções e Arcade", patrocinado: true },
  { id: "animeprofile", nome: "Animeprofile", dominio: "animeprofile.com.br", assunto: "Anime: notícias, temporadas e comunidade",  patrocinado: false },
  { id: "vibecoin",     nome: "Vibecoin",     dominio: "vibecoin.com.br",     assunto: "Cripto e finanças pessoais",                patrocinado: false },
  { id: "criasite",     nome: "CriaSite",     dominio: "criasite.app",        assunto: "Criação de sites: ferramentas e guias",     patrocinado: false },
] as const;
```
`patrocinado` vira `true` em cada site quando o módulo `app/patrocinado` for instalado nele (atualizar este arquivo nos 4).
O kit mostra "Matéria patrocinada disponível" ou "Em breve" por site. Texto da seção: **O Respawnou faz parte da Rede Kest,
quatro sites independentes do mesmo responsável. Quer anunciar em mais de um? Peça por e-mail. Na fatura do cartão a
cobrança pode aparecer como RESPAWNOU ou REDE KEST.** (usar `MARCA_FATURA` e `REDE` de `~/patrocinado/config`).

### A6. Números manuais no painel (`settings.media_kit`, sem migration)

`manual.server.ts`: `lerManual()` (lê `settings` `name='media_kit'`, JSON `ManualKit`, cache de 60 s como `ads.server.ts`;
sem banco → tudo `null`) e `salvarManual(m)` (`INSERT ... ON DUPLICATE KEY UPDATE`, igual a `ads.server.ts`).

---

## Parte B — Tela 1: `/anuncie` (página única)

### B1. Direção visual

Continua sendo uma página institucional (`StaticPage`, mesmo cabeçalho "DOC 07 // INSTITUCIONAL", índice lateral e
navegação dos documentos), mas com um **balcão de vendas** antes dos termos: preços grandes em Anton, limites em mono,
verde-limão só no que é ação ou preço. Clima: "tabela de preços de loja séria", nada de banner, gradiente, foto de banco
ou selo de "mais vendido". O olho vê **primeiro** o título e os 2 preços, **depois** o botão "Pedir uma matéria" e o cartão
do mídia kit, **por último** as parcerias, o aviso do AdSense e os termos.

### B2. Tokens (todos de `app/app.css`; não criar cor nova)

Fundo `ink #060807`; cartões `ink-2 #0c110c`; hover/selecionado `ink-3 #111611`; texto principal `paper #eef3ea`; texto
corrido `body #b4bfb0`; apoio `muted #8a9787`; bordas `line #1c241a` e `line-soft #243022`; ação/preço em destaque
`acc #c8ff2e`; aviso `warn #ffb020`. Fontes: títulos `font-display` (Anton, maiúsculas), rótulos `font-mono` (JetBrains
Mono, `text-xs font-bold uppercase` ou `text-[11px]`), texto `font-sans` (Inter, 15–18 px). **Sem raio** (cantos chanfrados
`.ch` 18 px nos blocos, `.chs` 8 px em botões e chips); **sem sombra**. Espaços: `gap-10` entre blocos do `children`,
`gap-5` dentro, `p-5 sm:p-6` nos cartões.

### B3. Estrutura (de cima para baixo)

`StaticPage` com `path="/anuncie"`, `title="Anuncie no"`, `accent="Respawnou"`,
`lead="Matéria patrocinada com preço fechado, parcerias com estúdios e lojas e as regras que valem para todo conteúdo pago. Tudo marcado como publicidade."`,
`toc` (prop nova, AK5) = Matéria patrocinada (`#patrocinado`), Mídia kit (`#midia-kit`), Parcerias (`#parcerias`),
Banners (`#banners`), e depois os 9 títulos das `sections`. `children` = blocos 1 a 4; `sections` = termos (bloco 5).

**Bloco 1 — Matéria patrocinada** `section#patrocinado.flex.flex-col.gap-5` (`aria-labelledby="patrocinado-t"`):
- Kicker mono `text-xs font-bold text-acc`: `> FORMATO 01 · PREÇO FECHADO`.
- `h2#patrocinado-t` `font-display text-4xl sm:text-5xl uppercase leading-[0.95] text-paper`: "Matéria patrocinada".
- `p.max-w-[65ch] text-[17px] leading-relaxed text-body`: **Você envia o texto, as imagens e os links; a redação revisa e,
  se aprovar, você paga e a matéria entra no ar marcada como publicidade, na editoria que escolher.**
- `<PacotesPatrocinado precos={precos} />` (B4) dentro de `div#pacotes` (âncora antiga).
- Linha de editorias: mono `text-[11px] text-muted` "EDITORIAS:" + chips `chs border border-line-soft px-2.5 py-1 font-mono
  text-[11px] font-bold text-paper` para cada item de `EDITORIAS` (Notícias, Artigos, Guias, Promoções) + chip
  `border-warn/50 text-warn` "REVIEWS: NUNCA".
- Ações `flex flex-col gap-3 sm:flex-row sm:items-center`:
  - Principal `a.chs inline-flex min-h-14 items-center justify-center bg-acc px-6 font-display text-2xl uppercase text-ink hover:bg-paper`
    "PEDIR UMA MATÉRIA →" → `mailtoKit(SITE.email, "Publicidade", corpoEmail)`. Largura total no celular (`w-full sm:w-auto`).
  - Secundária `a` mono `text-xs font-bold text-paper underline decoration-acc underline-offset-4 hover:text-acc min-h-11 inline-flex items-center`
    "COMO FUNCIONA ↓" → `#como-funciona`.

**Bloco 2 — Mídia kit** `section#midia-kit` (também recebe a âncora antiga `publico`: `<span id="publico" />` no topo):
`div.ch.scan grid gap-5 border border-line bg-ink-2 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6`.
- Esquerda: mono `text-xs font-bold text-acc` `> MÍDIA KIT · {mesAnoBR(hoje)}`; `h2` `font-display text-3xl sm:text-4xl
  uppercase leading-none text-paper` "Números, público e preços numa página"; `p.text-[15px] text-body` **Visitas dos
  últimos dias com fonte e data, editorias, formatos e regras. Dá para baixar em PDF e mandar para a sua equipe.**
- Direita `flex flex-col gap-2 sm:w-[220px]`: `Link.chs` `min-h-12 bg-acc font-mono text-xs font-bold text-ink hover:bg-paper
  inline-flex items-center justify-center` "VER MÍDIA KIT →" (`/midia-kit`); `a.chs` `min-h-12 border border-line-soft
  font-mono text-xs font-bold text-paper hover:border-acc hover:text-acc inline-flex items-center justify-center gap-2`
  com ícone de download (SVG 16 px, `aria-hidden`, traço 2.5, `currentColor`: seta para baixo + base) "BAIXAR PDF" →
  `/midia-kit?pdf=1` (abre o kit e já chama a impressão, AK8). Usar `<a href>` (navegação completa), não `Link`.

**Bloco 3 — Parcerias** `section#parcerias.flex.flex-col.gap-4`:
- Kicker `> FORMATO 02 · SOB CONSULTA`; `h2` mesmo estilo do bloco 1 em `text-3xl sm:text-4xl`: "Parcerias".
- `ul.grid.gap-3.sm:grid-cols-2`: cada item de `parcerias` como o cartão atual de formato (`ch flex flex-col gap-3 bg-ink-2
  p-5`: código mono `text-[11px] text-muted` "PARCERIA 01", título `font-display text-[26px] uppercase leading-none
  text-paper`, texto `text-[15px] leading-relaxed text-body`, chip no fim `chs self-start border border-line-soft px-2.5
  py-1 font-mono text-[11px] font-bold text-acc` "SOB CONSULTA"). Sem hover (não é link).
- Link de texto `TextLink` "Propor uma parceria por e-mail" → `mailtoKit(..., "Parceria", corpoEmail)`.

**Bloco 4 — Banners** `aside#banners`: `div.ch border border-dashed border-line-soft p-5` com mono `text-[11px] font-bold
text-muted` "BANNERS · GOOGLE ADSENSE" e `p.text-[15px] text-body` = `bannerNota`. Sem link, sem botão.

**Bloco 5 — Termos (as `sections`, `article-body` do `StaticPage`)**, na ordem e com estes `id` (textos atuais de
`sponsored-terms.tsx`, só com os ajustes indicados):
1. `como-funciona` "Como funciona" — o `ol` atual.
2. `regras` "Como a matéria aparece" — `ul` atual.
3. `nao-aceitamos` "O que não aceitamos" — texto atual + no fim, antes de "A recusa não custa nada":
   **sites de apostas com skins ou caixas pagas; cheats e hacks; venda de contas ou chaves fora das lojas oficiais;**
   (ver pergunta 3).
4. `independencia` "Independência" — atual.
5. `pagamento` "Pagamento" — atual (com `FRASE_FATURA`).
6. `tempo-no-ar` "Tempo no ar" — atual.
7. `reembolso` "Reembolso" — atual.
8. `relatorio` "Relatório" — atual.
9. `contato` "Contato" — **Escreva para contato@respawnou.com.br com o assunto “Publicidade”. Respondemos em até 2 dias
   úteis.** (`RESPOSTA_DIAS_UTEIS`; link `TextLink` com `mailtoKit`).

A seção `pacotes` em texto **sai** (os preços ficam no bloco 1; a âncora `#pacotes` está no `div` dos cartões).
O bloco `after` (o botão grande "Pedir mídia kit") **sai**.

### B4. Componente `PacotesPatrocinado` (`app/components/PacotesPatrocinado.tsx`) [SITE]

Props: `precos` (forma de AK1: pacotes com `nome`, `centavos`, `minPalavras`, `maxPalavras`, `maxImagens`, `maxLinks`;
durações com `nome`, `extraCentavos`), `variante?: "tela" | "kit"` (o kit usa títulos menores).
- `div.grid.gap-3.sm:grid-cols-2`: 1 cartão por pacote, `ch flex flex-col gap-4 border border-line-soft bg-ink-2 p-5 sm:p-6`.
  - Nome mono `text-xs font-bold uppercase text-acc` ("MATÉRIA PEQUENA").
  - Preço `font-display text-[56px] sm:text-[64px] leading-none text-paper` com o "R$" em `text-2xl align-top mr-1` e os
    centavos em `text-3xl` (ex.: `R$` `49` `,90`). Variante `kit`: `text-[44px]`.
  - Linha mono `text-[11px] text-muted`: "6 MESES NO AR INCLUÍDOS".
  - `ul` mono `text-[11px] font-semibold text-paper flex flex-col gap-1.5` com marcador `■` `text-acc` `aria-hidden`:
    "150 A 400 PALAVRAS", "ATÉ 2 IMAGENS", "1 LINK" (plural certo: "ATÉ 3 LINKS"; "1 IMAGEM" quando `maxImagens` = 1).
  - Sem hover, sem selo "mais vendido".
- Abaixo, `div.chs.border.border-line.bg-ink.px-4.py-3.font-mono.text-[11px].text-body` "TEMPO NO AR:" + itens separados
  por `·`: "6 MESES · INCLUÍDO", "12 MESES · + R$ 19,90", "PERMANENTE · + R$ 39,90" (valores em `text-paper font-bold`).
  No celular quebra linha naturalmente (`flex flex-wrap gap-x-3 gap-y-1`).
- Preço sempre por `formatarReais`; nunca texto fixo.

### B5. Celular (375 px) e PC (1440 px)

- **375 px:** uma coluna; cartões de pacote empilhados; preço 56 px cabe ("R$ 89,90" ≈ 230 px); botão principal largura
  total, 56 px de altura; bloco do mídia kit com os 2 botões embaixo do texto, largura total; parcerias empilhadas; índice
  no `details` "NESTA PÁGINA (13)". Sem rolagem lateral.
- **1440 px:** coluna de conteúdo (~920 px) + lateral de 280 px fixa com índice e documentos; pacotes lado a lado;
  mídia kit em 2 colunas (texto | botões 220 px); parcerias 2 colunas; termos em `max-w-[720px]`.

### B6. SEO e redirecionamento

- `meta` com dados do loader: título **"Anuncie: matéria patrocinada, preços e regras"**; descrição (≤ 155 caracteres):
  **"Anuncie no Respawnou: matéria patrocinada a partir de R$ 49,90, parcerias com estúdios e lojas, regras do conteúdo pago e mídia kit em PDF."**
  (o valor vem do menor `centavos` dos pacotes). `path: "/anuncie"`, indexável.
- `DOC_PAGES`: remover `/conteudo-patrocinado`; `/anuncie` com `updated` = data do deploy. Rodapé, mapa do site e
  `sitemap.xml` se ajustam sozinhos.
- `sponsored-terms.tsx` vira só `export const loader = () => redirect("/anuncie", 301);` (de `react-router`) e
  `export default function () { return null; }`. Funciona no acesso direto (HTTP 301) e na navegação pelo app (`.data`).
  A rota fica **para sempre** em `routes.ts` (comentário: "301 para /anuncie; e-mails e matérias antigas usam este endereço").
- `NO_ADS` (`app/lib/ads.ts`): acrescentar `midia-kit` e `conteudo-patrocinado` à lista.
- Search Console: nada a fazer (o 301 resolve); o dono pode pedir indexação de `/anuncie` (pendência opcional).

---

## Parte C — Tela 2: `/midia-kit`

### C1. Direção visual

"Dossiê de missão": uma **folha** única centralizada, com capa preta riscada (`.scan`), faixa verde-limão na base da capa e
blocos numerados `01 … 07`, como um relatório tático impresso. Os números são o herói: tiles grandes em Anton numa grade de
linhas finas, cada um com a fonte e a data embaixo (honestidade visível). Nada de gráfico enfeite, contador animado, foto
ou ícone de rede social. O olho vê **primeiro** a capa (logo, "MÍDIA KIT · NOV/2026", título) e os tiles de números,
**depois** público/editorias e os preços, **por último** regras, Rede Kest e contato.

### C2. Tokens

Tela: os mesmos de B2. Impressão (só dentro de `@media print`, valores literais no `midia-kit.css`): papel `#ffffff`, texto
`#060807` (ink), apoio `#3f4a3c` (≈ 9:1 no branco), bordas `#c9d2c4`, destaque de texto **`#3d5200`** (`acc-deep`, ≈ 9:1 no
branco; o `#c8ff2e` no branco dá 1,2:1 e reprova), faixas cheias `#c8ff2e` com texto `#060807` (16:1) usando
`print-color-adjust: exact`.

### C3. Estrutura (tela)

Rota `app/routes/midia-kit.tsx`, sem `StaticPage`:
`<main id="conteudo" className="mk-page mx-auto flex max-w-[1000px] flex-col gap-6 px-4 pt-8 pb-16 sm:px-6">`.

**0. Barra de ações** (`print:hidden`, fora da folha): `div.flex.flex-wrap.items-center.justify-between.gap-3`.
- Esquerda: `Link` mono `text-xs font-bold text-muted hover:text-acc min-h-11 inline-flex items-center` "‹ ANUNCIE" → `/anuncie`.
- Direita `flex flex-wrap gap-2`:
  - `button.chs` `min-h-11 bg-acc px-4 font-mono text-xs font-bold text-ink hover:bg-paper inline-flex items-center gap-2`
    com o ícone de download "BAIXAR PDF" → `baixarPdf()` (AK8).
  - `button.chs` `min-h-11 border border-line-soft px-4 font-mono text-xs font-bold text-paper hover:border-acc hover:text-acc`
    "COPIAR LINK" → `navigator.clipboard.writeText(absoluteUrl("/midia-kit"))`; vira "LINK COPIADO ✓" por 2 s; sem
    permissão: "NÃO DEU: COPIE DA BARRA". Mensagem num `span role="status" aria-live="polite"` (`sr-only` + o próprio rótulo).
  - Abaixo dos botões, mono `text-[10px] text-muted` (largura total, `w-full text-right`): "NO DIÁLOGO, ESCOLHA “SALVAR COMO PDF”."

**Folha** `article.mk-sheet.ch.flex.flex-col.border.border-line.bg-ink-2` (todas as seções dentro; `gap-0`):

**1. Capa** `header.mk-cover.scan.flex.flex-col.gap-6.border-b-4.border-acc.bg-ink.p-6.sm:p-10`:
- Linha de topo `flex items-start justify-between gap-4`: `<Logo compact />` (de `~/components/Header`) | à direita, mono
  `text-[11px] font-bold text-right leading-relaxed`: `text-acc` "MÍDIA KIT · NOV/2026" e embaixo `text-muted`
  "RESPAWNOU.COM.BR/MIDIA-KIT".
- `h1` `font-display text-[44px] sm:text-[84px] uppercase leading-[0.88] text-paper`: "Fale com quem" `<span text-acc>joga</span>` "em português".
- `p` `max-w-[60ch] text-[17px] sm:text-lg leading-relaxed text-body`: `lead`.

**Cabeçalho de cada seção** (componente local `Cabeca`): `div.flex.items-baseline.gap-3.border-b.border-line.pb-3` com
`span` mono `text-sm font-bold text-acc` "01" e `h2` `font-display text-[28px] sm:text-[34px] uppercase leading-none text-paper`.
Cada seção: `section.mk-sec.flex.flex-col.gap-5.border-b.border-line.p-6.sm:p-10` (a última sem borda).

**2. `#numeros` "01 Números"**:
- Grade de tiles `dl.grid.grid-cols-2.sm:grid-cols-4.border-l.border-t.border-line` (a borda por tile evita buraco
  colorido quando a quantidade é ímpar). Tile `div.flex.flex-col.gap-1.border-r.border-b.border-line.p-4.sm:p-5`:
  `dd` valor `font-display text-[40px] sm:text-[52px] leading-none` (`text-acc` no tile `destaque`, `text-paper` nos outros;
  sufixo "%" em `text-2xl`), `dt` mono `text-[11px] font-bold uppercase text-paper` (rótulo), `p` `text-[11px] leading-snug
  text-muted` (apoio). Ordem visual: valor, rótulo, apoio (`dt` antes do `dd` no HTML para leitor de tela; `flex-col` com
  `order-first` no `dd`).
- Ordem dos tiles: Visitantes (destaque), Páginas vistas, Visitantes por dia, Leem no celular, Chegam pela busca, Matérias
  publicadas, Jogos no Arcade, Seguidores no Instagram, Páginas no Google. Só os que existem (regras de A1). Com os 9 = 3
  linhas de 4 no PC (a última com 1); no celular, linhas de 2.
- N < 7 ou sem banco: no lugar dos tiles de visita, uma caixa `div.chs.border-l-4.border-acc.bg-ink.px-4.py-3.text-[15px].text-paper`
  com a frase de A1 ("Contagem de visitas começou em..."). Os outros tiles continuam.
- `p.text-xs.leading-relaxed.text-muted`: `notaNumeros` + " Período: DD/MM a DD/MM/AAAA." quando houver visitas.

**3. `#publico` "02 Quem lê"** — `div.grid.gap-6.sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]`:
- Esquerda: `p.text-[17px].text-body` `publico.intro`; `h3` mono `text-xs font-bold text-acc` "> O QUE PROCURA"; `ul` com os 4
  itens (`text-[15px] text-body`, marcador `■` `text-acc`).
- Direita: `h3` "> PLATAFORMAS" + chips `chs border border-line-soft px-2.5 py-1 font-mono text-[11px] font-bold text-paper`
  de `PLATFORMS`. Se `aparelhos`: `h3` "> APARELHOS (ÚLTIMOS N DIAS)" + **barra empilhada** `div.flex.h-3.w-full.overflow-hidden.border.border-line`
  com 3 segmentos de largura = % (celular `bg-acc`, computador `bg-acc-deep`, tablet `bg-line-soft`), `role="img"` e
  `aria-label="Celular 71%, computador 26%, tablet 3%"`; legenda mono `text-[11px] text-body` com quadradinhos 8 px nas
  mesmas cores: "■ CELULAR 71% · ■ COMPUTADOR 26% · ■ TABLET 3%". (Na impressão a barra usa `print-color-adjust: exact`.)
- `p.text-xs.text-muted` `publico.nota` (largura total, embaixo).

**4. `#editorias` "03 Editorias"** — `ul.grid.gap-3.sm:grid-cols-3` com as 5 de `SECTIONS` + Lançamentos + Arcade (7 cartões;
3 colunas no PC, 1 no celular). Cartão `li.chs.flex.flex-col.gap-2.border.border-line.bg-ink.p-4`: nome `font-display
text-2xl uppercase leading-none text-paper`; `p.text-sm.leading-relaxed.text-body` (descrição de `SECTIONS`; Lançamentos:
**Calendário dos jogos que chegam, com plataformas e datas.**; Arcade: **Jogos de passatempo próprios, grátis, no navegador.**);
rodapé mono `text-[11px] font-bold text-muted`: "212 MATÉRIAS" (de `porEditoria`; Arcade: "13 JOGOS"; Lançamentos: sem
contagem). Reviews ganha chip `text-warn border-warn/50` "SEM PATROCÍNIO" e as 4 editorias de `EDITORIAS` ganham chip
`text-acc border-acc/40` "ACEITA PATROCINADO".

**5. `#formatos` "04 Formatos e preços"** — `<PacotesPatrocinado precos variante="kit" />`, depois uma linha `text-[15px]
text-body` **Você só paga depois da aprovação. Pix ou cartão, pelo Mercado Pago. Se não aprovarmos, nada é cobrado.**;
depois `h3` "> PARCERIAS · SOB CONSULTA" + lista compacta (`ul` `text-[15px]`: **Semana de lançamento** — frase; **Módulo
da home** — frase); depois o aviso dos banners em `p.text-xs.text-muted`.

**6. `#regras` "05 Regras"** — `div.grid.gap-4.sm:grid-cols-2`: coluna "SEMPRE" (`h3` mono `text-xs font-bold text-acc`,
itens com `✓` `text-acc`) e coluna "NUNCA" (`h3` `text-warn`, itens com `✕` `text-warn`), cada coluna
`div.chs.border.border-line.bg-ink.p-4`, itens `text-[15px] text-body`. Embaixo, `p.text-xs.text-muted`: "Regras
completas: respawnou.com.br/anuncie#como-funciona" (texto com `Link` na tela; na impressão vira só texto).

**7. `#rede` "06 Rede Kest"** — `p.text-[15px].text-body` (texto de A5) + `ul.grid.grid-cols-2.gap-3.sm:grid-cols-4` com os 4
sites: `li.chs.flex.flex-col.gap-1.border.p-4` (site atual `border-acc bg-ink-3` + mono `text-[10px] font-bold text-acc`
"ESTE SITE"; os outros `border-line bg-ink`); nome `font-display text-xl uppercase text-paper`; domínio mono `text-[11px]
text-acc`; assunto `text-xs text-body`; status mono `text-[10px] font-bold` ("PATROCINADO DISPONÍVEL" `text-acc` /
"EM BREVE" `text-muted`). Os outros sites são `<a href="https://..." rel="noopener">` só na tela.

**8. `#contato` "07 Contato"** — bloco `div.ch.mk-contact.grid.gap-6.bg-acc.p-6.text-ink.sm:grid-cols-[minmax(0,1fr)_auto].sm:items-end.sm:p-8`:
- Esquerda: `p` `font-display text-4xl sm:text-5xl uppercase leading-none` "Vamos conversar"; `p` mono
  `text-base sm:text-lg font-bold break-all` "contato@respawnou.com.br"; `p.text-sm` "Assunto “Publicidade” · resposta em até
  2 dias úteis"; `ol` com os 3 `passos` em `text-sm`, número mono `font-bold` ("1", "2", "3").
- Direita (`print:hidden`, `flex flex-col gap-2`): `a.chs` `min-h-12 bg-ink px-5 font-mono text-xs font-bold text-acc
  hover:text-paper inline-flex items-center justify-center` "ESCREVER E-MAIL →" (`mailtoKit`); `button.chs` `min-h-12 border-2
  border-ink px-5 font-mono text-xs font-bold text-ink hover:bg-ink hover:text-acc` "COPIAR E-MAIL" (mesmo comportamento
  do "COPIAR LINK"). Foco nesse bloco: `focus-visible:outline-ink` (o contorno verde some no fundo verde).

**9. Rodapé da folha** `p.px-6.pb-6.sm:px-10.font-mono.text-[10px].leading-relaxed.text-muted`: `rodape` com a data de hoje.

### C4. Estados

| Situação | O que aparece |
|---|---|
| Sem banco / erro na consulta | Só os tiles manuais (se houver) e "Jogos no Arcade"; caixa "contagem de visitas..." sem datas: "Números de visitas indisponíveis no momento. Peça os atuais por e-mail."; sem barra de aparelhos; editorias sem contagem |
| N < 7 dias de coleta | Caixa com "Contagem começou em DD/MM/AAAA; os números aparecem a partir de DD/MM/AAAA." |
| 7 ≤ N < 30 | Tiles com "Últimos N dias" (ex.: 9) |
| N = 30 | "Últimos 30 dias" |
| Manual vazio / vencido (> 90 dias) | Tile some (no painel aparece "vencido") |
| Preços do painel indisponíveis | `precos.ts` cai para o `config.ts` (responsabilidade do trabalho paralelo); a tela não muda |
| Copiar link/e-mail | normal → "COPIADO ✓" 2 s → normal; erro → "NÃO DEU: ..." |
| Carregando | não existe (SSR) |

### C5. Celular (375 px) e PC (1440 px)

- **375 px:** folha com `p-6`; capa com h1 44 px (3 linhas); tiles 2 por linha (valor 40 px; "12.345" cabe em ~150 px);
  "Quem lê" empilhado; editorias 1 por linha; pacotes empilhados; regras empilhadas; Rede Kest 2×2; contato com botões
  embaixo, largura total. Barra de ações quebra em 2 linhas. Sem rolagem lateral (atenção a `break-all` no e-mail).
- **1440 px:** folha de 1000 px centralizada (sobra fundo `ink` dos lados, de propósito: parece documento); capa h1 84 px;
  tiles 4 por linha; "Quem lê" 2 colunas; editorias 3 colunas; Rede Kest 4 colunas; contato 2 colunas.

### C6. Versão de impressão A4 (`app/midia-kit/ui/midia-kit.css`, importado pela rota)

Meta: **2 páginas A4 retrato**. Página 1: capa, Números, Quem lê, Editorias. Página 2: Formatos e preços, Regras, Rede Kest,
Contato, rodapé. A largura útil do A4 com 12 mm de margem é ~703 px CSS: valem as classes `sm:` (640) e **não** valem
`md:`/`lg:` (o plano só usa `sm:` nas grades por isso).

```css
@media print {
  @page { size: A4; margin: 12mm 12mm 14mm; }
  /* Só a folha: some topo, menu, rodapé, banner de cookies, selo do modo espaços, link "Pular". */
  body:has(.mk-page) > :not(.mk-page) { display: none !important; }
  html, body { background: #fff !important; color-scheme: light; }
  .mk-page { max-width: none; padding: 0; gap: 0; }
  .mk-sheet { clip-path: none; border: 0; background: #fff !important; color: #060807; font-size: 10pt; }
  .mk-sheet * { color: #060807 !important; border-color: #c9d2c4 !important; background-color: transparent !important; }
  .mk-sheet .text-acc, .mk-sheet .text-warn { color: #3d5200 !important; }
  .mk-sheet .text-muted, .mk-sheet .text-body { color: #3f4a3c !important; }
  .mk-cover { background-image: none !important; padding: 0 0 10pt !important; border-bottom: 4pt solid #c8ff2e !important;
              -webkit-print-color-adjust: exact; print-color-adjust: exact; gap: 8pt !important; }
  .mk-cover h1 { font-size: 34pt !important; }
  .mk-sec { padding: 10pt 0 !important; gap: 8pt !important; }
  .mk-sec h2 { font-size: 16pt !important; }
  .mk-sheet dl dd { font-size: 24pt !important; }
  .mk-contact { background-color: #c8ff2e !important; padding: 12pt !important; clip-path: none;
                -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .mk-bar > * , .mk-logo-mark { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .mk-bar .bg-acc { background-color: #c8ff2e !important; }
  .mk-bar .bg-acc-deep { background-color: #3d5200 !important; }
  .mk-bar .bg-line-soft { background-color: #c9d2c4 !important; }
  .mk-logo-mark { background-color: #c8ff2e !important; }
  #formatos { break-before: page; }
  .mk-sec li, .mk-sheet dl > div, .mk-contact, .mk-card { break-inside: avoid; }
  .mk-sec h2, .mk-sec h3 { break-after: avoid; }
  .mk-sheet a { text-decoration: none; }
  .ch, .chs { clip-path: none; }
}
```
Observações para o executor:
- Classes de apoio a acrescentar no JSX: `mk-bar` (barra de aparelhos), `mk-card` (cartões de pacote, editoria, Rede Kest),
  `mk-logo-mark` (o quadrado verde do logo: passar `className` ao `Logo` ou envolver; se o `Logo` não aceitar `className`,
  acrescentar a prop opcional sem mudar o visual atual).
- O quadrado do logo e a faixa sob a capa saem verdes mesmo com "Gráficos de plano de fundo" desligado (`print-color-adjust: exact`).
- Se passar de 2 páginas, esconder na impressão, **nesta ordem**, até caber: (1) a lista "O que procura", (2) as descrições
  das editorias (fica só nome e contagem), (3) a lista de parcerias. Anotar no commit o que foi escondido.
- `print:hidden` (Tailwind) na barra de ações, nos botões do contato e nos links "↗" dos outros sites.

### C7. SEO da rota `/midia-kit`

- `meta`: título **"Mídia kit"** (vira "Mídia kit | Respawnou" pelo `seo()`), descrição **"Mídia kit do Respawnou:
  público, visitas com fonte e data, editorias, formatos, preços e regras do conteúdo patrocinado."**, `noindex, follow`
  (usar a opção de `noindex` do `seo()` se existir; senão acrescentar `{ name: "robots", content: "noindex, follow" }`).
- `headers`: `Cache-Control: public, max-age=600` (números mudam pouco; alivia o banco).
- **Fora** de `DOC_PAGES` (não vai para rodapé nem sitemap); `robots.txt` **sem** Disallow (o Google precisa ler o
  `noindex`). Visitas contam normalmente (`fixos`: "Mídia kit"). Sem `<AdSlot>` (`NO_ADS`).

---

## Parte D — Painel: números manuais

Em `/admin/patrocinado` (`app/routes/admin/patrocinado.tsx`), depois do card de preços do trabalho paralelo (se ainda não
existir, depois dos "Números do mês"): `Card title="Mídia kit"` com `grid gap-4 sm:grid-cols-2`:
- `Field` "Seguidores no Instagram" (`input type="number" min=0`, `inputCls`) + `Field` "Contado em" (`type="date"`,
  padrão hoje, máximo hoje).
- `Field` "Páginas no Google (Search Console → Páginas → Indexadas)" + `Field` "Contado em".
- Embaixo de cada par, `text-xs text-muted`: "Aparece no kit por 90 dias." ou, vencido, `Notice tone="warn"` curto "Vencido:
  atualize para voltar a aparecer."
- `Button tone="primary"` "SALVAR NÚMEROS" (`intent=midia-kit`) e link "Abrir mídia kit ↗" (`/midia-kit`, nova aba).
- Action: `requireAdmin`, valida inteiro ≥ 0 e data `AAAA-MM-DD` ≤ hoje (Brasília); valor vazio = `null`; grava com
  `salvarManual`; redireciona para `/admin/patrocinado` (caminho montado à mão, nunca `request.url`).

---

## Passos (na ordem)

**AK1. Conferir a fonte de preços (trabalho paralelo).** Ler `app/patrocinado/precos.ts` (e um eventual `precos.server.ts`)
e anotar a função assíncrona que devolve os preços do painel com reserva no `config.ts`. Contrato esperado pelas telas:
`lerPrecos(): Promise<{ pacotes: Record<Pacote, { nome, centavos, minPalavras, maxPalavras, minImagens, maxImagens, maxLinks }>, duracoes: Record<Duracao, { nome, extraCentavos, meses }> }>`.
Se o nome ou a forma forem outros, usar os de lá (não duplicar). **Se o trabalho paralelo ainda não estiver no código,
parar e avisar** (não criar outra leitura de `settings.sponsored_prices`). Verificar: `npx tsc --noEmit` limpo.

**AK2. Núcleo do módulo:** criar `tipos.ts`, `regras.ts`, `rede.ts`, `config.ts` (Parte A, textos exatos) e
`midia-kit.teste.ts` com: `periodoVisitas("2026-11-19", "2026-11-28")` → `{ de: "2026-11-19", ate: "2026-11-27", dias: 9 }`;
`periodoVisitas("2026-11-25", "2026-11-28")` → `null`; `periodoVisitas("2026-10-01", "2026-11-28")` → 30 dias, `de: "2026-10-29"`;
`estadoManual` com 90 dias → `ok`, 91 → `vencido`, valor null → `sem-dados`; `pct(50, 99)` → null, `pct(71, 100)` → 71;
`numeroBR(12345)` → "12.345"; `mailtoKit` contém `subject=%5BPublicidade%5D%20` e `%0D%0A`; `validarTextos(config)` → `[]`
e `validarTextos({ x: "milhares de leitores" })` → 1 item. Verificar: `npx tsx --tsconfig tsconfig.json app/midia-kit/midia-kit.teste.ts` passa.

**AK3. Consulta de visitas [COMUM]:** em `app/visitas/server/consultas.server.ts`, duas funções novas (o módulo de
visitas **não** importa nada de `app/midia-kit`, para continuar independente; quem calcula o período é o `dados.server.ts`):
- `primeiroDia(): Promise<string | null>` → `DATE_FORMAT(MIN(day), '%Y-%m-%d')` de `visit_daily`.
- `resumoKit(de: string, ate: string)` → `{ visitantes, paginas, aparelho: { celular, computador, tablet }, origem: { busca, externas } }`
  somando `visit_daily` (reusar `somar`) e `visit_dims` com `dim IN ('aparelho','origem')` entre `de` e `ate`;
  `externas` = soma de `origem` com `value <> 'interno'`.
Verificar: `tsc`.

**AK4. Dados do kit:** `manual.server.ts` (A6) e `dados.server.ts`: `dadosKit()` com cache de 10 min em memória; sem banco
(`hasDatabase()` ou equivalente usado em `content.server.ts`) devolve o estado "sem banco"; `try/catch` em volta de cada
fonte (uma falha não derruba as outras). Matérias por editoria via `repo().sectionStats()` (conferir que conta só
publicadas e sem patrocinadas; se contar patrocinadas, filtrar com `sponsor_order_id IS NULL` numa consulta própria).
Monta `numeros` na ordem de A1 já filtrados. Verificar: `tsc`.

**AK5. `StaticPage`:** prop opcional `toc?: { id: string; title: string }[]`; índice usa `toc ?? sections`; `showToc =
(toc ?? sections).length > 2`; `Toc` recebe `{ id, title }[]`. Verificar: `/termos`, `/faq`, `/politica-editorial` iguais a
antes em 375 e 1440 px.

**AK6. `PacotesPatrocinado.tsx`** (B4). Verificar: `tsc`.

**AK7. `/anuncie` unificada:** reescrever `advertise.tsx` (Parte B): `loader` devolve `{ precos: await lerPrecos(), hoje }`;
`meta` usa o menor preço; `site.ts` ganha `mailto(subject, body?)` (chamadas atuais continuam iguais) ou usar `mailtoKit`.
Verificar: página em 375/1440 px conforme B5; preços iguais aos do painel (mudar um preço no painel e recarregar em até 1 min).

**AK8. `/midia-kit`:** `routes.ts` (`route("midia-kit", "routes/midia-kit.tsx")` antes do `*`), rota com `loader` →
`{ kit: await dadosKit(), precos: await lerPrecos() }`, `meta` e `headers` (C7), `import "~/midia-kit/ui/midia-kit.css"`,
componente `MidiaKit.tsx` (Parte C) com o objeto `SKIN` no topo (todas as classes de cor/forma saem dele; estrutura fica no
JSX), ícones SVG inline. `baixarPdf()`: guarda `document.title`, troca para `"Respawnou - Midia kit - AAAA-MM"`, chama
`window.print()`, restaura no evento `afterprint`. `?pdf=1`: num `useEffect`, se o parâmetro existir,
`document.fonts.ready.then(() => setTimeout(baixarPdf, 300))` uma vez só (sem laço ao fechar o diálogo; tirar o parâmetro
da barra com `history.replaceState`). Verificar: C5 nas 2 larguras; estados de C4 (sem banco no `npm run dev` = estado "sem banco").

**AK9. Impressão:** `midia-kit.css` (C6). Verificar: Chrome → Ctrl+P → "Salvar como PDF", A4, margens padrão, com e sem
"Gráficos de plano de fundo": 2 páginas, nada cortado, faixa e quadrado do logo verdes, texto preto legível, sem menu,
rodapé, cookies, botões. Repetir no Android (Chrome → Compartilhar → Imprimir) e, se possível, no iPhone.

**AK10. Painel:** card "Mídia kit" (Parte D). Verificar: salvar 1.234 seguidores com a data de hoje → aparece no kit em
até 1 min (cache do `lerManual`; o cache de 10 min do `dadosKit` deve ser limpo ao salvar: exportar `esquecerKit()`).

**AK11. Redirecionamento e ligações:** `sponsored-terms.tsx` vira o 301 (B6); `ROTA_TERMOS = "/anuncie#como-funciona"`;
`post.tsx` usa `ROTA_TERMOS` nos 2 links; `editorial.tsx#patrocinio` termina com **Formatos, preços e regras do conteúdo
pago em [anuncie](/anuncie).** (um link só, sem o de `/conteudo-patrocinado`); `DOC_PAGES` (B6); `NO_ADS`; `VISITAS.fixos`;
conferir `patrocinado-pedido.tsx` (usa `ROTA_TERMOS`: abre na âncora certa) e `email-modelo.ts` (idem).
Migration `db/migrations/0NN_links_termos.sql` (próximo número livre, depois das do trabalho paralelo):
```sql
-- 0NN: link "Saiba como funciona" das matérias patrocinadas já gravadas aponta para a página nova (docs/anuncie-midia-kit.md).
UPDATE posts SET body = REPLACE(body, '](/conteudo-patrocinado)', '](/anuncie#como-funciona)')
 WHERE sponsor_order_id IS NOT NULL AND body LIKE '%](/conteudo-patrocinado)%';
INSERT INTO schema_migrations (version) VALUES ('0NN_links_termos');
```
(Conferir antes o tipo da coluna `body`; se for `JSON`, usar `CAST(REPLACE(CAST(body AS CHAR), ...) AS JSON)`.) O 301 continua
cobrindo e-mails antigos. Verificar: `grep -r "conteudo-patrocinado" app` só acha `routes.ts` e `sponsored-terms.tsx`.

**AK12. README do módulo** `app/midia-kit/README.md`: tabela núcleo × site (como `app/patrocinado/README.md`) e a seção
"Instalar em outro site" (Parte E). Verificar: leitura.

**AK13. Build e deploy:** `npx tsc --noEmit` → teste do AK2 → teste do patrocinado → **`npm run build`** → 1 commit
("Anuncie unificada + mídia kit com PDF") → push → log do Coolify com `[migrate] 1 aplicada(s): 0NN_links_termos`.
Em produção: checagens de "Como verificar".

**AK14. Docs:** `docs/README.md` (status ✅, Próximos passos, Pendências suas), `docs/decisoes.md` (execução),
`docs/patrocinado.md` (PT28 feito; `/conteudo-patrocinado` → `/anuncie`), `docs/admin.md` (card Mídia kit),
`docs/arquitetura.md` (módulo `app/midia-kit` e rota `/midia-kit`), `app/patrocinado/README.md` (item 12: termos dentro do `/anuncie`).
Marcar `[x]` no `PLANEJAMENTO.md` se a tarefa estiver em `## Hoje`.

---

## Parte E — Como copiar para os outros sites (animeprofile → vibecoin → criasite)

| Peça | Tipo | No outro site |
|---|---|---|
| `tipos.ts`, `regras.ts`, `rede.ts`, `manual.server.ts`, `midia-kit.teste.ts` | núcleo | copiar igual (`rede.ts` igual nos 4; atualizar `patrocinado: true` em todos quando um site ganhar o módulo) |
| `config.ts` | site | reescrever textos (pitch, público, parcerias, regras "nunca", passos, rodapé, nome do arquivo); rodar `validarTextos` |
| `dados.server.ts` | site | trocar as fontes de contagem (seções do site; Arcade só no Respawnou; ferramentas no criasite) |
| `resumoKit` em `app/visitas` | núcleo do módulo de visitas | vem junto quando o módulo de visitas for copiado (o criasite ainda não tem: números de visita ficam "indisponíveis" até lá) |
| `ui/MidiaKit.tsx` | estrutura comum | copiar; reescrever só o objeto `SKIN` com os tokens do site |
| `ui/midia-kit.css` | site | trocar as 4 cores de impressão (texto, apoio, destaque legível no branco, faixa) |
| `PacotesPatrocinado.tsx` | site | refazer no tema (só existe onde houver `app/patrocinado`) |
| `/anuncie` unificada + 301 | site | mesmo desenho de Parte B no `StaticPage` do site; o animeprofile **não tem** `/anuncie`: criar rota + `DOC_PAGES` |

Diferenças conhecidas: **vibecoin** tem tema claro e escuro (impressão sempre clara; regra extra "não é recomendação de
investimento" em `sempre`); **animeprofile** tem público jovem (recusas: álcool, apostas, adulto; nada dirigido a crianças);
**criasite** não tem `app/patrocinado` ainda (formatos "sob consulta" até instalar; o plano antigo `criasite/docs/midia-kit.md`
deve ser revisto à luz deste: preço público, cliente envia o texto, sem relatório).

---

## Riscos e cuidados

- **Trabalho paralelo de preços:** AK1 é bloqueante. Não criar uma segunda leitura de `settings.sponsored_prices`.
  `admin/patrocinado.tsx` também está sendo mexido em paralelo: fazer o AK10 depois que aquele trabalho estiver commitado.
- **React Router:** loaders não leem `request.url` para montar caminhos (sufixo `.data`); o `?pdf=1` é lido no navegador
  (`useEffect`), não no loader. O redirecionamento usa `redirect()` no loader (funciona nas duas formas de navegação).
  **`npm run build` antes do push.**
- **Âncoras:** o 301 **não pode** ter `#` no `Location` (senão apaga o `#` do link antigo). Os `id` dos termos não podem
  mudar de nome.
- **Honestidade dos números:** nunca ler `mock-data.ts`; nunca somar o dia de hoje (parcial); nunca arredondar para cima;
  período sempre escrito. Rodar `validarTextos` no teste.
- **Impressão:** só `sm:` vale no A4; `clip-path` dos chanfros é desligado na impressão (corta borda no PDF); conferir as
  duas opções de "gráficos de plano de fundo". iPhone pode ignorar `@page size` (aceitável).
- **Migration:** `UPDATE` em JSON/texto; conferir o tipo da coluna antes. Aplicada pelo executor (permissão do dono de
  2026-11-28), conferindo o log do Coolify.
- **AdSense:** nenhuma das duas páginas tem `<AdSlot>`; o texto "não vendemos banner direto" não pode mudar sem rever
  `anuncios.md`.
- **Repositório público:** nada de valor combinado, nome de cliente ou número privado no código; os manuais ficam no banco.

## Como verificar

- `npx tsc --noEmit` · `npx tsx --tsconfig tsconfig.json app/midia-kit/midia-kit.teste.ts` · teste do patrocinado · `npm run build`.
- `curl -sI https://respawnou.com.br/conteudo-patrocinado` → `301` e `location: /anuncie` (sem `#`); no navegador,
  `https://respawnou.com.br/conteudo-patrocinado#pagamento` abre `/anuncie#pagamento` na seção Pagamento.
- `/sitemap.xml` tem `/anuncie` (data nova), não tem `/conteudo-patrocinado` nem `/midia-kit`.
- `view-source:/midia-kit` tem `noindex, follow`; `/anuncie` tem `index`.
- Selo de uma matéria patrocinada → "COMO FUNCIONA" abre `/anuncie#como-funciona`; a matéria do teste (corpo antigo) também,
  depois da migration.
- Mudar o preço da matéria pequena no painel → `/anuncie`, `/midia-kit` e a descrição do `/anuncie` mostram o novo valor.
- Mídia kit em 28/11-29/11: tiles "Últimos 9/10 dias"; os valores batem com `/admin/visitas` somando os mesmos dias.
- Ctrl+F em `/anuncie` e `/midia-kit`: "milhares", "líder", "o maior" → zero.
- 375 px e 1440 px nas duas páginas conforme B5 e C5; Tab percorre botões e links com contorno visível (escuro no bloco verde).
- PDF: 2 páginas A4, conforme AK9; nome sugerido "Respawnou - Midia kit - 2026-11".

## Critério de pronto (o que olhar)

- **/anuncie, 1440 px:** os 2 preços em Anton são a coisa maior da tela depois do título; botão verde "PEDIR UMA MATÉRIA →";
  cartão do mídia kit com 2 botões à direita; índice lateral com 13 itens começando por "Matéria patrocinada".
- **/anuncie, 375 px:** pacotes empilhados, botão de largura total, nada estoura.
- **/midia-kit, 1440 px:** folha de 1000 px centralizada, capa preta riscada com faixa verde embaixo, tiles 4 por linha com
  fonte/data em cada um, barra de aparelhos em 3 tons de verde, bloco de contato verde.
- **/midia-kit, 375 px:** tiles 2 por linha, e-mail do contato quebra sem rolagem lateral.
- **PDF:** fundo branco, 2 páginas, página 2 começando em "04 Formatos e preços".

## Perguntas em aberto (com recomendação; a execução segue a recomendação se não houver resposta)

1. **Endereço da página única:** `/anuncie` (recomendado) ou `/conteudo-patrocinado`? Recomendo **`/anuncie`** (ver Decisões).
2. **Mídia kit indexado?** Recomendo **`noindex, follow`** e fora do sitemap; o `/anuncie` é a página de busca.
3. **Recusas extras de games** (apostas com skins/caixas pagas, cheats e hacks, contas/chaves fora das lojas oficiais) no
   texto dos termos? Recomendo **sim** (já cabem em "pirataria/golpe/apostas"; só deixa explícito). Opcional: acrescentar
   `skin`, `caixa paga`, `cheat`, `hack` à `LISTA_RECUSA` como **alerta**, não bloqueio (há jogos legítimos com skins).
4. **Parcerias "sob consulta":** manter só "Semana de lançamento" e "Módulo da home" (recomendado) ou incluir também
   "Apoio a um jogo do Arcade" (faixa discreta na página do jogo)? Recomendo **deixar o Arcade de fora por enquanto**: as
   páginas dos jogos são sem anúncio de propósito e o formato não existe no código.
5. **Mostrar números também no `/anuncie`?** Recomendo **não** (só no kit) até haver 30 dias completos de coleta (19/12/2026).
6. **Seguidores do Instagram automáticos:** quando o Instagram for conectado (IG0), ler `followers_count` pela API do
   `app/social` em vez do campo manual? Recomendo **sim, depois do IG0** (plano curto à parte); até lá, campo manual.
7. **Validade dos preços no PDF:** "preços desta data; o valor é confirmado na resposta do e-mail" (recomendado) ou
   "válidos por 30 dias"? Recomendo **a primeira** (os preços mudam no painel a qualquer momento).
8. **Cliques e impressões do Google (Search Console, 28 dias) como números manuais extras?** Recomendo **não agora**
   (com 2 semanas de dados dizem pouco); reavaliar em fevereiro de 2027 junto com o criasite.
