// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Só no teste local (docs/video-horizontal.md, VH0.5): voz grátis do Windows (SAPI, PowerShell), sem gastar crédito da
// ElevenLabs. Usa a 1ª voz pt-BR instalada (no Windows em português: "Microsoft Maria"). O texto vai por arquivo UTF-8
// (aspas e acentos não passam bem pela linha de comando). Sem PowerShell ou sem voz: devolve null (o teste cai na senoide).
import { spawnSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Alinhamento } from "./ass";
import { alinhamentoFalso } from "./elevenlabs";

/** Duração de um WAV PCM pelo cabeçalho (procura o bloco "data"). */
export function duracaoWav(b: Buffer): number {
  const taxa = b.readUInt32LE(28); // byte rate
  let p = 12;
  while (p + 8 <= b.length) {
    const id = b.toString("ascii", p, p + 4);
    const tam = b.readUInt32LE(p + 4);
    if (id === "data") return Math.min(tam, b.length - p - 8) / taxa;
    p += 8 + tam + (tam % 2);
  }
  return 0;
}

/** Alinhamento falso escalado para a duração real (cada caractere com o mesmo peso). */
export function alinhamentoEscalado(texto: string, dur: number): Alinhamento {
  const a = alinhamentoFalso(texto);
  const fim = a.character_end_times_seconds[a.character_end_times_seconds.length - 1] || 1;
  const k = dur / fim;
  return { characters: a.characters, character_start_times_seconds: a.character_start_times_seconds.map((t) => t * k), character_end_times_seconds: a.character_end_times_seconds.map((t) => t * k) };
}

/** Gera `<nome>.wav` em `dir` com a fala. Devolve a duração e o alinhamento escalado, ou null sem voz do Windows. */
export async function vozWindows(texto: string, dir: string, nome: string, velocidade = 1): Promise<{ arquivo: string; dur: number; alinhamento: Alinhamento } | null> {
  if (process.platform !== "win32") return null;
  const txt = join(dir, `${nome}.txt`);
  const wav = join(dir, `${nome}.wav`);
  await writeFile(txt, texto, "utf8");
  const ps = [
    "Add-Type -AssemblyName System.Speech;",
    "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer;",
    "$v = $s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -eq 'pt-BR' } | Select-Object -First 1;",
    "if ($v) { $s.SelectVoice($v.VoiceInfo.Name) } else { Write-Error 'sem voz pt-BR' };",
    `$s.Rate = ${Math.round(velocidade)};`,
    `$s.SetOutputToWaveFile('${wav.replace(/'/g, "''")}');`,
    `$t = Get-Content -Raw -Encoding UTF8 '${txt.replace(/'/g, "''")}';`,
    "$s.Speak($t); $s.Dispose();",
  ].join(" ");
  const r = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], { encoding: "utf8" });
  if (r.status !== 0) {
    console.warn(`[voz-windows] falhou: ${String(r.stderr).slice(0, 200)}`);
    return null;
  }
  const dur = duracaoWav(await readFile(wav));
  if (!dur) return null;
  return { arquivo: wav, dur, alinhamento: alinhamentoEscalado(texto, dur) };
}
