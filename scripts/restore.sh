#!/usr/bin/env bash
set -euo pipefail
: "${RESTORE_DATABASE_URL:?}" "${BACKUP_PASSPHRASE:?}"
file="${1:?Use: scripts/restore.sh <backup file>}"
tables=$(psql "$RESTORE_DATABASE_URL" -Atc "select count(*) from pg_tables where schemaname = 'public'")
if [ "$tables" != "0" ]; then
  echo "That database already has $tables tables. Restore into an empty one." >&2
  exit 1
fi
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass env:BACKUP_PASSPHRASE -in "$file" |
  pg_restore --no-owner --no-privileges --exit-on-error --dbname "$RESTORE_DATABASE_URL"
psql "$RESTORE_DATABASE_URL" -c "select (select count(*) from students) as students, (select count(*) from receipts) as receipts, (select coalesce(sum(amount), 0) from ledger_entries) as ledger_total_paisa"
