-- Optional. Run only after the modempay-webhook Edge Function is deleted or known to be unused.
-- Afterwards no outside program can add download credits. Changes permissions only.
begin;
revoke execute on function public.add_paid_downloads(uuid, text, text, integer, text) from service_role;
revoke execute on function public.increment_downloads(uuid) from service_role;
commit;
-- Way back: grant execute on function public.add_paid_downloads(uuid, text, text, integer, text) to service_role;
