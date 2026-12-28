#!/usr/bin/env bash
# db-sync.sh — dump local MongoDB, upload to dev server, restore
#
# Usage:
#   bash environments/dev/db-sync.sh all             dump + upload + restore (destructive)
#   bash environments/dev/db-sync.sh backup          local backup of both databases
#   bash environments/dev/db-sync.sh dump            dump only (no upload/restore)
#   bash environments/dev/db-sync.sh upload          upload last dump + restore (no new dump)

set -euo pipefail
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"

# ── Config ────────────────────────────────────────────────────────────────────

SSH_KEY="${DEV_SSH_KEY:-$SCRIPT_DIR/ashish-prodigy-dev-server}"
SSH_USER="${DEV_USER:-ubuntu}"
SSH_HOST="${DEV_HOST:-10.0.65.166}"

LOCAL_MONGO="${MONGO_URL:-mongodb://localhost:27017}"
DB_NAME="${DB_NAME:-prodigy}"

DUMP_BASE="$REPO_DIR/environments/dev/dumps"
REMOTE_DUMP_DIR="dumps"

# ── Colours ───────────────────────────────────────────────────────────────────

GREEN='\033[0;32m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; CYAN='\033[0;36m'; NC='\033[0m'
log()  { echo -e "${GREEN}[db-sync]${NC} $*" >&2; }
info() { echo -e "${CYAN}[info]${NC}   $*" >&2; }
warn() { echo -e "${YELLOW}[warn]${NC}   $*" >&2; }
die()  { echo -e "${RED}[error]${NC}  $*" >&2; exit 1; }

# ── Helpers ───────────────────────────────────────────────────────────────────

require_host() {
  [ -n "$SSH_HOST" ] || die "SSH_HOST is empty — set DEV_HOST env var or edit SSH_HOST in this script."
}

require_cmd() {
  command -v "$1" &>/dev/null || die "$1 not found. Install MongoDB Database Tools: https://www.mongodb.com/try/download/database-tools"
}

# IST timestamp: UTC+5:30
ist_timestamp() {
  TZ='Asia/Kolkata' date +"%Y-%m-%d_%H-%M-%S_IST"
}

ssh_run() {
  ssh -i "$SSH_KEY" -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes "$SSH_USER@$SSH_HOST" "$@"
}

# ── Dump ─────────────────────────────────────────────────────────────────────

do_dump() {
  require_cmd mongodump

  TIMESTAMP="$(ist_timestamp)"
  DUMP_DIR="$DUMP_BASE/$TIMESTAMP"
  mkdir "$DUMP_DIR" || die "Could not create unique dump directory"

  log "Dumping $DB_NAME..."
  mongodump \
    --uri="$LOCAL_MONGO" \
    --db="$DB_NAME" \
    --out="$DUMP_DIR" \
    --quiet || die "Dump failed"

  DUMP_ARCHIVE="$DUMP_BASE/${DB_NAME}_${TIMESTAMP}.tar.gz"
  log "Compressing → $(basename "$DUMP_ARCHIVE")"
  COPYFILE_DISABLE=1 tar -czf "$DUMP_ARCHIVE" -C "$DUMP_BASE" "$TIMESTAMP" || die "Compression failed"
  rm -rf "$DUMP_DIR"

  info "Dump saved: $DUMP_ARCHIVE"
  echo "$DUMP_ARCHIVE"   # return path for use by upload step
}

# ── Upload + Restore ──────────────────────────────────────────────────────────

do_upload() {
  local archive="$1"
  require_host
  require_cmd ssh

  local fname
  fname="$(basename "$archive")"

  log "Uploading $fname → $SSH_USER@$SSH_HOST:$REMOTE_DUMP_DIR/"
  ssh_run "umask 077; mkdir -p $REMOTE_DUMP_DIR"
  ssh -i "$SSH_KEY" -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes \
    "$SSH_USER@$SSH_HOST" "umask 077; cat > $REMOTE_DUMP_DIR/$fname" < "$archive"

  log "Restoring on dev server..."
  ssh_run bash <<REMOTE
set -e
umask 077
cd $REMOTE_DUMP_DIR
echo "Extracting $fname..."
tar -xzf "$fname"
EXTRACT_DIR="\$(tar -tzf '$fname' | head -1 | cut -d/ -f1)"
echo "Running mongorestore (db: $DB_NAME)..."
mongorestore \
  --uri="mongodb://localhost:27017" \
  --db="$DB_NAME" \
  --stopOnError --drop \
  --quiet \
  "\$EXTRACT_DIR/$DB_NAME"
echo "Restore complete."
REMOTE

  info "Done. Dev server MongoDB ($DB_NAME) is now in sync with local."
}

# ── Latest dump helper ────────────────────────────────────────────────────────

latest_dump() {
  local archive latest=""
  for archive in "$DUMP_BASE/${DB_NAME}_"*.tar.gz; do
    [[ -f "$archive" ]] || continue
    [[ "${archive##*/}" =~ ^${DB_NAME}_[0-9]{4}-[0-9]{2}-[0-9]{2}_[0-9]{2}-[0-9]{2}-[0-9]{2}_IST\.tar\.gz$ ]] || continue
    if [[ -z "$latest" || "$archive" -nt "$latest" ]]; then latest="$archive"; fi
  done
  printf '%s' "$latest"
}

# ── Entry point ───────────────────────────────────────────────────────────────

MODE="${1:-help}"
[[ "$DB_NAME" =~ ^[a-zA-Z0-9_-]+$ ]] || die "Invalid database name"
if [[ "$MODE" == upload || "$MODE" == all ]]; then
  warn "This replaces matching collections on $SSH_HOST in $DB_NAME using mongorestore --drop."
  [[ "${CONFIRM_RESTORE:-}" == "$SSH_HOST/$DB_NAME" ]] || die "Back up dev first, then set CONFIRM_RESTORE=$SSH_HOST/$DB_NAME for an intentional replacement."
fi

mkdir -p "$DUMP_BASE"

case "$MODE" in
  help|-h|--help)
    echo 'Usage: bash environments/dev/db-sync.sh backup|dump|upload|all'
    echo 'backup saves both databases on this machine. upload and all replace remote collections.'
    ;;
  backup)
    garage="${CONTENT_GARAGE_DB_NAME:-prodigy_cms}"
    [[ "$garage" =~ ^[a-zA-Z0-9_-]+$ && "$garage" != "$DB_NAME" ]] || die "Use separate application and Garage databases."
    require_cmd mongodump
    backup_dir="$(mktemp -d "$DUMP_BASE/backup-$(ist_timestamp).XXXXXXXX")"
    for database in "$DB_NAME" "$garage"; do
      log "Backing up $database"
      mongodump --uri="$LOCAL_MONGO" --db="$database" --gzip --archive="$backup_dir/$database.archive.gz" --quiet
      gzip -t "$backup_dir/$database.archive.gz"
    done
    (
      cd "$backup_dir"
      if command -v sha256sum >/dev/null; then sha256sum ./*.archive.gz; else shasum -a 256 ./*.archive.gz; fi > SHA256SUMS
    )
    info "Backup complete at $backup_dir"
    ;;
  dump)
    do_dump
    ;;
  upload)
    LATEST="$(latest_dump)"
    [ -n "$LATEST" ] || die "No dump found in $DUMP_BASE — run:  bash environments/dev/db-sync.sh dump"
    log "Using latest dump: $(basename "$LATEST")"
    do_upload "$LATEST"
    ;;
  all)
    ARCHIVE="$(do_dump)"
    do_upload "$ARCHIVE"
    ;;
  *)
    die "Unknown command: $MODE  Usage: bash db-sync.sh [dump|upload|all]"
    ;;
esac
