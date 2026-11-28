// Painel: Receita das matérias patrocinadas (docs/patrocinado.md, PT22). Todo pagamento recebido (inicial e
// prorrogações) vem de sponsored_payments. Só deste site (cada site tem o próprio banco). ?csv=1 baixa a planilha.
import { Link } from "react-router";
import type { Route } from "./+types/receita";
import { adminMeta, Card, PageTitle, Stat } from "~/components/admin-ui";
import { requireAdmin } from "~/lib/admin/auth.server";
import { DURACOES } from "~/patrocinado/config";
import { formatarReais, quandoBR } from "~/patrocinado/precos";
import { pagamentosRecebidos } from "~/patrocinado/prorrogacao.server";

export const meta = () => adminMeta("Receita");

/** "AAAA-MM" no horário de Brasília. */
const mesBR = (iso: string) => new Date(Date.parse(iso) - 3 * 3600_000).toISOString().slice(0, 7);
const nomeMes = (m: string) =>
  new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`));

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  const pagos = await pagamentosRecebidos(2000);
  const tipo = (x: (typeof pagos)[number]) =>
    x.kind === "inicial" ? "Matéria" : `Prorrogação ${x.opcao === "perm" ? "(permanente)" : x.opcao ? `(+${DURACOES[x.opcao].nome})` : ""}`;

  if (new URL(request.url).searchParams.get("csv") === "1") {
    const linhas = [
      "data;mes;pedido;tipo;anunciante;materia;valor",
      ...pagos.map((x) =>
        [
          quandoBR(x.paidAt, true),
          mesBR(x.paidAt!),
          x.orderId,
          tipo(x),
          (x.anunciante ?? "").replace(/;/g, ","),
          (x.titulo ?? "").replace(/;/g, ","),
          ((x.paidCents ?? 0) / 100).toFixed(2).replace(".", ","),
        ].join(";"),
      ),
    ];
    return new Response(`﻿${linhas.join("\n")}`, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="receita-patrocinado.csv"', "Cache-Control": "no-store" },
    });
  }

  const porMes = new Map<string, { bruto: number; n: number }>();
  for (const x of pagos) {
    const m = mesBR(x.paidAt!);
    const a = porMes.get(m) ?? { bruto: 0, n: 0 };
    porMes.set(m, { bruto: a.bruto + (x.paidCents ?? 0), n: a.n + 1 });
  }
  const agora = mesBR(new Date().toISOString());
  const doze = new Date(Date.now() - 365 * 86400_000).toISOString();
  const soma = (l: typeof pagos) => l.reduce((s, x) => s + (x.paidCents ?? 0), 0);
  const total = soma(pagos);
  return {
    mes: porMes.get(agora)?.bruto ?? 0,
    ano: soma(pagos.filter((x) => x.paidAt! >= doze)),
    total,
    medio: pagos.length ? Math.round(total / pagos.length) : 0,
    meses: [...porMes.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([m, v]) => ({ mes: nomeMes(m), ...v })),
    lista: pagos.slice(0, 100).map((x) => ({ id: x.id, pedido: x.orderId, quando: quandoBR(x.paidAt, true), tipo: tipo(x), quem: x.anunciante ?? "", titulo: x.titulo ?? "", valor: x.paidCents ?? 0 })),
  };
}

export default function Receita({ loaderData: d }: Route.ComponentProps) {
  return (
    <>
      <PageTitle
        aside={
          <a href="/admin/receita?csv=1" className="inline-flex min-h-10 items-center border border-line-soft px-4 font-mono text-xs font-bold uppercase text-paper hover:border-acc hover:text-acc">
            Baixar CSV
          </a>
        }
      >
        Receita
      </PageTitle>
      <p className="text-sm text-body">
        Matérias patrocinadas deste site (valor bruto pago pelo cliente). A tarifa do Mercado Pago não vem pela API: confira o líquido no app. Pessoa
        física: os valores entram no carnê-leão; o CSV ajuda no lançamento mensal.
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Recebido no mês" value={formatarReais(d.mes)} />
        <Stat label="Últimos 12 meses" value={formatarReais(d.ano)} />
        <Stat label="Total" value={formatarReais(d.total)} />
        <Stat label="Valor médio" value={formatarReais(d.medio)} />
      </div>

      <Card title="Mês a mês">
        {d.meses.length ? (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left font-mono text-xs uppercase text-muted">
                <th className="py-2">Mês</th>
                <th className="py-2 text-right">Pagamentos</th>
                <th className="py-2 text-right">Bruto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {d.meses.map((m) => (
                <tr key={m.mes}>
                  <td className="py-2 capitalize text-paper">{m.mes}</td>
                  <td className="py-2 text-right font-mono">{m.n}</td>
                  <td className="py-2 text-right font-mono text-paper">{formatarReais(m.bruto)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-sm text-muted">Nenhum pagamento ainda.</p>
        )}
      </Card>

      <Card title="Pagamentos">
        <ul className="flex flex-col divide-y divide-line text-sm">
          {d.lista.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
              <span className="font-mono text-xs text-muted">{x.quando}</span>
              <Link to={`/admin/patrocinado/${x.pedido}`} className="min-w-0 flex-1 truncate text-paper hover:text-acc">
                #{x.pedido} · {x.quem || x.titulo || "pedido"}
              </Link>
              <span className="font-mono text-xs text-body">{x.tipo}</span>
              <span className="font-mono text-paper">{formatarReais(x.valor)}</span>
            </li>
          ))}
          {!d.lista.length && <li className="py-4 text-center text-muted">Nenhum pagamento ainda.</li>}
        </ul>
      </Card>
    </>
  );
}
