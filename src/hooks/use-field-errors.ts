"use client"

import { useState, type FormEvent } from "react"

/** What to say under a field: one message, or one for an empty field and one for a wrong value. */
type Rule = string | { missing: string; wrong: string }
type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

export const EMAIL_RULE: Rule = { missing: "Enter your email.", wrong: "Enter a valid email address." }

/**
 * Shows what is missing or wrong under each field, in place of the browser's
 * own pop-up. The rules stay on the inputs (`required`, `type`, `pattern`…);
 * `rules` says what to show, by input name or id. Spread `form` on the form
 * and stop the submit when `check` is false.
 */
export function useFieldErrors(rules: Record<string, Rule>) {
  const [errors, setErrors] = useState<Record<string, string>>({})
  const clear = (key: string) => setErrors(({ [key]: gone, ...rest }) => (gone ? rest : { ...rest }))

  return {
    errors,
    clear: () => setErrors({}),
    form: {
      noValidate: true,
      // A corrected answer stops showing its old problem.
      onInput: (event: FormEvent<HTMLFormElement>) => {
        const key = keyOf(event.target as Control, rules)
        if (key && errors[key]) clear(key)
      }
    },
    /** False, with the first problem focused, when something needs fixing. */
    check: (event: FormEvent<HTMLFormElement>) => {
      const found: Record<string, string> = {}
      let first: Control | null = null
      for (const element of Array.from(event.currentTarget.elements) as Control[]) {
        const key = keyOf(element, rules)
        if (!key || element.disabled || !element.validity || element.validity.valid) continue
        const rule = rules[key]
        found[key] = typeof rule === "string" ? rule : element.validity.valueMissing ? rule.missing : rule.wrong
        first ??= element
      }
      setErrors(found)
      if (!first) return true
      event.preventDefault()
      first.focus()
      return false
    }
  }
}

const keyOf = (element: Control, rules: Record<string, Rule>) => [element.name, element.id].find((key) => key && key in rules)
