import { tema } from "./tema";

export function Selo({ n, ativo }: { n: number; ativo?: boolean }) {
  if (n <= 0) return null;
  return (
    <span className={ativo ? tema.seloAtivo : tema.selo}>
      <span aria-hidden>{n > 9 ? "9+" : n}</span>
      <span className="sr-only">, {n} {n === 1 ? "pendência" : "pendências"}</span>
    </span>
  );
}
