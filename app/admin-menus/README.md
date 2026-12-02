# app/admin-menus (módulo copiável)

Menus do /admin agrupados em abas, sem mudar nenhum endereço. Plano e passos: `docs/admin-menus.md`.

- **Núcleo (não editar):** `tipos.ts`, `ativo.ts`, `AdminTabs.tsx`, `AdminSection.tsx`, `Selo.tsx`, `menus.teste.ts`.
- **Do site:** `menus.ts` (grupos e abas), `tema.ts` (classes), `pendencias.server.ts` (o que "precisa de você").
- Também copiar `app/routes/admin/grupo.tsx` e `atalho.ts`, aninhar as rotas com `layout(...)` em `app/routes.ts` e passar `pendencias` do loader do layout do admin para o `AdminShell`.
