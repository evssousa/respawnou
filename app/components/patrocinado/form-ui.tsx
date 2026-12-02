// Peças de formulário compartilhadas pelas páginas do patrocinado (/anuncie/pedir e o link do cliente). ESPECÍFICO DO SITE (tokens do tema).
import type { ReactNode } from "react";

export const inputCls = "min-h-11 w-full border border-line-soft bg-ink px-3 py-2 text-paper placeholder:text-muted focus:border-acc focus:outline-none";
export const rotulo = "font-mono text-xs font-bold uppercase text-body";

/** Opção de rádio no formato de cartão chanfrado. */
export function Opcao({
  name,
  value,
  checked,
  onChange,
  children,
  compacta,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
  compacta?: boolean;
}) {
  return (
    <label
      className={
        "chs relative flex cursor-pointer flex-col gap-2 border has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-acc " +
        (compacta ? "p-3 " : "p-4 ") +
        (checked ? "border-acc bg-ink-3" : "border-line-soft bg-ink hover:border-acc/60")
      }
    >
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} className="sr-only" />
      {checked && (
        <span aria-hidden className="absolute top-2 right-3 text-acc">
          ■
        </span>
      )}
      {children}
    </label>
  );
}

/** Faixa de aviso (ok = verde, warn = laranja). */
export function Faixa({ tom, titulo, children }: { tom: "ok" | "warn"; titulo: string; children?: ReactNode }) {
  return (
    <div className={`ch flex flex-col gap-2 border-l-4 bg-ink-2 px-5 py-4 ${tom === "ok" ? "border-acc" : "border-warn"}`}>
      <p className={`font-mono text-xs font-bold ${tom === "ok" ? "text-acc" : "text-warn"}`}>&gt; {titulo}</p>
      <div className="flex flex-col gap-2 text-[15px] text-paper">{children}</div>
    </div>
  );
}
