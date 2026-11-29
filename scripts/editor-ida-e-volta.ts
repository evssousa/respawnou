// Confere a ida e volta do editor visual em todas as matérias (somente leitura). Plano: docs/editor-visual.md (ED4).
//   npx tsx scripts/editor-ida-e-volta.ts <corpos.json>
// O arquivo vem de: SELECT JSON_ARRAYAGG(JSON_OBJECT('id', id, 'title', title, 'section', section, 'body', body)) FROM posts
// (rodar no MariaDB da VPS, ver docs/deploy-vps.md). Nada é gravado.
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { blocosParaDoc, docParaBlocos, normalizarBlocos } from "../app/editor/converter";
import type { Block } from "../app/lib/types";

const arq = process.argv[2];
if (!arq) {
  console.error("uso: npx tsx scripts/editor-ida-e-volta.ts <corpos.json>");
  process.exit(1);
}
const posts = JSON.parse(readFileSync(arq, "utf8")) as { id: number; title: string; section: string; body: Block[] | string }[];
let iguais = 0;
const difs: string[] = [];
for (const p of posts) {
  const body = (typeof p.body === "string" ? JSON.parse(p.body) : p.body) as Block[];
  const a = normalizarBlocos(body);
  const b = normalizarBlocos(docParaBlocos(blocosParaDoc(body)));
  if (isDeepStrictEqual(a, b)) {
    iguais++;
    continue;
  }
  const i = a.findIndex((x, k) => !isDeepStrictEqual(x, b[k]));
  difs.push(`#${p.id} ${p.title}\n   antes:  ${JSON.stringify(a[i])}\n   depois: ${JSON.stringify(b[i])}`);
}
console.log(`total: ${posts.length} · iguais: ${iguais} · diferentes: ${difs.length}`);
for (const d of difs) console.log(d);
