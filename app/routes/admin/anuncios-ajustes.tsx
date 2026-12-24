// Painel → Anúncios → Ajustes: pedidos pelo site (liga/desliga) e mídia kit.
import { data, Form } from "react-router";
import type { Route } from "./+types/anuncios-ajustes";
import { adminMeta, Button, Card, Field, inputCls, Notice, PageTitle, Pill, Stat } from "~/components/admin-ui";
import { requireAdmin } from "~/lib/admin/auth.server";
import { mailConfigured } from "~/lib/mail.server";
import { limparCacheKit } from "~/midia-kit/dados.server";
import { definirKitAtivo, kitAtivo, lerManual, salvarManual } from "~/midia-kit/manual.server";
import { estadoManual, todayInBrazil, type ManualKit } from "~/midia-kit/regras";
import { contadoresSite, contagemSiteHoje, definirSelfservice, selfserviceLigado } from "~/patrocinado/autoatendimento.server";
import { ROTA_INICIO } from "~/patrocinado/config";
import { quandoBR } from "~/patrocinado/precos";

export const meta = () => adminMeta("Ajustes de anúncios");

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  const [selfservice, hojeSite, kit, ativo] = await Promise.all([
    selfserviceLigado(),
    contagemSiteHoje().catch(() => ({ pedidos: 0, abertos: 0 })),
    lerManual(),
    kitAtivo(),
  ]);
  return { selfservice, hojeSite, barrados: contadoresSite(), mail: mailConfigured(), kit, kitAtivo: ativo, hoje: todayInBrazil() };
}

export async function action({ request }: Route.ActionArgs) {
  await requireAdmin(request);
  const f = await request.formData();
  if (f.get("intent") === "selfservice") {
    const ligar = f.get("ligado") === "1";
    await definirSelfservice(ligar);
    return { kitOk: null, siteOk: ligar ? "Pedidos pelo site LIGADOS." : "Pedidos pelo site DESLIGADOS: a página mostra só o caminho por e-mail." };
  }
  if (f.get("intent") === "kit-ativo") {
    const ligar = f.get("ligar") === "1";
    await definirKitAtivo(ligar);
    return { siteOk: null, kitOk: ligar ? "Mídia kit ATIVADO: público e /anuncie já mostram." : "Mídia kit desativado: só você vê a página." };
  }
  if (f.get("intent") === "midia-kit") {
    const hoje = todayInBrazil();
    const item = (k: string) => {
      const v = String(f.get(`${k}_valor`) ?? "").trim();
      const d = String(f.get(`${k}_data`) ?? "").trim();
      const valor = v === "" ? null : Number(v.replace(/\D/g, ""));
      return { valor: valor != null && Number.isFinite(valor) && valor >= 0 ? valor : null, data: /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= hoje ? d : null };
    };
    const m: ManualKit = { instagram: item("instagram"), indexadas: item("indexadas") };
    await salvarManual(m);
    limparCacheKit();
    return { siteOk: null, kitOk: "Números do mídia kit salvos." };
  }
  throw data("Ação desconhecida.", { status: 400 });
}

type D = Route.ComponentProps["loaderData"];

export default function AdminAnunciosAjustes({ loaderData: d, actionData }: Route.ComponentProps) {
  return (
    <>
      <PageTitle>Ajustes</PageTitle>
      <PedidosSite d={d} msg={actionData?.siteOk ?? undefined} />
      <KitCard kit={d.kit} ativo={d.kitAtivo} hoje={d.hoje} msg={actionData?.kitOk ?? undefined} />
    </>
  );
}

/** Chave liga/desliga e números do autoatendimento (/anuncie/pedir). */
function PedidosSite({ d, msg }: { d: D; msg?: string }) {
  const desde = quandoBR(d.barrados.desde).replace(" às ", " ");
  return (
    <Card title="Pedidos pelo site">
      {msg && (
        <div className="mb-3">
          <Notice>{msg}</Notice>
        </div>
      )}
      <Form method="post" className="mb-4 flex flex-wrap items-center gap-3">
        <input type="hidden" name="intent" value="selfservice" />
        <label className="flex min-h-10 items-center gap-2 text-sm text-paper">
          <input type="checkbox" name="ligado" value="1" defaultChecked={d.selfservice} className="size-4 accent-[var(--color-acc)]" />
          Aceitar pedidos pelo site ({ROTA_INICIO})
        </label>
        <Button tone="primary">Salvar</Button>
        <a href={ROTA_INICIO} target="_blank" rel="noopener" className="font-mono text-xs font-bold text-acc hover:text-paper">
          VER A PÁGINA ↗
        </a>
      </Form>
      {!d.mail && <Notice tone="warn">Sem SMTP o formulário fica fechado (a página mostra o caminho por e-mail).</Notice>}
      <div className="mt-3 grid grid-cols-3 gap-3">
        <Stat label="Pedidos hoje" value={d.hojeSite.pedidos} />
        <Stat label="Abertos hoje" value={d.hojeSite.abertos} />
        <Stat label="Barrados hoje" value={d.barrados.barrados} />
      </div>
      <p className="mt-2 text-xs text-muted">“Barrados” = isca e limites, contados desde {desde} (último início do app).</p>
    </Card>
  );
}

function KitCard({ kit, ativo, hoje, msg }: { kit: ManualKit; ativo: boolean; hoje: string; msg?: string }) {
  const linhas: [keyof ManualKit, string][] = [
    ["instagram", "Seguidores no Instagram"],
    ["indexadas", "Páginas no Google (Search Console → Páginas → Indexadas)"],
  ];
  return (
    <Card title="Mídia kit">
      <Form method="post" className="mb-4 flex flex-wrap items-center gap-3">
        <input type="hidden" name="intent" value="kit-ativo" />
        <input type="hidden" name="ligar" value={ativo ? "0" : "1"} />
        <Pill status={ativo ? "published" : "draft"} />
        <span className="text-sm text-body">
          {ativo ? "Ativo: aparece no /anuncie e qualquer pessoa abre /midia-kit." : "Desativado: o público é mandado para o /anuncie; só você vê a página."}
        </span>
        <Button tone={ativo ? "danger" : "primary"}>{ativo ? "Desativar" : "Ativar mídia kit"}</Button>
      </Form>
      <p className="mb-3 font-mono text-xs font-bold uppercase text-body">Números que você informa</p>
      {msg && (
        <div className="mb-3">
          <Notice>{msg}</Notice>
        </div>
      )}
      <Form method="post" className="grid gap-4 sm:grid-cols-2">
        <input type="hidden" name="intent" value="midia-kit" />
        {linhas.map(([k, rotulo]) => {
          const estado = estadoManual(kit[k], hoje);
          return (
            <div key={k} className="flex flex-col gap-2 sm:col-span-2 sm:grid sm:grid-cols-2 sm:gap-4">
              <Field label={rotulo}>
                <input name={`${k}_valor`} type="number" min={0} defaultValue={kit[k].valor ?? ""} className={inputCls} />
              </Field>
              <Field label="Contado em" hint={estado === "vencido" ? undefined : "Aparece no kit por 90 dias."}>
                <input name={`${k}_data`} type="date" max={hoje} defaultValue={kit[k].data ?? hoje} className={inputCls} />
              </Field>
              {estado === "vencido" && (
                <div className="sm:col-span-2">
                  <Notice tone="warn">Vencido: atualize para voltar a aparecer.</Notice>
                </div>
              )}
            </div>
          );
        })}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button tone="primary">Salvar números</Button>
          <a href="/midia-kit" target="_blank" rel="noopener" className="font-mono text-xs font-bold text-acc hover:text-paper">
            ABRIR MÍDIA KIT ↗
          </a>
        </div>
      </Form>
    </Card>
  );
}
