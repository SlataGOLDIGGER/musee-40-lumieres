#!/usr/bin/env bash
# Mise à jour sur le VPS après un push sur main (en root) : bash /opt/musee/deploy/mettre-a-jour.sh
# Attention : data/souvenirs.json est conservé (les souvenirs de la nuit ne sont pas écrasés).
set -euo pipefail
cd /opt/musee
cp data/souvenirs.json /tmp/souvenirs.sauvegarde.json
sudo -u musee git checkout -- data/souvenirs.json
sudo -u musee git pull --ff-only
cp /tmp/souvenirs.sauvegarde.json data/souvenirs.json
sudo -u musee npm ci --omit=dev
systemctl restart musee
sleep 1 && curl -s localhost:3000/sante && echo " : musée relancé"
