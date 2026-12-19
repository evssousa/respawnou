// NÚCLEO: rótulos de datas da agenda (puro).
import { diaDaSemana } from "../../longo/calendario";
import { NOMES_CURTOS, NOMES_DIA } from "../textos";

export const diaCurto = (dia: string) => `${dia.slice(8)}/${dia.slice(5, 7)}`;
export const nomeDoDia = (dia: string) => NOMES_DIA[diaDaSemana(dia)];
export const nomeCurto = (dia: string) => NOMES_CURTOS[diaDaSemana(dia)];
