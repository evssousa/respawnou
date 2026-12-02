import { useEffect, useState } from "react";
import { Form, redirect } from "react-router";
import type { Route } from "./+types/anuncios-adsense";
import { adminMeta, Button, Card, Field, inputCls, Notice, PageTitle } from "~/components/admin-ui";
import { requireAdmin } from "~/lib/admin/auth.server";
import { AD_PREVIEW_KEY, adsenseClient, type AdUnit } from "~/lib/ads";
import { AD_UNITS, getAdsConfig, saveAdsConfig } from "~/lib/ads.server";

export const meta = () => adminMeta("AdSense");

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  const ads = await getAdsConfig();
  return { ads, hasClient: Boolean(adsenseClient()), msg: new URL(request.url).searchParams.get("ok") };
}

export async function action({ request }: Route.ActionArgs) {
  await requireAdmin(request);
  const f = await request.formData();
  const slots: Partial<Record<AdUnit, string>> = {};
  for (const u of AD_UNITS) slots[u] = String(f.get(`slot_${u}`) ?? "");
  await saveAdsConfig({ enabled: f.get("ads_enabled") === "on", slots });
  return redirect("/admin/anuncios/adsense?ok=ads");
}

export default function AdminAdsense({ loaderData }: Route.ComponentProps) {
  return (
    <>
      <PageTitle>AdSense</PageTitle>
      {loaderData.msg === "ads" && <Notice>Anúncios salvos. Valem em até 1 minuto.</Notice>}
      <Form method="post" className="flex max-w-2xl flex-col gap-4">
        <Card title="Anúncios (Google AdSense)">
          <div className="flex flex-col gap-4">
            <p className={`font-mono text-xs font-bold ${loaderData.hasClient ? "text-acc" : "text-warn"}`}>ADSENSE_CLIENT: {loaderData.hasClient ? "CONFIGURADO" : "AUSENTE"}</p>
            <label className="flex items-center gap-3 text-paper">
              <input type="checkbox" name="ads_enabled" defaultChecked={loaderData.ads.enabled} className="h-5 w-5 accent-[var(--color-acc)]" />
              Anúncios ligados (blocos manuais)
            </label>
            <p className="-mt-2 text-xs text-muted">Desmarque para tirar todos os anúncios do site na hora.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="No meio da matéria (In-article)" hint="Número em data-ad-slot no código do bloco, no AdSense.">
                <input name="slot_meio" inputMode="numeric" placeholder="ex.: 1234567890" defaultValue={loaderData.ads.slots.meio ?? ""} className={inputCls} />
              </Field>
              <Field label="Faixa entre blocos (Display)">
                <input name="slot_faixa" inputMode="numeric" placeholder="ex.: 1234567890" defaultValue={loaderData.ads.slots.faixa ?? ""} className={inputCls} />
              </Field>
              <Field label="Lateral no PC (Display)">
                <input name="slot_lateral" inputMode="numeric" placeholder="ex.: 1234567890" defaultValue={loaderData.ads.slots.lateral ?? ""} className={inputCls} />
              </Field>
              <Field label="Fim da matéria (Multiplex)">
                <input name="slot_multiplex" inputMode="numeric" placeholder="ex.: 1234567890" defaultValue={loaderData.ads.slots.multiplex ?? ""} className={inputCls} />
              </Field>
            </div>
          </div>
        </Card>
        <div>
          <Button tone="primary">Salvar anúncios</Button>
        </div>
      </Form>

    </>
  );
}

/** Liga ou desliga o modo "ver espaços" (caixas tracejadas no site, só neste navegador, sem chamar o Google). */
function AdPreviewControls() {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    try {
      setOn(localStorage.getItem(AD_PREVIEW_KEY) === "1");
    } catch {
      setOn(false);
    }
  }, []);
  const set = (v: boolean) => {
    try {
      if (v) localStorage.setItem(AD_PREVIEW_KEY, "1");
      else localStorage.removeItem(AD_PREVIEW_KEY);
    } catch {
      /* nada */
    }
    setOn(v);
    if (v) window.open("/", "_blank");
  };
  return (
    <Card title="Ver onde os anúncios vão ficar" className="max-w-2xl">
      <p className="text-sm text-body">Mostra caixas tracejadas com o tamanho de cada anúncio, só neste navegador. Não chama o Google e funciona antes da aprovação.</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button type="button" tone="primary" onClick={() => set(true)}>
          Ver espaços no site
        </Button>
        <Button type="button" onClick={() => set(false)}>
          Desligar
        </Button>
        <span className="font-mono text-xs text-muted">Modo espaços: {on === null ? "…" : on ? "ligado" : "desligado"}</span>
      </div>
    </Card>
  );
}
