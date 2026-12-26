# Services

OpenBids offers one service for now: Tender drafting. A monthly subscription may join it
later. A request opens a space that the customer and the team share, with its status,
messages, files and quotes.

| | Customer | Team |
| --- | --- | --- |
| Find and ask | `/services`, `/services/<slug>` | |
| List | `/services`, above what we offer | `/admin/requests`, and Home for what needs a reply |
| The space | `/workspace/services/<id>` | `/admin/requests/<id>` |

## Where things are

- `src/lib/services/catalogue.ts` and `questions.ts`: the services, their words and what
  the form asks. `RETIRED_SERVICES` keeps the names of services we dropped, such as
  Compliance house, so requests made for them stay readable and answerable on both sides.
  `retiredServicePath` says where their old pages lead.
- `src/components/service-space/`: the conversation and its parts, used by both sides.
  `use-service-thread.ts` loads, polls and sends. The customer reaches
  `/api/workspace/services/<id>`; the team reaches guarded admin actions.
- `supabase/migrations/20261213090000_service_space.sql`: tables, access rules and the
  functions both sides read.

## Rules the code relies on

- Customers use their own session, so RLS decides what they see and write. The team uses
  the service role behind `adminAction`. The private note, the team's read time and email
  times are never granted to customers.
- A message carries an id made in the browser (`client_id`), so trying again never adds it
  twice. Messages are sent one at a time, in the order they were written.
- There is no realtime connection. An open conversation checks for new messages often while
  people are writing and rarely when it is quiet (`pollDelay` in `thread.ts`), and only
  while the page is in view.
- Files go straight from the browser to the private `service-files` bucket with a one-time
  upload link, and are read through short-lived links. Types and the 10 MB limit are in
  `files.ts` and on the bucket.
- The first team reply moves a new request to "In review", sending a quote moves it to
  "Quote sent", and accepting one moves it to "In progress". The team sets the rest by hand.
- "Needs reply" means the customer wrote last and nobody marked it as needing no reply.

## Emails

The team gets one for a new request (`SERVICES_INBOX`). After that each side gets at most
one email per unread stretch, and a customer always gets one for a quote. Emails say that
there is something to read and link to the space; they don't carry the message.

## Adding payments later

Two columns are ready for it. `service_requests.chat_open` decides whether either side can
write, and is always true today. The accepted row in `service_quotes` holds the amount owed.
A payment step would create requests with `chat_open = false` (or hold "In progress") and
open them once the payment for that quote is confirmed.

## Assigning people

Each request is assigned to the admin owner by `app_private.assign_service_request`. The
customer sees that person's name and photo. With a second team member, replace that rule or
let admin change `assigned_to`.

## Releasing

Apply the migration before the code. It only adds to what is there, and the release before
it keeps working on the new schema.
