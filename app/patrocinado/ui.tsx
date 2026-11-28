// Peças de tela do painel de patrocinados (usam os componentes do admin do site).
import { useRef, useState } from "react";
import { Button, inputCls } from "~/components/admin-ui";

/** Campo só leitura + botão COPIAR ("COPIADO ✓" por 2 s; sem permissão, seleciona o texto). */
export function Copiar({ valor, multilinha, rotulo = "Copiar" }: { valor: string; multilinha?: boolean; rotulo?: string }) {
  const [ok, setOk] = useState(false);
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(valor);
      setOk(true);
      setTimeout(() => setOk(false), 2000);
    } catch {
      ref.current?.select();
    }
  };
  return (
    <div className="flex flex-col gap-2">
      {multilinha ? (
        <textarea ref={ref} readOnly value={valor} rows={Math.min(10, Math.max(3, Math.ceil(valor.length / 70)))} className={`${inputCls} text-sm`} />
      ) : (
        <input ref={ref} readOnly value={valor} className={`${inputCls} font-mono text-xs`} onFocus={(e) => e.target.select()} />
      )}
      <Button type="button" onClick={copiar} className="self-start">
        {ok ? "Copiado ✓" : rotulo}
      </Button>
    </div>
  );
}

/**
 * Prévia de um e-mail formatado + botão que copia como texto com formatação (para colar no Zoho/Gmail mantendo
 * negrito, links e a assinatura com logo). Sem suporte do navegador, cai para o texto simples.
 */
export function CopiarFormatado({ html, textoSimples, rotulo = "Copiar formatado" }: { html: string; textoSimples: string; rotulo?: string }) {
  const [estado, setEstado] = useState<"" | "ok" | "simples" | "erro">("");
  const copiar = async () => {
    try {
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([html], { type: "text/html" }),
            "text/plain": new Blob([textoSimples], { type: "text/plain" }),
          }),
        ]);
        setEstado("ok");
      } else {
        await navigator.clipboard.writeText(textoSimples);
        setEstado("simples");
      }
    } catch {
      setEstado("erro");
    }
    setTimeout(() => setEstado(""), 2500);
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="max-h-[420px] overflow-auto border border-line-soft bg-white p-4" dangerouslySetInnerHTML={{ __html: html }} />
      <Button type="button" tone="primary" onClick={copiar} className="self-start">
        {estado === "ok" ? "Copiado com formatação ✓" : estado === "simples" ? "Copiado (só texto)" : estado === "erro" ? "Não deu: selecione a prévia e copie" : rotulo}
      </Button>
    </div>
  );
}
