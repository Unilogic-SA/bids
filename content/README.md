# Content

The files in this folder are the site's editable content. They are published
from the admin portal at `/admin/content/publish`: admin saves drafts in
Supabase, and Publish commits the changed files here through a pull request
that merges itself once the Quality check passes. The normal production
deploy then puts them live.

- Only files in `content/` and images in `public/media/` can be published from
  admin. Admin cannot change any other file.
- Claude Code or anyone else may also edit these files in a normal pull
  request. Admin always starts from what is on `main`, and refuses to publish a
  draft whose file changed on `main` after the draft started, showing both
  versions instead of overwriting.
- Every JSON file here must match its schema in `src/lib/content/schema.ts`.
  The test `src/lib/content/schema.test.ts` checks this in Quality.
- The repository is public. Drafts stay in Supabase until they are published,
  and commit messages never contain names or email addresses.
