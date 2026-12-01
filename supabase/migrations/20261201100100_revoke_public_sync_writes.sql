-- Step 2 of moving tender sync writes to the service role.
-- Apply only after the sync-tenders Edge Function that writes with the service
-- role is deployed and a sync run has completed with it.
--
-- Until now the public (anon) API role could write the catalogue whenever a
-- request carried the shared sync secret header. After this, only the service
-- role can write; public read access is unchanged.

drop policy if exists "Sync can insert tenders" on public.tenders;
drop policy if exists "Sync can update tenders" on public.tenders;
drop policy if exists "Sync can insert tender documents" on public.tender_documents;
drop policy if exists "Sync can update tender documents" on public.tender_documents;
drop policy if exists "Sync can delete tender documents" on public.tender_documents;
drop policy if exists "Sync can insert sync runs" on public.tender_sync_runs;
drop policy if exists "Sync can update sync runs" on public.tender_sync_runs;
drop policy if exists "Sync can archive source snapshots" on public.tender_source_snapshots;
drop policy if exists "Sync can read source snapshots" on public.tender_source_snapshots;

revoke insert, update, delete on public.tenders from anon, authenticated;
revoke insert, update, delete on public.tender_documents from anon, authenticated;
revoke insert, update, delete on public.tender_sync_runs from anon, authenticated;
revoke all on public.tender_source_snapshots from anon, authenticated;

revoke execute on function public.reconcile_tender_documents(text[], jsonb, text[], timestamptz)
  from anon, authenticated;
