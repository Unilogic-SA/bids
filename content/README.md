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
- `guides/` holds one file per guide (`<slug>.json`) and `guides/index.json`,
  the order they are listed in. Every guide file must be listed there, and the
  build fails if they disagree. A guide's file name is its URL.
- Every JSON file here must match its schema in `src/lib/content/schema.ts`.
  The test `src/lib/content/schema.test.ts` checks this in Quality.
- The repository is public. Drafts stay in Supabase until they are published,
  and commit messages never contain names or email addresses.

`media.json` lists every image a guide can show: its address under `/media/guides/`, the description read out to people who can't see it, and its width and height. The images themselves are WebP files in `public/media/guides/<guide>/`. Images are uploaded and removed from `/admin/content/images` and a guide's sections, so don't add or delete files here by hand: a test checks that `media.json` and the files match.
