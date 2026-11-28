// Cartões de pacote da matéria patrocinada + tempo no ar (Anuncie e Mídia kit). Preços sempre da tabela do painel.
import { DURACOES, PACOTES } from "~/patrocinado/config";
import type { TabelaPrecos } from "~/patrocinado/precos";
import type { Duracao, Pacote } from "~/patrocinado/tipos";

function Preco({ centavos, kit }: { centavos: number; kit?: boolean }) {
  const [reais, cents] = (centavos / 100).toFixed(2).split(".");
  return (
    <span className={`font-display leading-none text-paper ${kit ? "text-[44px]" : "text-[56px] sm:text-[64px]"}`}>
      <span className="mr-1 align-top text-2xl">R$</span>
      {reais}
      <span className="text-3xl">,{cents}</span>
    </span>
  );
}

export function PacotesPatrocinado({ precos, variante = "tela" }: { precos: TabelaPrecos; variante?: "tela" | "kit" }) {
  const kit = variante === "kit";
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {(Object.keys(PACOTES) as Pacote[]).map((k) => {
          const p = PACOTES[k];
          return (
            <div key={k} className="mk-card ch flex flex-col gap-4 border border-line-soft bg-ink-2 p-5 sm:p-6">
              <span className="font-mono text-xs font-bold uppercase text-acc">{p.nome}</span>
              <Preco centavos={precos.pacotes[k]} kit={kit} />
              <span className="font-mono text-[11px] text-muted">{DURACOES["6m"].nome.toUpperCase()} NO AR INCLUÍDOS</span>
              <ul className="flex flex-col gap-1.5 font-mono text-[11px] font-semibold text-paper">
                {[
                  `${p.minPalavras} A ${p.maxPalavras.toLocaleString("pt-BR")} PALAVRAS`,
                  p.maxImagens === 1 ? "1 IMAGEM" : `ATÉ ${p.maxImagens} IMAGENS`,
                  p.maxLinks === 1 ? "1 LINK" : `ATÉ ${p.maxLinks} LINKS`,
                ].map((t) => (
                  <li key={t} className="flex gap-2">
                    <span aria-hidden className="text-acc">
                      ■
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <div className="chs flex flex-wrap gap-x-3 gap-y-1 border border-line bg-ink px-4 py-3 font-mono text-[11px] text-body">
        <span>TEMPO NO AR:</span>
        {(Object.keys(DURACOES) as Duracao[]).map((k, i) => (
          <span key={k}>
            {i > 0 && <span className="mr-3 text-muted">·</span>}
            {DURACOES[k].nome.toUpperCase()} ·{" "}
            <strong className="text-paper">{precos.duracoes[k] ? `+ R$ ${(precos.duracoes[k] / 100).toFixed(2).replace(".", ",")}` : "INCLUÍDO"}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}
