"use server"
import { z } from "zod"
import { workspaceClient } from "./query"
import { TODO_COLUMNS, todoLabelSchema, type Todo, type TodoResult } from "./todos"
import { parseMyTodos, type MyTodos } from "./my-todos"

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
  return { ok: false, code: "unavailable", message: "Your change couldn’t be saved. Try again." }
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
/** The caller's open to-dos on active bids in this workspace, or null when they can't be read. */
export async function listMyTodos(companyId: string): Promise<MyTodos | null> {
  try {
    const client = await workspaceClient(companyId)
    if (!client) return null
    const { data, error } = await client.supabase.rpc("list_my_workspace_todos", { p_company_id: client.companyId })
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
export async function removeTodo(companyId: string, id: string) {
  if (!idSchema.safeParse(id).success) return invalid("Invalid to-do.")
  const outcome = await call(companyId, "delete_workspace_todo", { p_id: id })
  // Already gone counts as removed.
  return outcome.ok ? ({ ok: true, todo: null } as TodoResult) : outcome
}
