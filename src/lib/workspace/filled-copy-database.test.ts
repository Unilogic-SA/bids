import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import * as nodeModule from "node:module"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

// server-only is a Next bundler marker; this isolated Node process is server-side.
const hooks = (nodeModule as unknown as { registerHooks: (hooks: { resolve: (specifier: string, context: unknown, next: (specifier: string, context: unknown) => unknown) => unknown }) => { deregister: () => void } }).registerHooks({ resolve(specifier, context, next) { return specifier === "server-only" ? { url: "node:assert/strict", shortCircuit: true } : next(specifier, context) } })

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`
const MIGRATIONS = [
  "20261008153243_customer_accounts.sql",
  "20261012112923_bid_workspace.sql",
  "20261015124223_shared_workspaces.sql",
  "20261020184000_activity_inbox.sql",
  "20261201120000_workspace_quotes.sql",
  "20261201170000_stop_conflict_retry_loop.sql",
  "20261202090000_quotes_phase_two.sql",
  "20261202180000_quotes_guard_rails.sql",
  "20261206090000_notification_preferences.sql",
  "20261211120000_stop_default_todo_lists.sql",
  "20261211140000_workspace_bid_todos.sql",
  "20261211160000_workspace_todo_assignee_due.sql",
  "20261211170000_quotes_safer_records.sql",
  "20261211200000_my_workspace_todos.sql",
  "20261211221500_todo_reminders.sql",
  "20261211233000_briefing_reminders_ready_bids.sql",
  "20261214100000_statuses_and_assignees.sql",
  "20261225090000_workspace_bid_files.sql",
  "20261226100000_filled_copies.sql"
]

type Answer = { data: unknown; error: { code?: string; message: string } | null }

/** The few query shapes the action uses, as SQL. */
function clientFor(db: PGlite, removed: string[]) {
  const run = async (sql: string, args: unknown[]): Promise<Answer & { data: Record<string, unknown>[] | null }> => {
    try {
      return { data: (await db.query<Record<string, unknown>>(sql, args)).rows, error: null }
    } catch (error) {
      return { data: null, error: { code: (error as { code?: string }).code, message: (error as Error).message } }
    }
  }
  const from = (table: string) => {
    let kind = "select", columns = "*", row: Record<string, unknown> = {}, single = false
    const where: string[] = [], args: unknown[] = []
    const query = {
      select: (value: string) => ((columns = value), query),
      insert: (value: Record<string, unknown>) => ((kind = "insert"), (row = value), query),
      delete: () => ((kind = "delete"), query),
      eq: (column: string, value: unknown) => (args.push(value), where.push(`${column}=$${args.length}`), query),
      not: (column: string) => (where.push(`${column} is not null`), query),
      single: () => ((single = true), query),
      maybeSingle: () => ((single = true), query),
      then: (resolve: (answer: Answer) => void) => {
        const filter = where.length ? `where ${where.join(" and ")}` : ""
        const keys = Object.keys(row)
        const sql =
          kind === "insert"
            ? `insert into public.${table}(${keys.join(",")}) values(${keys.map((_, index) => `$${index + 1}`).join(",")}) returning ${columns}`
            : kind === "delete"
              ? `delete from public.${table} ${filter} returning ${columns}`
              : `select ${columns} from public.${table} ${filter}`
        void run(sql, kind === "insert" ? Object.values(row) : args).then((answer) => resolve(single && answer.data ? { ...answer, data: answer.data[0] ?? null } : answer))
      }
    }
    return query
  }
  return {
    from,
    rpc: (name: string, args: Record<string, unknown>) => run(`select * from public.${name}(${Object.keys(args).map((key, index) => `${key}=>$${index + 1}`).join(",")})`, Object.values(args)),
    storage: {
      from: () => ({
        remove: async (paths: string[]) => {
          removed.push(...paths)
          return run("delete from storage.objects where name=any($1)", [paths])
        }
      })
    }
  }
}

test("saving a filled-in form", async (t) => {
  t.after(() => hooks.deregister())
  const { keepFilledCopy } = await import("./file-rows")
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    insert into auth.users(id,email,email_confirmed_at) values('${A}','a@example.test',now());
    create table public.tenders(ocid text primary key,tender_no text,title text,title_snippet text,bid_description text,buyer_name text,department text,closing_at timestamptz,briefing_datetime timestamptz,compulsory_briefing boolean,detail_path text,original_source_url text,detail_url text,source_listing_url text,derived_status text,status text default 'active',listing_type text default 'ocds',captured_at timestamptz default now());
    insert into public.tenders(ocid,title) values('ocds-1','One');
    grant select on public.tenders to authenticated,service_role;
    create schema storage;
    create table storage.buckets(id text primary key,name text not null,public boolean default false,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets(id),name text not null,owner uuid default auth.uid(),metadata jsonb,created_at timestamptz default now(),unique(bucket_id,name));
    alter table storage.objects enable row level security;
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
    grant usage on schema storage to anon,authenticated,service_role;
    grant select,insert,update,delete on storage.objects to authenticated,service_role;`)
  for (const file of MIGRATIONS) await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"))
  const value = async (sql: string, args: unknown[] = []) => (await db.query<{ value: string }>(`select ${sql} as value`, args)).rows[0].value
  await db.exec("set role service_role")
  const company = await value("public.bootstrap_customer_workspace($1)", [A])
  await db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${A}'`)
  const bid = await value("(public.save_workspace_bid($1,'ocds-1')).id", [company])
  const removed: string[] = []
  const client = { companyId: company, supabase: clientFor(db, removed) } as unknown as Parameters<typeof keepFilledCopy>[0]

  const path = (n: number) => `${company}/${bid}/${uuid(n)}.pdf`
  const upload = (n: number) => db.query("insert into storage.objects(bucket_id,name,metadata) values('bid-files',$1,$2) on conflict do nothing", [path(n), JSON.stringify({ size: 10 })])
  const stage = () => value("(select stage from public.workspace_bids where id=$1)", [bid])
  const names = async () => (await db.query<{ name: string }>("select name from public.workspace_bid_files order by name")).rows.map((row) => row.name)
  const form = uuid(500), otherForm = uuid(501)
  const save = async (n: number, replaces: number | null, filledFrom = form) => {
    await upload(n)
    const result = await keepFilledCopy(client, bid, { id: uuid(n), name: "SBD 4 (filled).pdf", filledFrom, replaces: replaces === null ? null : uuid(replaces) })
    assert.ok(result.ok, JSON.stringify(result))
    return { name: result.file.name, from: result.file.filled_from, alone: result.alone, moved: result.moved }
  }

  await t.test("the first copy moves a bid at Saved to Preparing", async () => {
    assert.equal(await stage(), "saved")
    assert.deepEqual(await save(1, null), { name: "SBD 4 (filled).pdf", from: form, alone: true, moved: true })
    assert.equal(await stage(), "preparing")
  })

  await t.test("a later save takes its place, name included, and leaves the stage alone", async () => {
    await db.exec("update public.workspace_bid_files set name='Signed SBD 4.pdf'")
    assert.deepEqual(await save(2, 1), { name: "Signed SBD 4.pdf", from: form, alone: true, moved: false })
    assert.deepEqual(await names(), ["Signed SBD 4.pdf"])
    assert.deepEqual(removed, [path(1)])
  })

  await t.test("two people who had the same copy open both keep theirs", async () => {
    assert.equal((await save(3, 2)).alone, true)
    assert.deepEqual(await save(4, 2), { name: "SBD 4 (filled) 2.pdf", from: form, alone: false, moved: false })
    // The same save asked for again, because the answer got lost, adds nothing.
    assert.equal((await save(4, 2)).name, "SBD 4 (filled) 2.pdf")
    assert.deepEqual(await names(), ["SBD 4 (filled) 2.pdf", "Signed SBD 4.pdf"])
  })

  await t.test("another form on the same bid gets its own copy", async () => {
    assert.deepEqual(await save(5, null, otherForm), { name: "SBD 4 (filled).pdf", from: otherForm, alone: true, moved: false })
    // Another form's copy can't be replaced by this one's save.
    assert.equal((await save(6, 5)).alone, false)
    assert.equal((await names()).length, 4)
  })

  await t.test("a bid that is gone is said so, and nothing is left behind", async () => {
    const result = await keepFilledCopy(client, uuid(9), { id: uuid(7), name: "SBD 4 (filled).pdf", filledFrom: form, replaces: null })
    assert.deepEqual(result, { ok: false, message: "This bid is no longer available." })
    assert.equal(Number(await value("(select count(*) from storage.objects)")), (await names()).length)
  })
})
