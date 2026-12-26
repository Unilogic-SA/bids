# Filling in a tender's forms

A tender's PDF can be filled in inside OpenBids, and the filled copy stays with the bid.
The way in follows the process: save the tender, prepare it, keep the paperwork on the bid.

## What people see

- On a tender, a PDF's preview offers **Save and fill in**. One press saves the tender to
  Bids and opens the form. Signed out, the email code comes first and the form opens after it.
  Saved already, it says **Fill in**, or **Keep filling in** when there is a copy.
- The bid lists its tender's documents above Files, with the same buttons.
- The Fill in screen has four things to put on a page: Text, Tick, Circle and Signature, with
  Undo. Anything placed can be picked, moved, resized or deleted, and text can be edited.
  A PDF with its own form fields is filled in where they are.
- **Save to bid** keeps the copy in Files. The first one moves a bid that is still at Saved to
  Preparing. **Download** gives a locked copy: what was filled in is part of the page.
- Every form says "Check how this buyer wants it returned. Some only accept handwriting."
  Notices rarely say how a bid is returned (about 1 RFQ in 7 did, December 2026), so nothing
  is labelled "email" or "paper".
- Closed tenders, Word files and files the buyer locked have no Fill in, or say why.

## Where things are

- `src/components/fill-in/fill-in-editor.tsx`: the screen. `fill-in-page.tsx` loads the form
  and saves it, `fill-in-button.tsx` is the button on a tender, `signature-dialog.tsx` the
  drawing pad.
- `src/lib/fill-in/place.ts`: where things land on a page. `copies.ts`: names, links and which
  copy a save replaces. `engine.ts`: the PDF engine and the locking.
- `src/app/workspace/fill-in/page.tsx` with `/api/workspace/fill-in`. The bid's documents come
  with its files, from `/api/workspace/files`.
- `src/lib/workspace/file-rows.ts` (`keepFilledCopy`): the save on the server.
- `supabase/migrations/20261226100000_filled_copies.sql`: `workspace_bid_files.filled_from`.

## Rules the code relies on

- **The browser does the PDF work.** EmbedPDF (Apache-2.0, pinned to one version) runs PDFium
  as WebAssembly in a Web Worker. The engine is about 3 MB to download, once, and only on the
  Fill in screen or when a filled copy is downloaded. Import the editor and the engine only as
  `typeof window === "undefined" ? … : await import(…)`: `ssr: false` alone still puts 1.4 MB
  in the Worker, past its limit.
- **The buyer's file is never changed.** The first save makes a new file. Later saves add a new
  file and then remove the one that was opened, so a failed save loses nothing.
- **Two people at once.** If the copy someone opened is gone and another one is there, both
  stay, the newer one gets a number, and the screen says so.
- `filled_from` is the tender document's id. It isn't a foreign key: the buyer can take the
  document down and the copy still opens from Files.
- What is placed stays separate from the page (PDF annotations) in the saved copy, which is
  why it can be edited again. Downloads go through `lockPdf`.
- **A signature is kept in that browser only**, per account, in local storage. It reaches the
  server only as part of a PDF someone saves.
- The screen is opened with a full page load, not a change of page inside the app. Then the
  browser itself warns about unsaved work when someone goes back, reloads or closes the tab.
- Text is drawn in Helvetica at 10 points. Its width is worked out from Helvetica's own letter
  widths, because the device's fonts differ. Undo has no grouping, so each thing placed is one
  change.

## Releasing

Apply the migration before the code: Files on a bid reads `filled_from`. It adds one empty
column and the release before it keeps working.
