// Tipos do módulo de matérias patrocinadas (núcleo, igual nos 4 sites).
export type Pacote = "pequena" | "maior" | "vitrine";
export type ExtraCodigo = "home_principal" | "home_log" | "lateral" | "botao";
export type Origem = "painel" | "site";
export type Duracao = "6m" | "12m" | "perm";
export type Status =
  | "aguardando_envio"
  | "em_analise"
  | "ajuste"
  | "aguardando_pagamento"
  | "pago"
  | "no_ar"
  | "encerrado"
  | "recusado"
  | "expirado"
  | "cancelado";

export const FINAIS: Status[] = ["encerrado", "recusado", "expirado", "cancelado"];

export interface Motivo {
  code: string;
  text: string;
}

export interface ItemChecagem {
  level: "ok" | "alerta" | "bloqueio";
  code: string;
  msg: string;
}

export interface LinkPedido {
  url: string;
  label: string;
}

export interface ImagemPedido {
  file: string; // nome dentro de _pedidos/<id>/
  w: number;
  h: number;
  credit: string;
}

export interface ExtraPedido {
  codigo: ExtraCodigo;
  opcao: string;
  url?: string;
  label?: string;
}

/** Ficha do jogo da Vitrine (ver vitrine.ts). */
export interface FichaJogo {
  nome: string;
  dev: string;
  genero: string;
  situacao: "lancado" | "antecipado" | "demo" | "embreve";
  lancamento?: string; // AAAA-MM-DD, só "embreve"
  preco: "gratis" | "gratis_compras" | "pago";
  valor?: string;
  plataformas: string[];
  loja: string;
}

export interface LeadPedido {
  tipo: "jogo" | "loja" | "evento" | "outro";
  link?: string;
}

export interface Pedido {
  id: number;
  token: string;
  origin: Origem;
  status: Status;
  contactName: string | null;
  contactEmail: string;
  emailConfirmedAt: string | null;
  lead: LeadPedido | null;
  adminNote: string | null;
  advertiser: string | null;
  package: Pacote | null;
  duration: Duracao | null;
  section: string | null;
  publishAt: string | null; // ISO
  title: string | null;
  bodyText: string | null;
  links: LinkPedido[];
  game: FichaJogo | null;
  videoUrl: string | null;
  extras: ExtraPedido[];
  images: ImagemPedido[];
  rightsOk: boolean;
  termsAt: string | null;
  submissions: number;
  submittedAt: string | null;
  checkResult: ItemChecagem[];
  decisionReasons: string[];
  decisionNote: string | null;
  decidedAt: string | null;
  priceCents: number | null;
  mpPreferenceId: string | null;
  mpInitPoint: string | null;
  mpPrefExpiresAt: string | null;
  mpPaymentId: string | null;
  mpStatus: string | null;
  paidCents: number | null;
  feeCents: number | null;
  paidAt: string | null;
  postId: number | null;
  liveUntil: string | null;
  linkExpiresAt: string;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Evento {
  id: number;
  kind: string;
  detail: Record<string, unknown> | null;
  createdAt: string;
}
