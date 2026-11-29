# Módulo `editor` — editor visual do corpo das matérias

TipTap 3 (MIT) carregado só no painel. O banco continua com `Block[]` (sem migration); o site não muda.
Plano e regras: `docs/editor-visual.md`.

- `Corpo.tsx`: o campo "Corpo" (VISUAL | TEXTO, `<input name="bodyJson">`, aviso de sair sem salvar). Não importa o TipTap.
- `EditorVisual.tsx`: o editor (lazy), barra, painel de link com busca, vídeo, barra de status.
- `converter.ts`: `Block[]` ⇄ documento do editor (TS puro). `blocos.ts`: validação no servidor.
- `extensoes.ts` (esquema), `nos.tsx` (imagem, vídeo, bloco desconhecido), `colar.ts`, `upload.ts`, `icones.tsx`, `editor.css`.
- `config.ts` **[SITE]**: domínios do site, rotas de upload e busca, limites de imagem.
- Testes: `npm run test:editor` (puros + TipTap real em jsdom). Antes de ligar num site novo, rodar
  `npx tsx scripts/editor-ida-e-volta.ts <corpos.json>` com todas as matérias do banco: tem que dar `diferentes: 0`.

Copiar para outro site: copiar a pasta, ajustar `config.ts`, `app/lib/rich-text.ts` (regras de link/negrito do site),
criar `/admin/busca-materias` e trocar o campo do corpo do editor do painel por `<Corpo>`, validando `bodyJson` na action.
