// DO SITE: classes do tema (respawnou: cantos retos, preto tático, limão). Outros sites trocam só este arquivo.
const foco = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc";

export const tema = {
  foco,
  rotulo: "font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-muted",
  abasLista: "flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none]",
  aba: `-mb-px inline-flex min-h-11 items-center gap-2 whitespace-nowrap border border-transparent px-4 font-mono text-xs font-bold uppercase transition-colors duration-150 ${foco}`,
  abaNormal: "text-muted hover:bg-ink-3 hover:text-paper",
  abaAtiva: "border-line border-b-ink-2 bg-ink-2 text-paper shadow-[inset_0_2px_0_var(--color-acc)]",
  selo: "relative ml-auto inline-flex h-5 min-w-5 items-center justify-center bg-warn px-1.5 font-mono text-[10px] font-bold text-ink",
  seloAtivo: "relative ml-auto inline-flex h-5 min-w-5 items-center justify-center bg-ink px-1.5 font-mono text-[10px] font-bold text-warn",
  chip: `inline-flex min-h-9 items-center gap-2 border px-3 font-mono text-xs font-bold uppercase transition-colors ${foco}`,
  chipWarn: "border-warn/40 bg-warn/10 text-warn hover:bg-warn hover:text-ink",
  chipAcc: "border-acc/40 bg-acc/10 text-acc hover:bg-acc hover:text-ink",
  chipIcone: "inline-flex h-4 w-4 items-center justify-center bg-warn text-[10px] text-ink",
  itemMenu: `flex min-h-10 items-center gap-2 whitespace-nowrap px-3 py-2 font-mono text-xs font-bold uppercase ${foco}`,
  itemAtivo: "bg-acc text-ink",
  itemNormal: "text-body hover:text-acc",
};
