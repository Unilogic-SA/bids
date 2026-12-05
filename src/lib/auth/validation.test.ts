import assert from "node:assert/strict"
import { test } from "node:test"
import { credentialsSchema, emailSchema, formString, optionalNameSchema, passwordSchema } from "./validation"

test("email is validated, names are optional and bounded, passwords remain exact", () => {
  assert.equal(emailSchema.parse("  PERSON@example.test "), "person@example.test")
  assert.equal(emailSchema.safeParse("not-email").success, false)
  assert.equal(optionalNameSchema.parse("  Jane  "), "Jane")
  assert.equal(optionalNameSchema.parse("  "), null)
  assert.equal(optionalNameSchema.safeParse("x".repeat(101)).success, false)
  const password = "  Pasted pass phrase 9 🔒  "
  assert.equal(credentialsSchema.parse({ email: "a@example.test", password }).password, password)
  // Mirrors hosted Supabase Auth: 8+ characters, lower, upper and digit, at most 72 bytes.
  assert.equal(passwordSchema.safeParse("Abcdef1").success, false)
  for (const weak of ["password1", "PASSWORD1", "Password"]) assert.equal(passwordSchema.safeParse(weak).success, false)
  assert.equal(passwordSchema.safeParse("Password1").success, true)
  assert.equal(passwordSchema.safeParse("Aa1" + "x".repeat(69)).success, true)
  assert.equal(passwordSchema.safeParse("Aa1" + "x".repeat(70)).success, false)
})
test("file uploads cannot supply a trusted string form value", () => {
  const form = new FormData()
  form.set("password", new Blob(["12345678"]), "file.txt")
  assert.equal(formString(form, "password"), "")
})
