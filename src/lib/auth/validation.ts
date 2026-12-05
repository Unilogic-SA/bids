import { z } from "zod"
import { PASSWORD_RULE } from "./account-state"

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."))
// Mirrors the hosted Supabase Auth password policy (lower, upper and digit; at
// most 72 bytes) so customers see the real rule instead of a generic failure.
export const passwordSchema = z.string()
  .min(8, PASSWORD_RULE)
  .refine(value => new TextEncoder().encode(value).length <= 72, "Use no more than 72 characters.")
  .refine(value => /[a-z]/.test(value) && /[A-Z]/.test(value) && /[0-9]/.test(value), PASSWORD_RULE)
export const credentialsSchema = z.object({ email: emailSchema, password: passwordSchema })
export const signInSchema = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password.") })
export const optionalNameSchema = z.string().trim().max(100, "Use no more than 100 characters.").transform(value => value || null)

export function formString(form: FormData, name: string) {
  const value = form.get(name)
  return typeof value === "string" ? value : ""
}
