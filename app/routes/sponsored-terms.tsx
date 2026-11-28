// Termos do conteúdo patrocinado (docs/patrocinado.md, PT13). Indexável; os valores vêm de app/patrocinado/config.ts.
import { StaticPage, TextLink, type DocSection } from "~/components/StaticPage";
import { seo } from "~/lib/seo";
import { mailto, SITE } from "~/lib/site";
import { DURACOES, FRASE_FATURA, PACOTES } from "~/patrocinado/config";
import type { Route } from "./+types/sponsored-terms";
import { formatarReais, type TabelaPrecos } from "~/patrocinado/precos";
import { carregarPrecos } from "~/patrocinado/precos.server";

export const meta = () =>
  seo({
    title: "Conteúdo patrocinado",
    description: `Como funcionam as matérias patrocinadas no ${SITE.name}: pacotes, preços, regras, pagamento e tempo no ar.`,
    path: "/conteudo-patrocinado",
  });

export const loader = async () => ({ precos: await carregarPrecos() });

const secoes = (precos: TabelaPrecos): DocSection[] => [
  {
    id: "como-funciona",
    title: "Como funciona",
    body: (
      <ol>
        <li>
          Você pede por e-mail para <TextLink to={mailto("Publicidade")}>{SITE.email}</TextLink>. Não há formulário público.
        </li>
        <li>Respondemos com um link pessoal (vale 7 dias), onde você envia o texto, as imagens e os links e escolhe o pacote.</li>
        <li>A redação revisa em até 2 dias úteis: aprova, pede um ajuste ou recusa.</li>
        <li>Só depois da aprovação aparece o pagamento, por Pix ou cartão, pelo Mercado Pago.</li>
        <li>Com o pagamento confirmado, a matéria entra no ar na hora ou na data que você escolheu.</li>
      </ol>
    ),
  },
  {
    id: "pacotes",
    title: "Pacotes e preços",
    body: (
      <>
        <ul>
          {(Object.keys(PACOTES) as (keyof typeof PACOTES)[]).map((k) => [k, PACOTES[k]] as const).map(([k, p]) => (
            <li key={p.nome}>
              <strong>{p.nome}</strong>: {formatarReais(precos.pacotes[k])}. De {p.minPalavras} a {p.maxPalavras} palavras,{" "}
              {p.maxImagens === 1 ? "1 imagem" : `1 a ${p.maxImagens} imagens`} e até {p.maxLinks} {p.maxLinks === 1 ? "link" : "links"}.
            </li>
          ))}
        </ul>
        <p>
          Tempo no ar:{" "}
          {(Object.keys(DURACOES) as (keyof typeof DURACOES)[])
            .map((k) => `${DURACOES[k].nome.toLowerCase()} ${precos.duracoes[k] ? `(+ ${formatarReais(precos.duracoes[k])})` : "(incluído)"}`)
            .join(", ")}
          .
        </p>
      </>
    ),
  },
  {
    id: "regras",
    title: "Como a matéria aparece",
    body: (
      <ul>
        <li>Na editoria escolhida pelo anunciante (Notícias, Artigos, Guias ou Promoções; nunca em Reviews), com o selo “Publicidade” no topo, nos cards e no fim do texto, e o nome do anunciante.</li>
        <li>Todos os links pagos são marcados como patrocinados para o Google (rel="sponsored").</li>
        <li>Fazemos pequenas correções de português e formatação sem aviso. Mudança de sentido, só pedindo ajuste a você.</li>
        <li>A matéria patrocinada não entra no destaque da home, nas “mais lidas”, no RSS nem nas redes sociais do site.</li>
      </ul>
    ),
  },
  {
    id: "nao-aceitamos",
    title: "O que não aceitamos",
    body: (
      <p>
        Apostas, cassino e jogos de azar; criptomoedas ou investimentos com promessa de ganho; remédios, suplementos e tratamentos de saúde; conteúdo adulto;
        divulgação de outros sites de notícias; pirataria, produtos ilegais ou suspeita de golpe; texto já publicado em outro lugar. A recusa não custa nada.
      </p>
    ),
  },
  {
    id: "independencia",
    title: "Independência",
    body: (
      <p>
        O patrocínio nunca compra nota de review, consenso da crítica, lugar em listas ou “Top 5”, nem muda a cobertura editorial. Veja a{" "}
        <TextLink to="/politica-editorial#patrocinio">política editorial</TextLink>.
      </p>
    ),
  },
  {
    id: "pagamento",
    title: "Pagamento",
    body: (
      <p>
        Pix ou cartão à vista, pelo Mercado Pago, só depois da aprovação. O cartão não passa pelo nosso site. {FRASE_FATURA}
      </p>
    ),
  },
  {
    id: "tempo-no-ar",
    title: "Tempo no ar",
    body: (
      <p>
        Ao vencer o prazo escolhido, a matéria sai do site e do mapa do site. O {SITE.name} pode tirar do ar antes do prazo, sem reembolso, se o conteúdo
        ou o site dos links passar a violar a lei ou estas regras; nesse caso avisamos por e-mail.
      </p>
    ),
  },
  {
    id: "reembolso",
    title: "Reembolso",
    body: <p>Depois de publicada, não há reembolso. Se a publicação estiver agendada e ainda não tiver ido ao ar, responda o e-mail para cancelar.</p>,
  },
  {
    id: "relatorio",
    title: "Relatório",
    body: <p>Não enviamos relatório de visitas das matérias patrocinadas.</p>,
  },
  {
    id: "contato",
    title: "Contato",
    body: (
      <p>
        Dúvidas: <TextLink to={mailto("Publicidade")}>{SITE.email}</TextLink>, assunto “Publicidade”.
      </p>
    ),
  },
];

export default function SponsoredTerms({ loaderData }: Route.ComponentProps) {
  return (
    <StaticPage
      path="/conteudo-patrocinado"
      title="Conteúdo"
      accent="patrocinado"
      lead="Matérias enviadas por parceiros, revisadas pela redação e marcadas como publicidade. Regras, preços e prazos."
      sections={secoes(loaderData.precos)}
    />
  );
}
