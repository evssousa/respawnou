import { Link } from "react-router";
import { AdminTabs } from "./AdminTabs";
import { tema } from "./tema";
import type { Grupo, Pendencia } from "./tipos";

/** Cabeçalho de um grupo: título (h1), abas e faixa "Precisa de você". */
export function AdminSection({ grupo, pendencias }: { grupo: Grupo; pendencias: Pendencia[] }) {
  const doGrupo = pendencias
    .filter((p) => p.grupo === grupo.id)
    .sort((a, b) => Number(b.tom === "warn") - Number(a.tom === "warn"))
    .slice(0, 4);
  return (
    <div className="flex flex-col gap-3">
      <h1 className="font-display text-4xl uppercase leading-none">{grupo.rotulo}</h1>
      <AdminTabs grupo={grupo} pendencias={pendencias} />
      {doGrupo.length > 0 && (
        <ul aria-label="Precisa de você" className="flex flex-wrap gap-2">
          {doGrupo.map((p) => (
            <li key={p.texto}>
              <Link to={p.to} className={`${tema.chip} ${p.tom === "warn" ? tema.chipWarn : tema.chipAcc}`}>
                {p.tom === "warn" && (
                  <span aria-hidden className={tema.chipIcone}>
                    !
                  </span>
                )}
                {p.texto} <span aria-hidden>→</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
