// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Teste puro da seleção do vídeo longo (VH6): npx tsx --tsconfig tsconfig.json scripts/video/testes/selecao.teste.ts
import assert from "node:assert";
import { escolherDaSemana, itensDoCorpo, jogoDoIntertitulo, periodoDaSemana, type CandidatoSemana } from "../../../app/video/longo/selecao";

let id = 0;
const c = (views: number, o: Partial<CandidatoSemana> = {}): CandidatoSemana => ({ postId: ++id, titulo: `m${id}`, publicadoEm: "2026-11-25 10:00:00", views, gameId: null, jogo: null, appid: 100 + id, imagens: 3, ...o });

// Ranking por visitas; no máximo 1 por jogo (o mais lido fica).
const a = c(500, { gameId: 7 });
const b = c(900, { gameId: 7 });
const x = c(300);
assert.deepEqual(escolherDaSemana([a, b, x], 7).map((m) => m.postId), [b.postId, x.postId], "1 por jogo, ordem por visitas");
// Mesmo jogo sem game_id, casado pelo nome (sem acento e caixa).
const n1 = c(400, { jogo: "Pokémon Legends: Z-A" });
const n2 = c(350, { jogo: "pokemon legends z a" });
assert.equal(escolherDaSemana([n1, n2]).length, 1);
// Sem trailer vale 70%: 1000 visitas sem appid (700) perde para 800 com appid.
const sem = c(1000, { appid: null });
const com = c(800);
assert.deepEqual(escolherDaSemana([sem, com]).map((m) => m.postId), [com.postId, sem.postId]);
// Com trailer sobrando (5), as sem trailer ficam de fora mesmo com muitas visitas.
const cinco = Array.from({ length: 5 }, (_, i) => c(100 + i));
assert.equal(escolherDaSemana([...cinco, c(9000, { appid: null }), c(8000, { appid: null })]).filter((m) => !m.appid).length, 0, "só com trailer");
// Poucas com trailer (2): completa até 4 blocos com as sem trailer, na ordem do ranking.
const duas = [c(500), c(400)];
const semMuitas = [c(900, { appid: null }), c(800, { appid: null }), c(700, { appid: null })];
const mix = escolherDaSemana([...duas, ...semMuitas]);
assert.equal(mix.length, 4);
assert.equal(mix.filter((m) => !m.appid).length, 2);
assert.equal(mix[0].views, 900 * 0.7 > 500 ? 900 : 500, "ranking por pontos");
// Pedido de 3 notícias: o mínimo nunca passa de n.
assert.equal(escolherDaSemana([c(500), ...semMuitas], 3).length, 3);
// Vídeo do YouTube na própria matéria conta como trailer: entra antes de quem não tem nada, mesmo com menos visitas.
const comVideo = c(800, { appid: null, temVideo: true });
const semNada = c(2000, { appid: null });
const r4 = escolherDaSemana([semNada, comVideo, c(100), c(90), c(80)], 4);
assert.ok(r4.some((m) => m.postId === comVideo.postId) && !r4.some((m) => m.postId === semNada.postId), "com vídeo da matéria entra; sem nada fica de fora");
// Sem trailer e com menos de 2 imagens: fora.
assert.equal(escolherDaSemana([c(5000, { appid: null, imagens: 1 })]).length, 0);
// Empate: a mais recente.
const velha = c(100, { publicadoEm: "2026-11-23 10:00:00" });
const nova = c(100, { publicadoEm: "2026-11-27 10:00:00" });
assert.equal(escolherDaSemana([velha, nova])[0].postId, nova.postId);
// Limite n.
assert.equal(escolherDaSemana(Array.from({ length: 12 }, (_, i) => c(i))).length, 7);

// Período: os 7 dias que terminam ontem (vira mês e ano).
assert.deepEqual(periodoDaSemana("2026-11-29"), { ini: "2026-11-22", fim: "2026-11-28" });
assert.deepEqual(periodoDaSemana("2027-01-03"), { ini: "2026-12-27", fim: "2027-01-02" });

// Intertítulos de lista.
assert.equal(jogoDoIntertitulo("3. Elden Ring – o chefe mais difícil"), "Elden Ring");
assert.equal(jogoDoIntertitulo("#1 Hollow Knight: Silksong"), "Hollow Knight: Silksong");
assert.equal(jogoDoIntertitulo("10) Hades II"), "Hades II");
assert.equal(jogoDoIntertitulo("Stardew Valley"), "Stardew Valley");
const corpo = [
  { type: "p" as const, text: "Intro." },
  { type: "h2" as const, text: "1. Hades II" },
  { type: "p" as const, text: "Roguelike." },
  { type: "h2" as const, text: "2. Celeste - plataforma" },
  { type: "p" as const, text: "Difícil." },
  { type: "p" as const, text: "Bonito." },
  { type: "p" as const, text: "Terceiro parágrafo fica de fora." },
  { type: "h2" as const, text: "3. Balatro" },
  { type: "quote" as const, text: "Viciante." },
];
const itens = itensDoCorpo(corpo);
assert.deepEqual(itens.map((i) => i.jogo), ["Hades II", "Celeste", "Balatro"]);
assert.equal(itens[1].texto, "Difícil.\nBonito.");
assert.deepEqual(itensDoCorpo(corpo.slice(0, 5)), [], "menos de 3 itens não é lista");
console.log("ok");
