# Módulo `midia-kit`

Página `/midia-kit` (noindex, fora do sitemap, linkada do `/anuncie`) com números reais (com fonte e data), público,
editorias, formatos e preços (da tabela do painel do patrocinado), regras, Rede Kest e contato. "Baixar PDF" = impressão do
navegador em A4 (2 páginas, `ui/midia-kit.css`); `?pdf=1` já abre o diálogo. Plano: `docs/anuncie-midia-kit.md`.

| Arquivo | Comum / site | Para quê |
|---|---|---|
| `regras.ts` | comum | tipos e regras puras (período das visitas, validade dos números manuais, %, mailto, textos sem promessa de audiência) |
| `rede.ts` | comum (mudar `ESTE_SITE` e `patrocinado`) | os 4 sites da Rede Kest |
| `manual.server.ts` | comum | números do painel em `settings.media_kit` |
| `config.ts` | **site** | textos do kit |
| `dados.server.ts` | **site** (adaptador) | visitas (`visit_daily`, `visit_dims`), matérias publicadas, Arcade, manuais; cache 10 min |
| `ui/MidiaKit.tsx` | comum na estrutura | a tela |
| `ui/midia-kit.css` | **site** nas cores | impressão A4 |
| `midia-kit.teste.ts` | comum | `npx tsx --tsconfig tsconfig.json app/midia-kit/midia-kit.teste.ts` |

Instalar em outro site: copiar a pasta; ajustar `config.ts`, `rede.ts` (`ESTE_SITE`), `dados.server.ts` (tabelas de
visitas/matérias do site) e as cores do CSS; criar a rota `/midia-kit` (como `app/routes/midia-kit.tsx`), pôr
`midia-kit` na lista sem anúncios, o card "Mídia kit" no painel do patrocinado e o link no `/anuncie`.
Regras: todo número com fonte e data; visitas só com 7+ dias de coleta; número manual some depois de 90 dias.
