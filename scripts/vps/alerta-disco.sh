#!/bin/bash
# Alerta de disco da VPS (docs/deploy-vps.md). Instalado em /usr/local/bin/alerta-disco, roda de hora em hora pelo cron.
# Acima de LIMITE% manda e-mail (no máximo 1 a cada 24 h) pelo SMTP do app do respawnou. A senha é lida do contêiner
# na hora do envio e não fica gravada neste arquivo. Teste: LIMITE=1 /usr/local/bin/alerta-disco
set -euo pipefail

LIMITE=${LIMITE:-80}
PARA=${PARA:-contato@respawnou.com.br}
APP=flq1qcdivqix2fwh8rrqtshq
MARCA=/var/tmp/alerta-disco.enviado

uso=$(df -P / | awk 'NR==2 { sub("%", "", $5); print $5 }')
if [ "$uso" -lt "$LIMITE" ]; then
  rm -f "$MARCA"
  exit 0
fi
if [ -n "$(find "$MARCA" -mmin -1440 2>/dev/null)" ]; then exit 0; fi

# docker inspect funciona mesmo com o contêiner parado.
id=$(docker ps -aq -f "name=$APP" | head -1)
[ -n "$id" ] || { echo "$(date -u +%FT%TZ) disco em $uso%: contêiner do respawnou não encontrado, e-mail não enviado"; exit 1; }
variaveis=$(docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' "$id")
var() { printf '%s\n' "$variaveis" | sed -n "s/^$1=//p" | head -1; }
host=$(var SMTP_HOST)
porta=$(var SMTP_PORT)
usuario=$(var SMTP_USER)
senha=$(var SMTP_PASSWORD)
senha=${senha//\\/\\\\}
senha=${senha//\"/\\\"}

mensagem=$(mktemp)
trap 'rm -f "$mensagem"' EXIT
{
  echo "From: VPS dos sites <contato@respawnou.com.br>"
  echo "To: $PARA"
  echo "Subject: [VPS] Disco em $uso% (limite $LIMITE%)"
  echo "Date: $(date -R)"
  echo "MIME-Version: 1.0"
  echo "Content-Type: text/plain; charset=utf-8"
  echo
  echo "O disco da VPS está em $uso%. Cheio, ele derruba os 4 sites e o painel do Coolify (aconteceu em 2026-12-02)."
  echo
  echo "Limpeza segura (não mexe em volumes, banco nem mídia):"
  echo "  docker builder prune -af; docker image prune -af"
  echo "Ver o que ocupa espaço:"
  echo "  df -h /; docker system df; du -sh /srv/sites/*/media"
  echo
  df -h /
  echo
  docker system df 2>&1 || true
} | sed 's/$/\r/' > "$mensagem"

# A senha vai pela entrada padrão do curl para não aparecer na lista de processos.
printf 'user = "%s:%s"\n' "$usuario" "$senha" |
  curl --silent --show-error --max-time 60 --config - --url "smtps://$host:${porta:-465}" \
    --mail-from "$usuario" --mail-rcpt "$PARA" --upload-file "$mensagem"

touch "$MARCA"
echo "$(date -u +%FT%TZ) disco em $uso%: e-mail enviado para $PARA"
