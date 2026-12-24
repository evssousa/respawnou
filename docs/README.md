# Documentação e plano do Respawnou

Portal de games. **Leia só este arquivo ao começar:** ele diz o que falta. O que já foi feito está em [historico.md](historico.md)
(só consulta) e o porquê das escolhas em [decisoes.md](decisoes.md).

## Status

**Versão 1: 3 de 8 metas prontas.** Previsão: 03/01/2027 para a parte que depende de nós. A resposta do AdSense depende do Google.

| Meta da versão 1 | Status |
|---|---|
| Site, robô de notícias, painel, Arcade, fichas e calendário no ar | ✅ |
| Instagram, TikTok e vídeos (vertical e YouTube) funcionando | ✅ |
| Matérias patrocinadas com pagamento real e editor do cliente | ✅ |
| Matérias mais fracas revisadas e responsável real na `/redacao` | ⏳ |
| 9 textos próprios publicados (hoje são 6; os 3 últimos estão em rascunho) | 🔄 |
| Menu Anúncios do painel organizado em abas | ⏳ |
| Contagem de visitas conferida | ⏳ |
| Revisão do AdSense pedida de novo | ⏳ depois das anteriores |

Legenda: ✅ feito · 🔄 em andamento · ⏳ falta

## Próximos passos

1. Revisar as matérias mais fracas (ampliar, juntar ou arquivar) e mostrar na `/redacao` quem é o responsável real (M)
2. Publicar juntos os 3 textos da 3ª leva (217, 218 e 219) depois do ok do dono; eles se linkam entre si (P)
3. Conferir a indexação no Search Console e pedir a nova revisão do AdSense, a partir de 27/12 e só com 1 e 2 prontos ([adsense.md](adsense.md)) (P)
4. Reorganizar o menu Anúncios em abas: Pedidos, Agenda, Receita, Preços e textos, Ajustes, AdSense. Confirmar a divisão com o dono antes; proposta em [historico.md](historico.md) (M)
5. Conferir a contagem de visitas contra o GA4 e trocar "mais lidas" para os últimos 7 dias (M)

## Pendências suas

- **Ler os textos 217, 218 e 219** em Matérias (assinaturas, jogos e crianças, golpes) e dar o ok para publicar os 3 juntos.
- **Rascunhos parados em Matérias:** ler e publicar ou apagar os de número 186, 206 e 211.
- **Conferir os textos 194, 195 e 199:** Pix e boleto no checkout da Steam, preços da lista e regras da Epic e do Prime Gaming.
- **Quando o AdSense aprovar:** criar os 4 blocos e colar os IDs no painel ([anuncios.md](anuncios.md), fase C) e enviar ao IGDB o e-mail que o Claude escrever.

## Depois da versão 1

Congelado: só entra em Próximos passos quando as 8 metas estiverem prontas, ou se o dono trocar por algo da lista acima.

- Vídeos: "Lançamentos do mês" (TV11), trailer automático para mais matérias, YouTube pela API, TikTok publicando direto.
- Conteúdo automático próprio: "Jogos em português", preço em reais com histórico, "roda no meu PC?".
- Crescimento: newsletter, Publisher Center, robô preferir capa grande e única (D5).
- Painel: acessibilidade (teclado e Lighthouse) dos menus e da página do YouTube, capturas novas no README público.
- Patrocinado: extras de Instagram e Reel. Mídia kit público (hoje desligado).
- Arcade: jogos novos e ranking com apelido.

## Documentos

**Uso no dia a dia:** [arquitetura](arquitetura.md) · [banco de dados](banco-de-dados.md) · [deploy na VPS](deploy-vps.md) · [robô](automacao.md) ·
[painel](admin.md) · [Arcade](arcade.md) · [módulo de vídeo](modulo-video.md) · [Instagram](instagram.md) · [TikTok](tiktok.md)

**Ligados ao que falta:** [AdSense](adsense.md) · [anúncios](anuncios.md) · [menus do painel](admin-menus.md) · [crescimento](crescimento.md)

**Planos já executados (consulta):** [crescimento rápido](crescimento-rapido.md) · [patrocinado](patrocinado.md) · [patrocinado v2](patrocinado-v2.md) ·
[decisões do patrocinado](patrocinado-decisoes.md) · [Anuncie e mídia kit](anuncie-midia-kit.md) · [editor visual](editor-visual.md) ·
[Stories e vídeos](instagram-stories-videos.md) · [chaves do TikTok](tiktok-chaves.md) · [melhorias dos vídeos](video-melhorias.md) ·
[vídeo horizontal](video-horizontal.md) · [formato TV](video-formato-tv.md) · [página do YouTube](video-horizontal-pagina.md) ·
[tela dividida](video-tela-dividida.md) · [agenda de vídeos](agenda-videos.md) · [agenda v2](agenda-videos-v2.md) ·
[migração para a VPS](migracao-vps.md) · [deploy antigo](deploy-hostinger.md)

## Como atualizar este arquivo

- **Terminou uma tarefa:** apague a linha de Próximos passos, marque a meta no Status e escreva 1 ou 2 linhas no topo de
  [historico.md](historico.md). Não deixe tarefa pronta, nem relato do que foi feito, em Próximos passos.
- **Ideia nova:** vai para "Depois da versão 1", em uma linha. Não vira próximo passo nem plano enquanto a versão 1 não fechar.
- **Erro no ar ou pedido urgente do dono:** pode passar na frente.
- **Pendências suas:** só o que depende do dono e ainda vale. Pergunta com resposta recomendada segue a recomendada e não vira pendência.
- **Limites:** até 8 próximos passos, até 6 pendências, uma ou duas linhas cada. Detalhe vai no documento da área.
