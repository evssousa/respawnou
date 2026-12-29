// Cartão "Promoção de ano novo" (Anúncios → Preços e textos). Temporário: some sozinho em 01/02/2027.
import { Form, Link } from "react-router";
import { Button, Card } from "~/components/admin-ui";
import { formatarReais } from "./precos";
import type { painelPromocao } from "./promocao.server";

type Dados = NonNullable<Awaited<ReturnType<typeof painelPromocao>>>;
const ROTULO = { pendente: "não enviado", enviado: "enviado", falhou: "falhou: tente de novo" };
const caixa = "size-4 shrink-0 accent-[var(--color-acc)]";
const titulo = "font-mono text-xs font-bold uppercase text-paper";

function Previa({ assunto, html }: { assunto: string; html: string }) {
  return (
    <details className="text-sm text-body">
      <summary className="flex min-h-11 cursor-pointer items-center text-acc">Ver o e-mail</summary>
      <p className="mb-2">Assunto: {assunto}</p>
      <iframe title="Prévia do e-mail" sandbox="" srcDoc={html} className="h-[620px] w-full border border-line bg-white" />
    </details>
  );
}

function Confirmar({ texto }: { texto: string }) {
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm text-body">
      <input type="checkbox" name="confirmo" value="1" required className={caixa} />
      {texto}
    </label>
  );
}

export function PromocaoCard({ d }: { d: Dados }) {
  const t = d.tabela;
  const faltam = d.lista.filter((x) => x.situacao !== "enviado");
  const podeEnviar = d.liberada && d.aplicada && !d.enviando;
  return (
    <Card title="Promoção de ano novo">
      <div className="flex flex-col gap-6">
        <p className="text-sm text-body">
          {d.liberada ? "Siga a ordem: primeiro a tabela, depois os e-mails." : "Tudo pronto. Os botões só funcionam a partir de 02/01/2027; até lá, preços e e-mails ficam como estão."}
        </p>

        <section className="flex flex-col gap-2 border-t border-line pt-4">
          <h3 className={titulo}>1. Tabela nova {d.aplicada && "(no ar)"}</h3>
          <p className="text-sm text-body">
            Pequena {formatarReais(t.pacotes.pequena)} · Vitrine {formatarReais(t.pacotes.vitrine)} · Maior {formatarReais(t.pacotes.maior)} · 12 meses + {formatarReais(t.duracoes["12m"])} · permanente +{" "}
            {formatarReais(t.duracoes.perm)} · extras a partir de {formatarReais(Math.min(...Object.values(t.extras).flatMap((o) => Object.values(o))))}. Para desfazer: Mudar preços → Voltar ao padrão.
          </p>
          {!d.aplicada && (
            <Form method="post">
              <Button tone="primary" name="intent" value="promo_tabela" disabled={!d.liberada}>Aplicar tabela nova</Button>
            </Form>
          )}
        </section>

        {d.aprovados.map((a) => (
          <section key={a.id} className="flex flex-col gap-2 border-t border-line pt-4">
            <h3 className={titulo}>
              2. Pedido <Link to={`/admin/patrocinado/${a.id}`} className="text-acc underline">#{a.id}</Link>, já aprovado: {ROTULO[a.situacao]}
            </h3>
            {a.situacao !== "enviado" && (
              <>
                <p className="text-sm text-body">
                  {a.nome}: de {formatarReais(a.de)} por {formatarReais(a.por)}. Baixa o valor, reabre o pagamento por 15 dias e avisa por e-mail. Use só se ainda não pagou.
                </p>
                <Previa assunto={a.assunto} html={a.html} />
                <Form method="post" className="flex flex-col items-start gap-1">
                  <input type="hidden" name="id" value={a.id} />
                  <label className="flex min-h-11 items-center gap-2 text-sm text-body">
                    <input type="checkbox" name="por_fora" value="1" defaultChecked className={caixa} />
                    Pagamento por fora (sem Mercado Pago)
                  </label>
                  <Confirmar texto="Conferi que este pedido não foi pago" />
                  <Button tone="primary" name="intent" value="promo_aprovado" disabled={!podeEnviar}>Aplicar e avisar o #{a.id}</Button>
                </Form>
              </>
            )}
          </section>
        ))}

        <section className="flex flex-col gap-2 border-t border-line pt-4">
          <h3 className={titulo}>
            {d.aprovados.length ? 3 : 2}. E-mail para quem não enviou a matéria: {d.lista.length - faltam.length} de {d.lista.length} enviados
          </h3>
          <p className="text-sm text-body">Cada pessoa recebe um e-mail só, e o link dela reabre por 15 dias. Desmarque quem não deve receber.</p>
          <Previa assunto={d.previa.assunto} html={d.previa.html} />
          <Form method="post" className="flex flex-col items-start gap-3">
            <ul className="grid w-full gap-x-6 sm:grid-cols-2">
              {d.lista.map((x) => (
                <li key={x.id} className="min-w-0">
                  <label className="flex min-h-11 items-center gap-2 text-sm text-body">
                    <input type="checkbox" name="id" value={x.id} defaultChecked={x.situacao !== "enviado"} disabled={x.situacao === "enviado"} className={caixa} />
                    <span className="min-w-0 break-words">
                      #{x.id} {x.nome || x.email} <span className="text-muted">({x.aberto ? "link aberto" : "encerrado"}, {ROTULO[x.situacao]})</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            {faltam.length > 0 && (
              <>
                <Confirmar texto="Conferi a lista e o texto do e-mail" />
                <Button tone="primary" name="intent" value="promo_enviar" disabled={!podeEnviar}>{d.enviando ? "Enviando..." : "Enviar aos marcados"}</Button>
              </>
            )}
          </Form>
        </section>
      </div>
    </Card>
  );
}
