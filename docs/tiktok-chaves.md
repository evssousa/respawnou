# Tutorial: pegar as chaves do TikTok (developers.tiktok.com)

Passo TT0 do [tiktok.md](tiktok.md). Tempo: cerca de 40 min (mais até 1 h de espera em dois pontos).
Conferido na documentação do TikTok em 2026-11-29. O site do TikTok é em inglês; os nomes de botões aparecem
aqui como na tela, entre aspas. Se algum botão estiver diferente, anote aqui e me avise.

**No fim você terá:** a conta do Respawnou no TikTok, um app aprovado para teste (Sandbox) e duas chaves
(`TIKTOK_CLIENT_KEY` e `TIKTOK_CLIENT_SECRET`) cadastradas no Coolify.

**Nunca cole as chaves no chat, no GitHub nem num arquivo.** Elas vão só no Coolify.

---

## 1. Conta do Respawnou no TikTok (no celular)

1. Crie a conta com o e-mail do site. @ recomendado: o mesmo do Instagram (`respawnou.com.br`); se não deixar, `respawnou`.
2. **Deixe como conta pessoal** (decisão do dono em 2026-11-29: sem CNPJ). A API funciona igual e a conta pessoal usa
   todos os sons, inclusive os em alta (a comercial só usa a biblioteca de músicas comerciais), o que combina com o
   modo "Rascunho no app". O que se perde: o link clicável na bio só libera com 1.000 seguidores.
3. Foto: o logo. Bio curta (sugestão: "Notícias, reviews e guias de games todo dia. respawnou.com.br"). Quando chegar a
   1.000 seguidores, ponha o site `https://respawnou.com.br/links` no campo de site do perfil.

## 2. Conta de desenvolvedor

1. Entre em `https://developers.tiktok.com` → "Log in" → faça login **com a conta do Respawnou** do passo 1
   (assim ela já fica dona do app).
2. Se pedir cadastro, use o e-mail do site e aceite os termos.
3. **Dono do app:** escolha a opção **individual** (sem CNPJ). O TikTok recomenda organização, mas aceita app de pessoa
   física. Se o painel deixar criar organização só com um nome, sem documento, pode criar **Rede Kest Mídia Digital**
   (serve para os outros sites depois); se pedir documento da empresa, fique no individual.

## 3. Criar o app

1. Clique no ícone do perfil (canto superior direito) → "Manage apps" → **"Connect an app"**.
2. "Select the app owner": escolha você (individual) ou a organização, se conseguiu criar → "Confirm".
3. Na página do app, em cima, deixe em **Production** por enquanto e preencha o **App details**:

| Campo | O que pôr |
|---|---|
| App icon | o arquivo [tiktok/icone-app-1024.png](tiktok/icone-app-1024.png) (1024 × 1024, já no tamanho certo) |
| App name | `Respawnou` |
| Category | "News" (se não tiver, "Entertainment") |
| Description | o texto abaixo (aparece na tela de autorização) |
| Terms of Service URL | `https://respawnou.com.br/termos` |
| Privacy Policy URL | `https://respawnou.com.br/privacidade` |
| Platforms | marque **Web**; Website URL `https://respawnou.com.br` |

Descrição (copie e cole):

```
Respawnou is a Brazilian gaming news website. This app publishes the short videos produced by Respawnou's own newsroom to Respawnou's own TikTok account. It is used only by the site's editor, from the site's admin panel.
```

## 4. Verificar o site (obrigatório)

O TikTok só aceita os endereços do site, dos termos e da privacidade depois de verificar que o domínio é seu.

1. Na página do app, clique em **"URL properties"** (em cima) → confira que está em **Production** → **"Verify properties"**.
2. Escolha **"Domain"** e digite `respawnou.com.br` → "Verify". O TikTok mostra um **registro TXT** (um texto que começa
   com algo como `tiktok-developers-site-verification=...`).
3. Cadastre esse TXT no DNS: hPanel da Hostinger → Domínios → `respawnou.com.br` → "DNS / Nameservers" → "Adicionar
   registro" → Tipo **TXT**, Nome **@**, Valor = o texto do TikTok, TTL padrão → Salvar.
   (Se preferir, me mande só o texto do TXT no chat, que não é segredo, e eu cadastro.)
4. Volte ao TikTok e clique em "Verify". Pode levar de alguns minutos a 1 h para o DNS propagar; se falhar, tente de
   novo depois.

Se o painel só oferecer **"URL prefix"**: digite `https://respawnou.com.br/`, baixe o arquivo de assinatura que ele
gera e me mande (ou coloque na pasta `public/` do site); eu publico e você clica em "Verify".

## 5. Produtos e permissões

1. Ainda no app, em **Products** → **"Add products"**:
   - **Login Kit** → plataforma Web → **Redirect URI**: `https://respawnou.com.br/admin/tiktok/callback`
     (exatamente assim: https, sem barra no fim, sem `?` nem `#`).
   - **Content Posting API** → ligue a opção **"Direct Post"** (o envio para a caixa de entrada, "Upload", vem junto).
2. Em **Scopes**, deixe marcados só estes três (o TikTok recusa app que pede permissão a mais):
   `user.info.basic`, `video.upload`, `video.publish`.
3. Clique em "Save" (não precisa mandar para revisão agora: isso é a TT17, depois dos testes).

## 6. Sandbox (o modo de teste do TikTok)

Enquanto o app não passa pela revisão do TikTok, ele funciona no **Sandbox**: só com contas cadastradas como
"usuário de teste" e os posts diretos saem privados ("Só eu"). O envio para a caixa de entrada do app (o nosso modo
padrão, "Rascunho no app") é o que vamos testar primeiro.

1. No topo da página do app, troque **Production → "Sandbox"** → **"Create Sandbox"** → nome `respawnou-teste` →
   marque a opção de **clonar do Production** (copia ícone, textos, produtos e permissões) → "Confirm".
2. Confira se os produtos (Login Kit com o Redirect URI e Content Posting API) e os 3 scopes vieram; se não, adicione
   como no passo 5 → **"Apply changes"**.
3. **Usuário de teste:** "Sandbox settings" → **"Target users"** → **"Add account"** → entre com a conta do Respawnou
   e aceite os termos. Pode levar até 1 h para aparecer.

## 7. Copiar as chaves para o Coolify

1. Com o **Sandbox** selecionado no topo, abra **Credentials**: copie o **"Client key"** e o **"Client secret"**.
   (As chaves do Sandbox podem ser diferentes das do Production. Para os testes usamos as do Sandbox; quando o app for
   aprovado, trocamos pelas do Production.)
2. Coolify (`https://painel.midiakest.com.br`) → projeto do respawnou → app → **Environment Variables** → adicione:
   - `TIKTOK_CLIENT_KEY` = o Client key
   - `TIKTOK_CLIENT_SECRET` = o Client secret

   Marque só **Runtime** (não "Build"). Salve e clique em **Redeploy** (ou "Restart").
3. Me avise no chat **só que cadastrou** (sem colar as chaves).

## 8. O que eu faço depois (TT14)

Confiro se a migration 023 entrou, você abre `https://respawnou.com.br/admin/tiktok` → **"Conectar com o TikTok"** →
autoriza com a conta do Respawnou → volta para o painel com o @ aparecendo. Aí testamos o modo de teste e o primeiro
rascunho real no app do celular.

## Se algo der errado

| Sintoma | O que fazer |
|---|---|
| "Verify" do domínio falha | Espere até 1 h e tente de novo; confira se o TXT foi salvo com Nome `@` |
| Não acha "Direct Post" | Pode estar dentro da configuração do Content Posting API; me mande um print da tela |
| No login aparece "redirect_uri" inválido | O Redirect URI no Login Kit precisa ser exatamente `https://respawnou.com.br/admin/tiktok/callback`, no Sandbox e no Production |
| Painel do site diz "Falta TIKTOK_CLIENT_KEY" | As variáveis não entraram: confira os nomes no Coolify e faça o Redeploy |
| Login diz que a conta não tem permissão | A conta do Respawnou ainda não aparece em "Target users" do Sandbox (espere até 1 h) |
