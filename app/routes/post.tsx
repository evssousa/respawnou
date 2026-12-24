import { Fragment } from "react";
import { data, Link, redirect } from "react-router";
import type { Route } from "./+types/post";
import { AdSlot } from "~/components/AdSlot";
import { ArcadeThumb } from "~/components/ArcadeThumb";
import { BodyBlock } from "~/components/BodyBlock";
import { BotaoAnunciante } from "~/components/patrocinado/BotaoAnunciante";
import { FichaVitrine } from "~/components/patrocinado/FichaVitrine";
import { PublicidadeLateral } from "~/components/patrocinado/PublicidadeLateral";
import { ROTA_TERMOS } from "~/patrocinado/config";
import { MostRead, PostCard, ScoreBadge } from "~/components/cards";
import { ShareButtons } from "~/components/ShareButtons";
import { Art, Hud, Kicker, PlatformTags, SectionTitle } from "~/components/ui";
import { isAdmin } from "~/lib/admin/auth.server";
import { getBoosts, getGame, getMostRead, getPost, getPostRedirect, listPosts } from "~/lib/content.server";
import { formatDate, formatDateTime, formatScore } from "~/lib/format";
import { bodyWords, inArticleSlots } from "~/lib/ad-placement";
import { arcadeGame, dailyArcade } from "~/lib/arcade";
import { firstSegment } from "~/lib/route-path";
import { seo } from "~/lib/seo";
import { absoluteUrl, authorByName, PLATFORMS, SITE, sectionBySlug } from "~/lib/site";

// Pré-visualização: ?previa=1 com o admin logado mostra rascunho/arquivada com o visual do site.
// Sem sessão, o parâmetro é ignorado (rascunho continua 404). Nunca indexa nem entra em cache.
export async function loader({ params, request }: Route.LoaderArgs) {
  const sectionSlug = firstSegment(request);
  const preview = new URL(request.url).searchParams.get("previa") === "1" && (await isAdmin(request));
  const post = await getPost(sectionSlug, params.slug, preview);
  if (!post) {
    const destino = await getPostRedirect(sectionSlug, params.slug);
    if (destino) throw redirect(destino, 301);
    throw data("Post não encontrado", { status: 404 });
  }

  const [game, related, mostRead, boosts] = await Promise.all([
    post.gameSlug ? getGame(post.gameSlug) : Promise.resolve(null),
    listPosts({ section: post.section, exclude: [post.slug], perPage: 3 }),
    getMostRead(5, [post.slug]),
    getBoosts(),
  ]);
  // Extra "Lateral": 1 dos anunciantes ativos, sorteado a cada página aberta. Nunca em Reviews, em patrocinada nem na prévia.
  const candidatos = preview || post.sponsor || post.section === "reviews" ? [] : boosts.laterais.filter((p) => p.slug !== post.slug);
  const lateral = candidatos.length ? candidatos[Math.floor(Math.random() * candidatos.length)] : null;
  const result = { post, game, lateral, related: related.items, mostRead, section: sectionBySlug(post.section)!, preview, arcadeSlug: dailyArcade(1)[0].slug };
  return preview ? data(result, { headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" } }) : result;
}

export function headers({ loaderHeaders }: Route.HeadersArgs) {
  return loaderHeaders;
}

/** Capa em 16:9 (original) e, quando é nossa (/media/...), também em 4:3 e 1:1: o Discover aceita as três proporções. */
function coverImages(src: string) {
  const m = src.match(/^\/media\/(\d{4}\/\d{2}\/[a-z0-9-]+\.webp)$/);
  const list = [absoluteUrl(src)];
  if (m) list.push(absoluteUrl(`/media-crop/4x3/${m[1]}`), absoluteUrl(`/media-crop/1x1/${m[1]}`));
  return list;
}

export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData) return [];
  const { post } = loaderData;
  if (loaderData.preview) return [{ title: `Prévia: ${post.title}` }, { name: "robots", content: "noindex, nofollow" }];
  const url = absoluteUrl(post.url);
  return [
    ...seo({
      title: post.title,
      description: post.metaDescription ?? post.excerpt,
      path: post.url,
      image: post.image?.src,
      type: "article",
      noindex: post.noindex,
      imageAlt: post.image?.alt,
      section: loaderData.section.label,
      tags: post.tags,
      publishedAt: post.publishedAt,
      updatedAt: post.updatedAt,
    }),
    {
      "script:ld+json": {
        "@context": "https://schema.org",
        // Reviews são consenso da crítica: a nota não é nossa, então não marcamos como Review.
        // Patrocinada: Article com o anunciante como autor (docs/patrocinado.md, PT8).
        "@type": post.sponsor ? "Article" : "NewsArticle",
        headline: post.title,
        description: post.metaDescription ?? post.excerpt,
        articleSection: loaderData.section.label,
        ...(post.tags?.length ? { keywords: post.tags.join(", ") } : {}),
        datePublished: post.publishedAt,
        dateModified: post.updatedAt ?? post.publishedAt,
        author: post.sponsor
          ? { "@type": "Organization", name: post.sponsor.name }
          : authorByName(post.author)
          ? { "@type": "Person", name: post.author, url: absoluteUrl(`/autores/${authorByName(post.author)!.slug}`), worksFor: { "@type": "Organization", name: SITE.name, url: SITE.url } }
          : { "@type": "Organization", name: post.author, url: absoluteUrl("/redacao") },
        publisher: { "@type": "Organization", name: SITE.name, url: SITE.url, logo: { "@type": "ImageObject", url: absoluteUrl("/logo-512.png"), width: 512, height: 512 } },
        mainEntityOfPage: url,
        inLanguage: "pt-BR",
        ...(post.image ? { image: coverImages(post.image.src) } : {}),
        ...(loaderData.game ? { about: { "@type": "VideoGame", name: loaderData.game.name } } : {}),
      },
    },
  ];
}

const platformLabels = Object.fromEntries(PLATFORMS.map((p) => [p.slug, p.label]));

export default function PostPage({ loaderData }: Route.ComponentProps) {
  const { post, game, lateral, related, mostRead, section, preview, arcadeSlug } = loaderData;
  const arcade = arcadeGame(arcadeSlug);
  // Anúncios (docs/anuncios.md): nada na prévia, nada em texto curto e sem "meio" em Promoções.
  // Matéria patrocinada não tem anúncio no meio do texto (corta a mensagem paga e pode mostrar concorrente); lateral e fim seguem a regra.
  const adSlots = preview || post.sponsor ? [] : inArticleSlots(post.body, post.section);
  const adsOk = !preview && bodyWords(post.body) >= 350;
  // Conta a visita depois de abrir no navegador (bots e pré-carregamentos não contam).
  return (
    <main id="conteudo" className="mx-auto flex max-w-[1280px] flex-col gap-14 px-4 pt-8 sm:px-6">
      {preview && (
        <div role="status" className="ch flex flex-wrap items-center justify-between gap-3 border border-acc bg-ink-2 px-4 py-3 font-mono text-xs">
          <span className="font-bold text-acc">
            &gt; PRÉ-VISUALIZAÇÃO · {post.status === "published" ? "NO AR" : post.status === "archived" ? "ARQUIVADA" : "RASCUNHO"} · SÓ VOCÊ VÊ ESTA PÁGINA
          </span>
          <span className="text-muted">Data e "mais lidas" são provisórias até publicar.</span>
        </div>
      )}
      <article className="flex flex-col gap-8">
        {post.sponsor && (
          <p className="-mb-4 font-mono text-[11px] text-muted">
            <span className="font-bold text-body">PUBLICIDADE</span> · conteúdo pago por {post.sponsor.name} ·{" "}
            <Link to={ROTA_TERMOS} className="-my-3 inline-block py-3 underline underline-offset-4 hover:text-acc">
              como funciona
            </Link>
          </p>
        )}
        <nav aria-label="Você está em" className="font-mono text-xs font-semibold text-muted">
          &gt;{" "}
          <Link to="/" className="-my-3 inline-block py-3 hover:text-acc">
            HOME
          </Link>{" "}
          //{" "}
          <Link to={`/${section.slug}`} className="-my-3 inline-block py-3 hover:text-acc">
            {section.label.toUpperCase()}
          </Link>
        </nav>

        <header className="flex max-w-5xl flex-col gap-5">
          <Kicker>{"// "}{post.kicker}</Kicker>
          <h1 className="font-display text-5xl uppercase leading-[0.9] sm:text-[84px]">{post.title}</h1>
          <p className="max-w-3xl text-xl leading-relaxed text-body">{post.excerpt}</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-dashed border-line-soft py-3 font-mono text-xs text-muted">
            {post.sponsor ? (
              <span>
                <Link to={ROTA_TERMOS} className="text-paper underline decoration-acc underline-offset-4 hover:text-acc">
                  PUBLICIDADE · {post.sponsor.name.toUpperCase()}
                </Link>
              </span>
            ) : (
            <span>
              POR{" "}
              <Link to={authorByName(post.author) ? `/autores/${authorByName(post.author)!.slug}` : "/redacao"} className="text-paper underline decoration-acc underline-offset-4 hover:text-acc">
                {post.author.toUpperCase()}
              </Link>
            </span>
            )}
            <time dateTime={post.publishedAt}>{formatDateTime(post.publishedAt)}</time>
            <span>{post.readMinutes} MIN DE LEITURA</span>
          </div>
        </header>

        <figure className="flex flex-col gap-2">
          <Art variant={post.art} image={post.image} eager className="ch aspect-[16/9] w-full sm:aspect-[21/9]">
            <Hud left="> ARQUIVO VISUAL" right={post.timeLabel} />
          </Art>
          {post.image?.credit && <figcaption className="font-mono text-xs text-muted">{post.image.credit}</figcaption>}
        </figure>

        <div className="flex flex-wrap gap-12">
          <div className="min-w-0 max-w-[720px] flex-[999_1_560px]">
            {post.sponsor?.meta?.jogo && <FichaVitrine jogo={post.sponsor.meta.jogo} />}
            <div className="article-body">
              {post.body.map((b, i) => (
                <Fragment key={i}>
                  <BodyBlock block={b} sponsored={Boolean(post.sponsor)} />
                  {adSlots.includes(i) && <AdSlot kind="meio" place={`materia-meio-${adSlots.indexOf(i) + 1}`} />}
                </Fragment>
              ))}
            </div>

            {post.sponsor?.meta?.botao && <BotaoAnunciante url={post.sponsor.meta.botao.url} label={post.sponsor.meta.botao.label} />}

            {post.review && (
              <section aria-labelledby="consenso" className="ch mt-10 bg-ink-2 p-5 sm:p-6">
                <div className="flex items-center gap-5">
                  <ScoreBadge score={post.review.score} className="h-20 w-20 text-4xl" />
                  <div className="flex flex-col gap-2">
                    <p id="consenso" className="font-mono text-xs font-semibold text-acc">
                      &gt; CONSENSO DA CRÍTICA · MÉDIA DE {post.review.critics.length} ANÁLISES
                    </p>
                    <p className="font-display text-2xl uppercase leading-none sm:text-3xl">{post.review.verdict}</p>
                  </div>
                </div>
                <div className="mt-6 grid gap-6 sm:grid-cols-2">
                  <ProsCons title="Mais elogiado" items={post.review.pros} sign="+" />
                  <ProsCons title="Mais criticado" items={post.review.cons} sign="−" />
                </div>
                <div className="mt-6 border-t border-dashed border-line-soft pt-5">
                  <p className="mb-2 font-mono text-xs font-bold text-muted">&gt; ANÁLISES CONSIDERADAS</p>
                  <ul className="grid gap-x-6 sm:grid-cols-2">
                    {post.review.critics.map((c) => (
                      <li key={c.outlet}>
                        <a
                          href={c.url}
                          target="_blank"
                          rel="noopener nofollow"
                          className="flex min-h-11 items-center justify-between gap-3 border-b border-line text-sm text-body hover:text-acc"
                        >
                          {c.outlet}
                          <span className="font-mono font-bold text-paper">{formatScore(c.score)}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-4 text-sm text-muted">
                    Notas convertidas para a escala de 0 a 10.{" "}
                    <Link to="/como-avaliamos" className="-my-3 inline-block py-3 text-paper underline decoration-acc underline-offset-4 hover:text-acc">
                      Como calculamos a média
                    </Link>
                  </p>
                </div>
              </section>
            )}

            <div className="mt-10 flex flex-col gap-6 border-t border-dashed border-line-soft pt-6">
              <PlatformTags platforms={post.platforms} labels={platformLabels} />
              {post.tags && post.tags.length > 0 && (
                <ul aria-label="Tópicos" className="flex flex-wrap gap-2">
                  {post.tags.map((t) => (
                    <li key={t}>
                      <Link
                        to={`/busca?q=${encodeURIComponent(t)}`}
                        className="inline-flex min-h-9 items-center border border-line px-3 font-mono text-xs text-body hover:border-acc hover:text-acc"
                      >
                        #{t}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <ShareButtons url={absoluteUrl(post.url)} title={post.title} />
              {post.source && (
                <p className="font-mono text-xs text-muted">
                  FONTE:{" "}
                  <a href={post.source.url} rel="noopener nofollow" target="_blank" className="text-paper underline hover:text-acc">
                    {post.source.name}
                  </a>
                </p>
              )}
              {post.updatedAt && <p className="font-mono text-xs text-muted">ATUALIZADO EM {formatDate(post.updatedAt).toUpperCase()}</p>}
            </div>
          </div>

          <aside className="flex flex-[1_1_300px] flex-col gap-8">
            {game && (
              <Link to={`/jogos/${game.slug}`} className="group ch block bg-ink-2 p-5 transition-colors hover:bg-ink-3">
                <p className="font-mono text-xs font-semibold text-acc">&gt; FICHA DO JOGO</p>
                <p className="mt-2 font-display text-4xl uppercase leading-none group-hover:text-acc">{game.name}</p>
                <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                  <dt className="text-muted">Gênero</dt>
                  <dd>{game.genres.join(", ")}</dd>
                  <dt className="text-muted">Estúdio</dt>
                  <dd>{game.developer}</dd>
                  {game.releaseDate && (
                    <>
                      <dt className="text-muted">Lançamento</dt>
                      <dd>{formatDate(game.releaseDate)}</dd>
                    </>
                  )}
                </dl>
                <span className="mt-4 inline-block font-mono text-xs font-semibold text-acc">VER JOGO →</span>
              </Link>
            )}
            {lateral && <PublicidadeLateral post={lateral} />}
            <MostRead posts={mostRead} />
            {arcade && (
              <Link to={`/arcade/${arcade.slug}`} className="group ch flex flex-col bg-ink-2 hover:bg-ink-3">
                <ArcadeThumb slug={arcade.slug} className="block aspect-video w-full" />
                <div className="flex flex-col gap-1 p-4">
                  <span className="font-mono text-xs font-semibold text-acc">&gt; PASSE O TEMPO</span>
                  <span className="font-display text-2xl uppercase leading-none group-hover:text-acc">{arcade.shareName}</span>
                  <span className="text-sm text-body">{arcade.tagline}</span>
                </div>
              </Link>
            )}
            {adsOk && (
              <div className="sticky top-[92px] hidden lg:block">
                <AdSlot kind="lateral" place="materia-lateral" />
              </div>
            )}
          </aside>
        </div>
      </article>

      {related.length > 0 && (
        <section className="flex flex-col gap-6">
          <SectionTitle code="TRANSMISSÕES RELACIONADAS" accent={`em ${section.label.toLowerCase()}`}>Mais</SectionTitle>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-5">
            {related.map((p) => (
              <PostCard key={p.url} post={p} />
            ))}
          </div>
        </section>
      )}

      {adsOk && <AdSlot kind="multiplex" place="materia-fim" />}
    </main>
  );
}

function ProsCons({ title, items, sign }: { title: string; items: string[]; sign: string }) {
  return (
    <div>
      <h3 className="mb-2 font-mono text-xs font-semibold text-muted">{title.toUpperCase()}</h3>
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item} className="flex gap-3">
            <span aria-hidden className="font-display text-xl leading-none text-acc">
              {sign}
            </span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
