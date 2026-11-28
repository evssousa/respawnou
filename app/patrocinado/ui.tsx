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
