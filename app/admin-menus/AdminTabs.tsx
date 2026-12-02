import { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router";
import { abaDoGrupo } from "./ativo";
import { Selo } from "./Selo";
import { tema } from "./tema";
import type { Grupo, Pendencia } from "./tipos";

export function AdminTabs({ grupo, pendencias }: { grupo: Grupo; pendencias: Pendencia[] }) {
  const { pathname } = useLocation();
  const ativa = abaDoGrupo(grupo, pathname)?.id;
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [ativa]);
  return (
    <nav aria-label={`Seções de ${grupo.rotulo}`} className="relative">
      <ul className={tema.abasLista}>
        {grupo.abas.map((a) => {
          const n = pendencias.filter((p) => p.grupo === grupo.id && p.aba === a.id && p.tom === "warn").reduce((s, p) => s + p.n, 0);
          const on = a.id === ativa;
          return (
            <li key={a.id}>
              <Link ref={on ? ref : undefined} to={a.to} aria-current={on ? "page" : undefined} className={`${tema.aba} ${on ? tema.abaAtiva : tema.abaNormal}`}>
                {a.rotulo}
                <Selo n={n} />
              </Link>
            </li>
          );
        })}
      </ul>
      <div aria-hidden className="pointer-events-none absolute right-0 top-0 h-full w-8 bg-gradient-to-l from-ink sm:hidden" />
    </nav>
  );
}
