// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// A vez do ffmpeg: o vídeo vertical e o longo nunca montam ao mesmo tempo (a VPS tem 1 núcleo para isso).
// Trava em memória do processo: o app roda num processo só; depois de um reinício, ninguém está com a vez.

let dono: "vertical" | "longo" | null = null;

/** Pega a vez (true) ou diz que o outro está montando (false). */
export function pegarVez(quem: "vertical" | "longo"): boolean {
  if (dono && dono !== quem) return false;
  dono = quem;
  return true;
}

export function soltarVez(quem: "vertical" | "longo"): void {
  if (dono === quem) dono = null;
}

export const quemMonta = () => dono;
