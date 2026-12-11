import assert from "node:assert/strict"
import * as nodeModule from "node:module"
import { test } from "node:test"

// server-only is a Next bundler marker; this isolated Node process is server-side.
const hooks = (nodeModule as unknown as { registerHooks: (hooks: { resolve: (specifier: string, context: unknown, next: (specifier: string, context: unknown) => unknown) => unknown }) => { deregister: () => void } }).registerHooks({ resolve(specifier, context, next) { return specifier === "server-only" ? { url: "node:assert/strict", shortCircuit: true } : next(specifier, context) } })
// No Supabase configuration here, so there is never an admin session.
delete process.env.NEXT_PUBLIC_SUPABASE_URL
delete process.env.SUPABASE_SERVICE_ROLE_KEY

/**
 * Every module of admin server actions. Each export must be built with
 * adminAction, because a server action can be called directly.
 */
const ADMIN_ACTION_MODULES = ["@/lib/services/admin-actions"]

test("every exported admin action is built with adminAction", async t => {
  t.after(() => hooks.deregister())
  const { isAdminAction } = await import("./guard-mark")
  for (const path of ADMIN_ACTION_MODULES) {
    const mod = (await import(path)) as Record<string, unknown>
    const functions = Object.entries(mod).filter(([, value]) => typeof value === "function")
    assert.ok(functions.length > 0, `${path} exports no actions`)
    for (const [name, value] of functions) assert.ok(isAdminAction(value), `${path} exports ${name} without adminAction`)
  }
})

test("an admin action without an admin session is refused before its handler runs", async () => {
  const { adminAction } = await import("./guard")
  const { z } = await import("zod")
  let ran = false
  const action = adminAction("test.change", z.object({ id: z.string() }), async () => {
    ran = true
    return { result: { ok: true as const }, audit: null }
  })
  const result = await action({ id: "x" })
  assert.deepEqual(result, { ok: false, message: "Your admin session has ended. Sign in again." })
  assert.equal(ran, false)
})

test("a plain function is not mistaken for an admin action", async () => {
  const { isAdminAction } = await import("./guard-mark")
  assert.equal(isAdminAction(async () => null), false)
  assert.equal(isAdminAction("adminAction"), false)
})
