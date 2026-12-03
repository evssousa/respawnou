// Anuncie: página única com a venda (matéria patrocinada, mídia kit, parcerias, aviso dos banners) e os termos do
// conteúdo patrocinado (/conteudo-patrocinado redireciona para cá). Plano: docs/anuncie-midia-kit.md (Parte B).
import { Link } from "react-router";
import type { Route } from "./+types/advertise";
import { ExtrasPatrocinado, PacotesPatrocinado } from "~/components/PacotesPatrocinado";
import { StaticPage, TextLink, type DocSection } from "~/components/StaticPage";
import { seo } from "~/lib/seo";
import { SITE } from "~/lib/site";
import { ASSUNTO, KIT, PARCERIAS_ATIVAS } from "~/midia-kit/config";
import { mailtoKit, mesAnoBR, todayInBrazil } from "~/midia-kit/regras";
import { EDITORIAS, FRASE_FATURA, PRECO_LANCAMENTO, RESPOSTA_DIAS_UTEIS, ROTA_INICIO } from "~/patrocinado/config";
import { aPartirDe, formatarReais } from "~/patrocinado/precos";
import { carregarPrecos } from "~/patrocinado/precos.server";
import { kitAtivo } from "~/midia-kit/manual.server";

export const loader = async () => {
  const precos = await carregarPrecos();
  return { precos, aPartir: aPartirDe(precos), hoje: todayInBrazil(), kit: await kitAtivo() };
};

export const meta = ({ loaderData }: Route.MetaArgs) =>
  seo({
    title: "Anuncie: matéria patrocinada, preços e regras",
    description: `Anuncie no ${SITE.name}: matéria patrocinada a partir de ${formatarReais(loaderData?.aPartir ?? 1490)}${PRECO_LANCAMENTO ? " (preço de lançamento)" : ""}, preço fechado, regras do conteúdo pago e como contratar.`,
    path: "/anuncie",
  });

const pedir = mailtoKit(SITE.email, ASSUNTO, KIT.corpoEmail);

const sections: DocSection[] = [
  {
    id: "como-funciona",
    title: "Como funciona",
    body: (
      <ol>
        <li>
          Você pede o link pelo site, em <TextLink to={ROTA_INICIO}>Pedir uma matéria</TextLink> (só nome e e-mail), ou por e-mail para{" "}
          <TextLink to={pedir}>{SITE.email}</TextLink>. O link pessoal chega na hora e vale 7 dias.
        </li>
        <li>No link você monta a matéria: texto formatado, imagens, links, pacote, editoria, extras e data.</li>
        <li>A redação revisa em até {RESPOSTA_DIAS_UTEIS} dias úteis: aprova, pede um ajuste ou recusa.</li>
        <li>Só depois da aprovação aparece o pagamento, por Pix ou cartão, pelo Mercado Pago.</li>
        <li>Com o pagamento confirmado, a matéria entra no ar na hora ou na data que você escolheu. Perto de vencer, dá para prorrogar pelo mesmo link.</li>
      </ol>
    ),
  },
  {
    id: "regras",
    title: "Como a matéria aparece",
    body: (
      <ul>
        <li>Na editoria escolhida pelo anunciante (Notícias, Artigos, Guias, Promoções ou, para jogos, Vitrine; nunca em Reviews), com o selo “Publicidade” no topo, nos cards e no fim do texto, e o nome do anunciante.</li>
        <li>Todos os links pagos são marcados como patrocinados para o Google (rel="sponsored").</li>
        <li>Fazemos pequenas correções de português e formatação sem aviso. Mudança de sentido, só pedindo ajuste a você.</li>
        <li>
          A matéria patrocinada só entra na home ou na lateral das matérias quando o anunciante compra um extra, por tempo curto e sempre com o selo “Publicidade”.
          Nunca entra nas “mais lidas”, no RSS nem nas redes sociais do site.
        </li>
      </ul>
    ),
  },
  {
    id: "nao-aceitamos",
    title: "O que não aceitamos",
    body: (
      <p>
        Apostas, cassino e jogos de azar; criptomoedas ou investimentos com promessa de ganho; remédios, suplementos e tratamentos de saúde; conteúdo adulto;
        divulgação de outros sites de notícias; pirataria, produtos ilegais ou suspeita de golpe; texto já publicado em outro lugar; sites de apostas com
        skins ou caixas pagas; cheats e hacks; venda de contas ou chaves fora das lojas oficiais. A recusa não custa nada.
      </p>
    ),
  },
  {
    id: "independencia",
    title: "Independência",
    body: (
      <p>
        O patrocínio nunca compra nota de review, consenso da crítica, lugar em listas ou “Top 5”, nem muda a cobertura editorial. Os extras de destaque são sempre marcados como publicidade. Veja a{" "}
        <TextLink to="/politica-editorial#patrocinio">política editorial</TextLink>.
      </p>
    ),
  },
  {
    id: "pagamento",
    title: "Pagamento",
    body: <p>Pix ou cartão à vista, pelo Mercado Pago, só depois da aprovação. O cartão não passa pelo nosso site. {FRASE_FATURA}</p>,
  },
  {
    id: "tempo-no-ar",
    title: "Tempo no ar",
    body: (
      <p>
        Ao vencer o prazo escolhido, a matéria sai do site e do mapa do site; 15 dias antes avisamos por e-mail, com a opção de prorrogar. O {SITE.name}{" "}
        pode tirar do ar antes do prazo, sem reembolso, se o conteúdo ou o site dos links passar a violar a lei ou estas regras; nesse caso avisamos por
        e-mail.
      </p>
    ),
  },
  {
    id: "reembolso",
    title: "Reembolso",
    body: <p>Depois de publicada, não há reembolso. Se a publicação estiver agendada e ainda não tiver ido ao ar, responda o e-mail para cancelar.</p>,
  },
  { id: "relatorio", title: "Relatório", body: <p>Não enviamos relatório de visitas das matérias patrocinadas.</p> },
  {
    id: "contato",
    title: "Contato",
    body: (
      <p>
        Escreva para <TextLink to={pedir}>{SITE.email}</TextLink> com o assunto “Publicidade”. Respondemos em até {RESPOSTA_DIAS_UTEIS} dias úteis.
      </p>
    ),
  },
];

const Kicker = ({ children }: { children: string }) => <p className="font-mono text-xs font-bold text-acc">&gt; {children}</p>;

function Download() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
    </svg>
  );
}

export default function Advertise({ loaderData }: Route.ComponentProps) {
  const { precos, hoje, kit } = loaderData;
  return (
    <StaticPage
      path="/anuncie"
      title="Anuncie no"
      accent={SITE.name}
      lead={PARCERIAS_ATIVAS ? "Matéria patrocinada com preço fechado, parcerias com estúdios e lojas e as regras que valem para todo conteúdo pago. Tudo marcado como publicidade." : "Matéria patrocinada com preço fechado e as regras que valem para todo conteúdo pago. Tudo marcado como publicidade."}
      toc={[
        { id: "patrocinado", title: "Matéria patrocinada" },
        { id: "vitrine", title: "Vitrine do jogo" },
        { id: "extras", title: "Extras" },
        ...(kit ? [{ id: "midia-kit", title: "Mídia kit" }] : []),
        ...(PARCERIAS_ATIVAS ? [{ id: "parcerias", title: "Parcerias" }] : []),
        { id: "banners", title: "Banners" },
      ]}
      sections={sections}
    >
      <section id="patrocinado" aria-labelledby="patrocinado-t" className="flex flex-col gap-5">
        <Kicker>FORMATO 01 · PREÇO FECHADO</Kicker>
        <h2 id="patrocinado-t" className="font-display text-4xl uppercase leading-[0.95] text-paper sm:text-5xl">
          Matéria patrocinada
        </h2>
        <p className="max-w-[65ch] text-[17px] leading-relaxed text-body">
          Você envia o texto, as imagens e os links; a redação revisa e, se aprovar, você paga e a matéria entra no ar marcada como publicidade, na
          editoria que escolher.
        </p>
        {PRECO_LANCAMENTO && (
          <p className="chs flex max-w-[65ch] flex-col gap-1 border border-acc bg-ink-2 p-4 text-[15px] text-paper">
            <span className="font-mono text-xs font-bold text-acc">&gt; PREÇO DE LANÇAMENTO</span>
            O site está começando e os valores desta fase são menores. Pedido aprovado mantém o valor aprovado.
          </p>
        )}
        <div id="pacotes">
          <PacotesPatrocinado precos={precos} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] text-muted">EDITORIAS:</span>
          {EDITORIAS.map((e) => (
            <span key={e.slug} className="chs border border-line-soft px-2.5 py-1 font-mono text-[11px] font-bold text-paper">
              {e.nome.toUpperCase()}
            </span>
          ))}
          <span className="chs border border-line-soft px-2.5 py-1 font-mono text-[11px] font-bold text-paper">VITRINE (JOGOS)</span>
          <span className="chs border border-warn/50 px-2.5 py-1 font-mono text-[11px] font-bold text-warn">REVIEWS: NUNCA</span>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Link to={ROTA_INICIO} className="chs inline-flex min-h-14 w-full items-center justify-center bg-acc px-6 font-display text-2xl uppercase text-ink hover:bg-paper sm:w-auto">
            Pedir uma matéria →
          </Link>
          <a href={pedir} className="inline-flex min-h-11 items-center font-mono text-xs font-bold text-body underline decoration-line-soft underline-offset-4 hover:text-acc">
            OU POR E-MAIL
          </a>
          <a href="#como-funciona" className="inline-flex min-h-11 items-center font-mono text-xs font-bold text-paper underline decoration-acc underline-offset-4 hover:text-acc">
            COMO FUNCIONA ↓
          </a>
        </div>
      </section>

      <section id="vitrine" aria-labelledby="vitrine-t" className="flex flex-col gap-3">
        <Kicker>VITRINE · PARA QUEM FEZ O JOGO</Kicker>
        <h2 id="vitrine-t" className="font-display text-3xl uppercase leading-[0.95] text-paper sm:text-4xl">
          Vitrine do jogo
        </h2>
        <p className="max-w-[65ch] text-[17px] leading-relaxed text-body">
          Para estúdios e criadores independentes: ficha do jogo com plataformas e preço, botão para a loja (Steam, itch.io, Roblox, Google Play...), trailer e a
          matéria na editoria Vitrine. A partir de {formatarReais(precos.pacotes.vitrine)}, com 6 meses no ar.
        </p>
      </section>

      <section id="extras" aria-labelledby="extras-t" className="flex flex-col gap-4">
        <Kicker>EXTRAS · APAREÇA MAIS, POR POUCO TEMPO</Kicker>
        <h2 id="extras-t" className="font-display text-3xl uppercase leading-[0.95] text-paper sm:text-4xl">
          Extras
        </h2>
        <ExtrasPatrocinado precos={precos} />
      </section>

      {kit && (
      <section id="midia-kit" aria-labelledby="midia-kit-t">
        <span id="publico" />
        <div className="ch scan grid gap-5 border border-line bg-ink-2 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6">
          <div className="flex flex-col gap-2">
            <Kicker>{`MÍDIA KIT · ${mesAnoBR(hoje)}`}</Kicker>
            <h2 id="midia-kit-t" className="font-display text-3xl uppercase leading-none text-paper sm:text-4xl">
              Números, público e preços numa página
            </h2>
            <p className="text-[15px] text-body">
              Visitas dos últimos dias com fonte e data, editorias, formatos e regras. Dá para baixar em PDF e mandar para a sua equipe.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:w-[220px]">
            <Link to="/midia-kit" className="chs inline-flex min-h-12 items-center justify-center bg-acc font-mono text-xs font-bold text-ink hover:bg-paper">
              VER MÍDIA KIT →
            </Link>
            <a
              href="/midia-kit?pdf=1"
              className="chs inline-flex min-h-12 items-center justify-center gap-2 border border-line-soft font-mono text-xs font-bold text-paper hover:border-acc hover:text-acc"
            >
              <Download />
              BAIXAR PDF
            </a>
          </div>
        </div>
      </section>
      )}

      {PARCERIAS_ATIVAS && (
      <section id="parcerias" aria-labelledby="parcerias-t" className="flex flex-col gap-4">
        <Kicker>FORMATO 02 · SOB CONSULTA</Kicker>
        <h2 id="parcerias-t" className="font-display text-3xl uppercase leading-[0.95] text-paper sm:text-4xl">
          Parcerias
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {KIT.parcerias.map((p, i) => (
            <li key={p.titulo} className="ch flex flex-col gap-3 bg-ink-2 p-5">
              <span className="font-mono text-[11px] font-bold text-muted">PARCERIA {String(i + 1).padStart(2, "0")}</span>
              <span className="font-display text-[26px] uppercase leading-none text-paper">{p.titulo}</span>
              <span className="text-[15px] leading-relaxed text-body">{p.texto}</span>
              <span className="chs self-start border border-line-soft px-2.5 py-1 font-mono text-[11px] font-bold text-acc">SOB CONSULTA</span>
            </li>
          ))}
        </ul>
        <p className="text-[15px]">
          <TextLink to={mailtoKit(SITE.email, "Parceria", KIT.corpoEmail)}>Propor uma parceria por e-mail</TextLink>
        </p>
      </section>
      )}

      <aside id="banners" className="ch border border-dashed border-line-soft p-5">
        <p className="font-mono text-[11px] font-bold text-muted">BANNERS · GOOGLE ADSENSE</p>
        <p className="mt-2 text-[15px] text-body">{KIT.bannerNota}</p>
      </aside>
    </StaticPage>
  );
}
