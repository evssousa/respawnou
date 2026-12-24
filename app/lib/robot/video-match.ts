// O vídeo é mesmo do assunto da matéria? (puro, sem rede; testes em video-match.teste.ts)
// Antes bastava o título conter o nome: "Hunger" casava com "The Hunger Games" e "Fable" com "Fable III".

const ROMANOS: Record<string, string> = { ii: "2", iii: "3", iv: "4", v: "5", vi: "6", vii: "7", viii: "8", ix: "9", x: "10", xi: "11", xii: "12", xiii: "13", xiv: "14", xv: "15", xvi: "16" };

/** Empresas, lojas e aparelhos: a busca por "<marca> trailer" traz qualquer coisa. */
const MARCAS = new Set(
  ["nvidia", "amd", "intel", "xbox", "microsoft", "playstation", "sony", "nintendo", "nintendo switch", "steam", "valve", "epic games", "ubisoft", "electronic arts", "ea", "bethesda", "capcom", "sega", "konami", "rockstar games", "activision", "blizzard", "id software", "game pass", "xbox game pass", "playstation plus"],
);

/** Palavras que podem vir logo depois do nome sem mudar de jogo. */
const DEPOIS = new Set(
  "official oficial trailer gameplay teaser reveal launch lancamento announcement announce anuncio release story cinematic early access update demo game free overview main final new ps5 ps4 pc xbox nintendo steam the".split(" "),
);
/** Palavras que podem vir antes do nome. */
const ANTES = new Set("the official oficial new marvel s trailer announcing introducing".split(" "));

const limpa = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[™®©]/g, "")
    .replace(/[’']/g, " ");

/** Palavras e separadores ("|") do texto; número romano vira algarismo e GTA vira o nome por extenso. */
export function partes(s: string): string[] {
  const t = limpa(s).replace(/\bgta\b/g, "grand theft auto");
  return (t.match(/[a-z0-9]+|[^a-z0-9\s]+/g) ?? []).map((w) => (/^[a-z0-9]/.test(w) ? (ROMANOS[w] ?? w) : "|"));
}

export function ehMarca(nome: string) {
  const n = limpa(nome).replace(/[^a-z0-9]+/g, " ").trim();
  return MARCAS.has(n) || /^(playstation|xbox|nintendo switch) ?(\d|series|one)/.test(n);
}

/** O título fala do jogo com esse nome exato (e não de outro jogo, filme ou número da série que contém o nome). */
export function videoCombina(titulo: string, nome: string): boolean {
  if (ehMarca(nome)) return false;
  const alvo = partes(nome).filter((w) => w !== "|");
  if (!alvo.length) return false;
  const t = partes(titulo);
  for (let i = 0; i < t.length; i++) {
    let j = i;
    let k = 0;
    while (j < t.length && k < alvo.length) {
      if (t[j] === alvo[k]) k++;
      else if (t[j] !== "|" || k === 0) break;
      j++;
    }
    if (k < alvo.length) continue;
    const antes = t[i - 1];
    const depois = t[j];
    if ((!antes || antes === "|" || ANTES.has(antes)) && (!depois || depois === "|" || DEPOIS.has(depois))) return true;
  }
  return false;
}
