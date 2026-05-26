#!/bin/sh
set -eu

API_UPSTREAM="${API_UPSTREAM:-http://banking-gateway}"
sed "s#__API_UPSTREAM__#${API_UPSTREAM}#g" /etc/nginx/templates/default.conf.template > /etc/nginx/conf.d/default.conf
exec nginx -g 'daemon off;'
