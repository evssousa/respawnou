// Tela do mídia kit [COMUM na estrutura; o visual segue os tokens do site]. Uma "folha" com capa e 7 blocos; na
// impressão vira PDF A4 de 2 páginas (midia-kit.css). Plano: docs/anuncie-midia-kit.md (Parte C).
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ExtrasPatrocinado, PacotesPatrocinado } from "~/components/PacotesPatrocinado";
import { Logo } from "~/components/Header";
import { PLATFORMS, SECTIONS, SITE } from "~/lib/site";
import { EDITORIAS, MARCA_FATURA, REDE, RESPOSTA_DIAS_UTEIS } from "~/patrocinado/config";
import type { TabelaPrecos } from "~/patrocinado/precos";
import { ARQUIVO, ASSUNTO, KIT, PARCERIAS_ATIVAS, ROTA_KIT } from "../config";
import { ESTE_SITE, REDE_KEST } from "../rede";
import { addDays, formatDateBR, mailtoKit, mesAnoBR, MIN_DIAS, numeroBR, type DadosKit } from "../regras";

function Download() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
    </svg>
  );
}

function useCopiar(texto: string, rotulo: string) {
  const [estado, setEstado] = useState<"" | "ok" | "erro">("");
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setEstado("ok");
    } catch {
      setEstado("erro");
    }
    setTimeout(() => setEstado(""), 2000);
  };
  return { copiar, rotulo: estado === "ok" ? `${rotulo.replace("COPIAR", "").trim()} COPIADO ✓` : estado === "erro" ? "NÃO DEU: COPIE À MÃO" : rotulo };
}

function Cabeca({ n, children }: { n: string; children: string }) {
  return (
    <div className="flex items-baseline gap-3 border-b border-line pb-3">
      <span className="font-mono text-sm font-bold text-acc">{n}</span>
      <h2 className="font-display text-[28px] uppercase leading-none text-paper sm:text-[34px]">{children}</h2>
    </div>
  );
}

const sec = "mk-sec flex flex-col gap-5 border-b border-line p-6 sm:p-10";

export function MidiaKit({ dados, precos, pdf }: { dados: DadosKit; precos: TabelaPrecos; pdf: boolean }) {
  const url = `${SITE.url}${ROTA_KIT}`;
  const link = useCopiar(url, "COPIAR LINK");
  const email = useCopiar(SITE.email, "COPIAR E-MAIL");
  const escrever = mailtoKit(SITE.email, ASSUNTO, KIT.corpoEmail);
  const v = dados.visitas;

  function baixarPdf() {
    const antes = document.title;
    document.title = `${ARQUIVO} - ${dados.hoje.slice(0, 7)}`; // nome sugerido do arquivo
    window.print();
    setTimeout(() => (document.title = antes), 1000);
  }
  useEffect(() => {
    if (pdf) setTimeout(baixarPdf, 400);
  }, [pdf]); // eslint-disable-line react-hooks/exhaustive-deps

  const nVisitas = dados.numeros.filter((x) => ["visitantes", "paginas", "media", "celular", "busca"].includes(x.id)).length;

  return (
    <main id="conteudo" className="mk-page mx-auto flex max-w-[1000px] flex-col gap-6 px-4 pt-8 pb-16 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to="/anuncie" className="inline-flex min-h-11 items-center font-mono text-xs font-bold text-muted hover:text-acc">
          ‹ ANUNCIE
        </Link>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={baixarPdf} className="chs inline-flex min-h-11 items-center gap-2 bg-acc px-4 font-mono text-xs font-bold text-ink hover:bg-paper">
            <Download />
            BAIXAR PDF
          </button>
          <button
            type="button"
            onClick={link.copiar}
            className="chs min-h-11 border border-line-soft px-4 font-mono text-xs font-bold text-paper hover:border-acc hover:text-acc"
          >
            <span role="status" aria-live="polite">
              {link.rotulo}
            </span>
          </button>
        </div>
        <p className="w-full text-right font-mono text-[10px] text-muted">NO DIÁLOGO, ESCOLHA “SALVAR COMO PDF”.</p>
      </div>

      <article className="mk-sheet ch flex flex-col border border-line bg-ink-2">
        <header className="mk-cover scan flex flex-col gap-6 border-b-4 border-acc bg-ink p-6 sm:p-10">
          <div className="flex items-start justify-between gap-4">
            <span className="mk-logo-mark">
              <Logo compact />
            </span>
            <p className="text-right font-mono text-[11px] font-bold leading-relaxed">
              <span className="block text-acc">MÍDIA KIT · {mesAnoBR(dados.hoje)}</span>
              <span className="block text-muted">{url.replace("https://", "").toUpperCase()}</span>
            </p>
          </div>
          <h1 className="font-display text-[44px] uppercase leading-[0.88] text-paper sm:text-[84px]">
            {KIT.titulo.antes} <span className="text-acc">{KIT.titulo.destaque}</span> {KIT.titulo.depois}
          </h1>
          <p className="max-w-[60ch] text-[17px] leading-relaxed text-body sm:text-lg">{KIT.lead}</p>
        </header>

        <section id="numeros" className={sec}>
          <Cabeca n="01">Números</Cabeca>
          {!v && (
            <div className="chs border-l-4 border-acc bg-ink px-4 py-3 text-[15px] text-paper">
              {dados.coletaDesde
                ? `Contagem de visitas começou em ${formatDateBR(dados.coletaDesde)}; os números aparecem a partir de ${formatDateBR(addDays(dados.coletaDesde, MIN_DIAS + 1))}.`
                : "Números de visitas indisponíveis no momento. Peça os atuais por e-mail."}
            </div>
          )}
          <dl className="grid grid-cols-2 border-t border-l border-line sm:grid-cols-4">
            {dados.numeros.map((x) => (
              <div key={x.id} className="flex flex-col gap-1 border-r border-b border-line p-4 sm:p-5">
                <dt className="font-mono text-[11px] font-bold uppercase text-paper">{x.rotulo}</dt>
                <dd className={`order-first font-display text-[40px] leading-none sm:text-[52px] ${x.destaque ? "text-acc" : "text-paper"}`}>
                  {numeroBR(x.valor)}
                  {x.sufixo && <span className="text-2xl">{x.sufixo}</span>}
                </dd>
                <p className="text-[11px] leading-snug text-muted">{x.apoio}</p>
              </div>
            ))}
          </dl>
          <p className="text-xs leading-relaxed text-muted">
            {KIT.notaNumeros}
            {v && nVisitas > 0 && ` Período: ${formatDateBR(v.de).slice(0, 5)} a ${formatDateBR(v.ate)}.`}
          </p>
        </section>

        <section id="publico" className={sec}>
          <Cabeca n="02">Quem lê</Cabeca>
          <div className="grid gap-6 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <div className="flex flex-col gap-3">
              <p className="text-[17px] text-body">{KIT.publico.intro}</p>
              <h3 className="font-mono text-xs font-bold text-acc">&gt; O QUE PROCURA</h3>
              <ul className="flex flex-col gap-1.5">
                {KIT.publico.procura.map((t) => (
                  <li key={t} className="flex gap-2 text-[15px] text-body">
                    <span aria-hidden className="text-acc">
                      ■
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-3">
              <h3 className="font-mono text-xs font-bold text-acc">&gt; PLATAFORMAS</h3>
              <div className="flex flex-wrap gap-2">
                {PLATFORMS.map((p) => (
                  <span key={p.slug} className="chs border border-line-soft px-2.5 py-1 font-mono text-[11px] font-bold text-paper">
                    {p.label.toUpperCase()}
                  </span>
                ))}
              </div>
              {dados.aparelhos && v && (
                <>
                  <h3 className="mt-2 font-mono text-xs font-bold text-acc">&gt; APARELHOS (ÚLTIMOS {v.dias} DIAS)</h3>
                  <div
                    className="mk-bar flex h-3 w-full overflow-hidden border border-line"
                    role="img"
                    aria-label={`Celular ${dados.aparelhos.celular}%, computador ${dados.aparelhos.computador}%, tablet ${dados.aparelhos.tablet}%`}
                  >
                    <div className="bg-acc" style={{ width: `${dados.aparelhos.celular}%` }} />
                    <div className="bg-acc-deep" style={{ width: `${dados.aparelhos.computador}%` }} />
                    <div className="bg-line-soft" style={{ width: `${dados.aparelhos.tablet}%` }} />
                  </div>
                  <p className="font-mono text-[11px] text-body">
                    <span className="text-acc">■</span> CELULAR {dados.aparelhos.celular}% · <span className="text-acc-deep">■</span> COMPUTADOR{" "}
                    {dados.aparelhos.computador}% · <span className="text-line-soft">■</span> TABLET {dados.aparelhos.tablet}%
                  </p>
                </>
              )}
            </div>
          </div>
          <p className="text-xs text-muted">{KIT.publico.nota}</p>
        </section>

        <section id="editorias" className={sec}>
          <Cabeca n="03">Editorias</Cabeca>
          <ul className="grid gap-3 sm:grid-cols-3">
            {[
              ...SECTIONS.filter((s) => !s.paga).map((s) => ({ slug: s.slug, nome: s.label, texto: s.description, conta: dados.porEditoria[s.slug] })),
              { slug: "lancamentos", nome: "Lançamentos", texto: KIT.descricoesExtras.lancamentos, conta: undefined },
              { slug: "arcade", nome: "Arcade", texto: KIT.descricoesExtras.arcade, conta: dados.numeros.find((x) => x.id === "arcade")?.valor },
            ].map((e) => (
              <li key={e.slug} className="mk-card chs flex flex-col gap-2 border border-line bg-ink p-4">
                <span className="font-display text-2xl uppercase leading-none text-paper">{e.nome}</span>
                <p className="text-sm leading-relaxed text-body">{e.texto}</p>
                <div className="mt-auto flex flex-wrap items-center gap-2">
                  {e.conta != null && (
                    <span className="font-mono text-[11px] font-bold text-muted">
                      {numeroBR(e.conta)} {e.slug === "arcade" ? "JOGOS" : "MATÉRIAS"}
                    </span>
                  )}
                  {e.slug === "reviews" && <span className="chs border border-warn/50 px-2 py-0.5 font-mono text-[10px] font-bold text-warn">SEM PATROCÍNIO</span>}
                  {EDITORIAS.some((x) => x.slug === e.slug) && (
                    <span className="chs border border-acc/40 px-2 py-0.5 font-mono text-[10px] font-bold text-acc">ACEITA PATROCINADO</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section id="formatos" className={sec}>
          <Cabeca n="04">Formatos e preços</Cabeca>
          <PacotesPatrocinado precos={precos} variante="kit" />
          <h3 className="font-mono text-xs font-bold text-acc">&gt; EXTRAS · POR POUCO TEMPO, COM O SELO PUBLICIDADE</h3>
          <ExtrasPatrocinado precos={precos} />
          <p className="text-[15px] text-body">Você só paga depois da aprovação. Pix ou cartão, pelo Mercado Pago. Se não aprovarmos, nada é cobrado.</p>
          {PARCERIAS_ATIVAS && (
            <>
          <h3 className="font-mono text-xs font-bold text-acc">&gt; PARCERIAS · SOB CONSULTA</h3>
          <ul className="flex flex-col gap-1.5 text-[15px] text-body">
            {KIT.parcerias.map((p) => (
              <li key={p.titulo}>
                <strong className="text-paper">{p.titulo}</strong> — {p.texto}
              </li>
            ))}
          </ul>
            </>
          )}
          <p className="text-xs text-muted">{KIT.bannerNota}</p>
        </section>

        <section id="regras" className={sec}>
          <Cabeca n="05">Regras</Cabeca>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="mk-card chs border border-line bg-ink p-4">
              <h3 className="mb-2 font-mono text-xs font-bold text-acc">SEMPRE</h3>
              <ul className="flex flex-col gap-1.5">
                {KIT.sempre.map((t) => (
                  <li key={t} className="flex gap-2 text-[15px] text-body">
                    <span className="text-acc">✓</span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="mk-card chs border border-line bg-ink p-4">
              <h3 className="mb-2 font-mono text-xs font-bold text-warn">NUNCA</h3>
              <ul className="flex flex-col gap-1.5">
                {KIT.nunca.map((t) => (
                  <li key={t} className="flex gap-2 text-[15px] text-body">
                    <span className="text-warn">✕</span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className="text-xs text-muted">
            Regras completas:{" "}
            <Link to="/anuncie#como-funciona" className="underline">
              {SITE.url.replace("https://", "")}/anuncie#como-funciona
            </Link>
          </p>
        </section>

        <section id="rede" className={sec}>
          <Cabeca n="06">Rede Kest</Cabeca>
          <p className="text-[15px] text-body">
            O {SITE.name} faz parte da Rede Kest, quatro sites independentes do mesmo responsável. Quer anunciar em mais de um? Peça por e-mail. Na fatura do
            cartão a cobrança pode aparecer como {MARCA_FATURA} ou {REDE}.
          </p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {REDE_KEST.map((s) => {
              const este = s.id === ESTE_SITE;
              return (
                <li key={s.id} className={`mk-card chs flex flex-col gap-1 border p-4 ${este ? "border-acc bg-ink-3" : "border-line bg-ink"}`}>
                  {este && <span className="font-mono text-[10px] font-bold text-acc">ESTE SITE</span>}
                  <span className="font-display text-xl uppercase text-paper">{s.nome}</span>
                  {este ? (
                    <span className="font-mono text-[11px] text-acc">{s.dominio}</span>
                  ) : (
                    <a href={`https://${s.dominio}`} rel="noopener" className="font-mono text-[11px] text-acc hover:underline">
                      {s.dominio}
                    </a>
                  )}
                  <span className="text-xs text-body">{s.assunto}</span>
                  <span className={`font-mono text-[10px] font-bold ${s.patrocinado ? "text-acc" : "text-muted"}`}>
                    {s.patrocinado ? "PATROCINADO DISPONÍVEL" : "EM BREVE"}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <section id="contato" className="mk-sec flex flex-col gap-5 p-6 sm:p-10">
          <Cabeca n="07">Contato</Cabeca>
          <div className="mk-contact ch grid gap-6 bg-acc p-6 text-ink sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end sm:p-8">
            <div className="flex flex-col gap-2">
              <p className="font-display text-4xl uppercase leading-none sm:text-5xl">Vamos conversar</p>
              <p className="break-all font-mono text-base font-bold sm:text-lg">{SITE.email}</p>
              <p className="text-sm">Assunto “Publicidade” · resposta em até {RESPOSTA_DIAS_UTEIS} dias úteis</p>
              <ol className="mt-2 flex flex-col gap-1 text-sm">
                {KIT.passos.map((t, i) => (
                  <li key={t}>
                    <span className="font-mono font-bold">{i + 1}</span> {t}
                  </li>
                ))}
              </ol>
            </div>
            <div className="flex flex-col gap-2 print:hidden">
              <a href={escrever} className="chs inline-flex min-h-12 items-center justify-center bg-ink px-5 font-mono text-xs font-bold text-acc hover:text-paper focus-visible:outline-ink">
                ESCREVER E-MAIL →
              </a>
              <button
                type="button"
                onClick={email.copiar}
                className="chs min-h-12 border-2 border-ink px-5 font-mono text-xs font-bold text-ink hover:bg-ink hover:text-acc focus-visible:outline-ink"
              >
                {email.rotulo}
              </button>
            </div>
          </div>
        </section>

        <p className="px-6 pb-6 font-mono text-[10px] leading-relaxed text-muted sm:px-10">{KIT.rodape.replace("{data}", formatDateBR(dados.hoje))}</p>
      </article>
    </main>
  );
}
