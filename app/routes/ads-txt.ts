// /ads.txt: redirecionamento 301 para o arquivo que a WeForAds mantém (conta 1915), exigido pelo painel deles.
// A linha do nosso AdSense fica cadastrada lá, em "Add your own ads.txt entries". Se o ID do AdSense mudar ou
// entrar outro vendedor direto, é no painel da WeForAds. Ao encerrar a parceria, voltar a gerar o arquivo aqui.
import { redirect } from "react-router";

export function loader() {
  return redirect("https://adstxt.weforads.com/1915.txt", { status: 301, headers: { "Cache-Control": "public, max-age=3600" } });
}
