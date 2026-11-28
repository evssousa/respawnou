// Tipos do módulo de matérias patrocinadas (núcleo, igual nos 4 sites).
export type Pacote = "pequena" | "maior";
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

export interface Pedido {
  id: number;
  token: string;
  status: Status;
  contactName: string | null;
  contactEmail: string;
  adminNote: string | null;
  advertiser: string | null;
  package: Pacote | null;
  duration: Duracao | null;
  section: string | null;
  publishAt: string | null; // ISO
  title: string | null;
  bodyText: string | null;
  links: LinkPedido[];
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
