import assert from "node:assert/strict";
import { abaAtiva, grupoDaUrl, somaSelo } from "./ativo.ts";
import { MENUS } from "./menus.ts";
import type { Pendencia } from "./tipos.ts";

const t = (p: string) => `${grupoDaUrl(MENUS, p)?.id ?? null}/${abaAtiva(MENUS, grupoDaUrl(MENUS, p)?.id ?? "painel", p) ?? "-"}`;
assert.equal(t("/admin"), "painel/-");
assert.equal(t("/admin/visitas"), "null/-");
assert.equal(t("/admin/materias/12"), "materias/-");
assert.equal(t("/admin/redes"), "redes/geral");
assert.equal(t("/admin/videos/youtube/novo"), "redes/videos");
assert.equal(t("/admin/tiktok"), "redes/tiktok");
assert.equal(t("/admin/videos/agenda"), "redes/agenda");
assert.equal(t("/admin/videos"), "redes/videos");
assert.equal(t("/admin/instagram"), "redes/instagram");
assert.equal(t("/admin/patrocinado/7"), "anuncios/pedidos");
assert.equal(t("/admin/anuncios/agenda"), "anuncios/agenda");
assert.equal(t("/admin/anuncios/precos"), "anuncios/precos");
assert.equal(t("/admin/anuncios/ajustes"), "anuncios/ajustes");
assert.equal(t("/admin/receita"), "anuncios/receita");
assert.equal(t("/admin/anuncios/adsense"), "anuncios/adsense");
assert.equal(t("/admin/config"), "config/geral");
assert.equal(t("/admin/fila"), "config/fila");
assert.equal(t("/admin/login"), "null/-");
assert.equal(t("/admin/videos-x"), "null/-");
const p: Pendencia[] = [
  { grupo: "redes", aba: "tiktok", n: 2, texto: "", to: "", tom: "warn" },
  { grupo: "redes", aba: "videos", n: 5, texto: "", to: "", tom: "acc" },
];
assert.equal(somaSelo(p, "redes"), 2);
assert.equal(somaSelo(p, "redes", "videos"), 0);
console.log("menus.teste: ok");
