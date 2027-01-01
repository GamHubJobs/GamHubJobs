#!/bin/bash
# Runs inside the sealed container that restore-test.ps1 starts. /backup is the backup folder, /sql this folder; both read-only.
# It prints table names and numbers only, never the contents of a row.
set -u
export PGPASSWORD="$POSTGRES_PASSWORD" PGOPTIONS='-c client_min_messages=warning'
W=$(mktemp -d); chmod 700 "$W"
db() { psql -X -q -v ON_ERROR_STOP=1 -h /var/run/postgresql -U "${AS:-supabase_admin}" -d postgres "$@"; }
# Messages from the database can quote a row (DETAIL, CONTEXT, LINE): only the ERROR line is shown, without quoted values of keys.
stop() { echo "PROBLEM  $1"; grep -hE '(ERROR|FATAL):' "$W/err" 2>/dev/null | sed -E 's/invalid input syntax for ([a-z ]+):.*/invalid input syntax for \1/' | head -3; exit 1; }
step() { echo "  $1"; }

# 1. Supabase's own parts (accounts and file list) come from the reference file. Its triggers and rules use the site's own
#    functions, so they wait until those exist.
awk -v later="$W/later.sql" '
  !held && /^CREATE (OR REPLACE )?(TRIGGER|POLICY|CONSTRAINT TRIGGER) / { held = 1 }
  held { print > later; if ($0 ~ /;\r?$/) held = 0; next }
  { print }' /backup/auth_storage_schema.reference.sql > "$W/first.sql"
touch "$W/later.sql"
step 'Building the accounts and file-list tables ...'
{ echo 'drop schema if exists auth cascade; drop schema if exists storage cascade;'; cat "$W/first.sql"; } > "$W/1.sql"
db --single-transaction -f "$W/1.sql" > /dev/null 2> "$W/err" || stop 'the accounts part (auth_storage_schema.reference.sql) could not be built'

# 2. Supabase's restore steps: roles, structure, then the rows with triggers off. All or nothing.
step 'Restoring roles.sql, schema.sql and data.sql ...'
db --single-transaction -f /backup/roles.sql -f /backup/schema.sql -c 'SET session_replication_role = replica' -f /backup/data.sql \
  > /dev/null 2> "$W/err" || stop 'the backup could not be restored'
db --single-transaction -f "$W/later.sql" > /dev/null 2> "$W/err" || stop 'the sign-up triggers and file rules could not be put back'

# 3. Every table: the rows in the file against the rows in the restored database.
awk '
  !inside && /^COPY "/ { split($2, p, "\""); t = p[2] "." p[4]; n = 0; inside = 1; next }
  inside && /^\\\.\r?$/ { print t, n; inside = 0; next }
  inside { n++ }' /backup/data.sql > "$W/file.txt"
[ -s "$W/file.txt" ] || stop 'data.sql has no tables in it'
compare() {
  bad=0; tables=0; rows=0
  while read -r t n; do
    got=$(db -Atc "select count(*) from \"${t%%.*}\".\"${t#*.}\"" 2> "$W/err") || stop "table $t cannot be read"
    tables=$((tables + 1)); rows=$((rows + n))
    # The platform files may add their own default rows (prices, switches), but must never lose one.
    [ "$got" = "$n" ] || { [ "$1" = after ] && [ "$got" -gt "$n" ]; } || { bad=$((bad + 1)); echo "  PROBLEM  $t: $n in the backup, $got restored"; }
  done < "$W/file.txt"
  [ "$bad" = 0 ] || exit 1
}
compare exact
echo
echo "  ok       all $tables tables have the same number of rows as the backup ($rows rows in all)"
while read -r t n; do case "$t" in auth.users|auth.identities|public.profiles|public.jobs|public.companies|public.talent_profiles|public.payments|public.payment_intents|storage.objects)
  printf '  rows     %-24s %s\n' "$t" "$n";; esac; done < "$W/file.txt"

# 4. Does it fit together?
checks=$(db -At -F '|' <<'SQL' 2> "$W/err"
select 'every account has a profile', not exists (select 1 from auth.users u left join public.profiles p on p.id = u.id where p.id is null)
union all select 'every profile has an account', not exists (select 1 from public.profiles p left join auth.users u on u.id = p.id where u.id is null)
union all select 'every account can still sign in (password, or another service such as Google)', not exists (
  select 1 from auth.users u where coalesce(u.encrypted_password, '') = '' and not exists (select 1 from auth.identities i where i.user_id = u.id))
union all select 'every table of the site is protected by row rules', not exists (
  select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity);
SQL
) || stop 'the checks could not run'
echo "$checks" | awk -F '|' '{ printf "  %-8s %s\n", ($2 == "t" ? "ok" : "PROBLEM"), $1 }'

# 5. The guide's next step: the protections and platform files, which must run on a restored copy and lose nothing.
step 'Putting the protections back, as in a real emergency ...'
for f in 01_containment 02_hardening 05_retire_payments 07_platform 08_platform_functions 09_storage 10_direct_submissions \
         12_premium_media 13_analytics 14_no_free_renewal 15_pay_before_submission 16_discover 17_paged_lists 18_admin_second_step 19_paid_days_and_changes 20_talent_video 21_abuse_limits; do
  AS=postgres db -f "/sql/$f.sql" > /dev/null 2> "$W/err" || stop "$f.sql did not run on the restored copy"
done
compare after
echo '  ok       no row was lost'
verify=$(AS=postgres db -At -F '|' -f /sql/03_verify.sql 2> "$W/err") || stop '03_verify.sql could not run'
echo "$verify" | awk -F '|' '{ printf "  %-8s %s\n", ($2 == "t" ? "ok" : "PROBLEM"), $1 }'

# 6. A made-up person signs up; then it is undone.
new=$(db -At <<'SQL' 2> "$W/err"
begin;
insert into auth.users (id, email, aud, role, raw_user_meta_data) values ('00000000-0000-4000-8000-00000000abcd', 'restore-test@example.test', 'authenticated', 'authenticated', '{}');
select count(*) from public.profiles where id = '00000000-0000-4000-8000-00000000abcd';
rollback;
SQL
) || stop 'a new sign-up does not work on the restored copy'
[ "$new" = 1 ] && echo '  ok       a new person can sign up and gets a profile (made up, and undone)' || echo '  PROBLEM  a new sign-up gets no profile'
if printf '%s\n%s\n' "$checks" "$verify" | grep -qv '|t$' || [ "$new" != 1 ]; then exit 1; fi
echo 'RESTORE-OK'
