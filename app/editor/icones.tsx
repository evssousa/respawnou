// Ícones do editor (SVG inline, 16 px, traço da cor do texto). Sem biblioteca de ícones.
const D: Record<string, string> = {
  desfazer: "M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  refazer: "m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3",
  link: "M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1",
  lista: "M9 6h12M9 12h12M9 18h12M4 5h2v2H4zM4 11h2v2H4zM4 17h2v2H4z",
  imagem: "M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6M15.5 8.5h.01",
  video: "M3 5h18v14H3zM10 9v6l5-3z",
  cima: "M12 19V5M6 11l6-6 6 6",
  baixo: "M12 5v14M6 13l6 6 6-6",
  lixo: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  trocar: "M4 9h13l-3-3M20 15H7l3 3",
  fechar: "M6 6l12 12M18 6 6 18",
};

export function Icone({ n, size = 16 }: { n: keyof typeof D | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" aria-hidden>
      <path d={D[n] ?? ""} />
    </svg>
  );
}
