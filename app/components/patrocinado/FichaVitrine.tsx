// Ficha do jogo no topo das matérias da Vitrine (pacote "Vitrine do jogo"). ESPECÍFICO DO SITE (visual).
import { PLATAFORMAS_VITRINE } from "~/patrocinado/config";
import type { FichaJogo } from "~/patrocinado/tipos";
import { rotuloLoja, SITUACOES } from "~/patrocinado/vitrine";

const mesAno = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d.slice(5, 7)}/${d.slice(0, 4)}` : d);

export const botaoCls =
  "chs flex min-h-14 items-center justify-between gap-4 bg-acc px-5 font-display text-2xl uppercase text-ink hover:bg-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc";

export function FichaVitrine({ jogo }: { jogo: FichaJogo }) {
  const situacao = jogo.situacao === "embreve" && jogo.lancamento ? `Em breve · ${mesAno(jogo.lancamento)}` : SITUACOES[jogo.situacao];
  const preco = jogo.preco === "gratis" ? "Grátis" : jogo.preco === "gratis_compras" ? "Grátis com compras no jogo" : (jogo.valor ?? "Pago");
  return (
    <section aria-label="Ficha do jogo" className="ch mb-8 flex flex-col gap-5 bg-ink-2 p-5 sm:p-6">
      <p className="font-mono text-xs font-bold text-acc">&gt; FICHA DO JOGO · VITRINE</p>
      <p className="font-display text-4xl uppercase leading-none text-paper">{jogo.nome}</p>
      <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-1.5 text-sm">
        <dt className="text-muted">Plataformas</dt>
        <dd className="flex flex-wrap gap-1.5">
          {jogo.plataformas.map((id) => (
            <span key={id} className="border border-line-soft px-2 font-mono text-[11px] font-bold uppercase text-paper">
              {PLATAFORMAS_VITRINE.find((p) => p.id === id)?.rotulo ?? id}
            </span>
          ))}
        </dd>
        <dt className="text-muted">Gênero</dt>
        <dd>{jogo.genero}</dd>
        <dt className="text-muted">Desenvolvedor</dt>
        <dd>{jogo.dev}</dd>
        <dt className="text-muted">Situação</dt>
        <dd>{situacao}</dd>
        <dt className="text-muted">Preço</dt>
        <dd>{preco}</dd>
      </dl>
      <a href={jogo.loja} target="_blank" rel="sponsored noopener" className={botaoCls}>
        {rotuloLoja(jogo.loja)} <span aria-hidden>→</span>
      </a>
    </section>
  );
}
