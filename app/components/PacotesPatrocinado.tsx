// Cartões de pacote da matéria patrocinada + tempo no ar (Anuncie e Mídia kit). Preços sempre da tabela do painel.
import { DURACOES, EXTRAS, PACOTES } from "~/patrocinado/config";
import { CODIGOS_EXTRA, formatarReais, type TabelaPrecos } from "~/patrocinado/precos";
import type { Duracao, ExtraCodigo, Pacote } from "~/patrocinado/tipos";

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
      <div className="grid gap-3 sm:grid-cols-3">
        {(Object.keys(PACOTES) as Pacote[]).map((k) => {
          const p = PACOTES[k];
          return (
            <div key={k} className="mk-card ch flex flex-col gap-4 border border-line-soft bg-ink-2 p-5 sm:p-6">
              <span className="flex items-center justify-between gap-2 font-mono text-xs font-bold uppercase text-acc">
                {p.nome}
                {k === "vitrine" && <span className="chs bg-acc px-2 text-[10px] text-ink">PARA JOGOS</span>}
              </span>
              <Preco centavos={precos.pacotes[k]} kit={kit} />
              <span className="font-mono text-[11px] text-muted">{DURACOES["6m"].nome.toUpperCase()} NO AR INCLUÍDOS</span>
              <ul className="flex flex-col gap-1.5 font-mono text-[11px] font-semibold text-paper">
                {[
                  `${p.minPalavras} A ${p.maxPalavras.toLocaleString("pt-BR")} PALAVRAS`,
                  p.maxImagens === 1 ? "1 IMAGEM" : `ATÉ ${p.maxImagens} IMAGENS`,
                  k === "vitrine" ? `BOTÃO DA LOJA + ATÉ ${p.maxLinks} LINKS` : p.maxLinks === 1 ? "1 LINK" : `ATÉ ${p.maxLinks} LINKS`,
                  ...(k === "vitrine" ? ["FICHA DO JOGO + TRAILER"] : []),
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

const ONDE: Record<ExtraCodigo, string> = {
  home_principal: "Bloco grande do topo da home",
  home_log: "Lista ao lado do destaque, sempre em 3º lugar",
  lateral: "Lateral das matérias do site (fora de Reviews)",
  botao: "Botão grande no fim da sua matéria",
};

/** Tabela dos extras pagos (período curto, sempre com o selo Publicidade). Preços e extras ligados vêm do painel. */
export function ExtrasPatrocinado({ precos }: { precos: TabelaPrecos }) {
  const ativos = CODIGOS_EXTRA.filter((c) => precos.extrasAtivos[c]);
  if (!ativos.length) return null;
  return (
    <div className="flex flex-col gap-3">
      <ul className="grid gap-3 sm:grid-cols-2">
        {ativos.map((c) => (
          <li key={c} className="mk-card ch flex flex-col gap-2 border border-line-soft bg-ink-2 p-4">
            <span className="font-mono text-xs font-bold uppercase text-acc">{EXTRAS[c].nome}</span>
            <span className="text-sm text-body">{ONDE[c]}</span>
            <span className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] font-semibold text-paper">
              {Object.entries(EXTRAS[c].opcoes).map(([o, cfg]) => (
                <span key={o}>
                  {cfg.rotulo.toUpperCase()} · {formatarReais(precos.extras[c][o] ?? cfg.centavos)}
                </span>
              ))}
            </span>
            <span className="font-mono text-[11px] text-muted">
              {EXTRAS[c].capacidade == null ? "SEM LIMITE DE ANUNCIANTES" : EXTRAS[c].capacidade === 1 ? "1 ANUNCIANTE POR VEZ" : `ATÉ ${EXTRAS[c].capacidade} ANUNCIANTES AO MESMO TEMPO`}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-[13px] text-body">
        Os extras duram pouco de propósito: a home e as laterais mudam o dia todo com a cobertura da redação, e cada vaga é de um anunciante por vez. Eles começam
        quando a matéria entra no ar, na próxima vaga livre, sempre com o selo “Publicidade”.
      </p>
    </div>
  );
}
