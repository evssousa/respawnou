// Validação do corpo que chega do editor visual (na action, no servidor). Aceita só o que o site sabe mostrar.
import type { Block } from "~/lib/types";

const TIPOS = ["p", "h2", "h3", "ul", "quote", "img", "video"];
const MAX_TEXTO = 20_000;
const MAX_BLOCOS = 500;

const texto = (v: unknown) => typeof v === "string" && v.length <= MAX_TEXTO;
const inteiro = (v: unknown) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 10_000;

/** Devolve os blocos validados ou null (corpo inválido). */
export function validarBlocos(x: unknown): Block[] | null {
  if (!Array.isArray(x) || x.length > MAX_BLOCOS) return null;
  for (const b of x as Record<string, unknown>[]) {
    if (!b || typeof b !== "object" || typeof b.type !== "string") return null;
    switch (b.type) {
      case "p":
      case "h2":
      case "h3":
      case "quote":
        if (!texto(b.text)) return null;
        break;
      case "ul":
        if (!Array.isArray(b.items) || b.items.length < 1 || b.items.length > 100 || !b.items.every(texto)) return null;
        break;
      case "img": {
        if (typeof b.src !== "string" || !(b.src.startsWith("/") || b.src.startsWith("https://")) || b.src.length > 600) return null;
        if (typeof b.alt !== "string" || b.alt.length > 300) return null;
        const temW = b.width != null;
        const temH = b.height != null;
        if (temW !== temH || (temW && (!inteiro(b.width) || !inteiro(b.height)))) return null;
        if (b.credit != null && (typeof b.credit !== "string" || b.credit.length > 200)) return null;
        break;
      }
      case "video":
        if (typeof b.youtubeId !== "string" || !/^[A-Za-z0-9_-]{11}$/.test(b.youtubeId)) return null;
        if (typeof b.title !== "string" || b.title.length > 200) return null;
        break;
      default:
        // bloco de outro tipo (vem do "bloco desconhecido" dos outros sites): passa como está, com limite de tamanho
        if (TIPOS.includes(b.type) || JSON.stringify(b).length > MAX_TEXTO) return null;
    }
  }
  return x as Block[];
}
