#!/usr/bin/env bash
set -euo pipefail
: "${DATABASE_OWNER_URL:?}" "${BACKUP_PASSPHRASE:?}"
folder="${1:-backups}"
mkdir -p "$folder"
file="$folder/kyambridge-$(date -u +%Y%m%dT%H%M%SZ).dump.enc"
umask 077
pg_dump --format=custom --no-owner --no-privileges --exclude-schema=neon_auth "$DATABASE_OWNER_URL" |
  openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass env:BACKUP_PASSPHRASE -out "$file.part"
mv "$file.part" "$file"
echo "$file"
