// Botão de ação no fim do texto da matéria patrocinada (extra "Botão de ação"). ESPECÍFICO DO SITE (visual).
import { botaoCls } from "./FichaVitrine";

export function BotaoAnunciante({ url, label }: { url: string; label: string }) {
  return (
    <div className="mt-8 flex flex-col gap-2">
      <p className="font-mono text-[11px] font-bold text-muted">&gt; LINK DO ANUNCIANTE</p>
      <a href={url} target="_blank" rel="sponsored noopener" className={botaoCls}>
        {label.toUpperCase()} <span aria-hidden>→</span>
      </a>
    </div>
  );
}
