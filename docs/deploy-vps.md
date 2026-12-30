# Deploy na VPS (Coolify)

Status: ✅ no ar na VPS desde **2026-11-26** (virada às 13:06–13:30 de Brasília). Antes: Hostinger Cloud Startup
([deploy-hostinger.md](deploy-hostinger.md), agora histórico). Plano e andamento completos: [migracao-vps.md](migracao-vps.md).

| Item | Valor |
|---|---|
| Servidor | VPS Hostinger KVM 1 (1 vCPU, 4 GB, swap 4 GB), Ubuntu 24.04, IPv4 `189.24.17.85` (sem AAAA), compartilhada com o criasite |
| Painel | Coolify 4 em `https://painel.midiakest.com.br` (2FA). Acesso de emergência: SSH root só por chave |
| App | projeto `respawnou` → app `respawnou` (uuid `flq1qcdivqix2fwh8rrqtshq`), build pelo `Dockerfile`, porta 3000, healthcheck `/robots.txt`, 1.280 MB, `cpu_shares` 512 |
| Deploy | **auto-deploy a cada push** na `main` (GitHub App `coolify-sites-evssousa`), troca sem queda |
| Domínios | `https://respawnou.com.br` (principal), `https://www.respawnou.com.br` (301) (o endereço temporário de ensaio saiu em 2026-12-03) |
| SSL | Let's Encrypt pelo Traefik do Coolify, renovação automática |
| Banco | MariaDB 11.8 compartilhado `mariadb-sites` (projeto `bancos`), banco e usuário `respawnou`; `DB_HOST` = `djg6eojhrivnayhax7ohoszd`. Migrations rodam a cada início do app |
| Mídia | `/srv/sites/respawnou/media` no servidor → `/data/media` no container (imagens, artes do Instagram, vídeos) |
| Variáveis | 17, cadastradas no app do Coolify (só `VITE_SITE_URL` no build). Cópia local do dono em `projetos\_segredos\respawnou-vps.env` |
| Tarefas | Scheduled Tasks (UTC): `coletar` `0,30 * * * *` (também move a fila do Instagram e a de vídeos), `publicar` `5 * * * *`; `curl` com o `CRON_TOKEN` dentro do container |
| Vídeos | ffmpeg-static dentro da imagem. Sem o limite de processos da hospedagem: 35 s de vídeo montam em ~36 s |
| Backup | banco: todos os bancos, diário `30 6 * * *` UTC, 14 cópias locais |

## Rótulos do proxy (atenção)

Redirecionamentos 301 por **rótulos próprios** (gerenciamento automático desligado): `permanent=true` no
`to-non-www` e no `redirect-to-https`. O middleware `redirect-to-https` é **compartilhado por todos os apps** da VPS:
se um app o declarar diferente, todo http da VPS dá 503. Para trocar domínio: ligar "Readonly labels", salvar o
domínio, deixar o Coolify gerar os rótulos, aplicar de novo as duas linhas `permanent=true`, desligar o automático e
conferir `curl -sI http://criasite.app/x` → 301.

**Deploy sem certificado provisório (lição 14 de `criasite/docs/migracao-vps.md`, 2026-11-27):** num deploy, o container
antigo e o novo ficam no ar juntos por alguns minutos. Se um roteador com o **mesmo nome** tem configuração diferente nos
dois (regra, middlewares, TLS), o Traefik descarta o roteador e o site responde com o certificado provisório do Traefik
("não seguro") até o antigo sair (~4 min). Deploy comum (rótulos iguais) não tem esse problema (medido em 27/11: zero
segundos). Tirar um domínio só apaga roteadores e é seguro. Para **mudar** um roteador existente, dar a ele um nome novo
(ex.: `https-0-<uuid>` → `https-0b-<uuid>`, junto com o `service`), para os dois conviverem durante o deploy.

## Comandos úteis (SSH `root@189.24.17.85`, chave `~/.ssh/criasite_vps`)

- Logs do app: `docker logs --since 1h $(docker ps -qf name=flq1qcdivqix2fwh8rrqtshq)`
- Robô à mão: `docker exec <container> sh -c 'curl -s -H "x-cron-token: $CRON_TOKEN" http://127.0.0.1:3000/api/cron/status'`
- SQL: `docker exec -it djg6eojhrivnayhax7ohoszd sh -c 'mariadb -uroot -p"$MARIADB_ROOT_PASSWORD" respawnou'`
- Teste de vídeo sem crédito: `docker exec -e VIDEO_TESTE=1 <container> sh -c "npx -y tsx scripts/video/teste-local.ts"`

## Site antigo na Hostinger

**Apagado em 2026-11-26** (17:06 UTC) com o ok do dono; não há mais volta. A exclusão apagou arquivos e banco antigos e o
registro `ftp` da zona, e mudou o TTL do `@` para 1800; `@` e `www` (A da VPS), MX, SPF, DKIM, DMARC e a verificação do
Google ficaram. O e-mail `contato@respawnou.com.br` está no Zoho Mail desde 2026-11-26; em uso pelo dono (confirmado em 2026-12-03). MX, SPF e DKIM do Zoho na zona.

## Disco cheio (2026-12-02) e limpeza automática

Em 2026-12-02 o disco de 50 GB lotou (cache de build e imagens antigas dos deploys: ~20 GB cada) e os 4 sites e o painel do Coolify ficaram em 503/500. Corrigido com `docker builder prune -af` e `docker image prune -af` (19,5 GB liberados, disco em 29%) e reinício dos contêineres.

- **Prevenção:** `/etc/cron.d/docker-limpeza` roda todo domingo às 03:30 UTC (00:30 de Brasília) essas duas limpezas e grava em `/var/log/docker-limpeza.log`. Não mexe em volumes, banco nem mídia.
- **Se os sites caírem de novo com 503:** `ssh` → `df -h /` e `docker system df`. Disco cheio = rodar a limpeza acima e `docker restart` no banco/Redis do Coolify, depois no Coolify, proxy e apps.
- Consequência: não há imagens antigas guardadas, então "voltar à versão anterior" refaz o build.
- **Alerta (2026-12-03):** `scripts/vps/alerta-disco.sh`, instalado em `/usr/local/bin/alerta-disco`, roda de hora em hora (`/etc/cron.d/alerta-disco`, minuto 17; log em `/var/log/alerta-disco.log`). Com o disco em 80% ou mais, manda e-mail para `contato@respawnou.com.br` (no máximo 1 a cada 24 h) pelo SMTP do app do respawnou, lendo a senha do contêiner na hora. Teste: `LIMITE=1 /usr/local/bin/alerta-disco`. Mudou o script: copiar de novo para o servidor (o deploy não faz isso). Se o servidor inteiro cair, não há aviso.


## Painel da agência (Mídia Kest)

Desde 2026-12-19, `painel-midiakest.mjs` pergunta a cada minuto ao painel da Mídia Kest se o site pode ficar no ar e manda a contagem de
páginas abertas. Variáveis no Coolify: `MIDIAKEST_URL` e `MIDIAKEST_CHAVE`; sem elas, não faz nada. Sem mensalidade, o site só sai do ar se o dono
tirar em `/admin/sites` do painel. O aviso do Mercado Pago (`/api/patrocinado/mp`) continua respondendo. Se o painel cair, o site fica como estava. Detalhes: `midiakest/docs/ecossistema.md`.
