// Teste rápido das regras puras: npx tsx --tsconfig tsconfig.json app/patrocinado/patrocinado.teste.ts
import assert from "node:assert/strict";
import { checar, termosRecusados, validarEnvio } from "./checagem";
import { aplicarLinksAntigos, corpoDoPedido, garantirMarcaVideo, limparTexto, linksDoTexto, textoParaBlocos, tirarMarca } from "./formato";
import { extrasValidos, proximaVaga } from "./extras";
import { contarPalavras, formatarReais, lerReais, precoCentavos, TABELA_PADRAO } from "./precos";
import { idDaReferencia, lerReferencia, novoPrazo, pagoPorFora, referenciaFora } from "./referencia";
import { promoAplicada, promoLiberada, TABELA_PROMO } from "./promocao";
import type { ExtraPedido, FichaJogo } from "./tipos";
import { rotuloLoja, validarFicha, youtubeId } from "./vitrine";

const palavras = (n: number) => Array.from({ length: n }, (_, i) => `palavra${i}`).join(" ");
const base = { pacote: "pequena" as const, titulo: "Um título bom o bastante", links: [], imagens: 1 };
const bloqueios = (c: Parameters<typeof checar>[0]) => checar(c).filter((x) => x.level === "bloqueio").map((x) => x.code);

assert.equal(contarPalavras("olá, mundo! é-um teste"), 4);
const agora = Date.parse("2026-12-29T12:00:00Z");
assert.equal(novoPrazo("2026-12-31T12:00:00Z", 7, agora).toISOString(), "2027-01-07T12:00:00.000Z"); // soma ao prazo atual
assert.equal(novoPrazo("2026-12-20T12:00:00Z", 7, agora).toISOString(), "2027-01-05T12:00:00.000Z"); // vencido: a partir de agora
assert.equal(novoPrazo(null, 3, agora).toISOString(), "2027-01-01T12:00:00.000Z");
assert.ok(pagoPorFora({ mpPaymentId: referenciaFora(21) }));
assert.ok(!pagoPorFora({ mpPaymentId: "ORD01" }) && !pagoPorFora({ mpPaymentId: null }));
const tabelaPromo = { ...TABELA_PROMO, extrasAtivos: TABELA_PADRAO.extrasAtivos };
assert.ok(!promoLiberada(Date.parse("2027-01-01T23:59:00-03:00")) && promoLiberada(Date.parse("2027-01-02T00:00:00-03:00")));
assert.ok(promoAplicada(tabelaPromo) && !promoAplicada(TABELA_PADRAO));
const comExtras = [{ codigo: "home_principal" as const, opcao: "72h" }, { codigo: "home_log" as const, opcao: "72h" }, { codigo: "lateral" as const, opcao: "30d" }];
assert.equal(precoCentavos("vitrine", "perm", TABELA_PADRAO, comExtras), 7550);
assert.equal(precoCentavos("vitrine", "perm", tabelaPromo, comExtras), 3350);
assert.deepEqual(bloqueios({ ...base, texto: palavras(600) }), []);
assert.deepEqual(bloqueios({ ...base, texto: palavras(601) }), ["palavras"]);
assert.ok(bloqueios({ ...base, texto: palavras(200), links: [{ url: "https://a.com", label: "a" }, { url: "https://b.com", label: "b" }] }).includes("links"));
assert.ok(bloqueios({ ...base, texto: `${palavras(200)} cassino` }).includes("lista"));
assert.ok(bloqueios({ ...base, texto: palavras(200), links: [{ url: "http://a.com", label: "a" }] }).includes("https"));
assert.deepEqual(termosRecusados("Apostas e criptomoedas"), ["apostas", "cripto"]);
assert.deepEqual(termosRecusados("betting não, mas o alfabeto sim"), []); // "bet" só como palavra inteira
assert.equal(validarEnvio({ ...base, texto: palavras(200) }).length, 0);
assert.equal(validarEnvio({ ...base, texto: palavras(100) }).length, 1);

assert.equal(precoCentavos("maior", "12m"), 3780);
assert.equal(precoCentavos("pequena", "6m"), 1490);
assert.equal(formatarReais(10980), "R$ 109,80");
assert.equal(lerReais("1,00"), 100);
assert.equal(lerReais("R$ 1.049,90"), 104990);
assert.equal(lerReais(""), null);

assert.equal(idDaReferencia("rsp-12"), 12);
assert.equal(idDaReferencia("anp-5"), null);
assert.equal(idDaReferencia("rsp-12-p1"), null);
assert.deepEqual(lerReferencia("rsp-12-p3"), { pedido: 12, pagamento: 3 });
assert.deepEqual(lerReferencia("rsp-12"), { pedido: 12, pagamento: null });
assert.equal(lerReferencia("anp-12-p3"), null);

// Formatação e imagens no texto ([imagem:id] = imagem pelo nome; [imagem N] = posição, formato antigo).
assert.equal(contarPalavras("## Título bom\n\n**negrito** e *itálico*\n\n[imagem:a1b2c3]\n\n- um item"), 7);
const img = (id: string) => ({ type: "img" as const, src: `/${id}.webp`, alt: "" });
const ids = ["capa1", "bb22", "cc33"];
const blocos = textoParaBlocos("# Grande\n\nUm parágrafo.\n\n[imagem:cc33]\n\nOutro [link](https://x.com).\n\n- a\n- b\n\n> dito", ids, img);
assert.deepEqual(
  blocos.map((b) => b.type),
  ["h2", "p", "img", "p", "img", "ul", "quote"],
);
assert.equal((blocos[2] as { src: string }).src, "/cc33.webp"); // posicionada pelo cliente
assert.equal((blocos[3] as { text: string }).text, "Outro [link](https://x.com)."); // link https no texto é mantido
assert.equal((blocos[4] as { src: string }).src, "/bb22.webp"); // não posicionada entra depois do 2º parágrafo
assert.equal(textoParaBlocos("A\n\n[imagem:zz99]", ["capa1", "bb22"], img).filter((b) => b.type === "img").length, 1); // marca de imagem removida some
assert.equal((textoParaBlocos("A\n\n[imagem 3]", ids, img)[1] as { src: string }).src, "/cc33.webp"); // formato antigo
assert.equal(tirarMarca("A\n\n[imagem:bb22]\n\nB", "bb22.webp"), "A\n\nB");
assert.equal(tirarMarca("A\n\n[imagem:bb22|direita]\n\nB", "bb22.webp"), "A\n\nB");
assert.deepEqual(
  textoParaBlocos("A\n\n[imagem:bb22|esquerda]\n\n[imagem:cc33]", ["capa1", "bb22", "cc33"], img).flatMap((b) => (b.type === "img" ? [b.align] : [])),
  ["left", "full"],
);

// v2: preços com Vitrine e extras.
assert.equal(precoCentavos("vitrine", "6m"), 1990);
assert.equal(
  precoCentavos("maior", "12m", TABELA_PADRAO, [{ codigo: "home_principal", opcao: "24h" }, { codigo: "botao", opcao: "sempre" }]),
  2990 + 790 + 790 + 390,
);

// v2: agenda dos extras (proximaVaga).
const H = 3600_000;
const T0 = Date.UTC(2026, 11, 2, 12);
assert.equal(proximaVaga([], { capacidade: 1, intervaloMs: 24 * H }, T0, 24 * H), T0); // agenda vazia
assert.equal(proximaVaga([{ inicio: T0 - 24 * H, fim: T0 + 6 * H }], { capacidade: 1, intervaloMs: 24 * H }, T0, 24 * H), T0 + 30 * H); // principal ocupado: fim + 24 h
assert.equal(proximaVaga([{ inicio: T0 + 10 * H, fim: T0 + 34 * H }], { capacidade: 1, intervaloMs: 24 * H }, T0, 6 * H), T0 + 58 * H); // folga também antes da reserva futura
const lateral = [1, 2, 3, 4].map((i) => ({ inicio: T0, fim: T0 + i * 24 * H }));
assert.equal(proximaVaga(lateral, { capacidade: 4, intervaloMs: 0 }, T0, 7 * 24 * H), T0 + 24 * H); // 4 sobrepostas: fim da 1ª que acaba
assert.equal(proximaVaga(lateral.slice(0, 3), { capacidade: 4, intervaloMs: 0 }, T0, 7 * 24 * H), T0); // sobra uma vaga
assert.equal(proximaVaga([{ inicio: T0, fim: T0 + 24 * H }], { capacidade: 1, intervaloMs: 0 }, T0 + 24 * H, 24 * H), T0 + 24 * H); // log depois do principal do mesmo pedido

// v2: extras válidos.
const ex = (e: ExtraPedido[], pacote: "pequena" | "vitrine" = "pequena") => extrasValidos(e, pacote, TABELA_PADRAO).map((x) => `${x.codigo}/${x.opcao}`);
assert.deepEqual(ex([{ codigo: "lateral", opcao: "7d" }, { codigo: "home_principal", opcao: "48h" }, { codigo: "lateral", opcao: "30d" }]), ["home_principal/48h", "lateral/7d"]); // ordena e tira repetido
assert.deepEqual(ex([{ codigo: "home_log", opcao: "99h" }, { codigo: "xx" as never, opcao: "24h" }]), []); // opção/código desconhecidos
assert.deepEqual(ex([{ codigo: "botao", opcao: "sempre", url: "https://loja.com", label: "Comprar" }], "vitrine"), []); // botão não vai na Vitrine
assert.deepEqual(ex([{ codigo: "botao", opcao: "sempre", url: "http://loja.com", label: "Comprar" }]), []); // sem https
assert.deepEqual(ex([{ codigo: "botao", opcao: "sempre", url: "https://loja.com", label: "Comprar" }]), ["botao/sempre"]);
assert.deepEqual(extrasValidos([{ codigo: "lateral", opcao: "7d" }], "pequena", { ...TABELA_PADRAO, extrasAtivos: { ...TABELA_PADRAO.extrasAtivos, lateral: false } }), []); // desligado no painel

// v2: Vitrine (loja, YouTube, ficha).
assert.equal(rotuloLoja("https://store.steampowered.com/app/1/x"), "VER NA STEAM");
assert.equal(rotuloLoja("https://meujogo.itch.io/jogo"), "JOGAR NO ITCH.IO");
assert.equal(rotuloLoja("https://www.roblox.com/games/1"), "JOGAR NO ROBLOX");
assert.equal(rotuloLoja("https://play.google.com/store/apps/details?id=a"), "BAIXAR NO GOOGLE PLAY");
assert.equal(rotuloLoja("https://exemplo.com/jogo"), "CONHECER O JOGO");
assert.equal(rotuloLoja("https://notsteampowered.com/x"), "CONHECER O JOGO"); // domínio parecido não vale
assert.equal(youtubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3"), "dQw4w9WgXcQ");
assert.equal(youtubeId("https://youtu.be/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
assert.equal(youtubeId("https://www.youtube.com/shorts/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
assert.equal(youtubeId("https://vimeo.com/123"), null);
assert.equal(youtubeId("http://youtu.be/dQw4w9WgXcQ"), null);
const ficha: FichaJogo = { nome: "Meu Jogo", dev: "Estúdio X", genero: "Plataforma 2D", situacao: "lancado", preco: "gratis", plataformas: ["pc"], loja: "https://store.steampowered.com/app/1" };
assert.deepEqual(validarFicha(ficha), []);
assert.ok(validarFicha({ ...ficha, plataformas: [] }).length === 1);
assert.ok(validarFicha({ ...ficha, loja: "http://x.com" }).length === 1);
assert.ok(validarFicha({ ...ficha, preco: "pago" }).length === 1); // pago sem valor
assert.equal(validarEnvio({ ...base, pacote: "vitrine", texto: palavras(200), ficha }).length, 0);
assert.equal(validarEnvio({ ...base, pacote: "vitrine", texto: palavras(200) }).length > 0, true); // Vitrine sem ficha
assert.equal(validarEnvio({ ...base, texto: palavras(200), videoUrl: "https://vimeo.com/1" }).length, 1);
assert.equal(validarEnvio({ ...base, texto: palavras(200), extras: [{ codigo: "home_principal", opcao: "24h" }], capaLargura: 800 }).length, 1); // capa pequena
assert.equal(validarEnvio({ ...base, texto: palavras(200), extras: [{ codigo: "home_principal", opcao: "24h" }], capaLargura: 1600 }).length, 0);

// Links dentro do texto e marca de vídeo.
assert.equal(limparTexto("[loja](https://a.com)"), "[loja](https://a.com)");
for (const ruim of ["[x](http://a.com)", "[x](javascript:alert(1))", "[x](/rel)", "[x](//a.com)"]) assert.ok(!limparTexto(ruim).includes("]("), ruim);
assert.equal(limparTexto("## [x](https://a.com)"), "## x");
assert.deepEqual(linksDoTexto("Veja [a](https://a.com) e [b](https://b.com)."), [{ url: "https://a.com", label: "a" }, { url: "https://b.com", label: "b" }]);
const doisLinks = `${palavras(200)} [a](https://a.com) [b](https://b.com)`;
assert.ok(validarEnvio({ ...base, texto: doisLinks }).some((e) => e.includes("link")));
assert.ok(validarEnvio({ ...base, texto: `${palavras(200)} [a](https://a.com)`, links: [{ url: "https://b.com", label: "b" }] }).some((e) => e.includes("link")));
assert.equal(validarEnvio({ ...base, texto: `${palavras(200)} [a](https://a.com)` }).length, 0);
assert.ok(bloqueios({ ...base, texto: doisLinks }).includes("links"));
assert.equal(contarPalavras("Veja [a loja](https://www.exemplo.com.br/x)\n\n[video]"), 3);
const corpo = (texto: string, videoUrl: string | null) => corpoDoPedido({ texto, ids: [], imagem: () => null, links: [], videoUrl, titulo: "T", advertiser: "A" }).map((b) => b.type);
const yt = "https://youtu.be/dQw4w9WgXcQ";
assert.deepEqual(corpo("Um.\n\nDois.\n\n[video]", yt), ["p", "p", "video", "p"]);
assert.deepEqual(corpo("Um.\n\nDois.", yt), ["p", "video", "p", "p"]);
assert.deepEqual(corpo("Um.\n\n[video]", null), ["p", "p"]);
assert.deepEqual(corpo(garantirMarcaVideo("## T\n\nUm.\n\nDois.", yt), yt), corpo("## T\n\nUm.\n\nDois.", yt));
assert.deepEqual(aplicarLinksAntigos("## loja\n\nA loja abriu.", [{ url: "https://a.com", label: "loja" }, { url: "https://b.com", label: "nada" }]), {
  texto: "## loja\n\nA [loja](https://a.com) abriu.",
  sobra: [{ url: "https://b.com", label: "nada" }],
});


// v3: extra novo nasce desligado quando já há tabela gravada; a ordem de reserva começa no principal.
{
  const { normalizar } = await import("./precos.server");
  const { ORDEM_EXTRAS } = await import("./extras");
  const gravada = normalizar({ extrasAtivos: { botao: true } as never });
  assert.equal(gravada.extrasAtivos.botao, true);
  assert.equal(gravada.extrasAtivos.home_principal, false);
  assert.ok(Object.values(normalizar(null).extrasAtivos).every(Boolean));
  assert.equal(ORDEM_EXTRAS[0], "home_principal");
}
console.log("patrocinado: ok");
