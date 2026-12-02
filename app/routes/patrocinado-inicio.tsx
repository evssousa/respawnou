// /anuncie/pedir: o cliente informa nome e e-mail e recebe o link pessoal (docs/patrocinado-v2.md, Tela 1 e P2-15).
// Noindex, fora do sitemap, sem anúncios (NO_ADS cobre /anuncie/...). Sem cache: o carimbo é por visita.
import { useEffect, useRef, useState } from "react";
import { data, Form, useNavigation } from "react-router";
import type { Route } from "./+types/patrocinado-inicio";
import { Faixa, Opcao, inputCls, rotulo } from "~/components/patrocinado/form-ui";
import { TextLink } from "~/components/StaticPage";
import { hasDatabase } from "~/lib/db.server";
import { SITE } from "~/lib/site";
import { ASSUNTO, KIT } from "~/midia-kit/config";
import { mailtoKit } from "~/midia-kit/regras";
import { autoatendimentoAberto, carimbo, pedirPeloSite } from "~/patrocinado/autoatendimento.server";
import { RESPOSTA_DIAS_UTEIS, SITE_NOME } from "~/patrocinado/config";
import { aPartirDe, formatarReais } from "~/patrocinado/precos";
import { carregarPrecos } from "~/patrocinado/precos.server";

const SEM_CACHE = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, follow" };

export const meta = () => [{ title: `Pedir uma matéria patrocinada · ${SITE_NOME}` }, { name: "robots", content: "noindex, follow" }];

export function headers({ loaderHeaders, actionHeaders }: Route.HeadersArgs) {
  // Junta os dois: no GET o actionHeaders vem vazio e não pode apagar o Cache-Control/X-Robots-Tag do loader.
  const h = new Headers(loaderHeaders);
  actionHeaders?.forEach((v, k) => h.set(k, v));
  return h;
}

export async function loader() {
  const aberto = hasDatabase() && (await autoatendimentoAberto());
  const precos = await carregarPrecos();
  return data({ aberto, carimbo: aberto ? carimbo() : "", aPartir: aPartirDe(precos) }, { headers: SEM_CACHE });
}

export async function action({ request }: Route.ActionArgs) {
  if (!hasDatabase()) return data({ erros: ["No momento, os pedidos são feitos por e-mail."] }, { status: 400, headers: SEM_CACHE });
  const f = await request.formData();
  const r = await pedirPeloSite(request, f);
  const email = String(f.get("email") ?? "").trim().toLowerCase().slice(0, 190);
  if ("ok" in r) return data({ ok: true as const, email }, { headers: SEM_CACHE });
  if ("erro" in r) return data({ limite: true as const }, { status: 429, headers: SEM_CACHE });
  return data({ erros: r.erros }, { status: 400, headers: SEM_CACHE });
}

const TIPOS = [
  { id: "jogo", nome: "MEU JOGO", dica: "Steam, itch.io, Roblox, celular ou navegador. Vai para a Vitrine." },
  { id: "loja", nome: "LOJA, PRODUTO OU SERVIÇO", dica: "Periféricos, cursos, serviços para quem joga." },
  { id: "evento", nome: "EVENTO OU CAMPEONATO", dica: "Torneios, feiras, lives especiais." },
  { id: "outro", nome: "OUTRO", dica: "Conte no próprio link." },
] as const;

const PASSOS = [
  "Você recebe o link no e-mail",
  "Monta a matéria: texto, imagens, pacote e extras",
  `A redação revisa em até ${RESPOSTA_DIAS_UTEIS} dias úteis`,
  "Aprovada, você paga por Pix ou cartão e ela entra no ar",
];

export default function PedirMateria({ loaderData: d, actionData }: Route.ComponentProps) {
  const nav = useNavigation();
  const enviando = nav.state !== "idle";
  const [tipo, setTipo] = useState<string>("");
  const caixaErros = useRef<HTMLDivElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const erros = actionData && "erros" in actionData ? actionData.erros : [];
  const limite = actionData && "limite" in actionData;
  const enviado = actionData && "ok" in actionData;
  const mailto = mailtoKit(SITE.email, ASSUNTO, KIT.corpoEmail);

  useEffect(() => {
    if (erros.length) caixaErros.current?.focus();
  }, [erros]);
  useEffect(() => {
    if (enviado) titulo.current?.focus();
  }, [enviado]);

  return (
    <main id="conteudo" className="mx-auto flex max-w-[1180px] flex-col gap-10 px-4 pt-8 pb-16 sm:px-6">
      <header className="flex flex-col gap-3">
        <p className="font-mono text-xs font-semibold text-acc">&gt; PUBLICIDADE · PEDIR UMA MATÉRIA</p>
        <h1 className="font-display text-5xl uppercase leading-[0.9] sm:text-7xl">
          Divulgue no <span className="text-acc">{SITE_NOME}</span>
        </h1>
        <p className="max-w-2xl text-lg text-body">
          Informe seu nome e e-mail. Mandamos na hora um link pessoal para você montar a matéria, escolher o pacote e ver o preço. Você só paga depois da
          aprovação.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-5">
          {!d.aberto ? (
            <Faixa tom="warn" titulo="PEDIDOS POR E-MAIL">
              <p>No momento, os pedidos são feitos por e-mail.</p>
              <a href={mailto} className="chs mt-1 flex min-h-12 w-fit items-center bg-acc px-5 font-display text-xl uppercase text-ink hover:bg-paper">
                Escrever para {SITE.email.split("@")[0]}@ →
              </a>
            </Faixa>
          ) : enviado ? (
            <div className="ch flex flex-col gap-3 border border-acc bg-ink-2 p-6">
              <p className="font-mono text-xs font-bold text-acc">&gt; CONFIRA SEU E-MAIL</p>
              <h2 ref={titulo} tabIndex={-1} className="font-display text-4xl uppercase leading-none text-paper focus:outline-none">
                O link está a caminho
              </h2>
              <p className="text-[15px] text-body">
                Se o endereço <strong className="text-paper">{actionData.email}</strong> estiver certo, o link chega em até 5 minutos. Procure também em Spam e
                Promoções. O link vale 7 dias; se não abrir em 48 horas, ele é cancelado.
              </p>
              <p className="text-sm text-muted">Não chegou? Escreva para {SITE.email}.</p>
            </div>
          ) : (
            <>
              {limite && (
                <Faixa tom="warn" titulo="MUITOS PEDIDOS">
                  <p>Recebemos muitos pedidos deste endereço hoje. Tente amanhã ou escreva para {SITE.email}.</p>
                </Faixa>
              )}
              <Form method="post" className="ch relative flex flex-col gap-5 bg-ink-2 p-5 sm:p-6" aria-busy={enviando}>
                {erros.length > 0 && (
                  <div ref={caixaErros} tabIndex={-1} role="alert" className="border-l-4 border-warn bg-ink p-4 focus:outline-none">
                    <p className="font-mono text-xs font-bold text-warn">&gt; CONFIRA OS CAMPOS</p>
                    <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-[15px] text-paper">
                      {erros.map((e) => (
                        <li key={e}>{e}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <fieldset disabled={limite} className="flex flex-col gap-5">
                  <label className="flex flex-col gap-1.5">
                    <span className={rotulo}>Seu nome</span>
                    <input name="nome" autoComplete="name" required minLength={2} maxLength={60} aria-invalid={erros.some((e) => /nome/i.test(e)) || undefined} className={`${inputCls} aria-[invalid]:border-warn`} />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className={rotulo}>Seu e-mail</span>
                    <input
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      maxLength={190}
                      aria-invalid={erros.some((e) => /e-mail/i.test(e)) || undefined}
                      className={`${inputCls} aria-[invalid]:border-warn`}
                    />
                    <span className="text-xs text-muted">O link pessoal chega neste e-mail. Abrir o link confirma que o e-mail é seu.</span>
                  </label>

                  <div className="flex flex-col gap-2">
                    <span className={rotulo} id="rotulo-tipo">
                      O que você quer divulgar?
                    </span>
                    <div role="radiogroup" aria-labelledby="rotulo-tipo" className="grid gap-2 sm:grid-cols-2">
                      {TIPOS.map((t) => (
                        <Opcao key={t.id} name="tipo" value={t.id} checked={tipo === t.id} onChange={() => setTipo(t.id)}>
                          <span className="font-mono text-xs font-bold uppercase text-paper">{t.nome}</span>
                          <span className="text-xs text-muted">{t.dica}</span>
                        </Opcao>
                      ))}
                    </div>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className={rotulo}>Link (opcional)</span>
                    <input name="link" type="url" maxLength={300} placeholder="https://..." className={inputCls} />
                    <span className="text-xs text-muted">Página do jogo, loja ou site.</span>
                  </label>

                  {/* Isca: invisível e fora da ordem de Tab; quem preenche é robô. */}
                  <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
                    <label>
                      Não preencha
                      <input name="empresa" tabIndex={-1} autoComplete="off" />
                    </label>
                  </div>
                  <input type="hidden" name="t" value={d.carimbo} />

                  <label className="flex items-start gap-3 text-[15px] text-paper">
                    <input type="checkbox" name="termos" value="1" required className="mt-1 size-4 accent-[var(--color-acc)]" />
                    <span>
                      Li o que <TextLink to="/anuncie#nao-aceitamos">não aceitamos</TextLink> (apostas, cripto com promessa de ganho, adulto...).
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={enviando || !tipo}
                    className="chs min-h-14 w-full bg-acc px-5 font-display text-2xl uppercase text-ink hover:bg-paper disabled:opacity-70"
                  >
                    {enviando ? "Enviando…" : "Receber meu link →"}
                  </button>
                </fieldset>
              </Form>
            </>
          )}
        </div>

        <aside className="ch flex flex-col gap-4 self-start bg-ink-2 p-5 sm:p-6 lg:sticky lg:top-[92px]">
          <p className="font-mono text-xs font-bold text-acc">&gt; COMO FUNCIONA</p>
          <ol className="flex flex-col gap-3">
            {PASSOS.map((t, i) => (
              <li key={t} className="flex items-start gap-3">
                <span className="font-display text-3xl leading-none text-acc">{i + 1}</span>
                <span className="pt-0.5 text-sm text-body">{t}</span>
              </li>
            ))}
          </ol>
          <div className="border-t border-dashed border-line-soft" />
          <p className="font-mono text-xs text-muted">A PARTIR DE</p>
          <p className="font-display text-5xl leading-none text-paper">{formatarReais(d.aPartir)}</p>
          <p className="text-sm text-body">Se não aprovarmos, nada é cobrado.</p>
          <TextLink to="/anuncie#patrocinado">Ver pacotes, extras e regras →</TextLink>
        </aside>
      </div>

      <p className="max-w-[720px] text-sm text-muted">
        Prefere por e-mail? Escreva para {SITE.email} com o assunto “Publicidade”.
      </p>
    </main>
  );
}
