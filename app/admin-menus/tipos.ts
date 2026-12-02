// Núcleo copiável: tipos do menu agrupado do /admin.
export type GrupoId = "painel" | "materias" | "redes" | "anuncios" | "config";

export interface Aba {
  id: string;
  rotulo: string;
  to: string;
  /** Prefixos de caminho que ativam a aba (casam por segmento). */
  prefixos: string[];
  /** Casa só o caminho exato (ex.: /admin). */
  exato?: boolean;
}

export interface Grupo {
  id: GrupoId;
  rotulo: string;
  rotuloCurto: string;
  to: string;
  abas: Aba[];
  /** Prefixos que pertencem ao grupo quando não há abas. */
  prefixos?: string[];
  /** Sem abas: casa só o caminho exato (ex.: /admin). */
  exato?: boolean;
}

export interface Pendencia {
  grupo: GrupoId;
  aba?: string;
  n: number;
  texto: string;
  to: string;
  tom: "warn" | "acc";
}
