#!/usr/bin/env bash
# ============================================================================
# Sync the master spreadsheet from Google Drive, then re-import into Supabase.
#
# The "Properties Research ACTIVE" sheet is link-shared, so it downloads over a
# plain URL — no auth needed. This pulls the current file over properties.xlsx
# and runs the (idempotent) importer, so approve/reject decisions are preserved.
#
# Schedule it (e.g. nightly) with cron:
#   0 2 * * *  /path/to/revolvecommercial-portal/scripts/sync_from_drive.sh >> /tmp/revolve_sync.log 2>&1
#
# Requires: .env.local (Supabase keys), python3 + openpyxl, curl.
# Override the sheet with:  DRIVE_FILE_ID=<id> scripts/sync_from_drive.sh
# ============================================================================
set -euo pipefail

cd "$(dirname "$0")/.."

DRIVE_FILE_ID="${DRIVE_FILE_ID:-1DnRGvLffQzR2CoPPUKAo8gycWHCRGCBB}"
DEST="properties.xlsx"
TMP="$(mktemp)"  # extension irrelevant — it's moved to $DEST after validation

echo "[$(date '+%Y-%m-%d %H:%M:%S')] downloading master sheet ($DRIVE_FILE_ID)…"
curl -sL "https://drive.google.com/uc?export=download&id=${DRIVE_FILE_ID}" -o "$TMP"

# Validate: real .xlsx files are ZIP archives (magic bytes "PK"). If Drive served
# an HTML page instead (permissions changed / interstitial), bail without
# clobbering the good local copy.
if [ "$(head -c2 "$TMP")" != "PK" ]; then
  echo "ERROR: download is not an .xlsx (got $(head -c1 "$TMP" | od -An -c | tr -d ' ')). Sharing may have changed — leaving $DEST untouched." >&2
  rm -f "$TMP"
  exit 1
fi

SIZE=$(wc -c < "$TMP" | tr -d ' ')
if [ "$SIZE" -lt 100000 ]; then
  echo "ERROR: download suspiciously small ($SIZE bytes) — leaving $DEST untouched." >&2
  rm -f "$TMP"
  exit 1
fi

echo "downloaded OK ($SIZE bytes) → replacing $DEST"
mv "$TMP" "$DEST"

# Load Supabase env and run the idempotent importer (both A + B tabs).
set -a; . ./.env.local; set +a
python3 scripts/import_properties.py
echo "[$(date '+%Y-%m-%d %H:%M:%S')] sync complete."
