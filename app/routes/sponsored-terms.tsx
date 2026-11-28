// 301 para /anuncie (página única desde 2026-11-28, docs/anuncie-midia-kit.md). Fica para sempre: e-mails e matérias
// antigas usam este endereço. O navegador mantém o #âncora (os ids dos termos são os mesmos em /anuncie).
import { redirect } from "react-router";

export const loader = () => redirect("/anuncie", 301);

export default function ConteudoPatrocinado() {
  return null;
}
