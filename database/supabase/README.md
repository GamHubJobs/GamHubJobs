# Supabase security batches

These files fix flaws in the **live** Supabase project. They are kept outside
`supabase/migrations/` on purpose, so no tool applies them automatically. The project
owner runs them in the Supabase SQL Editor.

| Order | File | Purpose | Changes anything? |
|---|---|---|---|
| 1 | `00_snapshot.sql` | Save current owners, permissions and policies | No |
| 2 | `01_containment.sql` | **Urgent.** Stops self-made admins, forged credits and self-approved jobs | Permissions and one policy |
| 3 | `03_verify.sql` | Every row must show `ok = true` | No |
| 4 | Admin review (below) | Find admins who should not be there | Only if you demote someone |
| 5 | `02_hardening.sql` | Removes unused permissions. Less urgent | Permissions only |

**Stop after step 1** if a table or function is not owned by `postgres`, or a grant ends
in something other than `/postgres`.

## Admin review

Run this after containment, so a removed admin cannot promote themselves again:

```sql
select coalesce(role, '(none)') as role, count(*) from public.profiles group by 1;
```

If there are more admins than expected, save their IDs privately, then:

```sql
do $$
declare
  v_keep uuid := '<YOUR_CONFIRMED_ADMIN_ID>';
  v_changed int;
begin
  if not exists (select 1 from public.profiles where id = v_keep and role = 'admin') then
    raise exception 'Confirmed admin not found; nothing changed';
  end if;
  update public.profiles set role = 'user' where role = 'admin' and id <> v_keep;
  get diagnostics v_changed = row_count;
  raise notice 'Admins demoted: %', v_changed;
end $$;
```

Also check **Edge Functions** for an old `modempay-charge` function and disable it.

## Recovery

Never restore the old permissions: that brings the flaws back. Grant only what is missing.

| Problem | Safe repair |
|---|---|
| Public jobs stop loading | `grant select on public.profiles to anon, authenticated;` |
| A new feature must edit a phone number | `grant update (phone) on public.profiles to authenticated;` |
| Browser job submission is added later | `grant insert (<needed columns>) on public.jobs to authenticated;` |

## Testing

`npm run test:db` in `tests/` rebuilds the audited production schema in a local in-memory
PostgreSQL, proves each attack works before these files and fails after them, and checks
that sign-up, public reads and admin actions still work. It never contacts Supabase.
