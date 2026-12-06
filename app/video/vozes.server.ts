// NÚCLEO (copiar igual para outro site)
// Vozes da conta da ElevenLabs, para escolher o locutor pelo nome no painel. Falha (sem chave, sem permissão) = lista vazia.
export interface Voz {
  id: string;
  nome: string;
  /** Amostra pronta da ElevenLabs (ouvir não gasta crédito). */
  amostra: string | null;
}

export async function listarVozes(): Promise<Voz[]> {
  const chave = process.env.ELEVENLABS_API_KEY;
  if (!chave) return [];
  try {
    const r = await fetch("https://api.elevenlabs.io/v1/voices", { headers: { "xi-api-key": chave }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return [];
    const j = (await r.json()) as { voices?: { voice_id: string; name: string; preview_url?: string | null }[] };
    return (j.voices ?? []).map((v) => ({ id: v.voice_id, nome: v.name, amostra: v.preview_url ?? null })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  } catch {
    return [];
  }
}
