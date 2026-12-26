# Files on a bid

Every bid has a Files list in its panel, shared with the workspace like its to-dos.
It holds whatever a team wants to keep with the bid. Nothing is asked for or required.

## Where things are

- `src/components/workspace/bid-files.tsx`: the list. Files are added with the button,
  dropped anywhere on the open bid, or pasted (a screenshot of a sent email, for example).
- `src/components/document-preview.tsx`: the window files open in, shared with a
  tender's documents.
- `src/lib/workspace/files.ts`: kinds, limits and names. `file-uploads.ts` runs uploads
  in the browser, `file-actions.ts` and `file-storage.ts` are the server side.
- `supabase/migrations/20261225090000_workspace_bid_files.sql`: the table, the private
  `bid-files` bucket, the access rules and the limits.

## Rules the code relies on

- Everything runs as the signed-in person, so RLS decides. Any member can add, open,
  rename and delete. Someone removed from the workspace loses access at once; a link
  they opened just before works for up to five minutes.
- A file goes straight from the browser to storage with a one-time upload link, then
  gets its row. The row is only accepted for a file that is really stored, and takes its
  size from storage.
- Files are read through signed links: five minutes to view, one minute to download.
- Word, Excel, zip and email files only download. They are never sent to an online viewer.
- A file keeps its ending when it is renamed, because the ending decides how it opens.
- Uploads outlive the panel. Closing the bid lets them finish and a toast says how it went.

## The quote as it was sent

Marking a quote that is linked to a bid as Sent puts its PDF here, named with the time it
was sent. See `workspace-quotes.md`, "The copy on the bid".

## Filled-in forms

A tender form that was filled in here is a file like any other, with `filled_from` set. It can
be opened again to go on with, and it downloads as a locked PDF. See `fill-in.md`.

## Deleting

- Deleting a file removes the row, then the stored file. Storage refuses to remove a file
  that still has a row.
- Archiving a bid keeps its files. Deleting a bid deletes them.
- `list_unused_bid_files` finds stored files that nothing points to: a deleted bid's, and
  uploads that were never finished, after three hours. The app clears them when a bid is
  deleted and when a workspace is full.
- Deleting a workspace by hand in SQL leaves its stored files behind. Delete its folder in
  the `bid-files` bucket through the dashboard first.

## Limits

| | Limit | Where |
| --- | --- | --- |
| One file | 25 MB | the bucket, `files.ts` |
| A bid | 50 files | `bid_file_room`, the row trigger, `files.ts` |
| A workspace | 250 MB | `bid_file_room` |
| All stored files, services included | 850 MB | `bid_file_room` |

The last one protects the site. The Supabase free plan includes 1 GB of storage, and going
over it can restrict the whole project, so uploads stop first. Raise it with the plan. Opening
and downloading files also counts towards the plan's monthly egress.

## Releasing

Apply the migration before the code. It only adds to what is there, and the release before
it keeps working on the new schema. Without it the Files list says it couldn't be loaded and
the rest of the bid works as before.
