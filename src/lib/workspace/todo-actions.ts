"use server"
import { z } from "zod"
import { workspaceClient } from "./query"
import { TODO_COLUMNS, todoLabelSchema, type Todo, type TodoResult } from "./todos"
import { parseMyTodos, type MyTodos, type TodoScope, type TodoState } from "./my-todos"
import { statusIdPattern } from "./statuses"

const idSchema = z.uuid()
const dueDateSchema = z.iso.date()
const changedAccount: TodoResult = {
  ok: false,
  code: "unauthorized",
  message: "Your account changed. Sign in and try again."
}
const invalid = (message = "Enter a to-do name of up to 200 characters."): TodoResult => ({
  ok: false,
  code: "invalid",
  message
})
function result(
  data: unknown,
  error: { code?: string; message?: string } | null,
  invalidMessage?: string
): TodoResult {
  if (!error) return { ok: true, todo: (data as Todo | null) ?? null }
  if (error.code === "PT422")
    return { ok: false, code: "limit", message: "A bid can hold 50 to-dos. Remove one to add another." }
  if (error.code === "22023") return invalid(invalidMessage)
  if (error.code === "P0002") return { ok: false, code: "gone", message: "This to-do is no longer available." }
  return { ok: false, code: "unavailable", message: "Your change could not be saved. Try again." }
}
async function call(
  companyId: string,
  rpc: string,
  args: Record<string, unknown>,
  invalidMessage?: string
): Promise<TodoResult> {
  try {
    const client = await workspaceClient(companyId)
    if (!client) return changedAccount
    const { data, error } = await client.supabase.rpc(rpc, { p_company_id: client.companyId, ...args })
    return result(data, error, invalidMessage)
  } catch {
    return result(null, { code: "unknown" })
  }
}

/** A bid's to-dos in their saved order, or null when they can't be read. */
export async function listTodos(companyId: string, bidId: string): Promise<Todo[] | null> {
  if (!idSchema.safeParse(bidId).success) return null
  try {
    const client = await workspaceClient(companyId)
    if (!client) return null
    const { data, error } = await client.supabase
      .from("workspace_bid_todos")
      .select(TODO_COLUMNS)
      .eq("company_id", client.companyId)
      .eq("bid_id", bidId)
      .order("position")
      .order("id")
      .limit(50)
    return error ? null : ((data || []) as Todo[])
  } catch {
    return null
  }
}
/** To-dos on active bids in this workspace, or null when they can't be read. `mine` covers the caller's. */
export async function listMyTodos(companyId: string, scope: TodoScope, state: TodoState): Promise<MyTodos | null> {
  if (!["mine", "all"].includes(scope) || !["open", "done"].includes(state)) return null
  try {
    const client = await workspaceClient(companyId)
    if (!client) return null
    const { data, error } = await client.supabase.rpc("list_workspace_todos", { p_company_id: client.companyId, p_scope: scope, p_state: state })
    return error ? null : parseMyTodos(data)
  } catch {
    return null
  }
}
export async function addTodo(companyId: string, bidId: string, id: string, label: string) {
  const parsed = todoLabelSchema.safeParse(label)
  if (!parsed.success) return invalid(parsed.error.issues[0].message)
  if (!idSchema.safeParse(bidId).success || !idSchema.safeParse(id).success) return invalid("Invalid to-do.")
  return call(companyId, "add_workspace_todo", { p_bid_id: bidId, p_label: parsed.data, p_id: id })
}
export async function renameTodo(companyId: string, id: string, label: string) {
  const parsed = todoLabelSchema.safeParse(label)
  if (!parsed.success) return invalid(parsed.error.issues[0].message)
  if (!idSchema.safeParse(id).success) return invalid("Invalid to-do.")
  return call(companyId, "update_workspace_todo", { p_id: id, p_label: parsed.data })
}
export async function setTodoDone(companyId: string, id: string, done: boolean) {
  if (!idSchema.safeParse(id).success || typeof done !== "boolean") return invalid("Invalid to-do.")
  return call(companyId, "set_workspace_todo_done", { p_id: id, p_done: done })
}
/** Assigns a to-do to someone in the workspace, or to no one. The database checks membership. */
export async function assignTodo(companyId: string, id: string, assigneeId: string | null) {
  if (!idSchema.safeParse(id).success || (assigneeId !== null && !idSchema.safeParse(assigneeId).success))
    return invalid("Invalid to-do.")
  return call(
    companyId,
    "set_workspace_todo_assignee",
    { p_id: id, p_assignee_id: assigneeId },
    "Choose someone in this workspace."
  )
}
/** Sets a to-do's due date (YYYY-MM-DD), or clears it. */
export async function setTodoDue(companyId: string, id: string, dueOn: string | null) {
  if (!idSchema.safeParse(id).success || (dueOn !== null && !dueDateSchema.safeParse(dueOn).success))
    return invalid("Choose a valid date.")
  return call(companyId, "set_workspace_todo_due", { p_id: id, p_due_on: dueOn }, "Choose a valid date.")
}
const bulkIds = z.array(idSchema).min(1).max(200)
const todoPatchSchema = z
  .object({ status: z.string().regex(statusIdPattern).optional(), due_on: dueDateSchema.nullable().optional(), assignee_id: idSchema.nullable().optional() })
  .strict()
  .refine((patch) => Object.keys(patch).length > 0)
export type TodoPatch = z.infer<typeof todoPatchSchema>
export type TodosResult = { ok: true; todos: Todo[] } | Extract<TodoResult, { ok: false }>
/** Changes the status, date or person of one or more to-dos together: all of them, or none. */
export async function updateTodos(companyId: string, ids: string[], patch: TodoPatch): Promise<TodosResult> {
  const parsed = z.object({ ids: bulkIds, patch: todoPatchSchema }).safeParse({ ids, patch })
  if (!parsed.success) return invalid("Choose that again.") as Extract<TodoResult, { ok: false }>
  const changed = await call(
    companyId,
    "update_workspace_todos",
    { p_ids: parsed.data.ids, p_patch: parsed.data.patch },
    patch.status !== undefined ? "That status was removed. Choose another one." : patch.assignee_id ? "Choose someone in this workspace." : "Choose that again."
  )
  return changed.ok ? { ok: true, todos: (changed.todo as unknown as Todo[] | null) ?? [] } : changed
}
export async function setTodoStatus(companyId: string, id: string, status: string): Promise<TodoResult> {
  const changed = await updateTodos(companyId, [id], { status })
  return changed.ok ? { ok: true, todo: changed.todos[0] ?? null } : changed
}
/** Deletes one or more to-dos. Ones already gone count as deleted. */
export async function removeTodos(companyId: string, ids: string[]): Promise<TodoResult> {
  const parsed = bulkIds.safeParse(ids)
  if (!parsed.success) return invalid("Invalid to-do.")
  const removed = await call(companyId, "delete_workspace_todos", { p_ids: parsed.data })
  return removed.ok ? { ok: true, todo: null } : removed
}
export async function removeTodo(companyId: string, id: string) {
  if (!idSchema.safeParse(id).success) return invalid("Invalid to-do.")
  const outcome = await call(companyId, "delete_workspace_todo", { p_id: id })
  // Already gone counts as removed.
  return outcome.ok ? ({ ok: true, todo: null } as TodoResult) : outcome
}
