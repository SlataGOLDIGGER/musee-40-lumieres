#!/usr/bin/env bash
# Installation sur un VPS Debian ou Ubuntu neuf (1 Go de RAM suffit). À lancer en root :
#   DOMAINE=203-0-113-7.sslip.io bash deploy/installer.sh
# Le code doit déjà être dans /opt/musee (git clone, ou rsync depuis un poste si le dépôt est privé).
set -euo pipefail
: "${DOMAINE:?Indique DOMAINE=ton-domaine (ou IP-avec-tirets.sslip.io)}"

apt-get update -y
apt-get install -y curl ca-certificates gnupg debian-keyring debian-archive-keyring apt-transport-https
# Node 22
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs
# Caddy (HTTPS automatique)
curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
apt-get update -y && apt-get install -y caddy

id musee >/dev/null 2>&1 || useradd --system --home /opt/musee --shell /usr/sbin/nologin musee
cd /opt/musee
npm ci --omit=dev
chown -R musee:musee /opt/musee

if [ ! -f /etc/musee.env ]; then
  printf 'PORT=3000\nANTHROPIC_API_KEY=\nGARDIEN_MODEL=claude-haiku-5-5\n' > /etc/musee.env
  chmod 600 /etc/musee.env
  echo ">> Ajoute la clé dans /etc/musee.env puis : systemctl restart musee"
fi

cp deploy/musee.service /etc/systemd/system/musee.service
sed "s/DOMAINE/${DOMAINE}/" deploy/Caddyfile > /etc/caddy/Caddyfile
systemctl daemon-reload
systemctl enable --now musee
systemctl reload caddy

# Pare-feu : seulement SSH et le Web
if command -v ufw >/dev/null; then ufw allow OpenSSH; ufw allow 80; ufw allow 443; ufw --force enable; fi

echo "Musée en ligne : https://${DOMAINE}  (test : curl -sL --max-time 10 https://${DOMAINE})"
