# Content publishing from admin

Admin slice 3 (#214), 11 December 2026.

The admin content editor saves drafts in Supabase and publishes them as files
in this repository. Publish in `/admin/content/publish` commits every saved
draft in one commit on a new branch `content/<date-time>`, opens a pull request
titled "Content: …", and turns on auto-merge. The `Protect main` ruleset
requires the Quality check, so the change merges only once Quality passes,
and `Deploy to Cloudflare` then puts it live. A publish is live in about 6 to
8 minutes, plus up to 5 minutes of edge cache on public pages.

## Rules the code enforces

- Publish can only write `content/**` (lower-case `.json` and `.md`) and
  `public/media/**.webp`. Any other path is refused before GitHub is called
  (`src/lib/content/paths.ts`).
- A draft whose file changed on `main` after the draft started is refused, and
  admin shows both versions instead of overwriting.
- One publish at a time: a database index refuses a second while one is on
  its way.
- Every publish, and every step it takes (branch update, merge, live,
  failed), writes a row to the admin change log.
- Drafts and their revisions stay in Supabase until published, because the
  repository is public. Commit and pull request text never holds names or
  email addresses.
- The GitHub key is read only on the server. It never reaches the browser, a
  Preview or the logs; errors carry only the step and the HTTP status.

## While a publish is on its way

The Publish page checks GitHub every 15 seconds while it is open: the pull
request, the Quality check, the merge, then the `Deploy to Cloudflare` run for
the merge commit. If `main` moved and the branch is behind, it updates the
branch once. If it falls behind again, the publish is marked as not live and
its drafts are released so they can be published again. If auto-merge could
not be turned on, admin merges the pull request itself once Quality is green.

## One-time setup (owner)

1. Create a GitHub App named "OpenBid content" under the Unilogic-SA
   organisation, with no webhook, and these repository permissions:
   Contents read and write, Pull requests read and write, Actions read,
   Checks read. Install it on the `bids` repository only.
2. Generate a private key for the App, and note the App ID and the
   installation ID (the number at the end of the installation's settings URL).
3. Add the three secrets to the production Worker only:

   ```sh
   npx wrangler secret put GITHUB_APP_ID
   npx wrangler secret put GITHUB_APP_INSTALLATION_ID
   npx wrangler secret put GITHUB_APP_PRIVATE_KEY
   ```

   Paste the whole private key file, including its BEGIN and END lines. A key
   pasted on one line with `\n` escapes also works. Then delete the downloaded
   key file.
4. In the repository settings, turn on "Allow auto-merge".
5. Run the database migration `20261212100000_content_publishing.sql` in
   production.

Until the three secrets exist, the Publish page says publishing isn't set up
and the button stays off.

## Undo

A publish is an ordinary squash commit on `main`. Revert it like any other
commit, in a normal pull request.
