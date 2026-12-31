#!/bin/bash
# Runs the SQL files named after it as ONE change: all of them, or none. Used by live-apply.ps1, inside Docker; the connection is in PG*.
# Everything is sent in one message, so a connection that breaks half way cannot leave a file from the middle as the last one.
# (31 December 2026: a sign-in time-out after 07 left older permissions in place until all files had run again.)
set -eu -o pipefail
{
  echo 'do $ghj_all$ begin'
  for f in "$@"; do
    [ "$(grep -ciE '^(begin|commit);[[:space:]]*$' "/sql/$f")" = 2 ] || { echo "$f does not have one begin and one commit" >&2; exit 1; }
    printf "raise notice 'Running %s';\nexecute \$ghj_file\$" "$f"
    sed -E '/^([Bb][Ee][Gg][Ii][Nn]|[Cc][Oo][Mm][Mm][Ii][Tt]);[[:space:]]*$/s/.*//' "/sql/$f"
    printf '$ghj_file$;\n'
  done
  echo 'end $ghj_all$;'
} > /tmp/all.sql
psql -X -q -v ON_ERROR_STOP=1 -f /tmp/all.sql
