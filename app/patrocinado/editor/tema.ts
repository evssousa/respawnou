// Tema do editor do cliente [SITE]: respawnou (só escuro, cantos retos, verde nos destaques; tokens do app.css).
export const TEMA = {
  vars: { "--pe-acc": "var(--color-acc)", "--pe-suave": "var(--color-muted)" } as Record<string, string>,
  caixa: "border border-line-soft bg-ink transition-colors focus-within:border-acc",
  // 69px = altura do cabeçalho fixo do site.
  barra: "sticky top-[69px] z-10 flex flex-wrap items-center gap-x-0.5 gap-y-1 border-b border-line bg-ink-2 px-2 py-1.5",
  botao: (ativo: boolean) =>
    `grid size-11 shrink-0 place-items-center border border-transparent transition-colors duration-100 hover:border-acc focus-visible:outline-2 focus-visible:outline-acc disabled:pointer-events-none disabled:opacity-35 sm:size-8 ${ativo ? "bg-acc text-ink" : "text-paper hover:text-acc"}`,
  divisor: "mx-0.5 h-5 w-px shrink-0 bg-line-soft max-sm:hidden",
  previa: (ativo: boolean) =>
    `ml-auto inline-flex min-h-11 items-center gap-1.5 border border-acc px-3 font-mono text-[11px] font-bold uppercase sm:min-h-8 ${ativo ? "bg-acc text-ink" : "text-acc hover:bg-acc hover:text-ink"}`,
  painel: "pe-entra flex flex-col gap-3 border-b border-line bg-ink-3 px-3 py-3",
  rotuloPainel: "font-mono text-[11px] font-bold uppercase text-muted",
  campo: "h-11 w-full min-w-0 border border-line-soft bg-ink px-3 text-base text-paper placeholder:text-muted focus:border-acc focus:outline-none sm:h-9 sm:text-sm",
  acao: "chs inline-flex min-h-11 items-center justify-center bg-acc px-4 font-mono text-[11px] font-bold uppercase text-ink sm:min-h-9",
  acaoSec: "inline-flex min-h-11 items-center justify-center border border-line-soft px-3 font-mono text-[11px] font-bold uppercase text-paper hover:border-acc hover:text-acc sm:min-h-9",
  faixaLink: "flex flex-wrap items-center gap-2 border-b border-line bg-ink-3 px-3 py-1.5 font-mono text-[11px]",
  folha: "article-body min-h-[360px] px-4 py-5 focus:outline-none sm:px-6",
  status: "flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line bg-ink-2 px-3 py-2 font-mono text-[11px] uppercase text-muted tabular-nums",
  ok: "text-acc",
  alerta: "font-semibold text-warn",
  aviso: "border-t border-line bg-ink-2 px-3 py-2 text-sm text-warn",
  miniatura: "relative overflow-hidden border border-line-soft bg-ink text-left hover:border-acc focus-visible:outline-2 focus-visible:outline-acc disabled:pointer-events-none disabled:opacity-50",
  selo: "absolute top-1 left-1 bg-ink/90 px-2 font-mono text-[10px] font-bold text-paper",
  seloVideo: "absolute bottom-1 left-1 bg-ink/90 px-2 font-mono text-[10px] font-bold text-paper",
  menuNo: "absolute top-2 right-2 z-10 flex justify-end max-sm:max-w-[calc(100%-1rem)] max-sm:flex-wrap gap-0.5 border border-line-soft bg-ink/95 p-1",
  legenda: "mt-1.5 font-mono text-[11px] text-muted",
  canto: "",
  play: "text-ink",
  dica: "text-xs text-muted",
  linkDica: "font-mono text-[11px] font-bold uppercase text-acc underline underline-offset-4",
};
