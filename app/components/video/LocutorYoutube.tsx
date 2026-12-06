// NÚCLEO (copiar igual para outro site)
// Escolha do locutor dos vídeos do YouTube (aba Configuração): pelo nome, com amostra; sem a lista da ElevenLabs, pelo código.
import { useState } from "react";
import { Field, inputCls } from "~/components/admin-ui";
import type { Voz } from "~/video/vozes.server";

export function LocutorYoutube({ atual, vozes }: { atual: string; vozes: Voz[] }) {
  const [id, setId] = useState(atual);
  const escolhida = vozes.find((v) => v.id === id);
  return (
    <div className="flex flex-col gap-2 border border-line p-3">
      <p className="font-mono text-xs font-bold text-body">LOCUTOR DOS VÍDEOS DO YOUTUBE</p>
      <Field label="Voz usada só no Resumo, na Lista e nos vídeos curtos deles">
        {vozes.length ? (
          <select name="voiceYoutube" value={id} onChange={(e) => setId(e.target.value)} className={`${inputCls} min-h-11`}>
            <option value="">A mesma de Notícias (ou a padrão)</option>
            {atual && !vozes.some((v) => v.id === atual) && <option value={atual}>{`Código atual: ${atual}`}</option>}
            {vozes.map((v) => (
              <option key={v.id} value={v.id}>{v.nome}</option>
            ))}
          </select>
        ) : (
          <input name="voiceYoutube" value={id} onChange={(e) => setId(e.target.value)} maxLength={40} placeholder="voice_id (vazio = a voz de Notícias ou a padrão)" className={`${inputCls} min-h-11`} />
        )}
      </Field>
      {escolhida?.amostra && <audio key={escolhida.id} controls preload="none" src={escolhida.amostra} aria-label={`Amostra da voz ${escolhida.nome}`} className="h-10 w-full" />}
      <p className="text-xs text-muted">
        {vozes.length ? "A amostra é a da ElevenLabs (pode estar em inglês) e não gasta crédito." : "Não consegui ler a lista de vozes da ElevenLabs: cole o código da voz (voice_id)."} Trocar de voz faz as falas dos rascunhos serem gravadas de novo.
      </p>
    </div>
  );
}
