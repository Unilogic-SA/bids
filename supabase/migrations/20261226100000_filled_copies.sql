-- Filled-in tender forms on a bid. A filled copy is an ordinary file on the bid
-- that also says which tender document it was made from, so the bid can offer
-- "Keep filling in" and a later save can replace it. See docs/fill-in.md.
-- * Not a foreign key: the buyer can take a document off the notice, and the
--   filled copy stays.
-- * Set when the file is added and never changed. Every rule of
--   workspace_bid_files (RLS, limits, the storage check) applies as before.
-- Additive: the release before it keeps working on the new schema.
alter table public.workspace_bid_files add column filled_from uuid;
comment on column public.workspace_bid_files.filled_from is 'The tender document this filled-in copy was made from (public.tender_documents.id); null for every other file';
grant insert (filled_from) on public.workspace_bid_files to authenticated;
