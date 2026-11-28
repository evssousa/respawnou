import { isRouteErrorResponse, Link, Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation, useRouteLoaderData } from "react-router";

import type { Route } from "./+types/root";
import "./app.css";
import { Footer } from "./components/Footer";
import { Header, PlatformBar, StatusBar } from "./components/Header";
import { CookieConsent } from "./components/CookieConsent";
import { AdPreviewBadge } from "./components/AdSlot";
import { adsenseClient, gaMeasurementId } from "./lib/ads";
import { consentBootstrap } from "./analytics/consent";
import { GoogleAnalytics } from "./analytics/GoogleAnalytics";
import { getAdsConfig } from "./lib/ads.server";
import { getAvailability, getStatus } from "./lib/content.server";
import { formatDate } from "./lib/format";
import { SITE } from "./lib/site";
import { VisitBeacon } from "./visitas/client/VisitBeacon";

export const links: Route.LinksFunction = () => [
  { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
  { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
  { rel: "alternate", type: "application/rss+xml", title: `${SITE.name} — RSS`, href: "/rss.xml" },
  // Fontes locais (public/fonts): Anton (títulos) e Inter (texto) são pedidas já, sem passar pelo Google Fonts.
  { rel: "preload", href: "/fonts/anton-latin.woff2", as: "font", type: "font/woff2", crossOrigin: "anonymous" },
  { rel: "preload", href: "/fonts/inter-latin.woff2", as: "font", type: "font/woff2", crossOrigin: "anonymous" },
];

export async function loader() {
  const [status, available, ads] = await Promise.all([getStatus(), getAvailability(), getAdsConfig()]);
  return { status: { ...status, today: formatDate(new Date().toISOString()).toUpperCase() }, available, adsClient: adsenseClient(), gaId: gaMeasurementId(), ads };
}

export function Layout({ children }: { children: React.ReactNode }) {
  const data = useRouteLoaderData<typeof loader>("root");
  // O painel /admin tem o próprio cabeçalho: sem barra de status, menu e rodapé do site.
  const { pathname } = useLocation();
  const admin = pathname.startsWith("/admin");
  // Páginas dos jogos (/arcade/<jogo>) nunca carregam o script de anúncios: com anúncios automáticos
  // o Google poderia colar um anúncio em cima do jogo, e clique acidental em jogo é motivo de punição.
  const gamePage = /^\/arcade\/[^/]+/.test(pathname);
  // Anúncios só com ADSENSE_CLIENT; Google Analytics só com GA_MEASUREMENT_ID; nenhum dos dois no painel.
  // O consentimento (script do <head> e banner) existe se houver um dos dois.
  const adsClient = admin ? null : (data?.adsClient ?? null);
  const gaId = admin ? null : (data?.gaId ?? null);
  const consentimento = Boolean(adsClient || gaId);
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#060807" />
        <Meta />
        <Links />
        {consentimento && <script dangerouslySetInnerHTML={{ __html: consentBootstrap() }} />}
        {adsClient && !gamePage && <script async src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsClient}`} crossOrigin="anonymous" />}
      </head>
      <body className="min-h-screen">
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-acc focus:px-4 focus:py-3 focus:text-ink">
          Pular para o conteúdo
        </a>
        {!admin && <StatusBar status={data?.status ?? null} />}
        {!admin && <Header />}
        {!admin && <PlatformBar />}
        {children}
        {!admin && <Footer />}
        {consentimento && <CookieConsent ads={Boolean(adsClient)} analytics={Boolean(gaId)} />}
        {gaId && <GoogleAnalytics id={gaId} />}
        {!admin && <AdPreviewBadge />}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return (
    <>
      <Outlet />
      <VisitBeacon />
    </>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  let details = notFound ? "A página que você procura não existe ou foi removida." : "Algo deu errado do nosso lado. Tente de novo em instantes.";
  let stack: string | undefined;
  if (!notFound && import.meta.env.DEV && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main id="conteudo" className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6">
      <title>{`${notFound ? "Página não encontrada" : "Erro"} | ${SITE.name}`}</title>
      <p className="font-mono text-sm font-semibold text-acc">{notFound ? "ERRO 404 · ALVO NÃO ENCONTRADO" : "ERRO · FALHA NA MISSÃO"}</p>
      <h1 className="mt-4 font-display text-6xl uppercase leading-[0.9] sm:text-[120px]">{notFound ? "Game over?" : "Deu ruim."}</h1>
      <p className="mt-6 max-w-xl text-lg text-body">{details}</p>
      <Link to="/" className="mt-8 inline-block bg-acc px-6 py-4 font-mono text-sm font-bold text-ink hover:bg-paper hover:text-ink">
        RESPAWNAR NA HOME →
      </Link>
      {stack && (
        <pre className="mt-10 overflow-x-auto border border-line p-4 text-xs text-muted">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
